import type { Candle } from './types';
export const trueRange = (k: Candle, prev?: Candle) => prev ? Math.max(k.h - k.l, Math.abs(k.h - prev.c), Math.abs(k.l - prev.c)) : k.h - k.l;
/** Wilder ATR. Value is NaN until `period` candles exist. */
export class Atr {
  value = NaN; private sum = 0; private n = 0; private prev?: Candle;
  constructor(readonly period: number) {}
  push(k: Candle): number {
    const tr = trueRange(k, this.prev); this.prev = k; this.n++;
    if (this.n < this.period) this.sum += tr;
    else if (this.n === this.period) this.value = (this.sum + tr) / this.period;
    else this.value = (this.value * (this.period - 1) + tr) / this.period;
    return this.value;
  }
}
