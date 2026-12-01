import type { Candle, Exit, Signal, SignalState, Trade } from './types';
import type { Config } from './config';
import { tighten } from './stops';
export const newTrade = (signal: Signal): Trade => ({ signal, state: 'confirmed', stop: signal.stop, remaining: 1, exits: [], nextTarget: 0, history: [{ t: signal.t, state: 'confirmed', note: 'Confirmed at candle close' }] });
export const isOpen = (t: Trade) => t.state === 'confirmed' || t.state === 'triggered' || (t.state === 'target' && t.remaining > 0);
function set(tr: Trade, state: SignalState, t: number, note: string) { tr.state = state; tr.note = note; tr.history.push({ t, state, note }); }
function close(tr: Trade, state: SignalState, i: number, t: number, note: string) { tr.closedI = i; tr.closedT = t; set(tr, state, t, note); }
/**
 * Advances a trade by one candle that is later than the signal candle.
 * Conservative rules: stop is evaluated before targets; a gap through the stop fills at the open;
 * on a limit-entry candle no target is credited (intrabar order unknown) unless finer candles are supplied.
 * Stop changes (break-even, trailing) take effect from the NEXT candle.
 */
export function stepTrade(tr: Trade, k: Candle, i: number, cfg: Config, ctx: { atr: number; swingLow?: number; swingHigh?: number }, finer?: Candle[]): void {
  if (!isOpen(tr)) return;
  const s = tr.signal, long = s.dir === 'long';
  if (finer && finer.length) {
    // Replay the bar with lower-timeframe candles, then apply end-of-bar stop management once.
    for (const f of finer) fillAndExit(tr, f, i, cfg);
  } else fillAndExit(tr, k, i, cfg);
  if (tr.fillI === undefined) {
    if (isOpen(tr) && i - s.i >= cfg.entryExpiry) close(tr, 'expired', i, k.t, `Entry not reached within ${cfg.entryExpiry} candles`);
    return;
  }
  if (!isOpen(tr)) return;
  if (cfg.breakevenAfter > 0 && tr.nextTarget >= cfg.breakevenAfter) tr.stop = tighten(s.dir, tr.stop, tr.fillPrice!);
  if (cfg.trail === 'atr' && Number.isFinite(ctx.atr)) tr.stop = tighten(s.dir, tr.stop, long ? k.c - cfg.trailAtr * ctx.atr : k.c + cfg.trailAtr * ctx.atr);
  if (cfg.trail === 'swing') { const w = long ? ctx.swingLow : ctx.swingHigh; if (w !== undefined && (long ? w < k.c : w > k.c)) tr.stop = tighten(s.dir, tr.stop, w); }
}
function fillAndExit(tr: Trade, k: Candle, i: number, cfg: Config): void {
  if (!isOpen(tr)) return;
  const s = tr.signal, long = s.dir === 'long'; let limitBar = false;
  if (tr.fillI === undefined) {
    if (s.entryType === 'market') {
      if (long ? k.o <= s.stop : k.o >= s.stop) return close(tr, 'invalidated', i, k.t, 'Opened beyond the stop before entry');
      if (long ? k.o >= s.targets[0]!.price : k.o <= s.targets[0]!.price) return close(tr, 'invalidated', i, k.t, 'Opened beyond the first target before entry');
      tr.fillPrice = k.o;
    } else {
      const reached = long ? k.l <= s.entry : k.h >= s.entry;
      if (!reached) {
        if (long ? k.h >= s.targets[0]!.price : k.l <= s.targets[0]!.price) close(tr, 'expired', i, k.t, 'First target reached before entry filled');
        return;
      }
      if (long ? k.o <= s.stop : k.o >= s.stop) return close(tr, 'invalidated', i, k.t, 'Gapped beyond the stop before entry');
      tr.fillPrice = long ? Math.min(k.o, s.entry) : Math.max(k.o, s.entry);
      limitBar = long ? k.o > s.entry : k.o < s.entry;
    }
    tr.fillI = i; tr.fillT = k.t; set(tr, 'triggered', k.t, `Entry filled at ${tr.fillPrice}`);
  }
  const hitStop = long ? k.l <= tr.stop : k.h >= tr.stop;
  if (hitStop) {
    const gap = !limitBar && (long ? k.o < tr.stop : k.o > tr.stop);
    const reason: Exit['reason'] = tr.stop === s.stop ? 'stop' : tr.stop === tr.fillPrice ? 'breakeven' : 'trail';
    tr.exits.push({ i, t: k.t, price: gap ? k.o : tr.stop, fraction: tr.remaining, reason }); tr.remaining = 0;
    return close(tr, reason === 'stop' ? 'stopped' : 'closed', i, k.t, reason === 'stop' ? 'Stop loss reached' : `Remaining position exited at ${reason} stop`);
  }
  if (limitBar) return;
  while (tr.remaining > 0 && tr.nextTarget < s.targets.length) {
    const tg = s.targets[tr.nextTarget]!;
    if (!(long ? k.h >= tg.price : k.l <= tg.price)) break;
    const last = tr.nextTarget === s.targets.length - 1;
    const fraction = last ? tr.remaining : Math.min(tg.fraction, tr.remaining);
    tr.exits.push({ i, t: k.t, price: tg.price, fraction, reason: 'target' });
    tr.remaining = last ? 0 : Number((tr.remaining - fraction).toFixed(10)); tr.nextTarget++;
    if (tr.remaining <= 0) close(tr, 'target', i, k.t, 'Final target reached');
    else set(tr, 'target', k.t, `Target ${tr.nextTarget} reached`);
  }
}
