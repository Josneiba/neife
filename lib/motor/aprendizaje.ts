import type { HistorialParaEvidencia } from "./evidencia";
import { inicioPeriodoMs } from "./periodos";
import type { MetricaPrediccion, Prediccion, Real } from "./tipos";

/**
 * Aprendizaje a partir de resultados reales. Compara lo que cada estudio estimó con lo que el negocio efectivamente
 * hizo y resume el error. No es una caja negra: son promedios y medianas que se pueden recalcular a mano.
 *
 * Reglas para que la comparación sea honesta:
 *  - Solo cuenta una estimación hecha ANTES de que empezara el mes. Una «estimación» escrita después de ver el resultado
 *    no es una predicción y no entra al aprendizaje.
 *  - Si varios estudios estimaron el mismo mes, vale el más reciente de los hechos antes de ese mes.
 *  - Con pocos meses comparados el resumen se marca «insuficiente»/«preliminar»: no se saca ninguna conclusión fuerte.
 *  - Los rangos son escenarios, no intervalos de confianza: «cobertura» dice cuántas veces lo real cayó dentro del rango.
 *  - Nunca se aplica un ajuste solo: el motor lo sugiere y la persona decide.
 */

export type Comparacion = {
  estudioVersion: number;
  metrica: MetricaPrediccion;
  periodo: string;
  bajo: number;
  central: number;
  alto: number;
  real: number;
  /** real − central */
  error: number;
  /** error / |central|; null si lo estimado era 0. */
  errorPct: number | null;
  dentro: boolean;
};

export type Nivel = "insuficiente" | "preliminar" | "con_base";
export const nivelPorMuestra = (n: number): Nivel => (n < 3 ? "insuficiente" : n < 6 ? "preliminar" : "con_base");

export type ResumenError = {
  metrica: MetricaPrediccion;
  n: number;
  /** Error absoluto medio, en la unidad de la métrica. */
  mae: number;
  rmse: number;
  /** Error porcentual medio con signo (negativo = lo real quedó bajo lo estimado). */
  sesgoPct: number | null;
  /** Error absoluto porcentual medio sobre el valor real; null si algún real es 0 (no se puede calcular). */
  mape: number | null;
  /** Proporción de meses en que lo real cayó dentro del rango bajo–alto. */
  cobertura: number;
  /** Mediana de real/central. 1 = lo estimado coincide con lo real. */
  razonMediana: number | null;
  nivel: Nivel;
};

const mediana = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const o = [...xs].sort((a, b) => a - b);
  const m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m]! : (o[m - 1]! + o[m]!) / 2;
};
const promedio = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Une los resultados reales por mes y calcula el «resultado» real cuando están ventas y los dos costos. */
export function realesPorMetrica(reales: Real[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const r of reales) m.set(`${r.metrica}|${r.periodo}`, r.valor);
  const periodos = new Set(reales.map((r) => r.periodo));
  for (const p of periodos) {
    const v = m.get(`ventas|${p}`), cv = m.get(`costos_variables|${p}`), cf = m.get(`costos_fijos|${p}`);
    if (v !== undefined && cv !== undefined && cf !== undefined) m.set(`resultado|${p}`, v - cv - cf);
  }
  return m;
}

export function comparar(predicciones: Prediccion[], reales: Real[]): { comparaciones: Comparacion[]; descartadas: number } {
  const real = realesPorMetrica(reales);
  const elegidas = new Map<string, Prediccion>();
  let descartadas = 0;
  for (const p of predicciones) {
    if (!real.has(`${p.metrica}|${p.periodo}`)) continue;
    if (p.creadoMs >= inicioPeriodoMs(p.periodo)) { descartadas++; continue; }
    const k = `${p.metrica}|${p.periodo}`;
    const previa = elegidas.get(k);
    if (!previa || p.creadoMs > previa.creadoMs) elegidas.set(k, p);
  }
  const comparaciones: Comparacion[] = [...elegidas.values()]
    .map((p) => {
      const r = real.get(`${p.metrica}|${p.periodo}`)!;
      const error = r - p.central;
      return { estudioVersion: p.estudioVersion, metrica: p.metrica, periodo: p.periodo, bajo: p.bajo, central: p.central, alto: p.alto, real: r, error, errorPct: p.central !== 0 ? error / Math.abs(p.central) : null, dentro: r >= p.bajo && r <= p.alto };
    })
    .sort((a, b) => a.periodo.localeCompare(b.periodo) || a.metrica.localeCompare(b.metrica));
  return { comparaciones, descartadas };
}

export function resumir(comps: Comparacion[]): ResumenError[] {
  const porMetrica = new Map<MetricaPrediccion, Comparacion[]>();
  for (const c of comps) porMetrica.set(c.metrica, [...(porMetrica.get(c.metrica) ?? []), c]);
  return [...porMetrica.entries()].map(([metrica, cs]) => {
    const pcts = cs.map((c) => c.errorPct).filter((x): x is number => x !== null);
    const ratios = cs.filter((c) => c.central > 0).map((c) => c.real / c.central);
    return {
      metrica,
      n: cs.length,
      mae: promedio(cs.map((c) => Math.abs(c.error))),
      rmse: Math.sqrt(promedio(cs.map((c) => c.error * c.error))),
      // El resultado puede estar cerca de cero (o ser negativo): ahí un porcentaje de error no significa nada, así que no se calcula.
      sesgoPct: metrica !== "resultado" && pcts.length ? promedio(pcts) : null,
      mape: cs.every((c) => c.real !== 0) ? promedio(cs.map((c) => Math.abs(c.error) / Math.abs(c.real))) : null,
      cobertura: cs.filter((c) => c.dentro).length / cs.length,
      razonMediana: mediana(ratios),
      nivel: nivelPorMuestra(cs.length),
    };
  });
}

export type FactorSugerido = { factor: number; base: "unidades" | "ventas"; n: number; nivel: Nivel };

/**
 * Sugiere un «factor de realismo» para el volumen del próximo estudio: la mediana de real/estimado de tus propios meses.
 * Solo con 3 o más meses comparados. Se acota entre 0,3 y 1,5 para que un mes raro no distorsione todo.
 */
export function sugerirFactor(resumenes: ResumenError[]): FactorSugerido | null {
  for (const base of ["unidades", "ventas"] as const) {
    const r = resumenes.find((x) => x.metrica === base);
    if (r && r.nivel !== "insuficiente" && r.razonMediana !== null) {
      return { factor: Math.round(Math.min(1.5, Math.max(0.3, r.razonMediana)) * 100) / 100, base, n: r.n, nivel: r.nivel };
    }
  }
  return null;
}

export function historialParaEvidencia(resumenes: ResumenError[]): HistorialParaEvidencia {
  const v = resumenes.find((x) => x.metrica === "ventas");
  return { sesgoVentas: v?.sesgoPct ?? null, nVentas: v?.n ?? 0, conBase: !!v && v.nivel !== "insuficiente" };
}

/** Frases en lenguaje simple sobre lo que muestra el historial. Vacío si no hay nada comparable. */
export function lecturaDelHistorial(resumenes: ResumenError[]): string[] {
  const out: string[] = [];
  const v = resumenes.find((x) => x.metrica === "ventas");
  if (!v) return out;
  if (v.nivel === "insuficiente") {
    out.push(`Hay ${v.n} ${v.n === 1 ? "mes comparado" : "meses comparados"} de ventas. Con menos de 3 no se puede sacar ninguna conclusión: sigue cargando resultados reales.`);
    return out;
  }
  if (v.sesgoPct !== null) {
    const p = Math.round(Math.abs(v.sesgoPct) * 100);
    if (v.sesgoPct <= -0.05) out.push(`Tus ventas reales quedaron en promedio ${p} % por debajo de lo estimado. Tiendes a ser optimista.`);
    else if (v.sesgoPct >= 0.05) out.push(`Tus ventas reales superaron lo estimado en promedio ${p} %. Tus estimaciones han sido prudentes.`);
    else out.push("Tus ventas reales han estado cerca de lo estimado (diferencia media menor a 5 %).");
  }
  out.push(`Lo real cayó dentro del rango adverso–favorable en ${Math.round(v.cobertura * 100)} % de los meses. ${v.cobertura < 0.5 ? "Si es bajo, tus escenarios son muy estrechos: amplía el adverso." : ""}`.trim());
  if (v.nivel === "preliminar") out.push("Es una lectura preliminar (menos de 6 meses): puede cambiar al cargar más datos.");
  return out;
}
