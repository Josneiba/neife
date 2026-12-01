import type { Candle, Dir } from './types';
/** Displacement: |C-O| >= bodyAtr*ATR and |C-O|/(H-L) >= bodyFrac. */
export function displacement(k: Candle, atr: number, bodyAtr: number, bodyFrac: number): Dir | null {
  const body = Math.abs(k.c - k.o), range = k.h - k.l;
  if (!(atr > 0) || range <= 0 || body === 0 || body < bodyAtr * atr || body / range < bodyFrac) return null;
  return k.c > k.o ? 'long' : 'short';
}
