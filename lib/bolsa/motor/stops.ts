import type { Dir } from './types';
/** Structural stop: the invalidation extreme plus a buffer of bufferAtr*ATR on the losing side. */
export function structuralStop(dir: Dir, extreme: number, atr: number, bufferAtr: number): number {
  return dir === 'long' ? extreme - bufferAtr * atr : extreme + bufferAtr * atr;
}
/** Stops may only move toward profit. */
export function tighten(dir: Dir, current: number, proposed: number): number {
  return dir === 'long' ? Math.max(current, proposed) : Math.min(current, proposed);
}
