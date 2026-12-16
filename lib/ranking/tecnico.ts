import type { Candle } from "@/lib/bolsa/motor/types";
import { rsi, sma } from "@/lib/bolsa/indicadores";
import { betaDe, desvio, maxDrawdown, retornosLog, retornosSimples, sharpeDe, sortinoDe, varCvar, volEwma } from "./matematica";
import type { FilaEntrenamiento, Tecnico } from "./tipos";

const DIA = 864e5;
export const mesDe = (t: number): number => { const d = new Date(t); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };

/** Índice de la última vela con t ≤ `t`; -1 si todas son posteriores. */
function indiceEn(v: Candle[], t: number): number {
  let lo = 0, hi = v.length - 1, r = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (v[m]!.t <= t) { r = m; lo = m + 1; } else hi = m - 1; }
  return r;
}

/** Velas por año: ~252 en bolsa, ~365 en cripto. Sirve para anualizar sin suponer el calendario. */
export function periodosPorAnio(v: Candle[]): number {
  if (v.length < 30) return 252;
  const ult = v[v.length - 1]!.t;
  const n = v.length - indiceEn(v, ult - 365 * DIA) - 1;
  return Math.min(370, Math.max(200, n));
}

/** Variables de precio en la vela `i`, o null si falta historia. Es la MISMA función para hoy y para cada mes del pasado. */
export function variablesEn(v: Candle[], i: number, prefijoCierres: { suma: number[]; cuad: number[] }, ppy: number): number[] | null {
  const p = v[i]!.c;
  const a365 = indiceEn(v, v[i]!.t - 365 * DIA), a30 = indiceEn(v, v[i]!.t - 30 * DIA), a91 = indiceEn(v, v[i]!.t - 91 * DIA);
  if (a365 < 0 || a30 < 0 || a91 < 0 || i < 200 || i < 64) return null;
  if (v[i]!.t - v[0]!.t < 360 * DIA) return null;
  const mom12_1 = v[a30]!.c / v[a365]!.c - 1;
  const mom3 = p / v[a91]!.c - 1;
  // Volatilidad de las últimas 63 velas con sumas acumuladas de retornos logarítmicos.
  const n = 63, s = prefijoCierres.suma, q = prefijoCierres.cuad;
  const sum = s[i]! - s[i - n]!, sq = q[i]! - q[i - n]!;
  const varianza = (sq - (sum * sum) / n) / (n - 1);
  const vol = Math.sqrt(Math.max(varianza, 0) * ppy);
  let max52 = 0;
  for (let k = Math.max(a365, 0); k <= i; k++) if (v[k]!.c > max52) max52 = v[k]!.c;
  const caida = max52 > 0 ? 1 - p / max52 : 0;
  const med200 = (s200(v, i));
  if (!(med200 > 0)) return null;
  return [mom12_1, mom3, vol, caida, p / med200 - 1];
}
const s200 = (v: Candle[], i: number): number => { let a = 0; for (let k = i - 199; k <= i; k++) a += v[k]!.c; return a / 200; };

function prefijos(v: Candle[]): { suma: number[]; cuad: number[] } {
  const suma = [0], cuad = [0];
  for (let i = 1; i < v.length; i++) {
    const r = v[i - 1]!.c > 0 && v[i]!.c > 0 ? Math.log(v[i]!.c / v[i - 1]!.c) : 0;
    suma.push(suma[i - 1]! + r);
    cuad.push(cuad[i - 1]! + r * r);
  }
  return { suma, cuad };
}

/** Retornos simples diarios alineados por fecha entre el activo y la referencia (para beta). */
function retornosComunes(a: Candle[], b: Candle[]): { ra: number[]; rb: number[] } {
  const mb = new Map<number, number>();
  for (const k of b) mb.set(Math.floor(k.t / DIA), k.c);
  const ca: number[] = [], cb: number[] = [];
  for (const k of a) { const x = mb.get(Math.floor(k.t / DIA)); if (x !== undefined) { ca.push(k.c); cb.push(x); } }
  return { ra: retornosSimples(ca), rb: retornosSimples(cb) };
}

export function calcularTecnico(v: Candle[], ref: Candle[], rfAnual: number): Tecnico {
  const n = v.length;
  const c = v.map((k) => k.c);
  const ult = v[n - 1]!;
  const p = ult.c;
  const ppy = periodosPorAnio(v);
  const en = (dias: number): number | null => { const k = indiceEn(v, ult.t - dias * DIA); return k >= 0 && ult.t - v[0]!.t >= dias * DIA - 5 * DIA ? v[k]!.c : null; };
  const p365 = en(365), p30 = en(30), p182 = en(182), p91 = en(91);
  const mom12_1 = p365 && p30 ? p30 / p365 - 1 : null;
  const mom6 = p182 ? p / p182 - 1 : null;
  const mom3 = p91 ? p / p91 - 1 : null;
  const s50 = sma(c, 50)[n - 1] ?? null, s200v = sma(c, 200)[n - 1] ?? null;
  const rl = retornosLog(c);
  const r = retornosSimples(c);
  const ultAnio = r.slice(-ppy);
  const volAnual = ultAnio.length >= 60 ? desvio(retornosLog(c.slice(-(ppy + 1)))) * Math.sqrt(ppy) : null;
  const ew = volEwma(rl.slice(-ppy * 2), 0.94, ppy);
  const dd3 = maxDrawdown(c.slice(-(ppy * 3 + 1)));
  const k365 = Math.max(indiceEn(v, ult.t - 365 * DIA), 0);
  const max52 = Math.max(...v.slice(k365).map((k) => k.h));
  const refAl = ref.length ? retornosComunes(v.slice(-ppy * 2), ref) : null;
  const beta = refAl ? betaDe(refAl.ra, refAl.rb) : null;
  const rm6 = (() => { if (!ref.length) return null; const u = ref[ref.length - 1]!; const k = indiceEn(ref, u.t - 182 * DIA); return k >= 0 ? u.c / ref[k]!.c - 1 : null; })();
  const vc = varCvar(r.slice(-ppy * 3), 0.95);
  const rsiV = rsi(c, 14)[n - 1] ?? null;
  const tendencia: Tecnico["tendencia"] = s50 !== null && s200v !== null
    ? (p > s50 && s50 > s200v ? "alcista" : p < s50 && s50 < s200v ? "bajista" : "lateral")
    : s50 !== null ? (p > s50 ? "alcista" : "bajista") : "lateral";
  const pref = prefijos(v);
  const xLog = n > 270 ? variablesEn(v, n - 1, pref, ppy) : null;
  return {
    mom12_1, mom6, mom3,
    dist200: s200v ? p / s200v - 1 : null,
    dist50: s50 ? p / s50 - 1 : null,
    rs6: mom6 !== null && rm6 !== null ? mom6 - rm6 : null,
    vol: volAnual,
    volEwma: Number.isFinite(ew) ? ew : null,
    maxDD3: n > 120 ? dd3 : null,
    caidaMax52: max52 > 0 ? 1 - p / max52 : null,
    beta,
    var95: vc?.var ?? null,
    cvar95: vc?.cvar ?? null,
    sharpe1: sharpeDe(ultAnio, rfAnual, ppy),
    sortino1: sortinoDe(ultAnio, rfAnual, ppy),
    rsi: rsiV,
    tendencia,
    xLog,
  };
}

/**
 * Filas de entrenamiento: al cierre de cada mes, las variables de precio y lo que ocurrió en los 12 meses siguientes
 * (frente al S&P 500). Solo se usan meses con 12 meses de futuro ya conocido, así no se «mira el futuro» (look-ahead).
 */
export function filasEntrenamiento(v: Candle[], ref: Candle[]): FilaEntrenamiento[] {
  if (v.length < 300 || ref.length < 300) return [];
  const ppy = periodosPorAnio(v);
  const pref = prefijos(v);
  const ultT = v[v.length - 1]!.t;
  const finMes = new Map<number, number>();
  v.forEach((k, i) => finMes.set(mesDe(k.t), i));
  const filas: FilaEntrenamiento[] = [];
  for (const [mes, i] of [...finMes.entries()].sort((a, b) => a[0] - b[0])) {
    const t = v[i]!.t;
    if (t + 365 * DIA > ultT) break;
    const x = variablesEn(v, i, pref, ppy);
    if (!x || !x.every(Number.isFinite)) continue;
    const j = indiceEn(v, t + 365 * DIA), ri = indiceEn(ref, t), rj = indiceEn(ref, t + 365 * DIA);
    if (j < 0 || ri < 0 || rj < 0 || ref[ri]!.t < t - 7 * DIA || ref[rj]!.t < t + 358 * DIA) continue;
    const fwd = v[j]!.c / v[i]!.c - 1, fwdBench = ref[rj]!.c / ref[ri]!.c - 1;
    if (!Number.isFinite(fwd) || !Number.isFinite(fwdBench)) continue;
    filas.push({ mes, x: x as FilaEntrenamiento["x"], fwd: Math.round(fwd * 1e4) / 1e4, fwdBench: Math.round(fwdBench * 1e4) / 1e4 });
  }
  return filas.map((f) => ({ ...f, x: f.x.map((z) => Math.round(z * 1e4) / 1e4) as FilaEntrenamiento["x"] }));
}

/** Retornos mensuales de los últimos `meses` meses completos (cierre de mes a cierre de mes). */
export function retornosMensuales(v: Candle[], meses = 60): { mes0: number; r: number[] } | null {
  const finMes = new Map<number, number>();
  v.forEach((k) => finMes.set(mesDe(k.t), k.c));
  const actual = mesDe(v[v.length - 1]!.t);
  const claves = [...finMes.keys()].filter((m) => m < actual).sort((a, b) => a - b).slice(-(meses + 1));
  if (claves.length < 25) return null;
  const r: number[] = [];
  for (let i = 1; i < claves.length; i++) {
    if (claves[i]! - claves[i - 1]! !== 1) return null; // hueco de meses: no se usa
    r.push(Math.round((finMes.get(claves[i]!)! / finMes.get(claves[i - 1]!)! - 1) * 1e5) / 1e5);
  }
  return { mes0: claves[1]!, r };
}

