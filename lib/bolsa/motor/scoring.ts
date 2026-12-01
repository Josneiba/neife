import type { Condition } from './types';
export const WEIGHTS: Record<string, number> = { 'HTF bias aligned': 25, 'Structure timeframe aligned': 20, 'Liquidity sweep': 20, 'Fair value gap': 15, 'Order block nearby': 10, 'Volume above average': 10 };
/** Score = weights of the optional confluences met (0-100). It is a checklist, not a probability. */
export const score = (c: ReadonlyArray<Condition>) => c.reduce((s, x) => s + (!x.mandatory && x.met ? WEIGHTS[x.name] ?? 0 : 0), 0);
