import type { Mercado } from "@/lib/bolsa/tipos";

/** Clase de activo para comparar «peras con peras»: los percentiles de cada factor se calculan dentro de la clase. */
export type Clase = "accion" | "etf" | "materia" | "divisa" | "cripto";

export type ActivoUniverso = {
  /** Símbolo de Yahoo Finance (también es el identificador). */
  id: string;
  nombre: string;
  mercado: Mercado;
  clase: Clase;
  grupo: string;
  /** ¿Se pueden pedir estados financieros a la SEC? Solo empresas de EE. UU. que presentan 10-K. */
  sec: boolean;
  /** Texto para abrirlo en /inversion/analizar. */
  q: string;
};

/** Supuestos del modelo. Se muestran en pantalla: son los que más mueven los resultados. */
export type SupuestosRanking = {
  /** Tasa libre de riesgo anual, en %. */
  tasaLibre: number;
  /** Prima de riesgo del mercado accionario, en %. */
  primaRiesgo: number;
  /** Retorno exigido (tasa de descuento del DCF), en %. */
  retornoExigido: number;
  crecimientoTerminal: number;
  impuesto: number;
  /** Fracción de la brecha entre valor intrínseco y precio que se supone que se cierra en 12 meses. */
  cierreBrecha: number;
  /** Prima anual máxima atribuida a momentum (±). */
  primaMomentum: number;
  /** Prima anual máxima atribuida a calidad (±). */
  primaCalidad: number;
};
export const SUPUESTOS_RANKING: SupuestosRanking = {
  tasaLibre: 4, primaRiesgo: 5, retornoExigido: 10, crecimientoTerminal: 2.5, impuesto: 21,
  cierreBrecha: 0.25, primaMomentum: 3, primaCalidad: 1.5,
};

export type Factor = "value" | "growth" | "quality" | "momentum" | "risk";
export const FACTORES: Factor[] = ["value", "growth", "quality", "momentum", "risk"];
export const NOMBRE_FACTOR: Record<Factor, string> = { value: "Value", growth: "Growth", quality: "Quality", momentum: "Momentum", risk: "Risk" };
export const PESOS_INICIALES: Record<Factor, number> = { value: 20, growth: 25, quality: 25, momentum: 15, risk: 15 };

/** Variables de precio con las que se entrena la regresión logística (todas calculables en cualquier fecha del pasado). */
export const VARIABLES_LOGISTICA = ["Momentum 12-1", "Momentum 3 m", "Volatilidad 3 m", "Caída desde máx. 52 s", "Distancia a media 200 d"] as const;

/** Una fila de entrenamiento: variables al cierre de un mes y lo que pasó 12 meses después. */
export type FilaEntrenamiento = {
  /** Mes como número de meses desde 1970 (año·12 + mes), para alinear activos entre sí. */
  mes: number;
  x: [number, number, number, number, number];
  /** Retorno del activo y del S&P 500 en los 12 meses siguientes (fracción). */
  fwd: number;
  fwdBench: number;
};

export type Tecnico = {
  /** Retorno 12 meses sin el último mes (fracción). */
  mom12_1: number | null;
  mom6: number | null;
  mom3: number | null;
  /** Precio ÷ media de 200 días − 1. */
  dist200: number | null;
  /** Precio ÷ media de 50 días − 1. */
  dist50: number | null;
  /** Retorno 6 m del activo menos el del S&P 500 (fuerza relativa). */
  rs6: number | null;
  vol: number | null;
  volEwma: number | null;
  maxDD3: number | null;
  /** Caída desde el máximo de 52 semanas (fracción positiva). */
  caidaMax52: number | null;
  beta: number | null;
  var95: number | null;
  cvar95: number | null;
  sharpe1: number | null;
  sortino1: number | null;
  rsi: number | null;
  tendencia: "alcista" | "bajista" | "lateral";
  /** Variables para la logística, en el orden de VARIABLES_LOGISTICA. */
  xLog: number[] | null;
};

export type MetricasFundamentales = {
  pe: number | null; evEbitda: number | null; pb: number | null; fcfYield: number | null; earningsYield: number | null;
  roic: number | null; roe: number | null; margenFcf: number | null; margenBruto: number | null; margenOperativo: number | null;
  deudaPatrimonio: number | null; deudaNetaEbitda: number | null; cobertura: number | null; crecIngresos: number | null;
  cierre: string | null;
};
export type Dcf = {
  /** Valor intrínseco por acción (US$). */
  valorAccion: number;
  /** (valor − precio) ÷ precio. */
  upside: number;
  /** (valor − precio) ÷ valor: el «margen de seguridad» clásico. */
  margenSeguridad: number;
  fcf: number;
  g: number;
  r: number;
  gt: number;
  acciones: number;
  /** Rango de valor por acción al mover la tasa y el crecimiento (análisis de sensibilidad). */
  minimo: number;
  maximo: number;
  /** Matriz de sensibilidad: filas = tasa, columnas = crecimiento. */
  matriz: { tasas: number[]; crecimientos: number[]; valores: number[][] };
};

export type Simulacion = {
  caminos: number;
  mu: number;
  sigma: number;
  /** Cómo se armó mu (para mostrarlo). */
  componentesMu: Array<{ nombre: string; valor: number; nota: string }>;
  retornoEsperado: number;
  mediana: number;
  p5: number; p25: number; p75: number; p95: number;
  probPositivo: number;
  probDuplicar: number;
  probPerder10: number;
  probPerder30: number;
  probCaida20: number;
  probCaida30: number;
  probCaida50: number;
  probSuperaBench: number;
  var95: number;
  cvar95: number;
  escenarios: Array<{ nombre: "Pesimista" | "Base" | "Optimista"; prob: number; retorno: number }>;
  /** Histograma del retorno a 12 meses (20 intervalos) para dibujar la distribución. */
  histograma: { desde: number; hasta: number; cuenta: number[] };
};

export type Entrada = {
  veredicto: "comprar" | "esperar" | "evitar";
  motivo: string;
  precio: number;
  objetivo: number;
  techo: number;
  piso: number;
  ideal: number;
  stop: number;
  topeRB: number;
  topeValor: number | null;
  atr: number;
  rrIdeal: number;
  rrActual: number;
  ganancia: number;
  perdida: number;
  sigmaMes: number;
  probTecho21: number;
  probIdeal21: number;
  probPiso21: number;
  soporte: { nombre: string; precio: number } | null;
  params: { m: number; k: number; margenValor: number };
  niveles: Array<{
    id: string;
    rol: "objetivo" | "tope" | "zona" | "stop" | "soporte";
    nombre: string;
    nota: string;
    precio: number;
    dist: number;
    prob21: number;
  }>;
};

export type Crudo = {
  id: string;
  precio: number;
  /** Moneda de cotización, si la fuente la informa. */
  moneda: string | null;
  /** Fecha de la última vela cerrada (ms). */
  t: number;
  dias: number;
  tecnico: Tecnico;
  fundamentos: { metricas: MetricasFundamentales; dcf: Dcf | null; nombre: string; origen: string } | null;
  /** Por qué no hay fundamentos, si el activo debería tenerlos. */
  sinFundamentos: string | null;
  sim: Simulacion | null;
  entrada: Entrada | null;
  /** Retornos mensuales de los últimos 60 meses con su mes de inicio (para covarianzas entre activos). */
  mensual: { mes0: number; r: number[] } | null;
  filas: FilaEntrenamiento[];
};

export type FalloActivo = { id: string; error: string };
export type RespuestaLote = { ok: true; crudos: Crudo[]; fallos: FalloActivo[]; t: number } | { ok: false; error: string };

export type Clasificacion = "prioridad" | "candidata" | "observacion" | "descartar";
export const ETIQUETA_CLASIFICACION: Record<Clasificacion, string> = {
  prioridad: "Prioridad de investigación",
  candidata: "Candidata a compra",
  observacion: "En observación",
  descartar: "Descartar",
};
