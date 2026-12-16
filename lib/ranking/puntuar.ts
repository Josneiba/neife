import { auc, ajustarLogistico, brier, covarianzas, encogerCovarianza, limitar, media, optimizarCartera, predecirLogistico, rangosPercentiles, desvio, zLogistico, type Cartera, type ModeloLogistico } from "./matematica";
import { UNIVERSO_POR_ID } from "./universo";
import {
  ETIQUETA_CLASIFICACION, FACTORES, SUPUESTOS_RANKING, VARIABLES_LOGISTICA,
  type ActivoUniverso, type Clasificacion, type Clase, type Crudo, type Factor, type FilaEntrenamiento, type SupuestosRanking,
} from "./tipos";

/**
 * Parte «agregadora» del motor: toma el análisis individual de cada activo (Crudo) y lo compara con los demás.
 *  1. Factor Scoring: Value, Growth, Quality, Momentum y Risk como percentiles dentro de la clase de activo.
 *  2. Compuesta S = Σ wi·xi (con las ponderaciones elegidas) y Puntuación final = percentil de S dentro de la clase.
 *  3. Regresión logística: P(superar al S&P 500 en 12 meses), validada con datos que no se usaron para entrenarla.
 *  4. Backtesting walk-forward mensual y optimización de cartera (Markowitz).
 * Son funciones puras: corren en el navegador y se actualizan al llegar cada activo nuevo.
 */

export type MetricaFactor = { id: string; nombre: string; valor: number | null; unidad: "pct" | "x" | "num"; pct: number | null; peso: number };
type DefMetrica = { id: string; nombre: string; unidad: MetricaFactor["unidad"]; mayor: boolean; peso: number; valor: (c: Crudo) => number | null };

const f = <T>(x: T | null | undefined): T | null => (x === undefined ? null : x);
const sigmaDe = (c: Crudo): number | null => { const t = c.tecnico; return t.vol !== null && t.volEwma !== null ? Math.sqrt((t.vol ** 2 + t.volEwma ** 2) / 2) : (t.vol ?? t.volEwma); };
const m = (c: Crudo) => c.fundamentos?.metricas ?? null;

const DEFINICIONES: Record<Factor, DefMetrica[]> = {
  value: [
    { id: "upside", nombre: "Brecha DCF (valor − precio) ÷ precio", unidad: "pct", mayor: true, peso: 2, valor: (c) => f(c.fundamentos?.dcf?.upside) },
    { id: "fcfy", nombre: "Rendimiento del flujo de caja libre", unidad: "pct", mayor: true, peso: 1, valor: (c) => f(m(c)?.fcfYield) },
    { id: "ey", nombre: "Utilidad ÷ precio (1 ÷ P/E)", unidad: "pct", mayor: true, peso: 1, valor: (c) => f(m(c)?.earningsYield) },
    { id: "eve", nombre: "EV/EBITDA", unidad: "x", mayor: false, peso: 1, valor: (c) => f(m(c)?.evEbitda) },
    { id: "pb", nombre: "Precio sobre valor libro", unidad: "x", mayor: false, peso: 0.5, valor: (c) => f(m(c)?.pb) },
  ],
  growth: [
    { id: "crec", nombre: "Crecimiento de ingresos", unidad: "pct", mayor: true, peso: 2, valor: (c) => f(m(c)?.crecIngresos) },
    { id: "r40", nombre: "Regla del 40 (crecimiento + margen de caja)", unidad: "pct", mayor: true, peso: 1, valor: (c) => { const x = m(c); return x && x.crecIngresos !== null && x.margenFcf !== null ? x.crecIngresos + x.margenFcf : null; } },
  ],
  quality: [
    { id: "roic", nombre: "ROIC", unidad: "pct", mayor: true, peso: 2, valor: (c) => f(m(c)?.roic) },
    { id: "mfcf", nombre: "Margen de caja libre", unidad: "pct", mayor: true, peso: 1, valor: (c) => f(m(c)?.margenFcf) },
    { id: "mb", nombre: "Margen bruto", unidad: "pct", mayor: true, peso: 1, valor: (c) => f(m(c)?.margenBruto) },
    { id: "de", nombre: "Deuda ÷ patrimonio", unidad: "x", mayor: false, peso: 1, valor: (c) => f(m(c)?.deudaPatrimonio) },
    { id: "roe", nombre: "ROE", unidad: "pct", mayor: true, peso: 0.5, valor: (c) => f(m(c)?.roe) },
  ],
  momentum: [
    { id: "mom", nombre: "Retorno 12 meses sin el último mes", unidad: "pct", mayor: true, peso: 2, valor: (c) => c.tecnico.mom12_1 },
    { id: "d200", nombre: "Precio frente a su media de 200 días", unidad: "pct", mayor: true, peso: 1, valor: (c) => c.tecnico.dist200 },
    { id: "rs", nombre: "Fuerza relativa 6 m frente al S&P 500", unidad: "pct", mayor: true, peso: 1, valor: (c) => c.tecnico.rs6 },
  ],
  risk: [
    { id: "vol", nombre: "Volatilidad anual", unidad: "pct", mayor: false, peso: 2, valor: sigmaDe },
    { id: "dd", nombre: "Peor caída de los últimos 3 años", unidad: "pct", mayor: false, peso: 1.5, valor: (c) => c.tecnico.maxDD3 },
    { id: "cvar", nombre: "Pérdida diaria en el 5 % peor (CVaR)", unidad: "pct", mayor: false, peso: 1, valor: (c) => c.tecnico.cvar95 },
    { id: "dne", nombre: "Deuda neta ÷ EBITDA", unidad: "x", mayor: false, peso: 1, valor: (c) => f(m(c)?.deudaNetaEbitda) },
    { id: "cob", nombre: "Cobertura de intereses", unidad: "x", mayor: true, peso: 0.5, valor: (c) => f(m(c)?.cobertura) },
  ],
};
/** Mínimo de indicadores disponibles para que un factor cuente. */
const MINIMO: Record<Factor, number> = { value: 2, growth: 1, quality: 2, momentum: 1, risk: 1 };

export type FilaRanking = {
  id: string;
  activo: ActivoUniverso;
  crudo: Crudo;
  factores: Record<Factor, number | null>;
  detalle: Record<Factor, MetricaFactor[]>;
  /** Ponderaciones realmente usadas (%), renormalizadas entre los factores disponibles. */
  pesosUsados: Record<Factor, number>;
  cobertura: number;
  /** S = Σ wi·xi, de 0 a 100. */
  compuesta: number;
  /** Posición (percentil) de la compuesta dentro de su clase, de 0 a 100. */
  puntuacion: number;
  clasificacion: Clasificacion;
  /** Por qué la clasificación quedó más abajo que la que daba el puntaje, si pasó. */
  notaClasificacion: string | null;
  retorno12: number | null;
  probPerdida: number | null;
  probSupera: number | null;
  zLog: number | null;
};

const porPuntaje = (p: number): Clasificacion => (p >= 90 ? "prioridad" : p >= 80 ? "candidata" : p >= 70 ? "observacion" : "descartar");
const ORDEN: Clasificacion[] = ["prioridad", "candidata", "observacion", "descartar"];
const tope = (c: Clasificacion, max: Clasificacion): Clasificacion => (ORDEN.indexOf(c) < ORDEN.indexOf(max) ? max : c);
const bajar = (c: Clasificacion): Clasificacion => ORDEN[Math.min(ORDEN.length - 1, ORDEN.indexOf(c) + 1)]!;

/** Clasificación final: el puntaje manda, pero el riesgo y la falta de datos la pueden rebajar. Devuelve también la razón. */
export function clasificar(puntuacion: number, cobertura: number, retorno12: number | null, probCaida30: number | null, s: SupuestosRanking = SUPUESTOS_RANKING): { clase: Clasificacion; nota: string | null } {
  let c = porPuntaje(puntuacion);
  const base = c;
  const notas: string[] = [];
  if (cobertura < 3) { c = tope(c, "candidata"); if (c !== base) notas.push("pocos factores con datos (<3)"); }
  if (retorno12 === null) { const antes = c; c = tope(c, "observacion"); if (c !== antes) notas.push("sin simulación de retorno"); }
  else if (retorno12 <= s.tasaLibre / 100) { const antes = c; c = tope(c, "observacion"); if (c !== antes) notas.push(`retorno esperado ≤ tasa libre (${s.tasaLibre} %)`); }
  if (probCaida30 !== null && probCaida30 > 0.3 && c !== "descartar") { c = bajar(c); notas.push("más de 30 % de probabilidad de caer 30 %"); }
  return { clase: c, nota: notas.length ? `Bajó desde «${ETIQUETA_CLASIFICACION[base]}»: ${notas.join("; ")}.` : null };
}

// ---------- Regresión logística + validación + backtest ----------

export type Calibracion = { desde: number; hasta: number; predicha: number; real: number; n: number };
export type Validacion = {
  filas: number; activos: number; tasaBase: number;
  auc: number | null; brier: number | null; brierBase: number | null; calibracion: Calibracion[];
  mesesFuera: number;
};
export type BacktestResumen = {
  meses: number; n: number;
  cagr: number; cagrBench: number; cagrUniverso: number;
  sharpe: number | null; sharpeBench: number | null;
  maxDD: number; maxDDBench: number;
  tasaAcierto: number; alfa: number; rotacion: number; costoMensual: number;
  curva: Array<{ mes: number; cartera: number; bench: number; universo: number }>;
};
export type Modelo = {
  logistico: ModeloLogistico | null;
  variables: readonly string[];
  /** β estandarizados (sin la constante), en el orden de `variables`. */
  coeficientes: number[];
  validacion: Validacion | null;
  backtest: BacktestResumen | null;
};

const mesActual = (cs: Crudo[]): number => Math.max(...cs.filter((c) => c.mensual).map((c) => c.mensual!.mes0 + c.mensual!.r.length - 1), 0);
const etiquetaFila = (x: FilaEntrenamiento): 0 | 1 => (x.fwd > x.fwdBench ? 1 : 0);

function ajustar(filas: FilaEntrenamiento[]): ModeloLogistico | null {
  return ajustarLogistico(filas.map((x) => x.x), filas.map(etiquetaFila), 2);
}

/**
 * Entrena el modelo y lo valida «caminando hacia adelante»: en cada mes pasado solo usa lo que ya se sabía entonces
 * (filas con 12 meses de resultado conocido), predice, y recién después compara con lo que pasó. Con esas predicciones
 * fuera de muestra mide AUC, Brier y calibración, y simula una cartera mensual con las 10 mejores.
 * OJO: el universo es el de hoy (sobrevivientes), lo que infla cualquier backtest; y los costos son estimados.
 */
export function entrenarModelo(crudos: Crudo[], opciones: { topN?: number; costo?: number } = {}): Modelo {
  const topN = opciones.topN ?? 10, costo = opciones.costo ?? 0.001;
  const todas: Array<{ id: string; fila: FilaEntrenamiento }> = [];
  for (const c of crudos) for (const fi of c.filas) todas.push({ id: c.id, fila: fi });
  const final = todas.length >= 400 ? ajustar(todas.map((x) => x.fila)) : null;
  const sinModelo: Modelo = { logistico: final, variables: VARIABLES_LOGISTICA, coeficientes: final ? final.beta.slice(1) : [], validacion: null, backtest: null };
  if (!final) return sinModelo;

  const ultimo = mesActual(crudos);
  const mensuales = new Map<string, { mes0: number; r: number[] }>();
  for (const c of crudos) if (c.mensual) mensuales.set(c.id, c.mensual);
  const retDe = (id: string, mes: number): number | null => { const mm = mensuales.get(id); if (!mm) return null; const r = mm.r[mes - mm.mes0]; return r === undefined ? null : r; };
  const spy = crudos.find((c) => c.id === "SPY");
  const porMes = new Map<number, Array<{ id: string; fila: FilaEntrenamiento }>>();
  for (const x of todas) { const a = porMes.get(x.fila.mes) ?? []; a.push(x); porMes.set(x.fila.mes, a); }

  const desde = ultimo - 60, hasta = ultimo - 1;
  const modelos = new Map<number, ModeloLogistico | null>();
  const modeloPara = (mes: number): ModeloLogistico | null => {
    const clave = Math.floor(mes / 3);
    if (!modelos.has(clave)) modelos.set(clave, ajustar(todas.filter((x) => x.fila.mes <= clave * 3 - 12).map((x) => x.fila)));
    return modelos.get(clave) ?? null;
  };

  const pred: number[] = [], real: Array<0 | 1> = [];
  const meses: number[] = [], rc: number[] = [], rb: number[] = [], ru: number[] = [];
  let previa = new Set<string>(), rotaciones: number[] = [];
  for (let mes = desde; mes <= hasta; mes++) {
    const filasMes = porMes.get(mes);
    const mod = modeloPara(mes);
    if (!filasMes || !mod || filasMes.length < topN * 2) continue;
    const ps = filasMes.map((x) => ({ id: x.id, p: predecirLogistico(mod, x.fila.x), y: etiquetaFila(x.fila) }));
    for (const x of ps) { pred.push(x.p); real.push(x.y); }
    const elegidas = [...ps].sort((a, b) => b.p - a.p).map((x) => x.id).filter((id) => retDe(id, mes + 1) !== null).slice(0, topN);
    const todasRet = ps.map((x) => retDe(x.id, mes + 1)).filter((x): x is number => x !== null);
    const sp = spy ? retDe("SPY", mes + 1) : null;
    if (elegidas.length < topN || !todasRet.length || sp === null) continue;
    const act = new Set(elegidas);
    const cambia = previa.size ? [...act].filter((id) => !previa.has(id)).length / topN : 1;
    rotaciones.push(cambia);
    previa = act;
    meses.push(mes + 1);
    rc.push(media(elegidas.map((id) => retDe(id, mes + 1)!)) - costo * cambia * 2);
    rb.push(sp);
    ru.push(media(todasRet));
  }
  const brierBase = real.length ? (() => { const p = media(real); return media(real.map((y) => (p - y) ** 2)); })() : null;
  const bins: Calibracion[] = [];
  if (pred.length >= 100) {
    const ord = pred.map((p, i) => ({ p, y: real[i]! })).sort((a, b) => a.p - b.p);
    const K = 5;
    for (let k = 0; k < K; k++) {
      const tr = ord.slice(Math.floor((k * ord.length) / K), Math.floor(((k + 1) * ord.length) / K));
      if (tr.length) bins.push({ desde: tr[0]!.p, hasta: tr[tr.length - 1]!.p, predicha: media(tr.map((x) => x.p)), real: media(tr.map((x) => x.y)), n: tr.length });
    }
  }
  const validacion: Validacion | null = pred.length >= 100
    ? { filas: todas.length, activos: new Set(todas.map((x) => x.id)).size, tasaBase: media(real), auc: auc(pred, real), brier: brier(pred, real), brierBase, calibracion: bins, mesesFuera: new Set(meses).size }
    : null;

  let backtest: BacktestResumen | null = null;
  if (rc.length >= 12) {
    const crec = (r: number[]) => r.reduce((a, x) => a * (1 + x), 1);
    const cagr = (r: number[]) => crec(r) ** (12 / r.length) - 1;
    const dd = (r: number[]) => { let v = 1, pico = 1, peor = 0; for (const x of r) { v *= 1 + x; pico = Math.max(pico, v); peor = Math.max(peor, 1 - v / pico); } return peor; };
    const sh = (r: number[]) => { const s = desvio(r) * Math.sqrt(12); return s > 0 ? (media(r) * 12 - SUPUESTOS_RANKING.tasaLibre / 100) / s : null; };
    let a = 1, b = 1, u = 1;
    const curva = meses.map((mes, i) => ({ mes, cartera: (a *= 1 + rc[i]!), bench: (b *= 1 + rb[i]!), universo: (u *= 1 + ru[i]!) }));
    backtest = {
      meses: rc.length, n: topN,
      cagr: cagr(rc), cagrBench: cagr(rb), cagrUniverso: cagr(ru),
      sharpe: sh(rc), sharpeBench: sh(rb),
      maxDD: dd(rc), maxDDBench: dd(rb),
      tasaAcierto: rc.filter((x, i) => x > rb[i]!).length / rc.length,
      alfa: (media(rc) - media(rb)) * 12,
      rotacion: media(rotaciones), costoMensual: costo,
      curva,
    };
  }
  return { logistico: final, variables: VARIABLES_LOGISTICA, coeficientes: final.beta.slice(1), validacion, backtest };
}

// ---------- Ranking ----------

export function puntuar(crudos: Crudo[], pesos: Record<Factor, number>, modelo: Modelo | null, s: SupuestosRanking = SUPUESTOS_RANKING): FilaRanking[] {
  const activos = crudos.map((c) => ({ c, a: UNIVERSO_POR_ID.get(c.id) })).filter((x): x is { c: Crudo; a: ActivoUniverso } => !!x.a);
  const clases = new Map<Clase, number[]>();
  activos.forEach((x, i) => { const l = clases.get(x.a.clase) ?? []; l.push(i); clases.set(x.a.clase, l); });

  const detalle = activos.map(() => Object.fromEntries(FACTORES.map((k) => [k, [] as MetricaFactor[]])) as Record<Factor, MetricaFactor[]>);
  const factores = activos.map(() => Object.fromEntries(FACTORES.map((k) => [k, null])) as Record<Factor, number | null>);

  for (const miembros of clases.values()) {
    for (const fac of FACTORES) {
      const defs = DEFINICIONES[fac];
      const pcts = defs.map((d) => rangosPercentiles(miembros.map((i) => d.valor(activos[i]!.c)), d.mayor));
      miembros.forEach((i, k) => {
        const mets: MetricaFactor[] = defs.map((d, j) => ({ id: d.id, nombre: d.nombre, valor: d.valor(activos[i]!.c), unidad: d.unidad, pct: pcts[j]![k] ?? null, peso: d.peso }));
        detalle[i]![fac] = mets;
        const ok = mets.filter((x) => x.pct !== null);
        factores[i]![fac] = ok.length >= MINIMO[fac] ? ok.reduce((a, x) => a + x.pct! * x.peso, 0) / ok.reduce((a, x) => a + x.peso, 0) : null;
      });
    }
  }

  const compuestas = activos.map((_, i) => {
    const disp = FACTORES.filter((k) => factores[i]![k] !== null && pesos[k] > 0);
    const W = disp.reduce((a, k) => a + pesos[k], 0);
    const usados = Object.fromEntries(FACTORES.map((k) => [k, disp.includes(k) && W > 0 ? (pesos[k] / W) * 100 : 0])) as Record<Factor, number>;
    const S = W > 0 ? disp.reduce((a, k) => a + factores[i]![k]! * usados[k] / 100, 0) : 0;
    return { S, usados, cobertura: FACTORES.filter((k) => factores[i]![k] !== null).length };
  });
  const puntos = activos.map(() => 50);
  for (const miembros of clases.values()) {
    const r = rangosPercentiles(miembros.map((i) => compuestas[i]!.S), true);
    miembros.forEach((i, k) => { puntos[i] = r[k] ?? 50; });
  }

  return activos.map(({ c, a }, i) => {
    const sim = c.sim;
    const probSupera = modelo?.logistico && c.tecnico.xLog ? predecirLogistico(modelo.logistico, c.tecnico.xLog) : null;
    const zLog = modelo?.logistico && c.tecnico.xLog ? zLogistico(modelo.logistico, c.tecnico.xLog) : null;
    const cl = clasificar(puntos[i]!, compuestas[i]!.cobertura, sim?.retornoEsperado ?? null, sim?.probCaida30 ?? null, s);
    return {
      id: c.id, activo: a, crudo: c, factores: factores[i]!, detalle: detalle[i]!,
      pesosUsados: compuestas[i]!.usados, cobertura: compuestas[i]!.cobertura,
      compuesta: compuestas[i]!.S, puntuacion: puntos[i]!,
      clasificacion: cl.clase, notaClasificacion: cl.nota,
      retorno12: sim?.retornoEsperado ?? null,
      probPerdida: sim ? 1 - sim.probPositivo : null,
      probSupera, zLog,
    };
  });
}

// ---------- Cartera sugerida ----------
export type PosicionCartera = { id: string; nombre: string; peso: number; retorno: number };
export type CarteraSugerida = Cartera & { posiciones: PosicionCartera[]; mesesComunes: number; objetivo: number };

/** Markowitz sobre las mejores `n` filas: mínima varianza con un retorno objetivo, solo compras y tope por posición. */
export function carteraSugerida(filas: FilaRanking[], n: number, tope: number, objetivoPct: number | null, s: SupuestosRanking = SUPUESTOS_RANKING): CarteraSugerida | null {
  const cand = filas.filter((x) => x.crudo.mensual && x.crudo.sim).slice(0, n);
  if (cand.length < 3) return null;
  const mes0 = Math.max(...cand.map((x) => x.crudo.mensual!.mes0));
  const fin = Math.min(...cand.map((x) => x.crudo.mensual!.mes0 + x.crudo.mensual!.r.length - 1));
  const T = fin - mes0 + 1;
  if (T < 24) return null;
  const series = cand.map((x) => { const mm = x.crudo.mensual!; return mm.r.slice(mes0 - mm.mes0, mes0 - mm.mes0 + T); });
  const cov = encogerCovarianza(covarianzas(series), 0.25).map((fila) => fila.map((v) => v * 12));
  const mu = cand.map((x) => x.crudo.sim!.retornoEsperado);
  const objetivo = objetivoPct !== null ? objetivoPct / 100 : media(mu) * 0.9;
  const cart = optimizarCartera(mu, cov, { objetivo, tope: limitar(tope, 1 / cand.length, 1), rf: s.tasaLibre / 100 });
  return {
    ...cart, mesesComunes: T, objetivo,
    posiciones: cand.map((x, i) => ({ id: x.id, nombre: x.activo.nombre, peso: cart.pesos[i]!, retorno: mu[i]! })).sort((a, b) => b.peso - a.peso),
  };
}
