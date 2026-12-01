import type { Dir } from './types';
export interface RR { risk: number; reward: number; ratio: number }
/** Long: risk=E-S, reward=T-E. Short: risk=S-E, reward=E-T. Null when either is not positive. */
export function riskReward(dir: Dir, entry: number, stop: number, target: number): RR | null {
  const risk = dir === 'long' ? entry - stop : stop - entry;
  const reward = dir === 'long' ? target - entry : entry - target;
  if (![entry, stop, target].every(x => Number.isFinite(x) && x > 0) || !(risk > 0) || !(reward > 0)) return null;
  return { risk, reward, ratio: reward / risk };
}
export interface Instrument {
  valuePerPoint: number;   // quote-currency P&L for a 1.0 price move on 1 unit/contract
  fxToAccount: number;     // account currency per 1 quote currency
  qtyStep: number; minQty: number;
  feeRate: number;         // fraction of notional per side
  maxLeverage: number;     // notional / equity cap
}
export interface Sizing { ok: boolean; error?: string; qty: number; riskBudget: number; lossAtStop: number; notional: number; leverage: number; capped: boolean }
const fail = (error: string): Sizing => ({ ok: false, error, qty: 0, riskBudget: 0, lossAtStop: 0, notional: 0, leverage: 0, capped: false });
/** qty = budget / (|E-S|*V*FX + fee*(E+S)*V*FX), rounded DOWN to the lot step. */
export function positionSize(equity: number, riskPct: number, entry: number, stop: number, ins: Instrument | null): Sizing {
  if (!ins) return fail('Contract specification is missing, so no executable size can be given.');
  if (![equity, riskPct, entry, stop].every(Number.isFinite) || equity <= 0 || entry <= 0 || stop <= 0) return fail('Equity and prices must be positive numbers.');
  if (riskPct <= 0 || riskPct > 100) return fail('Risk percentage must be above 0 and at most 100.');
  if (entry === stop) return fail('Entry and stop cannot be equal.');
  if (!(ins.valuePerPoint > 0) || !(ins.fxToAccount > 0) || !(ins.qtyStep > 0) || !(ins.minQty >= 0) || !(ins.feeRate >= 0) || !(ins.maxLeverage > 0))
    return fail('Value per point, currency conversion, lot step and leverage must be set.');
  const unit = ins.valuePerPoint * ins.fxToAccount;
  const budget = equity * riskPct / 100;
  const perUnit = Math.abs(entry - stop) * unit + ins.feeRate * (entry + stop) * unit;
  let qty = budget / perUnit;
  const maxQty = equity * ins.maxLeverage / (entry * unit);
  const capped = qty > maxQty; if (capped) qty = maxQty;
  const decimals = Math.min(12, (ins.qtyStep.toFixed(12).replace(/0+$/, '').split('.')[1] ?? '').length);
  qty = Number((Math.floor(qty / ins.qtyStep + 1e-9) * ins.qtyStep).toFixed(decimals));
  if (qty <= 0 || qty < ins.minQty) return fail('The risk budget is too small for the minimum order size.');
  return { ok: true, qty, riskBudget: budget, lossAtStop: qty * perUnit, notional: qty * entry * unit, leverage: qty * entry * unit / equity, capped };
}
