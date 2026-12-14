import type { Candle } from "./motor/types";
import type { Horizonte, Mercado } from "./tipos";
import type { LecturaCorto, LecturaLargo } from "./lectura";
import { bollinger, leerIndicadores, rango52, retornos, rsi, sma, type Retorno } from "./indicadores";
import { atrSerie } from "./daytrading";
import type { Banda, Indicador } from "../fundamentos/tipos";

/**
 * Resumen de mercado: convierte las lecturas del motor en cinco respuestas cortas.
 *   1. ¿Hacia dónde va?            → tendencia
 *   2. ¿Dónde está el precio?       → contexto histórico y métricas de la empresa, si existen
 *   3. ¿Qué ocurrió en períodos comparables? → rangos históricos, no predicciones
 *   4. ¿Qué niveles técnicos hay cerca? → zonas de soporte y resistencia observables
 *   5. ¿Qué pasó últimamente?       → últimos movimientos
 * Funciones puras: sin red, sin hora oculta y sin datos inventados. Lo que no se puede medir queda en null.
 */

export type Sentido = "alcista" | "bajista" | "lateral";
export type Tono = "favor" | "mixto" | "cautela";

const redondeo = (x: number, d = 2) => Math.round(x * 10 ** d) / 10 ** d;
const decs = (p: number) => (p < 1 ? 5 : p < 10 ? 4 : 2);
/** Precio con los decimales que corresponden a su tamaño. */
export const fPrecio = (x: number) => x.toLocaleString("es-CL", { minimumFractionDigits: decs(Math.abs(x)), maximumFractionDigits: decs(Math.abs(x)) });
const fPct = (x: number, d = 1) => `${x > 0 ? "+" : ""}${x.toLocaleString("es-CL", { minimumFractionDigits: d, maximumFractionDigits: d })} %`;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const ultimo = <T,>(a: Array<T | null>): T | null => { for (let i = a.length - 1; i >= 0; i--) if (a[i] !== null) return a[i]!; return null; };

// =====================================================================================================================
// 1. Tendencia
// =====================================================================================================================

export type Tendencia = { sentido: Sentido; fuerza: "fuerte" | "moderada" | "débil"; puntaje: number; marco: string; titulo: string; frase: string; razones: string[] };

const MARCO: Record<Horizonte, string> = { intradia: "Día a día · velas de 15 min", swing: "Días a semanas · velas diarias", largo: "Largo plazo · velas diarias y semanales" };
const SESGO = { bull: "alcista", bear: "bajista", range: "lateral" } as const;
const sg = (d: "bull" | "bear" | "range") => (d === "bull" ? 1 : d === "bear" ? -1 : 0);

export function leerTendencia(velas: Candle[], horizonte: Horizonte, corto?: LecturaCorto, largo?: LecturaLargo): Tendencia {
  const ind = leerIndicadores(velas);
  const precio = velas[velas.length - 1]!.c;
  const items: Array<{ w: number; s: number; txt: string }> = [];
  const unidad = horizonte === "intradia" ? "velas" : "días";

  if (corto) {
    items.push({ w: 2, s: sg(corto.sesgoSuperior), txt: `El marco superior es ${SESGO[corto.sesgoSuperior]}` });
    if (horizonte === "intradia") items.push({ w: 1.5, s: sg(corto.sesgoMedio), txt: `El marco medio (1 h) es ${SESGO[corto.sesgoMedio]}` });
    items.push({ w: 1, s: sg(corto.sesgoLocal), txt: `La estructura local es ${SESGO[corto.sesgoLocal]}` });
  }
  if (largo?.semanal) items.push({ w: 2, s: sg(largo.semanal.sesgo), txt: `La estructura semanal es ${SESGO[largo.semanal.sesgo]}` });
  for (const m of ind.medias) {
    const w = m.n === 200 ? 1.5 : m.n === 50 ? 1.5 : 0.5;
    const sobre = precio >= m.valor;
    items.push({ w, s: sobre ? 1 : -1, txt: `El precio está ${sobre ? "sobre" : "bajo"} su media de ${m.n} ${unidad} (${fPct(m.distanciaPct)})` });
  }
  if (largo && largo.sma50Sobre200 !== null) items.push({ w: 1, s: largo.sma50Sobre200 ? 1 : -1, txt: `La media de 50 está ${largo.sma50Sobre200 ? "sobre" : "bajo"} la de 200` });
  if (largo && largo.ret.m6 !== null) items.push({ w: 1, s: largo.ret.m6 > 5 ? 1 : largo.ret.m6 < -5 ? -1 : 0, txt: `En 6 meses el precio ${largo.ret.m6 >= 0 ? "subió" : "bajó"} ${fPct(Math.abs(largo.ret.m6)).replace("+", "")}` });
  if (ind.macd) items.push({ w: 0.5, s: ind.macd.hist > 0 ? 1 : -1, txt: `El MACD marca impulso ${ind.macd.hist > 0 ? "alcista" : "bajista"}` });

  const peso = items.reduce((a, b) => a + b.w, 0) || 1;
  const puntaje = redondeo(items.reduce((a, b) => a + b.w * b.s, 0) / peso, 2);
  const sentido: Sentido = puntaje > 0.3 ? "alcista" : puntaje < -0.3 ? "bajista" : "lateral";
  const a = Math.abs(puntaje);
  const fuerza: Tendencia["fuerza"] = sentido === "lateral" ? "débil" : a >= 0.7 ? "fuerte" : a >= 0.45 ? "moderada" : "débil";
  // Las razones que apuntan en el mismo sentido que la conclusión, las de más peso primero.
  const razones = [...items].filter((x) => (sentido === "lateral" ? true : Math.sign(x.s) === Math.sign(puntaje))).sort((x, y) => y.w - x.w).slice(0, 3).map((x) => x.txt);
  const titulo = sentido === "lateral" ? "Lateral, sin tendencia clara" : `${sentido === "alcista" ? "Alcista" : "Bajista"} ${fuerza}`;
  const frase = sentido === "lateral"
    ? "Las señales se contradicen: el precio se mueve sin dirección definida."
    : `${sentido === "alcista" ? "Sube" : "Baja"} con fuerza ${fuerza}: ${razones[0]?.toLowerCase() ?? "las señales coinciden"}.`;
  return { sentido, fuerza, puntaje, marco: MARCO[horizonte], titulo, frase, razones };
}

// =====================================================================================================================
// 2. Contexto del precio
// =====================================================================================================================

/** Lo que se toma de los indicadores de fundamentos para valorar el precio (solo acciones con cifras). */
export type ResumenFund = {
  indicadores: Array<{ id: string; nombre: string; texto: string; banda: Banda; valor: number | null }>;
  pe: number | null; peTexto: string | null; peBanda: Banda | null;
  graham: number | null; crecimientoDescontado: string | null;
  puntaje: number | null; fuente: string;
};
const PESO_FUND: Record<string, number> = { pe: 2, ev: 1.5, fcfy: 1.5, dcf: 1.5, graham: 1, peg: 1, ey: 0.5, ps: 0.5, pb: 0.5 };
const PUNTOS_BANDA: Partial<Record<Banda, number>> = { bien: 0, medio: 50, mal: 100 };

export function resumirValoracion(indicadores: Indicador[], fuente = "cifras anuales"): ResumenFund | null {
  const val = indicadores.filter((i) => i.id in PESO_FUND);
  const util = val.filter((i) => PUNTOS_BANDA[i.banda] !== undefined);
  if (!util.length) return null;
  const peso = util.reduce((a, i) => a + PESO_FUND[i.id]!, 0);
  const puntaje = util.reduce((a, i) => a + PESO_FUND[i.id]! * PUNTOS_BANDA[i.banda]!, 0) / peso;
  const pe = val.find((i) => i.id === "pe");
  const gr = val.find((i) => i.id === "graham");
  const dcf = val.find((i) => i.id === "dcf");
  return {
    indicadores: val.map((i) => ({ id: i.id, nombre: i.nombre, texto: i.texto, banda: i.banda, valor: i.valor })),
    pe: pe?.valor ?? null, peTexto: pe && pe.banda !== "sin_dato" ? pe.texto : null, peBanda: pe && pe.banda !== "sin_dato" ? pe.banda : null,
    graham: gr?.valor ?? null, crecimientoDescontado: dcf && dcf.banda !== "sin_dato" ? dcf.texto : null,
    puntaje: redondeo(puntaje, 0), fuente,
  };
}

export type Evidencia = { texto: string; tono: "bien" | "medio" | "mal" };
export type Valoracion = {
  etiqueta: "baja" | "media" | "alta" | "sin_datos";
  /** Escala heurística de contexto (historial y/o métricas), no es un valor justo. */
  puntaje: number | null;
  tecnico: number | null; fundamental: number | null;
  base: "historial" | "historial y empresa" | "empresa" | "sin datos";
  fuenteFundamental: string | null;
  pe: { texto: string; banda: Banda } | null;
  graham: { precio: number; difPct: number } | null;
  crecimientoDescontado: string | null;
  evidencias: Evidencia[]; frase: string;
};
const tonoDe = (p: number): Evidencia["tono"] => (p < 35 ? "bien" : p > 65 ? "mal" : "medio");

export function valorar(velas: Candle[], horizonte: Horizonte, precio: number, fund: ResumenFund | null): Valoracion {
  const c = velas.map((v) => v.c);
  const partes: Array<{ w: number; p: number }> = [];
  const evid: Evidencia[] = [];
  const periodo = horizonte === "intradia" ? "su rango reciente" : "su rango de 52 semanas";

  const r = rango52(velas);
  if (r) {
    const p = r.posicion * 100;
    partes.push({ w: 1, p });
    evid.push({ texto: `Está al ${redondeo(p, 0)} % de ${periodo} (${fPrecio(r.min)} – ${fPrecio(r.max)})`, tono: tonoDe(p) });
  }
  if (c.length >= 120) {
    const menores = c.filter((x) => x <= precio).length;
    const p = (menores / c.length) * 100;
    partes.push({ w: 1, p });
    if (!r) evid.push({ texto: `El precio actual supera al ${redondeo(p, 0)} % de los cierres del historial cargado`, tono: tonoDe(p) });
  }
  // Distancia a la media de 200 medida en desviaciones de su propia historia (solo con ≥ 1 año de datos).
  const s200 = sma(c, 200);
  const dev: number[] = [];
  s200.forEach((m, i) => { if (m) dev.push(c[i]! / m - 1); });
  if (dev.length >= 60) {
    const media = dev.reduce((a, b) => a + b, 0) / dev.length;
    const sd = Math.sqrt(dev.reduce((a, b) => a + (b - media) ** 2, 0) / dev.length) || 1e-9;
    const z = (dev[dev.length - 1]! - media) / sd;
    const p = clamp(((z + 2) / 4) * 100, 0, 100);
    partes.push({ w: 1.2, p });
    const d = dev[dev.length - 1]! * 100;
    evid.push({ texto: `${fPct(d)} frente a su media de 200 ${horizonte === "intradia" ? "velas" : "días"} (${z >= 0 ? "+" : ""}${z.toLocaleString("es-CL", { maximumFractionDigits: 1 })} desviaciones de lo normal)`, tono: tonoDe(p) });
  }
  const R = ultimo(rsi(c));
  if (R !== null) {
    partes.push({ w: 0.6, p: clamp(R, 0, 100) });
    evid.push({ texto: `RSI ${redondeo(R, 0)}: ${R >= 70 ? "sobrecomprado (subió muy rápido)" : R <= 30 ? "sobrevendido (cayó muy rápido)" : "sin exceso"}`, tono: R >= 70 ? "mal" : R <= 30 ? "bien" : "medio" });
  }
  const b = bollinger(c);
  const al = ultimo(b.alto), ba = ultimo(b.bajo);
  if (al !== null && ba !== null && al > ba) partes.push({ w: 0.6, p: clamp(((precio - ba) / (al - ba)) * 100, 0, 100) });

  const tecnico = partes.length ? redondeo(partes.reduce((a, x) => a + x.w * x.p, 0) / partes.reduce((a, x) => a + x.w, 0), 0) : null;
  const fundamental = fund?.puntaje ?? null;

  // Cifras de la empresa: se muestran primero, porque responden directo «¿cuánto cuesta lo que gana?».
  const delante: Evidencia[] = [];
  if (fund) {
    for (const id of ["pe", "ev", "fcfy", "peg"]) {
      const i = fund.indicadores.find((x) => x.id === id);
      if (i && (i.banda === "bien" || i.banda === "medio" || i.banda === "mal")) delante.push({ texto: `${i.nombre.replace(/ \(.*\)/, "")}: ${i.texto}`, tono: i.banda });
    }
  }
  const evidencias = [...delante.slice(0, 3), ...evid].slice(0, 5);

  let puntaje: number | null = null;
  let base: Valoracion["base"] = "sin datos";
  if (tecnico !== null && fundamental !== null) { const wf = horizonte === "largo" ? 0.65 : 0.55; puntaje = redondeo(wf * fundamental + (1 - wf) * tecnico, 0); base = "historial y empresa"; }
  else if (fundamental !== null) { puntaje = fundamental; base = "empresa"; }
  else if (tecnico !== null) { puntaje = tecnico; base = "historial"; }

  const etiqueta: Valoracion["etiqueta"] = puntaje === null ? "sin_datos" : puntaje < 35 ? "baja" : puntaje > 65 ? "alta" : "media";
  const gr = fund?.graham ?? null;
  const grahamInfo = gr !== null && gr > 0 ? { precio: gr, difPct: redondeo((precio / gr - 1) * 100, 1) } : null;
  const fraseBase = etiqueta === "sin_datos" ? "Faltan datos para ubicar el precio."
    : etiqueta === "baja" ? "Posición baja" : etiqueta === "alta" ? "Posición alta" : "Posición intermedia";
  const apoyo = evidencias.filter((e) => e.tono === (etiqueta === "baja" ? "bien" : etiqueta === "alta" ? "mal" : "medio")).slice(0, 2).map((e) => e.texto);
  const frase = etiqueta === "sin_datos" ? fraseBase
    : `${fraseBase}${base === "historial" ? " frente a su propio historial" : base === "empresa" ? " según las métricas de empresa disponibles" : " según historial y métricas disponibles"}${apoyo.length ? `: ${apoyo.join("; ").replace(/^./, (x) => x.toLowerCase())}` : ""}. Esta escala es orientativa, no estima un valor justo.`.replace("..", ".");
  return {
    etiqueta, puntaje, tecnico, fundamental, base,
    fuenteFundamental: fund?.fuente ?? null,
    pe: fund?.peTexto && fund.peBanda ? { texto: fund.peTexto, banda: fund.peBanda } : null,
    graham: grahamInfo, crecimientoDescontado: fund?.crecimientoDescontado ?? null,
    evidencias, frase,
  };
}

// =====================================================================================================================
// 3. Proyección
// =====================================================================================================================

export type Proyeccion = {
  horizonte: string; pasos: number; muestra: number; metodo: "historial" | "volatilidad";
  bajo: number; base: number; alto: number; bajoPct: number; basePct: number; altoPct: number;
  probSube: number | null; frase: string;
};

/** Velas que caben en un día de negociación, según los días completos del historial. */
export function velasPorDia(velas: Candle[]): number {
  const por = new Map<number, number>();
  for (const v of velas.slice(-1500)) { const d = Math.floor(v.t / 864e5); por.set(d, (por.get(d) ?? 0) + 1); }
  const cuentas = [...por.values()].slice(0, -1).sort((a, b) => a - b); // el último día suele estar incompleto
  return Math.max(1, cuentas.length ? cuentas[Math.floor(cuentas.length / 2)]! : [...por.values()][0] ?? 1);
}
const cuantil = (orden: number[], q: number) => {
  const x = (orden.length - 1) * q, i = Math.floor(x);
  return orden[i]! + ((orden[i + 1] ?? orden[i]!) - orden[i]!) * (x - i);
};

export function proyectar(velas: Candle[], horizonte: Horizonte, mercado: Mercado, precio: number): Proyeccion | null {
  const n = velas.length;
  if (n < 60) return null;
  const c = velas.map((v) => v.c);
  const cripto = mercado === "cripto";
  const pasos = horizonte === "intradia" ? Math.max(4, velasPorDia(velas)) : horizonte === "swing" ? (cripto ? 30 : 21) : cripto ? 365 : 252;
  const nombre = horizonte === "intradia" ? "1 sesión" : horizonte === "swing" ? "1 mes" : "12 meses";
  if (n <= pasos + 10) return null;
  const rs: number[] = [];
  for (let i = pasos; i < n; i++) rs.push(c[i]! / c[i - pasos]! - 1);

  if (rs.length >= Math.max(40, 3 * pasos)) {
    const o = [...rs].sort((a, b) => a - b);
    const p10 = cuantil(o, 0.1), p50 = cuantil(o, 0.5), p90 = cuantil(o, 0.9);
    const bajo = precio * (1 + p10), base = precio * (1 + p50), alto = precio * (1 + p90);
    return {
      horizonte: nombre, pasos, muestra: rs.length, metodo: "historial", bajo, base, alto,
      bajoPct: p10 * 100, basePct: p50 * 100, altoPct: p90 * 100, probSube: rs.filter((x) => x > 0).length / rs.length,
      frase: `Los percentiles 10–90 de ventanas históricas superpuestas van de ${fPrecio(bajo)} (${fPct(p10 * 100, 0)}) a ${fPrecio(alto)} (${fPct(p90 * 100, 0)}); la mediana fue ${fPrecio(base)}.`,
    };
  }
  // Historial corto: rango por volatilidad (80 % de una distribución normal de retornos logarítmicos).
  const lr: number[] = [];
  for (let i = 1; i < n; i++) lr.push(Math.log(c[i]! / c[i - 1]!));
  const m = lr.reduce((a, b) => a + b, 0) / lr.length;
  const sd = Math.sqrt(lr.reduce((a, b) => a + (b - m) ** 2, 0) / (lr.length - 1)) * Math.sqrt(pasos);
  const bajo = precio * Math.exp(-1.2816 * sd), alto = precio * Math.exp(1.2816 * sd);
  return {
    horizonte: nombre, pasos, muestra: rs.length, metodo: "volatilidad", bajo, base: precio, alto,
    bajoPct: (bajo / precio - 1) * 100, basePct: 0, altoPct: (alto / precio - 1) * 100, probSube: null,
    frase: `Historial corto: rango ilustrativo calculado con volatilidad reciente bajo un supuesto de distribución normal; va de ${fPrecio(bajo)} a ${fPrecio(alto)}.`,
  };
}

// =====================================================================================================================
// 4. Niveles técnicos cercanos
// =====================================================================================================================

export type NivelPrecio = { precio: number; etiqueta: string };
export type Entrada = {
  estado: "en_zona" | "esperar" | "evitar" | "sin_zona";
  zona: { desde: number; hasta: number; ideal: number } | null;
  fuerza: "fuerte" | "media" | "débil" | null; origenes: string[];
  distanciaPct: number | null;
  invalida: number | null; objetivos: NivelPrecio[]; rr: number | null; riesgoPct: number | null;
  frase: string; cambiaria: string | null;
};
type Cand = { lo: number; hi: number; txt: string; peso: number };

export function buscarEntrada(velas: Candle[], horizonte: Horizonte, precio: number, tend: Tendencia, proy: Proyeccion | null, corto?: LecturaCorto, largo?: LecturaLargo): Entrada {
  const n = velas.length;
  const atrs = atrSerie(velas);
  const atr = corto?.atr && Number.isFinite(corto.atr) && corto.atr > 0 ? corto.atr : ((atrs[n - 1] as number | null) ?? precio * 0.02);
  const ind = leerIndicadores(velas);
  const unidad = horizonte === "intradia" ? "velas" : "días";
  const cands: Cand[] = [];

  const e = corto?.escenario;
  if (e && e.estado === "confirmado" && e.direccion === "alcista" && e.zonaInteres !== null) cands.push({ lo: e.zonaInteres - 0.25 * atr, hi: e.zonaInteres + 0.25 * atr, txt: "zona de interés del motor", peso: 3 });
  for (const z of corto?.zonas ?? []) if (z.direccion === "alcista") cands.push({ lo: z.abajo, hi: z.arriba, txt: z.tipo === "FVG" ? "hueco de valor alcista" : "bloque de órdenes alcista", peso: 2 });
  const swingBajo = corto?.minSwing ?? largo?.min52 ?? null;
  const swingAlto = corto?.maxSwing ?? largo?.max52 ?? null;
  if (corto?.minSwing != null) cands.push({ lo: corto.minSwing - 0.2 * atr, hi: corto.minSwing + 0.3 * atr, txt: "último mínimo relevante", peso: 2 });
  for (const m of ind.medias) if (m.n >= 50) cands.push({ lo: m.valor - 0.3 * atr, hi: m.valor + 0.3 * atr, txt: `media de ${m.n} ${unidad}`, peso: 1.5 });
  if (swingAlto !== null && swingBajo !== null && swingAlto - swingBajo > 2 * atr) {
    cands.push({ lo: swingAlto - 0.618 * (swingAlto - swingBajo), hi: swingAlto - 0.5 * (swingAlto - swingBajo), txt: "retroceso del 50–62 % del último tramo", peso: 1.5 });
  }
  const bb = bollinger(velas.map((v) => v.c));
  const bajoB = ultimo(bb.bajo);
  if (bajoB !== null) cands.push({ lo: bajoB - 0.2 * atr, hi: bajoB + 0.2 * atr, txt: "banda inferior de Bollinger", peso: 1 });
  if (largo && largo.min52 > 0 && precio / largo.min52 < 1.35) cands.push({ lo: largo.min52, hi: largo.min52 + 0.5 * atr, txt: "mínimo de 52 semanas", peso: 1 });

  // Solo soportes: lo que está por debajo del precio (o lo contiene).
  const soportes = cands.filter((x) => x.hi <= precio + 0.3 * atr && x.hi > 0 && x.hi > x.lo);
  const dist = (x: Cand) => Math.max(0, (precio - x.hi) / atr);
  const lejos = horizonte === "largo" ? 30 : 12;
  const elegibles = soportes.filter((x) => dist(x) <= lejos);

  const resistencias: NivelPrecio[] = [];
  for (const r of corto?.escenario.referencias ?? []) if (r.precio > precio) resistencias.push({ precio: r.precio, etiqueta: r.origen });
  if (swingAlto !== null && swingAlto > precio) resistencias.push({ precio: swingAlto, etiqueta: horizonte === "largo" ? "máximo de 52 semanas" : "último máximo relevante" });
  for (const z of corto?.zonas ?? []) if (z.direccion === "bajista" && z.abajo > precio) resistencias.push({ precio: z.abajo, etiqueta: z.tipo === "FVG" ? "hueco de valor bajista" : "bloque de órdenes bajista" });
  for (const m of ind.medias) if (m.n >= 50 && m.valor > precio) resistencias.push({ precio: m.valor, etiqueta: `media de ${m.n} ${unidad}` });
  if (proy && proy.alto > precio) resistencias.push({ precio: proy.alto, etiqueta: `techo habitual a ${proy.horizonte}` });
  resistencias.sort((a, b) => a.precio - b.precio);

  // Nivel técnico cercano que podría cambiar la lectura observada.
  const sobre = resistencias.find((r) => r.precio > precio + 0.3 * atr);
  const reactiva = sobre ? `La lectura técnica cambiaría si cierra sobre ${fPrecio(sobre.precio)} (${sobre.etiqueta}).` : null;

  if (!elegibles.length) {
    const evitar = tend.sentido === "bajista" && tend.fuerza !== "débil";
    return {
      estado: evitar ? "evitar" : "sin_zona", zona: null, fuerza: null, origenes: [], distanciaPct: null, invalida: null, objetivos: [], rr: null, riesgoPct: null,
      frase: evitar ? "La tendencia observada es bajista y no aparece un soporte cercano en el historial disponible." : "No hay un soporte técnico cercano claro en los datos disponibles.",
      cambiaria: reactiva,
    };
  }

  const mejor = [...elegibles].sort((a, b) => b.peso - 0.35 * dist(b) - (a.peso - 0.35 * dist(a)))[0]!;
  const grupo = elegibles.filter((x) => x === mejor || (x.lo <= mejor.hi + 0.6 * atr && x.hi >= mejor.lo - 0.6 * atr));
  let lo = Math.min(...grupo.map((x) => x.lo)), hi = Math.max(...grupo.map((x) => x.hi));
  if (hi - lo > 1.5 * atr) { const mid = (mejor.lo + mejor.hi) / 2; lo = Math.max(lo, mid - 0.75 * atr); hi = Math.min(hi, mid + 0.75 * atr); }
  hi = Math.min(hi, Math.max(precio, lo)); // la zona no pasa por encima del precio actual
  const ideal = (lo + hi) / 2;
  const fuerza: Entrada["fuerza"] = grupo.length >= 3 ? "fuerte" : grupo.length === 2 ? "media" : "débil";
  const origenes = [...new Set(grupo.map((x) => x.txt))];

  const invalida = lo - 0.6 * atr;
  const objetivos: NivelPrecio[] = [];
  for (const r of resistencias) {
    if (r.precio < ideal + 0.8 * atr) continue;
    if (objetivos.length && Math.abs(r.precio - objetivos[objetivos.length - 1]!.precio) < 0.5 * atr) continue;
    objetivos.push(r);
    if (objetivos.length === 2) break;
  }
  const riesgo = ideal - invalida;
  const rr = objetivos[0] && riesgo > 0 ? redondeo((objetivos[0].precio - ideal) / riesgo, 1) : null;
  const riesgoPct = riesgo > 0 ? redondeo((riesgo / ideal) * 100, 1) : null;

  const dentro = precio >= lo - 0.3 * atr && precio <= hi + 0.3 * atr;
  const distanciaPct = redondeo((hi / precio - 1) * 100, 1);
  const bajista = tend.sentido === "bajista" && tend.fuerza !== "débil";
  const zonaTxt = `${fPrecio(lo)} – ${fPrecio(hi)}`;
  const coinciden = origenes.length > 1 ? ` Coinciden: ${origenes.join(", ")}.` : ` Se apoya en: ${origenes[0]}.`;
  let estado: Entrada["estado"], frase: string;
  if (bajista) {
    estado = "evitar";
    frase = `La tendencia observada es bajista. La zona técnica de referencia es ${zonaTxt}.${coinciden}`;
  } else if (dentro) {
    estado = "en_zona";
    frase = `El precio actual está dentro de la zona técnica ${zonaTxt}. El nivel bajo ${fPrecio(invalida)} marcaría un cambio de esta lectura.${coinciden}`;
  } else {
    estado = "esperar";
    const sobrecomprado = (ultimo(rsi(velas.map((v) => v.c))) ?? 50) >= 70;
    frase = `La zona técnica está en ${zonaTxt} (${fPct(distanciaPct)} respecto del precio actual).${coinciden}${sobrecomprado ? " El RSI también está en un rango alto." : ""}`;
  }
  return { estado, zona: { desde: lo, hasta: hi, ideal }, fuerza, origenes, distanciaPct, invalida, objetivos, rr, riesgoPct, frase, cambiaria: estado === "evitar" ? reactiva : null };
}

// =====================================================================================================================
// 5. Últimos movimientos
// =====================================================================================================================

export type Movimientos = { retornos: Retorno[]; puntos: string[]; ultimas: Array<{ t: number; c: number; pct: number }> };
const fecha = (t: number) => new Date(t).toLocaleDateString("es-CL", { day: "numeric", month: "short", timeZone: "UTC" });

export function leerMovimientos(velas: Candle[], horizonte: Horizonte, corto?: LecturaCorto, largo?: LecturaLargo): Movimientos {
  const n = velas.length;
  const intra = horizonte === "intradia";
  const ret = retornos(velas, intra);
  const puntos: string[] = [];
  const hace = (velasAtras: number, tf: number) => (intra ? (velasAtras * tf) / 36e5 < 24 ? `hace ${redondeo((velasAtras * tf) / 36e5, 0)} h` : `hace ${redondeo((velasAtras * tf) / 864e5, 0)} d` : `hace ${velasAtras} d`);
  const tf = n > 1 ? velas[n - 1]!.t - velas[n - 2]!.t : 864e5;

  // Mayor salto de una vela en la ventana reciente.
  const ventana = Math.min(n - 1, intra ? Math.max(8, velasPorDia(velas)) : 21);
  let mejor = { i: -1, v: -Infinity }, peor = { i: -1, v: Infinity };
  for (let i = n - ventana; i < n; i++) {
    const v = velas[i]!.c / velas[i - 1]!.c - 1;
    if (v > mejor.v) mejor = { i, v };
    if (v < peor.v) peor = { i, v };
  }
  const donde = intra ? "en la última sesión" : "en el último mes";
  if (mejor.i > 0 && mejor.v > 0) puntos.push(`Mayor subida ${donde}: ${fPct(mejor.v * 100)} (${intra ? hace(n - 1 - mejor.i, tf) : fecha(velas[mejor.i]!.t)}).`);
  if (peor.i > 0 && peor.v < 0) puntos.push(`Mayor caída ${donde}: ${fPct(peor.v * 100)} (${intra ? hace(n - 1 - peor.i, tf) : fecha(velas[peor.i]!.t)}).`);

  const precio = velas[n - 1]!.c;
  if (corto) {
    const x = corto.eventos[corto.eventos.length - 1];
    if (x) puntos.push(`${x.tipo === "BOS" ? "Continuó la tendencia" : "Posible cambio de tendencia"}: rompió ${x.direccion === "alcista" ? "al alza" : "a la baja"} el nivel ${fPrecio(x.nivel)} ${hace(x.hace, corto.tfMs)}.`);
    if (corto.maxSwing && corto.maxSwing > 0) puntos.push(`Está a ${fPct((precio / corto.maxSwing - 1) * 100)} de su último máximo (${fPrecio(corto.maxSwing)}).`);
  }
  if (largo) {
    if (largo.cruce && largo.cruce.hace <= 120) puntos.push(`${largo.cruce.tipo === "dorado" ? "Cruce dorado (la media de 50 pasó sobre la de 200)" : "Cruce de la muerte (la media de 50 pasó bajo la de 200)"} hace ${largo.cruce.hace} d.`);
    puntos.push(`Está a ${fPct(largo.desdeMax52Pct)} de su máximo de 52 semanas.`);
    if (largo.caidaActualPct > 1) puntos.push(`Cae ${redondeo(largo.caidaActualPct, 1).toLocaleString("es-CL")} % desde su máximo histórico cargado.`);
  }
  const ultimas = velas.slice(-5).map((v, k, a) => ({ t: v.t, c: v.c, pct: ((v.c / (k ? a[k - 1]!.c : velas[Math.max(0, n - 6)]!.c)) - 1) * 100 }));
  return { retornos: ret, puntos: puntos.slice(0, 4), ultimas };
}

// =====================================================================================================================
// Resumen completo
// =====================================================================================================================

export type Resumen = {
  precio: number;
  tendencia: Tendencia; valoracion: Valoracion; proyeccion: Proyeccion | null; entrada: Entrada; movimientos: Movimientos;
  accion: { etiqueta: string; tono: Tono };
  titular: string;
};

export function resumirMercado(e: { velas: Candle[]; horizonte: Horizonte; mercado: Mercado; precio?: number; corto?: LecturaCorto; largo?: LecturaLargo; fund?: ResumenFund | null }): Resumen | null {
  if (e.velas.length < 30) return null;
  const precio = e.precio && Number.isFinite(e.precio) && e.precio > 0 ? e.precio : e.velas[e.velas.length - 1]!.c;
  const tendencia = leerTendencia(e.velas, e.horizonte, e.corto, e.largo);
  const valoracion = valorar(e.velas, e.horizonte, precio, e.fund ?? null);
  const proyeccion = proyectar(e.velas, e.horizonte, e.mercado, precio);
  const entrada = buscarEntrada(e.velas, e.horizonte, precio, tendencia, proyeccion, e.corto, e.largo);
  const movimientos = leerMovimientos(e.velas, e.horizonte, e.corto, e.largo);

  const caro = valoracion.etiqueta === "alta";
  const accion: Resumen["accion"] =
    entrada.estado === "en_zona" ? (caro ? { etiqueta: "Zona técnica; contexto alto", tono: "mixto" } : { etiqueta: "Precio dentro de zona técnica", tono: "favor" })
    : entrada.estado === "esperar" ? { etiqueta: "Zona técnica bajo el precio", tono: "mixto" }
    : entrada.estado === "evitar" ? { etiqueta: "Tendencia bajista observada", tono: "cautela" }
    : { etiqueta: "Sin zona técnica clara", tono: "mixto" };
  const valTxt = valoracion.etiqueta === "sin_datos" ? "" : ` · Contexto ${valoracion.etiqueta}`;
  const entTxt = entrada.zona && entrada.estado !== "sin_zona" ? ` · Zona técnica ${fPrecio(entrada.zona.desde)}–${fPrecio(entrada.zona.hasta)}` : ` · ${accion.etiqueta}`;
  return { precio, tendencia, valoracion, proyeccion, entrada, movimientos, accion, titular: `${tendencia.titulo}${valTxt}${entTxt}` };
}
