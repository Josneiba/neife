import type { Candle, Dir, StructureEvent, Swing, Trend } from './types';
import { pivotsConfirmedAt } from './swings';
/**
 * Streaming market structure. A break compares the candle with the latest confirmed, unbroken swing:
 * close mode: close beyond level; wick mode: high/low beyond level.
 * With the trend (or from range): BOS. Against the trend: CHoCH, or MSS if the breaking candle is a displacement.
 */
export class Structure {
  swings: Swing[] = []; events: StructureEvent[] = []; direction: Trend = 'range';
  lastHigh?: Swing; lastLow?: Swing; private brokenHigh = -1; private brokenLow = -1;
  constructor(readonly L: number, readonly R: number, readonly breakMode: 'close' | 'wick') {}
  push(c: Candle[], i: number, displacement: Dir | null = null): { events: StructureEvent[]; swings: Swing[] } {
    const k = c[i]!; const events: StructureEvent[] = [];
    // Breaks are tested against swings confirmed on earlier candles.
    const up = this.lastHigh && this.lastHigh.i !== this.brokenHigh && (this.breakMode === 'close' ? k.c : k.h) > this.lastHigh.price;
    const dn = this.lastLow && this.lastLow.i !== this.brokenLow && (this.breakMode === 'close' ? k.c : k.l) < this.lastLow.price;
    let take: Dir | null = up ? 'long' : dn ? 'short' : null;
    if (up && dn) take = k.c >= k.o ? 'long' : 'short'; // wick mode only: outside bar resolves by body direction
    if (take) {
      const sw = take === 'long' ? this.lastHigh! : this.lastLow!;
      const against = (take === 'long' && this.direction === 'bear') || (take === 'short' && this.direction === 'bull');
      const type = !against ? 'BOS' : displacement === take ? 'MSS' : 'CHoCH';
      events.push({ type, dir: take, i, t: k.t, level: sw.price, swingI: sw.i });
      if (take === 'long') this.brokenHigh = sw.i; else this.brokenLow = sw.i;
      this.direction = take === 'long' ? 'bull' : 'bear';
    }
    const swings = pivotsConfirmedAt(c, i, this.L, this.R);
    for (const s of swings) {
      const prev = s.kind === 'high' ? this.lastHigh : this.lastLow;
      if (prev) s.label = s.price === prev.price ? 'EQ' : s.kind === 'high' ? (s.price > prev.price ? 'HH' : 'LH') : (s.price > prev.price ? 'HL' : 'LL');
      if (s.kind === 'high') this.lastHigh = s; else this.lastLow = s;
      this.swings.push(s);
    }
    this.events.push(...events);
    return { events, swings };
  }
  /** Swing sequence: HH+HL = bull, LH+LL = bear, anything else = range. */
  get sequence(): Trend {
    const h = this.lastHigh?.label, l = this.lastLow?.label;
    return h === 'HH' && l === 'HL' ? 'bull' : h === 'LH' && l === 'LL' ? 'bear' : 'range';
  }
}
