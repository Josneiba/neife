import type { Candle, Condition, Dir, Setup, Signal, Trade, Trend, Zone } from './types';
import type { Config } from './config';
import { Atr } from './indicators';
import { Structure } from './structure';
import { Liquidity } from './liquidity';
import { detectFvg, updateZone } from './fvg';
import { orderBlock } from './zones';
import { displacement } from './confirm';
import { structuralStop } from './stops';
import { buildTargets } from './targets';
import { score } from './scoring';
import { newTrade, stepTrade, isOpen } from './trade';

export interface HigherFrame { candles: Candle[]; tfMs: number }
export interface EngineInput { tfMs: number; cfg: Config; htf?: HigherFrame; mtf?: HigherFrame; finer?: HigherFrame }

/** Higher-timeframe structure that only consumes candles fully closed by the requested time. */
class Frame {
  s: Structure; private next = 0; private seen: Candle[] = [];
  constructor(readonly f: HigherFrame, cfg: Config) { this.s = new Structure(cfg.pivotLeft, cfg.pivotRight, cfg.breakMode); }
  advance(asOf: number) {
    while (this.next < this.f.candles.length && this.f.candles[this.next]!.t + this.f.tfMs <= asOf) {
      this.seen.push(this.f.candles[this.next++]!); this.s.push(this.seen, this.seen.length - 1);
    }
  }
}
interface Pending { dir: Dir; kind: 'sweep' | 'structure'; label: string; i: number; extreme: number; swept: boolean }

/**
 * Candle-by-candle engine. Feed only CLOSED candles. Live signals and backtests both use this class,
 * so output at candle i depends exclusively on candles closed at or before candle i.
 */
export class Engine {
  candles: Candle[] = []; atr: Atr; structure: Structure; liquidity: Liquidity;
  zones: Zone[] = []; trades: Trade[] = []; disp: Array<Dir | null> = []; atrs: number[] = [];
  htf?: Frame; mtf?: Frame; private pending: Pending[] = []; private finerPos = 0;
  lastDecision: { dir: Dir | null; reason: string; conditions: Condition[] } = { dir: null, reason: 'Waiting for data', conditions: [] };
  constructor(readonly input: EngineInput) {
    const c = input.cfg;
    this.atr = new Atr(c.atrPeriod);
    this.structure = new Structure(c.pivotLeft, c.pivotRight, c.breakMode);
    this.liquidity = new Liquidity(c.equalTolAtr, c.sweepMinPenAtr, c.sweepMinWickFrac, input.tfMs);
    if (input.htf) this.htf = new Frame(input.htf, c);
    if (input.mtf) this.mtf = new Frame(input.mtf, c);
  }
  get active(): Trade | undefined { const t = this.trades[this.trades.length - 1]; return t && isOpen(t) ? t : undefined; }
  get htfBias(): Trend { return this.htf ? this.htf.s.direction : this.structure.direction; }

  push(k: Candle): Signal | null {
    const prev = this.candles[this.candles.length - 1];
    if (prev && k.t <= prev.t) return null; // duplicate or out-of-order candle
    const cfg = this.input.cfg; const i = this.candles.push(k) - 1; const closeT = k.t + this.input.tfMs;
    const prevAtr = this.atr.value; const atr = this.atr.push(k); this.atrs.push(atr);
    this.htf?.advance(closeT); this.mtf?.advance(closeT);
    const d = displacement(k, prevAtr, cfg.dispBodyAtr, cfg.dispBodyFrac); this.disp.push(d);

    // 1. Manage the open trade with levels known before this candle.
    const open = this.active;
    if (open) stepTrade(open, k, i, cfg, { atr, swingLow: this.structure.lastLow?.price, swingHigh: this.structure.lastHigh?.price }, this.finerBars(k.t, closeT));

    // 2. Liquidity, structure, zones.
    this.liquidity.updatePeriods(k, i);
    const sweeps = Number.isFinite(atr) ? this.liquidity.test(k, i, atr) : [];
    const { events, swings } = this.structure.push(this.candles, i, d);
    if (Number.isFinite(atr)) for (const s of swings) this.liquidity.addSwing(s, atr);
    for (const z of this.zones) updateZone(z, k, i);
    if (Number.isFinite(atr)) {
      const g = detectFvg(this.candles, i, cfg.fvgMinAtr * atr, this.disp[i - 1] ?? null, cfg.fvgRequireDisplacement);
      if (g) this.zones.push(g);
    }
    for (const ev of events) {
      const z = orderBlock(this.candles, ev, (j, dir) => this.disp[j] === dir);
      if (z && !this.zones.some(x => x.id === z.id)) this.zones.push(z);
    }
    if (this.zones.length > 400) this.zones = this.zones.filter((z, n) => z.invalidatedAt === undefined || n > this.zones.length - 200);
    if (!Number.isFinite(atr)) { this.lastDecision = { dir: null, reason: 'Warming up (ATR needs more candles)', conditions: [] }; return null; }

    // 3. Register triggers.
    if (cfg.useSweepTrigger) for (const s of sweeps) this.addPending({ dir: s.dir, kind: 'sweep', label: `Sweep of ${s.pool.label.toLowerCase()} ${s.pool.price}`, i, extreme: s.extreme, swept: true });
    if (cfg.useStructureTrigger) for (const ev of events) {
      const sw = ev.dir === 'long' ? this.structure.lastLow : this.structure.lastHigh;
      if (sw) this.addPending({ dir: ev.dir, kind: 'structure', label: `${ev.type} through ${ev.level}`, i, extreme: sw.price, swept: false });
    }
    this.pending = this.pending.filter(p => i - p.i < cfg.confirmWindow && (p.dir === 'long' ? k.c > p.extreme : k.c < p.extreme));
    for (const p of this.pending) p.extreme = p.dir === 'long' ? Math.min(p.extreme, k.l) : Math.max(p.extreme, k.h);

    // 4. Confirm. One position at a time; sweeps take priority as they carry a tighter invalidation.
    if (this.active) { this.lastDecision = { dir: null, reason: 'A signal is already active; no new signal until it finishes', conditions: [] }; return null; }
    if (!this.pending.length) { this.lastDecision = { dir: null, reason: 'No qualifying sweep or structural break in the confirmation window', conditions: [] }; return null; }
    const ordered = [...this.pending].sort((a, b) => Number(b.swept) - Number(a.swept) || b.i - a.i);
    let first: { dir: Dir; reason: string; conditions: Condition[] } | null = null;
    for (const p of ordered) {
      const r = this.evaluate(p, i, atr);
      if (r.signal) {
        this.trades.push(newTrade(r.signal)); this.pending = [];
        this.lastDecision = { dir: p.dir, reason: 'Confirmed', conditions: r.conditions };
        return r.signal;
      }
      first ??= { dir: p.dir, reason: 'Missing: ' + r.conditions.filter(c => c.mandatory && !c.met).map(c => c.name).join(', '), conditions: r.conditions };
    }
    this.lastDecision = first!; return null;
  }
  private addPending(p: Pending) {
    const cfg = this.input.cfg;
    if ((p.dir === 'long' && !cfg.allowLong) || (p.dir === 'short' && !cfg.allowShort)) return;
    this.pending = this.pending.filter(x => !(x.dir === p.dir && x.kind === p.kind)); this.pending.push(p);
  }
  private finerBars(from: number, to: number): Candle[] | undefined {
    const f = this.input.finer; if (!f) return undefined;
    while (this.finerPos < f.candles.length && f.candles[this.finerPos]!.t < from) this.finerPos++;
    const out: Candle[] = [];
    for (let j = this.finerPos; j < f.candles.length && f.candles[j]!.t < to; j++) out.push(f.candles[j]!);
    // Use finer data only when it covers the whole bar; otherwise keep the conservative rule.
    return out.length === Math.round(this.input.tfMs / f.tfMs) ? out : undefined;
  }
  private evaluate(p: Pending, i: number, atr: number): { signal: Signal | null; conditions: Condition[] } {
    const cfg = this.input.cfg, k = this.candles[i]!, long = p.dir === 'long';
    const want: Trend = long ? 'bull' : 'bear';
    const conds: Condition[] = [];
    const add = (name: string, met: boolean, mandatory: boolean, detail: string) => conds.push({ name, met, mandatory, detail });
    add('Trigger', true, true, p.label);
    const bias = this.htfBias, aligned = bias === want;
    const reversal = cfg.allowSweepReversal && p.swept;
    if (cfg.requireHtfBias) add('Bias or reversal', aligned || reversal, true, `${this.htf ? 'Higher-timeframe' : 'Chart'} bias is ${bias}${!aligned && reversal ? '; sweep reversal allowed' : ''}`);
    const mid = this.mtf ? this.mtf.s.direction : this.structure.direction;
    if (cfg.requireMidAgreement) add('Structure agreement', mid === want, true, `Structure bias is ${mid}`);
    // Displacement must occur on this candle, so the signal timestamp is the confirmation candle.
    add('Displacement', this.disp[i] === p.dir, true, `Body >= ${cfg.dispBodyAtr} ATR and >= ${cfg.dispBodyFrac * 100}% of range, closing ${long ? 'up' : 'down'}`);

    const fvg = [...this.zones].reverse().find(z => z.kind === 'fvg' && z.dir === p.dir && z.createdAt >= p.i && z.invalidatedAt === undefined);
    // Retrace entry: retraceFrac back from the close toward the open of the displacement candle.
    const market = cfg.entryMode === 'market';
    const entry = market ? k.c : k.c - (k.c - k.o) * cfg.retraceFrac;
    const stop = structuralStop(p.dir, long ? Math.min(p.extreme, k.l) : Math.max(p.extreme, k.h), atr, cfg.stopBufferAtr);
    const dist = long ? entry - stop : stop - entry;
    add('Valid structural stop', stop > 0 && dist >= cfg.minStopAtr * atr && dist <= cfg.maxStopAtr * atr, true, `Stop distance ${(dist / atr).toFixed(2)} ATR (allowed ${cfg.minStopAtr}-${cfg.maxStopAtr})`);
    const targets = dist > 0 ? buildTargets(cfg, p.dir, entry, stop, { pools: this.liquidity.pools, swings: this.structure.swings, zones: this.zones }) : null;
    const best = targets ? Math.max(...targets.map(t => t.r)) : 0;
    add('Reward to risk', best >= cfg.minRR - 1e-9, true, targets ? `Best target ${best.toFixed(2)}R (minimum ${cfg.minRR}R)` : 'No qualifying target');

    add('HTF bias aligned', !!this.htf && aligned, false, this.htf ? bias : 'No higher timeframe selected');
    add('Structure timeframe aligned', mid === want, false, mid);
    add('Liquidity sweep', this.pending.some(x => x.dir === p.dir && x.swept), false, 'Opposing liquidity taken and rejected');
    add('Fair value gap', !!fvg, false, fvg ? `${fvg.bottom} - ${fvg.top}` : 'None in window');
    const ob = this.zones.find(z => z.kind === 'ob' && z.dir === p.dir && z.invalidatedAt === undefined && Math.abs((long ? z.top : z.bottom) - entry) <= atr);
    add('Order block nearby', !!ob, false, ob ? `${ob.bottom} - ${ob.top}` : 'None within 1 ATR');
    const vols = this.candles.slice(Math.max(0, i - 20), i).map(x => x.v);
    const avg = vols.reduce((a, b) => a + b, 0) / (vols.length || 1);
    add('Volume above average', avg > 0 && k.v > avg, false, avg > 0 ? `${(k.v / avg).toFixed(2)}x 20-candle average` : 'No volume data');
    const pts = score(conds);
    if (cfg.minScore > 0) add('Minimum score', pts >= cfg.minScore, true, `${pts} (minimum ${cfg.minScore})`);

    if (conds.some(c => c.mandatory && !c.met) || !targets) return { signal: null, conditions: conds };
    const signal: Signal = Object.freeze({
      id: `${p.dir}-${k.t}`, dir: p.dir, i, t: k.t, entryType: market ? 'market' as const : 'limit' as const, entry, stop,
      targets: Object.freeze(targets.map(t => Object.freeze(t))), score: pts, conditions: Object.freeze(conds), trigger: p.label,
      invalidation: market
        ? `Cancelled if the next candle opens beyond the stop or first target. Exit if price trades ${long ? 'at or below' : 'at or above'} the stop.`
        : `Cancelled if the first target trades first, or after ${cfg.entryExpiry} candles unfilled. Exit if price trades ${long ? 'at or below' : 'at or above'} the stop.`,
    });
    return { signal, conditions: conds };
  }
  /** Setups still waiting for confirmation, for display. */
  setups(): Setup[] {
    if (this.active) return [];
    return this.pending.map(p => {
      const i = this.candles.length - 1;
      const r = this.evaluate(p, i, this.atr.value);
      const biasOk = r.conditions.find(c => c.name === 'Bias or reversal')?.met ?? true;
      return { dir: p.dir, status: biasOk ? 'awaiting' as const : 'forming' as const, trigger: p.label, startedAt: this.candles[p.i]!.t, conditions: r.conditions };
    });
  }
}
export function runEngine(candles: Candle[], input: EngineInput): Engine {
  const e = new Engine(input); for (const k of candles) e.push(k); return e;
}
