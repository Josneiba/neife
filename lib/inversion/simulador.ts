import { NIVELES, type Estilo, type Snapshot } from "./tipos";

/**
 * Evalúa una meta de inversión contra la historia de cada estilo.
 * Funciones puras: sin red, sin base de datos, sin efectos. Corren igual en el servidor y en el navegador.
 * No predicen: miden en cuántos casos del pasado (y de un escenario prudente) se habría llegado a la meta.
 */

export type Entrada = {
  /** Dinero a invertir, en USD. */
  capital: number;
  /** Ganancia buscada, en % sobre el capital. */
  metaPct: number;
  /** Plazo en meses. */
  meses: number;
  /** Lo máximo que aceptas perder en un mal escenario (el 5 % peor), en %. */
  perdidaMaxPct: number;
  /** La caída más profunda que aguantarías en el camino, en %. */
  caidaMaxPct: number;
};

export const LIMITES = {
  capital: { min: 100, max: 1_000_000_000 },
  metaPct: { min: 1, max: 500 },
  meses: { min: 3, max: 60 },
  perdidaMaxPct: { min: 1, max: 90 },
  caidaMaxPct: { min: 5, max: 95 },
} as const;

export const ENTRADA_INICIAL: Entrada = { capital: 10000, metaPct: 30, meses: 12, perdidaMaxPct: 25, caidaMaxPct: 35 };

/** Lee "10.000", "10000", "12,5" o "12.5" sin adivinar de más. Devuelve null si no es un número finito. */
export function leerNumero(valor: unknown): number | null {
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;
  if (typeof valor !== "string") return null;
  let t = valor.trim().replace(/\s/g, "");
  if (!t || t.length > 20) return null;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
  if (!/^-?\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

const acotar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Convierte lo que venga (formulario o URL) en una entrada válida. Nunca lanza: lo inválido usa el valor inicial. */
export function normalizarEntrada(crudo: Partial<Record<keyof Entrada, unknown>>): Entrada {
  const campo = <K extends keyof Entrada>(k: K): number => {
    const n = leerNumero(crudo[k]);
    const l = LIMITES[k];
    return n === null ? ENTRADA_INICIAL[k] : acotar(n, l.min, l.max);
  };
  return {
    capital: Math.round(campo("capital")),
    metaPct: Math.round(campo("metaPct") * 10) / 10,
    meses: Math.round(campo("meses")),
    perdidaMaxPct: Math.round(campo("perdidaMaxPct")),
    caidaMaxPct: Math.round(campo("caidaMaxPct")),
  };
}

export type Serie = "hist" | "prud";

/**
 * Distribución de retornos de un estilo a `meses`. Entre dos plazos publicados interpola el crecimiento en
 * logaritmos (aprox. lineal en el tiempo). No extrapola: fuera del rango publicado devuelve null.
 */
export function curvaEn(e: Estilo, meses: number, serie: Serie): number[] | null {
  const plazos = Object.keys(e.horizontes)
    .map(Number)
    .filter((n) => Number.isFinite(n))
    .sort((a, b) => a - b);
  if (!plazos.length || meses < plazos[0] || meses > plazos[plazos.length - 1]) return null;
  const exacto = e.horizontes[String(meses)];
  if (exacto) return exacto[serie].slice();
  const hi = plazos.find((p) => p > meses);
  const lo = [...plazos].reverse().find((p) => p < meses);
  if (hi === undefined || lo === undefined) return null;
  const a = e.horizontes[String(lo)][serie];
  const b = e.horizontes[String(hi)][serie];
  const f = (meses - lo) / (hi - lo);
  return a.map((v, i) => Math.expm1(Math.log1p(v) + (Math.log1p(b[i]) - Math.log1p(v)) * f));
}

export type Probabilidad = {
  /** Entre 0 y 1. */
  valor: number;
  /** "mayor": la meta queda por debajo de todo lo observado (≥ valor). "menor": por encima (≤ valor). */
  cota: "exacta" | "mayor" | "menor";
};

/** Probabilidad de que el retorno sea al menos `meta` (0.3 = +30 %), leyendo la distribución. */
const redondear = (x: number) => Math.round(x * 1e6) / 1e6;

export function probabilidadMeta(curva: number[], meta: number): Probabilidad {
  const g = Math.log1p(meta);
  const c = curva.map((v) => Math.log1p(v));
  const ult = c.length - 1;
  if (g <= c[0]) return { valor: redondear(1 - NIVELES[0]), cota: "mayor" };
  if (g > c[ult]) return { valor: redondear(1 - NIVELES[ult]), cota: "menor" };
  let k = 0;
  while (k < ult - 1 && c[k + 1] < g) k++;
  const f = (g - c[k]) / (c[k + 1] - c[k]);
  const q = NIVELES[k] + (NIVELES[k + 1] - NIVELES[k]) * f;
  return { valor: redondear(1 - q), cota: "exacta" };
}

export function valorEnNivel(curva: number[], nivel: number): number {
  const i = (NIVELES as readonly number[]).indexOf(nivel);
  if (i < 0) throw new Error(`nivel no publicado: ${nivel}`);
  return curva[i];
}

export type Resultado = {
  estilo: Estilo;
  hist: Probabilidad;
  prud: Probabilidad;
  curvas: { hist: number[]; prud: number[] };
  /** El 5 % peor, tomando el más duro de los dos escenarios. */
  malCaso: number;
  tipicoHist: number;
  tipicoPrud: number;
  buenCaso: number;
  cumple: boolean;
  /** Por qué no cumple tus límites (vacío si cumple). */
  motivos: string[];
};

export type Veredicto = "realista" | "posible" | "dificil" | "improbable" | "ninguno";

export type Evaluacion = {
  entrada: Entrada;
  /** Retorno anual compuesto que haría falta, en fracción (0.3 = 30 %). */
  anualNecesario: number;
  valorMeta: number;
  resultados: Resultado[];
  mejor: Resultado | null;
  masCercano: Resultado | null;
  referencia: Resultado | null;
  veredicto: Veredicto;
  /** Estilos que no se recomiendan por sesgo de selección (solo seguimiento). */
  excluidos: Estilo[];
  /** Estilos sin historia suficiente para este plazo. */
  sinDatos: Estilo[];
};

const pct = (x: number) => `${Math.round(Math.abs(x) * 100)} %`;

export function veredictoPara(p: number): Exclude<Veredicto, "ninguno"> {
  if (p >= 0.6) return "realista";
  if (p >= 0.35) return "posible";
  if (p >= 0.12) return "dificil";
  return "improbable";
}

export function evaluar(snap: Snapshot, entradaCruda: Partial<Record<keyof Entrada, unknown>>): Evaluacion {
  const entrada = normalizarEntrada(entradaCruda);
  const meta = entrada.metaPct / 100;
  const resultados: Resultado[] = [];
  const excluidos: Estilo[] = [];
  const sinDatos: Estilo[] = [];

  for (const e of snap.estilos) {
    if (e.sesgo) {
      excluidos.push(e);
      continue;
    }
    const hist = curvaEn(e, entrada.meses, "hist");
    const prud = curvaEn(e, entrada.meses, "prud");
    if (!hist || !prud) {
      sinDatos.push(e);
      continue;
    }
    const malCaso = Math.min(valorEnNivel(hist, 0.05), valorEnNivel(prud, 0.05));
    const motivos: string[] = [];
    if (malCaso < -entrada.perdidaMaxPct / 100) motivos.push(`en un mal escenario podrías perder cerca de ${pct(malCaso)}`);
    if (e.caida_max > entrada.caidaMaxPct / 100) motivos.push(`su peor caída histórica fue de ${pct(e.caida_max)}`);
    resultados.push({
      estilo: e,
      hist: probabilidadMeta(hist, meta),
      prud: probabilidadMeta(prud, meta),
      curvas: { hist, prud },
      malCaso,
      tipicoHist: valorEnNivel(hist, 0.5),
      tipicoPrud: valorEnNivel(prud, 0.5),
      buenCaso: valorEnNivel(hist, 0.95),
      cumple: motivos.length === 0,
      motivos,
    });
  }

  // Orden estable: más probabilidad en el escenario prudente, luego en la historia, luego menos riesgo.
  resultados.sort(
    (a, b) => b.prud.valor - a.prud.valor || b.hist.valor - a.hist.valor || a.estilo.riesgo - b.estilo.riesgo || a.estilo.id.localeCompare(b.estilo.id),
  );
  const mejor = resultados.find((r) => r.cumple) ?? null;
  const masCercano = mejor ? null : (resultados[0] ?? null);
  const referencia = resultados.find((r) => r.estilo.id === "solo_sp500") ?? null;
  const veredicto: Veredicto = mejor ? veredictoPara(mejor.prud.valor) : "ninguno";

  return {
    entrada,
    anualNecesario: Math.pow(1 + meta, 12 / entrada.meses) - 1,
    valorMeta: entrada.capital * (1 + meta),
    resultados,
    mejor,
    masCercano,
    referencia,
    veredicto,
    excluidos,
    sinDatos,
  };
}

/** Días entre la fecha de los datos (AAAA-MM-DD) y hoy. Nunca negativo. */
export function diasDeAntiguedad(datosHasta: string, hoy: Date): number {
  const t = Date.parse(`${datosHasta}T00:00:00Z`);
  if (!Number.isFinite(t)) return Number.POSITIVE_INFINITY;
  return Math.max(0, Math.floor((hoy.getTime() - t) / 86_400_000));
}
