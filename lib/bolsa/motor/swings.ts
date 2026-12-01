import type { Candle, Swing } from './types';
/**
 * Evaluates the candidate pivot at index `last - R`, using only candles up to `last`.
 * High: H[i] > H[i-j] (j=1..L) and H[i] >= H[i+j] (j=1..R). Low is the inverse.
 */
export function pivotsConfirmedAt(c: Candle[], last: number, L: number, R: number): Swing[] {
  const i = last - R; if (i - L < 0) return [];
  const p = c[i]!; let hi = true, lo = true;
  for (let j = 1; j <= L; j++) { if (!(p.h > c[i - j]!.h)) hi = false; if (!(p.l < c[i - j]!.l)) lo = false; }
  for (let j = 1; j <= R; j++) { if (!(p.h >= c[i + j]!.h)) hi = false; if (!(p.l <= c[i + j]!.l)) lo = false; }
  const out: Swing[] = [];
  if (hi) out.push({ kind: 'high', i, t: p.t, price: p.h, confirmedAt: last });
  if (lo) out.push({ kind: 'low', i, t: p.t, price: p.l, confirmedAt: last });
  return out;
}
/** Candidates that satisfy the left side and every right candle seen so far. Display only. */
export function provisionalPivots(c: Candle[], L: number, R: number): Swing[] {
  const out: Swing[] = [];
  for (let i = Math.max(L, c.length - R); i < c.length; i++) {
    const p = c[i]!; const win = c.slice(i - L, i); const right = c.slice(i + 1);
    if (win.every(k => p.h > k.h) && right.every(k => p.h >= k.h)) out.push({ kind: 'high', i, t: p.t, price: p.h, confirmedAt: -1 });
    if (win.every(k => p.l < k.l) && right.every(k => p.l <= k.l)) out.push({ kind: 'low', i, t: p.t, price: p.l, confirmedAt: -1 });
  }
  return out;
}
