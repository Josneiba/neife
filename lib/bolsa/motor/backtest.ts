import type { Candle, Dir, Trade } from './types';
import { runEngine, type EngineInput } from './engine';
import { isOpen } from './trade';
import { positionSize, type Instrument } from './risk';

export interface BtOptions {
  equity: number; riskPct: number; instrument: Instrument;
  slippageBps: number;         // applied against you on market entries and stop exits
  from?: number; to?: number;  // only signals whose candle time is inside [from, to) are counted
}
export interface BtTrade { dir: Dir; signalT: number; entryT: number; exitT: number; entry: number; exit: number; qty: number; gross: number; fees: number; slippage: number; net: number; r: number; reason: string; score: number }
export interface Stats {
  trades: number; wins: number; losses: number; winRate: number; net: number; gross: number; fees: number; slippage: number;
  profitFactor: number | null; expectancy: number; expectancyR: number; avgWin: number; avgLoss: number; avgR: number;
  maxDrawdown: number; maxDrawdownPct: number; endEquity: number;
}
export interface BtResult { trades: BtTrade[]; all: Stats; long: Stats; short: Stats; equity: Array<{ t: number; v: number }>; unfilled: number; openAtEnd: number; skipped: number }

export function stats(trades: BtTrade[], start: number, curve?: number[]): Stats {
  const sum = (f: (t: BtTrade) => number, a = trades) => a.reduce((s, t) => s + f(t), 0);
  const w = trades.filter(t => t.net > 0), l = trades.filter(t => t.net < 0);
  const gp = sum(t => t.net, w), gl = -sum(t => t.net, l), net = sum(t => t.net), n = trades.length;
  let eq = start; const series = curve ?? trades.map(t => (eq += t.net));
  let peak = start, dd = 0, ddp = 0;
  for (const v of series) { peak = Math.max(peak, v); dd = Math.max(dd, peak - v); ddp = Math.max(ddp, peak > 0 ? (peak - v) / peak * 100 : 0); }
  return {
    trades: n, wins: w.length, losses: l.length, winRate: n ? w.length / n * 100 : 0, net, gross: sum(t => t.gross), fees: sum(t => t.fees), slippage: sum(t => t.slippage),
    profitFactor: gl > 0 ? gp / gl : null, expectancy: n ? net / n : 0, expectancyR: n ? sum(t => t.r) / n : 0,
    avgWin: w.length ? gp / w.length : 0, avgLoss: l.length ? -gl / l.length : 0, avgR: n ? sum(t => t.r) / n : 0,
    maxDrawdown: dd, maxDrawdownPct: ddp, endEquity: start + net,
  };
}
/** Applies sizing, fees and slippage to the engine's trades. Drawdown is marked to market at candle closes. */
export function backtest(candles: Candle[], input: EngineInput, o: BtOptions): BtResult {
  const cut = o.to === undefined ? candles : candles.filter(k => k.t < o.to!);
  const eng = runEngine(cut, input);
  const unit = o.instrument.valuePerPoint * o.instrument.fxToAccount, slip = o.slippageBps / 1e4;
  const inWin = (t: Trade) => o.from === undefined || t.signal.t >= o.from;
  const out: BtTrade[] = []; const marks: number[] = []; const curve: BtResult['equity'] = [];
  let equity = o.equity, unfilled = 0, openAtEnd = 0, skipped = 0, n = 0;
  // The engine holds one position at a time, so trades never overlap and can be replayed in order.
  const list = eng.trades.filter(inWin);
  const filled = list.filter(t => t.fillI !== undefined);
  unfilled = list.filter(t => t.fillI === undefined && !isOpen(t)).length;
  openAtEnd = list.filter(isOpen).length;
  let q = 0, sizedFor: Trade | undefined;
  for (let i = 0; i < cut.length; i++) {
    const k = cut[i]!; const t = filled[n];
    let m = equity;
    if (t && i >= t.fillI!) {
      const s = t.signal, sg = s.dir === 'long' ? 1 : -1, px0 = t.fillPrice!;
      if (sizedFor !== t) {
        sizedFor = t; const z = positionSize(equity, o.riskPct, px0, s.stop, o.instrument);
        q = z.ok ? z.qty : 0;
      }
      if (t.closedI === i) {
        if (q === 0) skipped++;
        else {
          const entrySlip = s.entryType === 'market' ? px0 * slip : 0;
          let gross = 0, fees = o.instrument.feeRate * px0 * q * unit, slipCost = entrySlip * q * unit, avg = 0;
          for (const x of t.exits) {
            const part = q * x.fraction;
            gross += sg * (x.price - px0) * part * unit; avg += x.price * x.fraction;
            fees += o.instrument.feeRate * x.price * part * unit;
            if (x.reason !== 'target') slipCost += x.price * slip * part * unit; // targets are limit orders
          }
          const net = gross - fees - slipCost; equity += net;
          const planned = Math.abs(px0 - s.stop) * q * unit;
          out.push({ dir: s.dir, signalT: s.t, entryT: t.fillT!, exitT: t.closedT!, entry: px0, exit: avg, qty: q, gross, fees, slippage: slipCost, net, r: net / planned, reason: t.note ?? '', score: s.score });
        }
        m = equity; n++;
      } else if (q > 0) {
        let left = 1;
        for (const x of t.exits) if (x.i <= i) { m += sg * (x.price - px0) * q * x.fraction * unit; left -= x.fraction; }
        m += sg * (k.c - px0) * q * left * unit - o.instrument.feeRate * px0 * q * unit;
      }
    }
    if (o.from === undefined || k.t >= o.from) { marks.push(m); curve.push({ t: k.t, v: m }); }
  }
  return { trades: out, all: stats(out, o.equity, marks), long: stats(out.filter(t => t.dir === 'long'), o.equity), short: stats(out.filter(t => t.dir === 'short'), o.equity), equity: curve, unfilled, openAtEnd, skipped };
}
/** In-sample / out-of-sample split. The engine warms up on earlier data in the test run. */
export function outOfSample(c: Candle[], input: EngineInput, o: BtOptions, trainFrac = 0.7) {
  const split = c[Math.floor(c.length * trainFrac)]!.t;
  return { split, inSample: backtest(c, input, { ...o, to: split }), outSample: backtest(c, input, { ...o, from: split }) };
}
export const WF_GRID = [
  { pivotLeft: 2, pivotRight: 2, dispBodyAtr: 0.6 }, { pivotLeft: 2, pivotRight: 2, dispBodyAtr: 1 },
  { pivotLeft: 3, pivotRight: 3, dispBodyAtr: 0.8 }, { pivotLeft: 5, pivotRight: 5, dispBodyAtr: 0.6 },
  { pivotLeft: 5, pivotRight: 5, dispBodyAtr: 1 },
];
/** Rolling walk-forward: pick the best grid entry (expectancy in R) on each training window, test it on the next unseen window. */
export function walkForward(c: Candle[], input: EngineInput, o: BtOptions, folds = 4) {
  const seg = Math.floor(c.length / (folds + 2)); const out: Array<{ trainFrom: number; testFrom: number; testTo: number; params: typeof WF_GRID[number] | null; train: Stats | null; test: Stats | null }> = [];
  if (seg < 50) return out;
  for (let f = 0; f < folds; f++) {
    const a = f * seg, b = a + 2 * seg, end = f === folds - 1 ? c.length : b + seg;
    const trainFrom = c[a]!.t, testFrom = c[b]!.t, testTo = end < c.length ? c[end]!.t : c[end - 1]!.t + 1;
    let best: { p: typeof WF_GRID[number]; s: Stats } | null = null;
    for (const p of WF_GRID) {
      const r = backtest(c, { ...input, cfg: { ...input.cfg, ...p } }, { ...o, from: trainFrom, to: testFrom }).all;
      if (r.trades >= 5 && (!best || r.expectancyR > best.s.expectancyR)) best = { p, s: r };
    }
    const test = best ? backtest(c, { ...input, cfg: { ...input.cfg, ...best.p } }, { ...o, from: testFrom, to: testTo }).all : null;
    out.push({ trainFrom, testFrom, testTo, params: best?.p ?? null, train: best?.s ?? null, test });
  }
  return out;
}
