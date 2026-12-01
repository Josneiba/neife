import type { Dir, Pool, Signal, Swing, Zone } from './types';
import type { Config } from './config';
import { riskReward } from './risk';
export interface TargetInput { pools: Pool[]; swings: Swing[]; zones: Zone[] }
/**
 * 'r': entry ± risk*R. 'liquidity' | 'sr' | 'zones': nearest opposing levels with RR >= minRR.
 * Structural modes return null when no level qualifies; R targets are never silently substituted.
 */
export function buildTargets(cfg: Config, dir: Dir, entry: number, stop: number, lv: TargetInput): Signal['targets'] | null {
  const risk = Math.abs(entry - stop); const s = dir === 'long' ? 1 : -1;
  if (cfg.targetMode === 'r') {
    const t = cfg.rMultiples.map((r, i) => ({ price: entry + s * risk * r, r, fraction: cfg.fractions[i]!, source: `${r}R` }));
    return t.every(x => x.price > 0) ? t : null;
  }
  let raw: Array<{ price: number; source: string }> = [];
  if (cfg.targetMode === 'liquidity') raw = lv.pools.filter(p => p.side === (dir === 'long' ? 'buy' : 'sell')).map(p => ({ price: p.price, source: p.label }));
  if (cfg.targetMode === 'sr') raw = lv.swings.slice(-30).map(w => ({ price: w.price, source: `Prior swing ${w.kind}` }));
  if (cfg.targetMode === 'zones') raw = lv.zones.filter(z => z.invalidatedAt === undefined && z.dir !== dir).map(z => ({ price: dir === 'long' ? z.bottom : z.top, source: dir === 'long' ? 'Supply zone' : 'Demand zone' }));
  const ok = raw.map(x => ({ ...x, r: riskReward(dir, entry, stop, x.price)?.ratio ?? 0 }))
    .filter(x => x.r >= cfg.minRR).sort((a, b) => a.r - b.r)
    .filter((x, i, a) => i === 0 || x.price !== a[i - 1]!.price).slice(0, cfg.fractions.length);
  if (!ok.length) return null;
  const f = cfg.fractions.slice(0, ok.length);
  f[f.length - 1] = 1 - f.slice(0, -1).reduce((a, b) => a + b, 0); // unused fractions go to the last target
  return ok.map((x, i) => ({ price: x.price, r: x.r, fraction: f[i]!, source: x.source }));
}
