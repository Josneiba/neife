import type { Candle, Pool, Swing, Sweep } from './types';
import { bucketStart } from './candles';
const SESSIONS = [['Asia', 0, 8], ['London', 8, 13], ['New York', 13, 21]] as const; // fixed UTC hours, no DST shift
interface Range { key: number; h: number; l: number; full: boolean }
export class Liquidity {
  pools: Pool[] = []; sweeps: Sweep[] = [];
  private periods: Record<string, Range | undefined> = {}; private firstT?: number;
  constructor(readonly equalTol: number, readonly minPen: number, readonly minWick: number, readonly tfMs: number) {}
  private add(p: Pool) { this.pools = this.pools.filter(x => x.id !== p.id); this.pools.push(p); if (this.pools.length > 80) this.pools.shift(); }
  addSwing(s: Swing, atr: number) {
    const side = s.kind === 'high' ? 'buy' : 'sell';
    const near = this.pools.find(p => p.side === side && (p.source === 'swing' || p.source === 'equal') && Math.abs(p.price - s.price) <= this.equalTol * atr);
    if (near) {
      this.pools = this.pools.filter(x => x !== near);
      const price = side === 'buy' ? Math.max(near.price, s.price) : Math.min(near.price, s.price);
      this.add({ id: `eq-${side}-${s.i}`, side, price, source: 'equal', label: side === 'buy' ? 'Equal highs' : 'Equal lows', createdAt: s.confirmedAt });
    } else this.add({ id: `sw-${side}-${s.i}`, side, price: s.price, source: 'swing', label: side === 'buy' ? 'Swing high' : 'Swing low', createdAt: s.confirmedAt });
  }
  private roll(name: string, source: Pool['source'], key: number | null, k: Candle, i: number, startsAt: number) {
    const cur = this.periods[name];
    if (cur && cur.key !== key) {
      // Only publish levels for periods observed from their first candle.
      if (cur.full) {
        this.add({ id: `${name}-h`, side: 'buy', price: cur.h, source, label: `Previous ${name} high`, createdAt: i });
        this.add({ id: `${name}-l`, side: 'sell', price: cur.l, source, label: `Previous ${name} low`, createdAt: i });
      }
      this.periods[name] = undefined;
    }
    if (key === null) return;
    const r = this.periods[name];
    if (r) { r.h = Math.max(r.h, k.h); r.l = Math.min(r.l, k.l); }
    else this.periods[name] = { key, h: k.h, l: k.l, full: k.t <= startsAt || this.firstT! < startsAt };
  }
  /** Call before testing sweeps so a new period's first candle can sweep the previous period. */
  updatePeriods(k: Candle, i: number) {
    this.firstT ??= k.t;
    const day = bucketStart(k.t, 864e5);
    if (this.tfMs < 864e5) this.roll('day', 'day', day, k, i, day);
    if (this.tfMs < 6048e5) { const w = bucketStart(k.t, 6048e5); this.roll('week', 'week', w, k, i, w); }
    if (this.tfMs <= 36e5) {
      const hr = (k.t - day) / 36e5;
      for (const [n, a, b] of SESSIONS) this.roll(`${n} session`, 'session', hr >= a && hr < b ? day : null, k, i, day + a * 36e5);
    }
  }
  /**
   * Sell-side sweep (long): low <= level - minPen*ATR, close > level, lower wick >= minWick*range.
   * Buy-side sweep (short): the inverse. A pool that is penetrated is consumed either way.
   */
  test(k: Candle, i: number, atr: number): Sweep[] {
    const found: Sweep[] = []; const range = k.h - k.l;
    this.pools = this.pools.filter(p => {
      if (p.createdAt >= i && p.source !== 'day' && p.source !== 'week' && p.source !== 'session') return true;
      const sell = p.side === 'sell';
      const beyond = sell ? p.price - k.l : k.h - p.price;
      if (beyond <= 0) return true;
      const reclaimed = sell ? k.c > p.price : k.c < p.price;
      const wick = sell ? Math.min(k.o, k.c) - k.l : k.h - Math.max(k.o, k.c);
      if (beyond >= this.minPen * atr && reclaimed && range > 0 && wick / range >= this.minWick)
        found.push({ dir: sell ? 'long' : 'short', i, t: k.t, pool: p, extreme: sell ? k.l : k.h });
      return false;
    });
    this.sweeps.push(...found);
    return found;
  }
}
