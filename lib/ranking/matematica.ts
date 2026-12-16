/**
 * Matemática del motor de ranking. Todo son funciones puras (sin red, sin reloj): se prueban con números conocidos.
 * Cubre: estadística básica, regresión lineal múltiple (OLS), regresión logística (Newton/IRLS con penalización),
 * percentiles, simulación Monte Carlo (bootstrap por bloques), métricas de riesgo (Sharpe, Sortino, drawdown, VaR, CVaR,
 * beta) y optimización de cartera de Markowitz (media-varianza, solo compras, con tope por posición).
 */

// ---------- Estadística básica ----------
export const suma = (x: number[]): number => x.reduce((a, b) => a + b, 0);
export const media = (x: number[]): number => (x.length ? suma(x) / x.length : NaN);
export function desvio(x: number[], ddof = 1): number {
  if (x.length <= ddof) return NaN;
  const m = media(x);
  return Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / (x.length - ddof));
}
export const limitar = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
export const finito = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

/** Percentil `p` (0–1) con interpolación lineal. */
export function percentil(ordenado: number[], p: number): number {
  if (!ordenado.length) return NaN;
  const pos = limitar(p, 0, 1) * (ordenado.length - 1);
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return ordenado[lo]! + (ordenado[hi]! - ordenado[lo]!) * (pos - lo);
}

/**
 * Rango percentil (0–100) de cada valor dentro de su grupo. Empates: rango promedio. `null` queda en `null`.
 * Con `mayorEsMejor=false` se invierte (por ejemplo, deuda o volatilidad: menos es mejor).
 */
export function rangosPercentiles(valores: Array<number | null>, mayorEsMejor = true): Array<number | null> {
  const idx = valores.map((v, i) => ({ v, i })).filter((x): x is { v: number; i: number } => finito(x.v));
  const out: Array<number | null> = valores.map(() => null);
  if (idx.length === 0) return out;
  if (idx.length === 1) { out[idx[0]!.i] = 50; return out; }
  idx.sort((a, b) => a.v - b.v);
  let k = 0;
  while (k < idx.length) {
    let j = k;
    while (j + 1 < idx.length && idx[j + 1]!.v === idx[k]!.v) j++;
    const rangoMedio = (k + j) / 2;
    const pct = (rangoMedio / (idx.length - 1)) * 100;
    for (let q = k; q <= j; q++) out[idx[q]!.i] = mayorEsMejor ? pct : 100 - pct;
    k = j + 1;
  }
  return out;
}

// ---------- Álgebra lineal mínima ----------
/** Resuelve A·x = b por eliminación gaussiana con pivoteo parcial. Devuelve null si A es singular. */
export function resolver(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((f, i) => [...f, b[i]!]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r]![c]!) > Math.abs(M[p]![c]!)) p = r;
    if (Math.abs(M[p]![c]!) < 1e-12) return null;
    [M[c], M[p]] = [M[p]!, M[c]!];
    for (let r = c + 1; r < n; r++) {
      const f = M[r]![c]! / M[c]![c]!;
      for (let k = c; k <= n; k++) M[r]![k]! -= f * M[c]![k]!;
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r]![n]!;
    for (let k = r + 1; k < n; k++) s -= M[r]![k]! * x[k]!;
    x[r] = s / M[r]![r]!;
  }
  return x;
}

// ---------- Regresión lineal múltiple (OLS) ----------
export type ResultadoOls = { beta: number[]; r2: number; n: number };
/** R = β0 + β1·X1 + … + ε. `X` sin columna de unos (se agrega). Penalización ridge mínima `lambda` para estabilidad. */
export function regresionLineal(X: number[][], y: number[], lambda = 1e-8): ResultadoOls | null {
  const n = y.length;
  if (n < X[0]!.length + 2) return null;
  const p = X[0]!.length + 1;
  const XtX = Array.from({ length: p }, () => new Array<number>(p).fill(0));
  const Xty = new Array<number>(p).fill(0);
  for (let i = 0; i < n; i++) {
    const f = [1, ...X[i]!];
    for (let a = 0; a < p; a++) {
      Xty[a]! += f[a]! * y[i]!;
      for (let b = 0; b < p; b++) XtX[a]![b]! += f[a]! * f[b]!;
    }
  }
  for (let a = 1; a < p; a++) XtX[a]![a]! += lambda * n;
  const beta = resolver(XtX, Xty);
  if (!beta) return null;
  const ym = media(y);
  let sse = 0, sst = 0;
  for (let i = 0; i < n; i++) {
    const f = [1, ...X[i]!];
    const pred = f.reduce((s, v, k) => s + v * beta[k]!, 0);
    sse += (y[i]! - pred) ** 2;
    sst += (y[i]! - ym) ** 2;
  }
  return { beta, r2: sst > 0 ? 1 - sse / sst : 0, n };
}

// ---------- Regresión logística ----------
export type ModeloLogistico = { beta: number[]; medias: number[]; desvios: number[]; iteraciones: number; convergio: boolean };
const sigmoide = (z: number): number => (z >= 0 ? 1 / (1 + Math.exp(-z)) : Math.exp(z) / (1 + Math.exp(z)));

/**
 * P(Y=1|X) = 1 ÷ (1 + e^−z), z = β0 + β1·X1 + … + βn·Xn. Variables estandarizadas; Newton-Raphson (IRLS) con
 * penalización L2 (`lambda`) para que no explote con variables muy correlacionadas.
 */
export function ajustarLogistico(X: number[][], y: Array<0 | 1>, lambda = 1, maxIter = 30): ModeloLogistico | null {
  const n = y.length;
  if (n < 50) return null;
  const k = X[0]!.length;
  const medias = Array.from({ length: k }, (_, j) => media(X.map((f) => f[j]!)));
  const desvios = Array.from({ length: k }, (_, j) => desvio(X.map((f) => f[j]!)) || 1);
  const Z = X.map((f) => [1, ...f.map((v, j) => (v - medias[j]!) / desvios[j]!)]);
  const p = k + 1;
  let beta = new Array<number>(p).fill(0);
  let convergio = false, it = 0;
  for (; it < maxIter; it++) {
    const g = new Array<number>(p).fill(0);
    const H = Array.from({ length: p }, () => new Array<number>(p).fill(0));
    for (let i = 0; i < n; i++) {
      const z = Z[i]!.reduce((s, v, j) => s + v * beta[j]!, 0);
      const pr = sigmoide(z);
      const w = Math.max(pr * (1 - pr), 1e-6);
      const e = y[i]! - pr;
      for (let a = 0; a < p; a++) {
        g[a]! += Z[i]![a]! * e;
        for (let b = 0; b < p; b++) H[a]![b]! += w * Z[i]![a]! * Z[i]![b]!;
      }
    }
    for (let a = 1; a < p; a++) { g[a]! -= lambda * beta[a]!; H[a]![a]! += lambda; }
    const paso = resolver(H, g);
    if (!paso) return null;
    beta = beta.map((b, j) => b + paso[j]!);
    if (Math.max(...paso.map(Math.abs)) < 1e-6) { convergio = true; it++; break; }
  }
  return { beta, medias, desvios, iteraciones: it, convergio };
}

/** Término z de la logística para una fila (con las variables ya estandarizadas con las medias del entrenamiento). */
export function zLogistico(m: ModeloLogistico, x: number[]): number {
  return m.beta[0]! + x.reduce((s, v, j) => s + ((v - m.medias[j]!) / m.desvios[j]!) * m.beta[j + 1]!, 0);
}
export const predecirLogistico = (m: ModeloLogistico, x: number[]): number => sigmoide(zLogistico(m, x));

/** Área bajo la curva ROC (probabilidad de que un positivo reciba más puntaje que un negativo). 0,5 = azar. */
export function auc(puntajes: number[], y: Array<0 | 1>): number | null {
  const pos: number[] = [], neg: number[] = [];
  puntajes.forEach((s, i) => (y[i] === 1 ? pos : neg).push(s));
  if (!pos.length || !neg.length) return null;
  const orden = puntajes.map((s, i) => ({ s, y: y[i]! })).sort((a, b) => a.s - b.s);
  let rangoPos = 0, i = 0;
  while (i < orden.length) {
    let j = i;
    while (j + 1 < orden.length && orden[j + 1]!.s === orden[i]!.s) j++;
    const rango = (i + j) / 2 + 1;
    for (let q = i; q <= j; q++) if (orden[q]!.y === 1) rangoPos += rango;
    i = j + 1;
  }
  return (rangoPos - (pos.length * (pos.length + 1)) / 2) / (pos.length * neg.length);
}
/** Error cuadrático medio de las probabilidades (Brier). 0 = perfecto; 0,25 = decir siempre 50 %. */
export const brier = (p: number[], y: Array<0 | 1>): number => media(p.map((v, i) => (v - y[i]!) ** 2));

// ---------- Números aleatorios reproducibles ----------
/** mulberry32: generador pequeño y rápido; misma semilla, misma secuencia. */
export function crearAzar(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Semilla estable a partir de un texto (FNV-1a). */
export function semillaDe(texto: string): number {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// ---------- Series de precios ----------
export function retornosSimples(c: number[]): number[] {
  const r: number[] = [];
  for (let i = 1; i < c.length; i++) r.push(c[i - 1]! > 0 ? c[i]! / c[i - 1]! - 1 : 0);
  return r;
}
export function retornosLog(c: number[]): number[] {
  const r: number[] = [];
  for (let i = 1; i < c.length; i++) r.push(c[i - 1]! > 0 && c[i]! > 0 ? Math.log(c[i]! / c[i - 1]!) : 0);
  return r;
}
/** Volatilidad anualizada con media móvil exponencial (RiskMetrics, λ = 0,94) sobre retornos logarítmicos diarios. */
export function volEwma(rl: number[], lambda = 0.94, periodos = 252): number {
  if (rl.length < 20) return NaN;
  let v = media(rl.slice(0, 20).map((x) => x * x));
  for (let i = 20; i < rl.length; i++) v = lambda * v + (1 - lambda) * rl[i]! ** 2;
  return Math.sqrt(v * periodos);
}
/** Mayor caída desde un máximo previo, en fracción positiva (0,35 = −35 %). */
export function maxDrawdown(c: number[]): number {
  let pico = -Infinity, peor = 0;
  for (const x of c) { if (x > pico) pico = x; if (pico > 0) peor = Math.max(peor, 1 - x / pico); }
  return peor;
}
/** Sharpe = (Rp − Rf) ÷ σp, con retornos diarios simples. */
export function sharpeDe(r: number[], rfAnual: number, periodos = 252): number | null {
  if (r.length < 60) return null;
  const sd = desvio(r) * Math.sqrt(periodos);
  return sd > 0 ? (media(r) * periodos - rfAnual) / sd : null;
}
/** Sortino: igual que Sharpe pero penaliza solo las caídas por debajo de la tasa libre. */
export function sortinoDe(r: number[], rfAnual: number, periodos = 252): number | null {
  if (r.length < 60) return null;
  const rf = rfAnual / periodos;
  const dd = Math.sqrt(media(r.map((x) => Math.min(0, x - rf) ** 2))) * Math.sqrt(periodos);
  return dd > 0 ? (media(r) * periodos - rfAnual) / dd : null;
}
/** β = Cov(Ri, Rm) ÷ Var(Rm), sobre las últimas `n` observaciones alineadas. */
export function betaDe(r: number[], rm: number[]): number | null {
  const n = Math.min(r.length, rm.length);
  if (n < 60) return null;
  const a = r.slice(-n), b = rm.slice(-n);
  const ma = media(a), mb = media(b);
  let cov = 0, vm = 0;
  for (let i = 0; i < n; i++) { cov += (a[i]! - ma) * (b[i]! - mb); vm += (b[i]! - mb) ** 2; }
  return vm > 0 ? cov / vm : null;
}
/** Value at Risk y Conditional VaR históricos al nivel `nivel` (0,95), como pérdida positiva en fracción. */
export function varCvar(retornos: number[], nivel = 0.95): { var: number; cvar: number } | null {
  if (retornos.length < 30) return null;
  const o = [...retornos].sort((a, b) => a - b);
  const corte = Math.max(1, Math.floor(o.length * (1 - nivel)));
  const cola = o.slice(0, corte);
  return { var: -percentil(o, 1 - nivel), cvar: -media(cola) };
}

// ---------- Monte Carlo ----------
export type ParamsMonteCarlo = {
  /** Retornos logarítmicos diarios históricos (se usan para la forma de la distribución: colas, asimetría). */
  historicos: number[];
  /** Retorno esperado anual (decimal, 0,12 = 12 %). */
  mu: number;
  /** Volatilidad anual (decimal). */
  sigma: number;
  dias?: number;
  caminos?: number;
  /** Largo del bloque del bootstrap (conserva la agrupación de días buenos y malos). */
  bloque?: number;
  semilla: number;
};
export type ResultadoMonteCarlo = {
  caminos: number;
  /** Retorno final de cada camino (fracción), ordenado. */
  retornos: number[];
  /** Peor caída desde el precio inicial dentro del camino (fracción positiva). */
  caidas: number[];
  media: number;
  mediana: number;
  desvio: number;
};

/**
 * Bootstrap por bloques: arma cada camino pegando bloques de días reales (re-estandarizados a volatilidad `sigma`) y le
 * pone la deriva que corresponde a `mu`. Así se conservan las colas gordas y la asimetría reales del activo, en vez de
 * suponer una campana perfecta. La calidad del resultado depende de `mu` y `sigma`: son supuestos, no datos.
 */
export function monteCarlo(p: ParamsMonteCarlo): ResultadoMonteCarlo | null {
  const dias = p.dias ?? 252, N = p.caminos ?? 10_000, B = Math.max(1, p.bloque ?? 10);
  const h = p.historicos.filter(finito);
  if (h.length < 120 || !(p.sigma > 0) || !(p.mu > -0.99)) return null;
  const m = media(h), s = desvio(h);
  if (!(s > 0)) return null;
  const z = h.map((x) => (x - m) / s);
  const sd = p.sigma / Math.sqrt(252);
  const drift = (Math.log(1 + p.mu) - (p.sigma ** 2) / 2) / 252;
  const azar = crearAzar(p.semilla);
  const retornos = new Array<number>(N), caidas = new Array<number>(N);
  const maxIni = z.length - B;
  for (let c = 0; c < N; c++) {
    let acum = 0, minimo = 0, t = 0;
    while (t < dias) {
      const ini = Math.floor(azar() * (maxIni + 1));
      for (let b = 0; b < B && t < dias; b++, t++) {
        acum += drift + sd * z[ini + b]!;
        if (acum < minimo) minimo = acum;
      }
    }
    retornos[c] = Math.exp(acum) - 1;
    caidas[c] = 1 - Math.exp(minimo);
  }
  const ordenados = [...retornos].sort((a, b) => a - b);
  return { caminos: N, retornos: ordenados, caidas, media: media(retornos), mediana: percentil(ordenados, 0.5), desvio: desvio(retornos) };
}

/** Fracción de caminos que cumple la condición. */
export const probabilidad = (xs: number[], cond: (x: number) => boolean): number => xs.filter(cond).length / xs.length;

/**
 * Tres escenarios con probabilidades 25 / 50 / 25: promedio del cuarto peor, de la mitad central y del cuarto mejor de
 * los caminos simulados. Con esta partición, E(R) = Σ Pi·Ri coincide exactamente con el promedio de la simulación.
 */
export function escenarios(ordenados: number[]): Array<{ nombre: "Pesimista" | "Base" | "Optimista"; prob: number; retorno: number }> {
  const n = ordenados.length, q1 = Math.floor(n * 0.25), q3 = Math.floor(n * 0.75);
  return [
    { nombre: "Optimista", prob: 0.25, retorno: media(ordenados.slice(q3)) },
    { nombre: "Base", prob: 0.5, retorno: media(ordenados.slice(q1, q3)) },
    { nombre: "Pesimista", prob: 0.25, retorno: media(ordenados.slice(0, q1)) },
  ];
}

// ---------- Optimización de cartera (Markowitz) ----------
/** Matriz de covarianzas muestral de series alineadas (cada fila = un activo). */
export function covarianzas(series: number[][]): number[][] {
  const n = series.length;
  const medias = series.map(media);
  const T = series[0]?.length ?? 0;
  const C = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (let i = 0; i < n; i++) for (let j = i; j < n; j++) {
    let s = 0;
    for (let t = 0; t < T; t++) s += (series[i]![t]! - medias[i]!) * (series[j]![t]! - medias[j]!);
    C[i]![j] = C[j]![i] = s / Math.max(1, T - 1);
  }
  return C;
}
/** Encoge hacia una matriz de correlación constante (Ledoit-Wolf simplificado): evita pesos extremos por ruido muestral. */
export function encogerCovarianza(C: number[][], intensidad = 0.25): number[][] {
  const n = C.length;
  const sd = C.map((f, i) => Math.sqrt(Math.max(f[i]!, 1e-12)));
  let rho = 0, cuenta = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { rho += C[i]![j]! / (sd[i]! * sd[j]!); cuenta++; }
  rho = cuenta ? rho / cuenta : 0;
  return C.map((f, i) => f.map((v, j) => (i === j ? v : (1 - intensidad) * v + intensidad * rho * sd[i]! * sd[j]!)));
}

/** Proyección de `v` sobre {w : Σw = 1, 0 ≤ w ≤ tope}. Bisección sobre el desplazamiento. */
export function proyectarSimplexTope(v: number[], tope: number): number[] {
  const n = v.length;
  const t = Math.max(tope, 1 / n);
  const f = (tau: number) => suma(v.map((x) => limitar(x - tau, 0, t)));
  let lo = Math.min(...v) - t - 1, hi = Math.max(...v) + 1;
  for (let i = 0; i < 100; i++) { const mid = (lo + hi) / 2; if (f(mid) > 1) lo = mid; else hi = mid; }
  const tau = (lo + hi) / 2;
  return v.map((x) => limitar(x - tau, 0, t));
}

export type Cartera = { pesos: number[]; retorno: number; volatilidad: number; sharpe: number | null; objetivoAlcanzado: boolean };
/**
 * min wᵀΣw  sujeto a  wᵀμ ≥ R_objetivo, Σw = 1, 0 ≤ w ≤ tope.
 * Descenso de gradiente proyectado con penalización cuadrática de la restricción de retorno. Si el objetivo no se puede
 * alcanzar con el tope de posición, se usa el mejor retorno posible y se marca `objetivoAlcanzado=false`.
 */
export function optimizarCartera(mu: number[], cov: number[][], opciones: { objetivo: number; tope: number; rf?: number }): Cartera {
  const n = mu.length;
  const { tope } = opciones;
  const rf = opciones.rf ?? 0;
  // Retorno máximo posible con el tope: llenar de mayor a menor μ.
  const orden = mu.map((m, i) => ({ m, i })).sort((a, b) => b.m - a.m);
  let restante = 1, maxRet = 0;
  for (const { m } of orden) { const w = Math.min(tope, restante); maxRet += w * m; restante -= w; if (restante <= 1e-12) break; }
  const objetivo = Math.min(opciones.objetivo, maxRet * 0.999);
  const alcanzado = opciones.objetivo <= maxRet;
  const trazaMax = Math.max(...cov.map((f, i) => f[i]!), 1e-6);
  let w = new Array<number>(n).fill(1 / n);
  // Penalización creciente (50 → 50 000): cada etapa parte de la solución de la anterior, así la restricción de retorno
  // se cumple casi exactamente sin que el descenso se vuelva lento desde el inicio.
  for (const rho of [50, 500, 5000, 50_000]) {
    const L = 2 * (trazaMax * n + rho * suma(mu.map((m) => m * m)));
    const paso = 1 / Math.max(L, 1e-6);
    for (let it = 0; it < 3000; it++) {
      const Sw = cov.map((f) => f.reduce((s, v, j) => s + v * w[j]!, 0));
      const falta = Math.max(0, objetivo - w.reduce((s, x, i) => s + x * mu[i]!, 0));
      const grad = w.map((_, i) => 2 * Sw[i]! - 2 * rho * falta * mu[i]!);
      const nuevo = proyectarSimplexTope(w.map((x, i) => x - paso * grad[i]!), tope);
      const cambio = Math.max(...nuevo.map((x, i) => Math.abs(x - w[i]!)));
      w = nuevo;
      if (cambio < 1e-11) break;
    }
  }
  const retorno = w.reduce((s, x, i) => s + x * mu[i]!, 0);
  const varianza = w.reduce((s, x, i) => s + x * cov[i]!.reduce((q, v, j) => q + v * w[j]!, 0), 0);
  const volatilidad = Math.sqrt(Math.max(varianza, 0));
  return { pesos: w, retorno, volatilidad, sharpe: volatilidad > 0 ? (retorno - rf) / volatilidad : null, objetivoAlcanzado: alcanzado && retorno >= opciones.objetivo - 1e-3 };
}
