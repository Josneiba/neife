import type { Candle } from "./motor/types";
import type { MetaActivo } from "./tipos";

/**
 * Indicadores técnicos clásicos y cifras de resumen calculados SOLO con las velas ya cargadas (sin red).
 * Describen lo que pasó; no predicen. Funciones puras, con tests.
 */
export type Serie = Array<number | null>;

/** Media móvil simple. null mientras no haya `n` velas. */
export function sma(c: number[], n: number): Serie {
  const out: Serie = new Array(c.length).fill(null);
  let suma = 0;
  for (let i = 0; i < c.length; i++) {
    suma += c[i]!;
    if (i >= n) suma -= c[i - n]!;
    if (i >= n - 1) out[i] = suma / n;
  }
  return out;
}

/** Media móvil exponencial, sembrada con la media simple de las primeras `n` velas. */
export function ema(c: number[], n: number): Serie {
  const out: Serie = new Array(c.length).fill(null);
  if (c.length < n) return out;
  const k = 2 / (n + 1);
  let prev = c.slice(0, n).reduce((a, b) => a + b, 0) / n;
  out[n - 1] = prev;
  for (let i = n; i < c.length; i++) { prev = c[i]! * k + prev * (1 - k); out[i] = prev; }
  return out;
}

/** RSI de Wilder (por defecto 14). 0–100. */
export function rsi(c: number[], n = 14): Serie {
  const out: Serie = new Array(c.length).fill(null);
  if (c.length <= n) return out;
  let g = 0, p = 0;
  for (let i = 1; i <= n; i++) { const d = c[i]! - c[i - 1]!; if (d >= 0) g += d; else p -= d; }
  g /= n; p /= n;
  const val = () => (p === 0 ? (g === 0 ? 50 : 100) : 100 - 100 / (1 + g / p));
  out[n] = val();
  for (let i = n + 1; i < c.length; i++) {
    const d = c[i]! - c[i - 1]!;
    g = (g * (n - 1) + Math.max(d, 0)) / n;
    p = (p * (n - 1) + Math.max(-d, 0)) / n;
    out[i] = val();
  }
  return out;
}

export type MacdSerie = { macd: Serie; senal: Serie; hist: Serie };
/** MACD (12, 26, 9 por defecto). */
export function macd(c: number[], rapida = 12, lenta = 26, senal = 9): MacdSerie {
  const a = ema(c, rapida), b = ema(c, lenta);
  const linea: Serie = c.map((_, i) => (a[i] !== null && b[i] !== null ? a[i]! - b[i]! : null));
  const desde = linea.findIndex((x) => x !== null);
  const sen: Serie = new Array(c.length).fill(null);
  if (desde >= 0) {
    const valores = linea.slice(desde) as number[];
    const e = ema(valores, senal);
    e.forEach((v, i) => { sen[desde + i] = v; });
  }
  return { macd: linea, senal: sen, hist: linea.map((x, i) => (x !== null && sen[i] !== null ? x - sen[i]! : null)) };
}

export type BandasSerie = { medio: Serie; alto: Serie; bajo: Serie };
/** Bandas de Bollinger (20 velas, 2 desviaciones estándar). */
export function bollinger(c: number[], n = 20, k = 2): BandasSerie {
  const medio = sma(c, n);
  const alto: Serie = new Array(c.length).fill(null), bajo: Serie = new Array(c.length).fill(null);
  for (let i = n - 1; i < c.length; i++) {
    const m = medio[i]!;
    let v = 0;
    for (let j = i - n + 1; j <= i; j++) v += (c[j]! - m) ** 2;
    const sd = Math.sqrt(v / n);
    alto[i] = m + k * sd; bajo[i] = m - k * sd;
  }
  return { medio, alto, bajo };
}

const ultimo = (s: Serie): number | null => { for (let i = s.length - 1; i >= 0; i--) if (s[i] !== null) return s[i]!; return null; };

export type Retorno = { etiqueta: string; pct: number };
/**
 * Variación del cierre entre la última vela y la vela de hace X tiempo. Solo devuelve los plazos que el historial
 * cubre de verdad (si hay 3 meses de datos no inventa el de 1 año). `anual` cuenta desde el primer cierre del año.
 */
export function retornos(velas: Candle[], intradia: boolean): Retorno[] {
  if (velas.length < 2) return [];
  const fin = velas[velas.length - 1]!;
  const H = 36e5, D = 864e5;
  const plazos: Array<[string, number]> = intradia
    ? [["1 h", H], ["4 h", 4 * H], ["1 día", D], ["1 semana", 7 * D], ["1 mes", 30 * D]]
    : [["1 semana", 7 * D], ["1 mes", 30 * D], ["3 meses", 91 * D], ["6 meses", 182 * D], ["1 año", 365 * D], ["5 años", 5 * 365 * D]];
  const out: Retorno[] = [];
  const primera = velas[0]!.t;
  const buscar = (t: number): Candle | null => {
    if (t < primera - D * 3) return null;
    let lo = 0, hi = velas.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (velas[m]!.t <= t) lo = m; else hi = m - 1; }
    return velas[lo]!.t <= t ? velas[lo]! : null;
  };
  for (const [etiqueta, ms] of plazos) {
    const base = buscar(fin.t - ms);
    if (base && base.c > 0 && base.t < fin.t) out.push({ etiqueta, pct: (fin.c / base.c - 1) * 100 });
  }
  if (!intradia) {
    const anio = new Date(fin.t).getUTCFullYear();
    const ini = velas.find((v) => new Date(v.t).getUTCFullYear() === anio);
    const previa = [...velas].reverse().find((v) => new Date(v.t).getUTCFullYear() < anio);
    const ref = previa ?? ini;
    if (ref && ref.c > 0 && ref.t < fin.t && (previa || new Date(primera).getUTCMonth() === 0)) out.splice(Math.min(out.length, 3), 0, { etiqueta: "En el año", pct: (fin.c / ref.c - 1) * 100 });
  }
  return out;
}

export type Rango52 = { min: number; max: number; actual: number; posicion: number; desdeMax: number };
/** Mínimo y máximo de los últimos 365 días (o de lo que haya, mínimo 30 velas) y dónde está el precio dentro de ese rango. */
export function rango52(velas: Candle[], meta?: MetaActivo | null): Rango52 | null {
  if (velas.length < 30) return null;
  const fin = velas[velas.length - 1]!;
  const ventana = velas.filter((v) => v.t >= fin.t - 365 * 864e5);
  let min = Math.min(...ventana.map((v) => v.l)), max = Math.max(...ventana.map((v) => v.h));
  if (meta?.min52 && meta.max52 && ventana.length > 200) { min = Math.min(min, meta.min52); max = Math.max(max, meta.max52); }
  if (!(max > min)) return null;
  const actual = fin.c;
  return { min, max, actual, posicion: Math.min(1, Math.max(0, (actual - min) / (max - min))), desdeMax: (actual / max - 1) * 100 };
}

export type Cotizacion = { precio: number; cambio: number; cambioPct: number; enVivo: boolean; t: number; nota: string };
/**
 * Precio que se muestra arriba y su variación. Las velas del análisis son solo las CERRADAS; si la fuente trae una
 * cotización más nueva que la última vela cerrada (mercado abierto), se muestra esa, comparada con el último cierre.
 */
export function cotizacion(velas: Candle[], meta: MetaActivo | null, tfMs: number, ahora = Date.now()): Cotizacion | null {
  const n = velas.length;
  if (n < 2) return null;
  const u = velas[n - 1]!, a = velas[n - 2]!;
  const cierreU = u.t + tfMs;
  if (meta?.precio && meta.precioT && meta.precioT > cierreU - 1 && ahora - meta.precioT < 4 * 864e5) {
    const cambio = meta.precio - u.c;
    return { precio: meta.precio, cambio, cambioPct: u.c ? (cambio / u.c) * 100 : 0, enVivo: true, t: meta.precioT, nota: "Última cotización disponible (puede tener retraso)" };
  }
  const cambio = u.c - a.c;
  return { precio: u.c, cambio, cambioPct: a.c ? (cambio / a.c) * 100 : 0, enVivo: false, t: cierreU, nota: tfMs >= 864e5 ? "Último cierre" : "Cierre de la última vela" };
}

export type LecturaIndicadores = {
  rsi: number | null; macd: { valor: number; senal: number; hist: number; cruce: "alcista" | "bajista" | null } | null;
  bandas: { posicion: number; anchoPct: number } | null;
  medias: Array<{ n: number; valor: number; distanciaPct: number }>;
  cruceMedias: "dorado" | "muerte" | null;
  volumenRel: number | null;
};
export function leerIndicadores(velas: Candle[]): LecturaIndicadores {
  const c = velas.map((v) => v.c);
  const fin = c[c.length - 1] ?? 0;
  const r = rsi(c), m = macd(c), b = bollinger(c);
  const i = c.length - 1;
  const hist = m.hist, h = ultimo(hist), h1 = i > 0 ? hist[i - 1] ?? null : null;
  const macdOk = m.macd[i] !== null && m.senal[i] !== null && h !== null;
  const cruce = macdOk && h1 !== null ? (h1 <= 0 && h! > 0 ? "alcista" : h1 >= 0 && h! < 0 ? "bajista" : null) : null;
  const medias = [20, 50, 200].map((n) => ({ n, v: ultimo(sma(c, n)) })).filter((x): x is { n: number; v: number } => x.v !== null).map((x) => ({ n: x.n, valor: x.v, distanciaPct: (fin / x.v - 1) * 100 }));
  const s50 = sma(c, 50), s200 = sma(c, 200);
  let cruceMedias: LecturaIndicadores["cruceMedias"] = null;
  for (let j = c.length - 1; j > Math.max(0, c.length - 31); j--) {
    const a0 = s50[j - 1], b0 = s200[j - 1], a1 = s50[j], b1 = s200[j];
    if (a0 == null || b0 == null || a1 == null || b1 == null) continue;
    if (a0 <= b0 && a1 > b1) { cruceMedias = "dorado"; break; }
    if (a0 >= b0 && a1 < b1) { cruceMedias = "muerte"; break; }
  }
  const alto = ultimo(b.alto), bajo = ultimo(b.bajo), medio = ultimo(b.medio);
  const vol20 = velas.slice(-21, -1).reduce((s, v) => s + v.v, 0) / Math.max(1, Math.min(20, velas.length - 1));
  return {
    rsi: ultimo(r),
    macd: macdOk ? { valor: m.macd[i]!, senal: m.senal[i]!, hist: h!, cruce } : null,
    bandas: alto !== null && bajo !== null && medio ? { posicion: alto > bajo ? (fin - bajo) / (alto - bajo) : 0.5, anchoPct: ((alto - bajo) / medio) * 100 } : null,
    medias, cruceMedias,
    volumenRel: vol20 > 0 ? (velas[velas.length - 1]!.v || 0) / vol20 : null,
  };
}
