import type { Candle, Dir, StructureEvent, Zone } from './types';
/**
 * Order block / demand-supply zone: valid only when a structure break is accompanied by a displacement
 * candle between the broken swing and the break. The zone is the full range of the last opposite-colour
 * candle before that displacement. It describes price behaviour, not institutional activity.
 */
export function orderBlock(c: Candle[], ev: StructureEvent, isDisp: (i: number, d: Dir) => boolean): Zone | null {
  let d = -1;
  for (let j = ev.i; j > Math.max(ev.swingI, ev.i - 20); j--) if (isDisp(j, ev.dir)) { d = j; break; }
  if (d < 0) return null;
  for (let j = d - 1; j >= Math.max(0, d - 10); j--) {
    const k = c[j]!;
    if (ev.dir === 'long' ? k.c < k.o : k.c > k.o)
      return { id: `ob-${ev.dir}-${j}`, kind: 'ob', dir: ev.dir, top: k.h, bottom: k.l, i: j, t: k.t, createdAt: ev.i };
  }
  return null;
}
