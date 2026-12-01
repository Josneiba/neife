import type { Candle, Dir, Zone } from './types';
/** Bullish: Low[i] > High[i-2] → [High[i-2], Low[i]]. Bearish: High[i] < Low[i-2] → [High[i], Low[i-2]]. */
export function detectFvg(c: Candle[], i: number, minSize: number, displacement: Dir | null, requireDisp: boolean): Zone | null {
  if (i < 2) return null;
  const a = c[i - 2]!, k = c[i]!;
  let dir: Dir, bottom: number, top: number;
  if (k.l > a.h) { dir = 'long'; bottom = a.h; top = k.l; }
  else if (k.h < a.l) { dir = 'short'; bottom = k.h; top = a.l; }
  else return null;
  if (top - bottom < minSize) return null;
  if (requireDisp && displacement !== dir) return null;
  return { id: `fvg-${i}`, kind: 'fvg', dir, top, bottom, i: i - 1, t: c[i - 1]!.t, createdAt: i };
}
/** Mitigated: price trades back into the zone. Invalidated: candle closes beyond the far boundary. */
export function updateZone(z: Zone, k: Candle, i: number): void {
  if (i <= z.createdAt || z.invalidatedAt !== undefined) return;
  const touched = z.dir === 'long' ? k.l <= z.top : k.h >= z.bottom;
  if (touched && z.mitigatedAt === undefined) z.mitigatedAt = i;
  if (z.dir === 'long' ? k.c < z.bottom : k.c > z.top) z.invalidatedAt = i;
}
