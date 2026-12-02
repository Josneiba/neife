import type { Candle } from './types';
export const TF_MS: Record<string, number> = { '1m': 6e4, '5m': 3e5, '15m': 9e5, '30m': 18e5, '1h': 36e5, '4h': 144e5, '6h': 216e5, '1d': 864e5, '1w': 6048e5 };
/** Weekly buckets start Monday 00:00 UTC (the Unix epoch was a Thursday). */
export function bucketStart(t: number, tfMs: number): number {
  const off = tfMs === 6048e5 ? 4 * 864e5 : 0;
  return Math.floor((t - off) / tfMs) * tfMs + off;
}
export function isValidCandle(k: Candle): boolean {
  return [k.t, k.o, k.h, k.l, k.c, k.v].every(Number.isFinite) && k.l > 0 && k.v >= 0 &&
    k.h >= Math.max(k.o, k.c) && k.l <= Math.min(k.o, k.c);
}
export interface Quality { candles: Candle[]; invalid: number; duplicates: number; gaps: number; missingBars: number }
/**
 * «continuo»: el mercado opera sin pausa (cripto), así que cualquier vela que falte es un hueco.
 * «bursatil»: acciones, ETF, divisas, índices y materias primas cierran de noche y los fines de semana; esas
 * pausas NO son huecos. Con velas diarias solo cuentan los días hábiles (lunes a viernes) que no llegaron; con
 * velas intradía solo los saltos dentro de una misma sesión (menos de 6 horas).
 */
export type Calendario = 'continuo' | 'bursatil';
const DAY = 864e5;
function weekdaysBetween(a: number, b: number): number {
  let n = 0;
  for (let t = Math.floor(a / DAY) * DAY + DAY; t < Math.floor(b / DAY) * DAY && n < 400; t += DAY) { const d = new Date(t).getUTCDay(); if (d !== 0 && d !== 6) n++; }
  return n;
}
/** Sorts, de-duplicates (last wins) and drops malformed rows. Gaps are reported, never filled. */
export function cleanCandles(input: Candle[], tfMs?: number, calendario: Calendario = 'continuo'): Quality {
  const map = new Map<number, Candle>(); let invalid = 0, duplicates = 0;
  for (const k of input) { if (!isValidCandle(k)) { invalid++; continue; } if (map.has(k.t)) duplicates++; map.set(k.t, k); }
  const candles = [...map.values()].sort((a, b) => a.t - b.t);
  let gaps = 0, missingBars = 0;
  if (tfMs) for (let i = 1; i < candles.length; i++) {
    const dt = candles[i]!.t - candles[i - 1]!.t;
    let n = Math.round(dt / tfMs) - 1;
    if (calendario === 'bursatil') n = tfMs >= DAY ? weekdaysBetween(candles[i - 1]!.t, candles[i]!.t) : dt < 6 * 36e5 ? n : 0;
    if (n > 0) { gaps++; missingBars += n; }
  }
  return { candles, invalid, duplicates, gaps, missingBars };
}
export const closedOnly = (c: Candle[], tfMs: number, now: number) => c.filter(k => k.t + tfMs <= now);
/** Builds higher-timeframe candles. A bucket is emitted only once its end time has passed `asOf`. */
export function aggregate(c: Candle[], tfMs: number, asOf: number): Candle[] {
  const out: Candle[] = [];
  for (const k of c) {
    const t = bucketStart(k.t, tfMs); const last = out[out.length - 1];
    if (last && last.t === t) { last.h = Math.max(last.h, k.h); last.l = Math.min(last.l, k.l); last.c = k.c; last.v += k.v; }
    else out.push({ ...k, t });
  }
  return out.filter(k => k.t + tfMs <= asOf);
}
/** Median spacing between candles, used when a file does not declare its interval. */
export function inferTf(c: Candle[]): number {
  const d: number[] = [];
  for (let i = 1; i < c.length; i++) d.push(c[i]!.t - c[i - 1]!.t);
  d.sort((a, b) => a - b);
  return d[Math.floor(d.length / 2)] ?? 0;
}
