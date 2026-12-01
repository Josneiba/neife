export interface Config {
  pivotLeft: number; pivotRight: number; breakMode: 'close' | 'wick'; atrPeriod: number;
  equalTolAtr: number; sweepMinPenAtr: number; sweepMinWickFrac: number;
  fvgMinAtr: number; fvgRequireDisplacement: boolean;
  dispBodyAtr: number; dispBodyFrac: number; confirmWindow: number;
  useSweepTrigger: boolean; useStructureTrigger: boolean;
  requireHtfBias: boolean; allowSweepReversal: boolean; requireMidAgreement: boolean;
  entryMode: 'market' | 'retrace'; retraceFrac: number; entryExpiry: number;
  stopBufferAtr: number; maxStopAtr: number; minStopAtr: number;
  targetMode: 'r' | 'liquidity' | 'sr' | 'zones'; rMultiples: number[]; fractions: number[]; minRR: number;
  breakevenAfter: number; trail: 'none' | 'swing' | 'atr'; trailAtr: number;
  minScore: number; allowLong: boolean; allowShort: boolean;
}
export const DEFAULT_CONFIG: Config = {
  pivotLeft: 3, pivotRight: 3, breakMode: 'close', atrPeriod: 14,
  equalTolAtr: 0.1, sweepMinPenAtr: 0.05, sweepMinWickFrac: 0.3,
  fvgMinAtr: 0.1, fvgRequireDisplacement: false,
  dispBodyAtr: 0.8, dispBodyFrac: 0.55, confirmWindow: 5,
  useSweepTrigger: true, useStructureTrigger: true,
  requireHtfBias: true, allowSweepReversal: false, requireMidAgreement: false,
  entryMode: 'retrace', retraceFrac: 0.5, entryExpiry: 12,
  stopBufferAtr: 0.15, maxStopAtr: 4, minStopAtr: 0.3,
  targetMode: 'r', rMultiples: [1, 2, 3], fractions: [0.5, 0.25, 0.25], minRR: 1.5,
  breakevenAfter: 1, trail: 'none', trailAtr: 2,
  minScore: 0, allowLong: true, allowShort: true,
};
/** Returns a list of problems; empty means the configuration is usable. */
export function validateConfig(c: Config): string[] {
  const e: string[] = [];
  const int = (k: keyof Config, min: number, max: number) => { const v = c[k] as number; if (!Number.isInteger(v) || v < min || v > max) e.push(`${k} must be a whole number from ${min} to ${max}`); };
  const num = (k: keyof Config, min: number, max: number) => { const v = c[k] as number; if (!Number.isFinite(v) || v < min || v > max) e.push(`${k} must be from ${min} to ${max}`); };
  int('pivotLeft', 1, 50); int('pivotRight', 1, 50); int('atrPeriod', 2, 200); int('confirmWindow', 1, 100); int('entryExpiry', 1, 500); int('breakevenAfter', 0, 10);
  num('equalTolAtr', 0, 2); num('sweepMinPenAtr', 0, 5); num('sweepMinWickFrac', 0, 0.95); num('fvgMinAtr', 0, 10);
  num('dispBodyAtr', 0, 10); num('dispBodyFrac', 0, 1); num('retraceFrac', 0, 1); num('stopBufferAtr', 0, 5);
  num('maxStopAtr', 0.1, 50); num('minStopAtr', 0, 20); num('minRR', 0.1, 50); num('trailAtr', 0.1, 20); num('minScore', 0, 100);
  if (c.minStopAtr >= c.maxStopAtr) e.push('minStopAtr must be below maxStopAtr');
  if (!c.rMultiples.length || c.rMultiples.some((r, i) => !(r > 0) || (i > 0 && r <= c.rMultiples[i - 1]!))) e.push('rMultiples must be positive and ascending, e.g. 1,2,3');
  if (c.fractions.length !== c.rMultiples.length || c.fractions.some(f => !(f > 0)) || Math.abs(c.fractions.reduce((a, b) => a + b, 0) - 1) > 1e-6) e.push('fractions must match the number of targets and add up to 1');
  if (Math.max(...c.rMultiples) < c.minRR) e.push('the largest R multiple must be at least minRR');
  if (!c.useSweepTrigger && !c.useStructureTrigger) e.push('enable at least one trigger');
  return e;
}
