/**
 * Tipos del motor de inteligencia de negocios. Todo lo que el motor muestra lleva una etiqueta que dice de dónde sale:
 * un dato observado no es lo mismo que un supuesto, y una proyección no es un resultado.
 */
export type Etiqueta = "OBSERVED" | "USER_PROVIDED" | "DERIVED" | "ESTIMATED" | "FORECAST" | "ASSUMPTION";

/** Versión del algoritmo: cada estudio guarda la suya para poder reproducirlo. Sube cuando cambia una fórmula o regla. */
export const VERSION_ALGORITMO = "motor-1.0.0";

export type TipoEstudio = "desde_cero" | "existente" | "expansion";
export type EstadoEvidencia = "evidencia_insuficiente" | "no_recomendable" | "requiere_validacion" | "viable_condiciones" | "consistente";

/** Qué respalda la demanda supuesta. «Hay pocos competidores» no cuenta como señal. */
export type SenalDemanda = "ninguna" | "supuesto" | "prueba_propia" | "historial";

export type Escenario = {
  /** Multiplicador del volumen central (1 = igual). */
  volumen: number;
  precio: number;
  costoVariable: number;
  costosFijos: number;
  /** Meses de retraso antes de la primera venta (los costos fijos igual corren). */
  retrasoMeses: number;
};

export type SupuestosEstudio = {
  tipo: TipoEstudio;
  horizonteMeses: number;
  /** Primer mes del estudio, «AAAA-MM». */
  inicioPeriodo: string;
  /** Equipamiento, habilitación, permisos, inventario inicial… se paga antes del primer mes. Pesos chilenos. */
  inversionInicial: number;
  capitalDisponible: number;
  precioUnitario: number;
  /** Costo directo y variable por unidad vendida. */
  costoVariableUnitario: number;
  costosFijosMensuales: number;
  /** Unidades por mes cuando el negocio ya está estable. */
  unidadesMesCentral: number;
  /** Tope de unidades por mes que el negocio puede atender; null si no se conoce. */
  capacidadUnidadesMes: number | null;
  mesesRampa: number;
  /** % del volumen estable que se vende el primer mes (luego sube en línea recta hasta 100 %). */
  rampaInicialPct: number;
  diasCobro: number;
  diasPago: number;
  /** % sobre el resultado positivo de cada mes. 0 = no se consideran impuestos (el estudio lo advierte). */
  impuestoPct: number;
  /** Tasa anual para calcular valor presente neto; null = no se calcula. */
  tasaDescuentoAnual: number | null;
  senalDemanda: SenalDemanda;
  /** Multiplica el volumen en todos los escenarios. Se sugiere desde el historial propio, nunca se aplica solo. */
  factorRealismo: number;
  adverso: Escenario;
  favorable: Escenario;
};

export type FilaMes = {
  periodo: string;
  unidades: number;
  ingresos: number;
  costosVariables: number;
  costosFijos: number;
  /** Ingresos − costos variables − costos fijos, antes de impuestos. */
  resultado: number;
  impuesto: number;
  /** Cobros − pagos del mes (sin la inversión inicial). */
  flujo: number;
  /** Caja acumulada partiendo de −inversión inicial. */
  cajaAcum: number;
};

export type ResumenEscenario = {
  unidadesMesEstable: number;
  mcUnitario: number;
  mcPct: number | null;
  beUnidades: number | null;
  beVentas: number | null;
  resultadoAcumulado: number;
  cajaFinal: number;
  cajaMinima: number;
  capitalRequerido: number;
  /** Meses hasta que la caja acumulada vuelve a cero; null si no ocurre dentro del horizonte. */
  mesesRecuperacion: number | null;
  vpn: number | null;
};

export type ProyeccionEscenario = { filas: FilaMes[]; resumen: ResumenEscenario };
export type NombreEscenario = "adverso" | "central" | "favorable";

export type Sensibilidad = { id: string; texto: string; deltaResultado: number; deltaCapital: number; mesesRecuperacion: number | null };

export type Evidencia = {
  estado: EstadoEvidencia;
  /** Por qué se llegó a ese estado, en frases. */
  motivos: string[];
  /** Condiciones concretas bajo las que el negocio sería viable (solo en «viable bajo condiciones»). */
  condiciones: string[];
  advertencias: string[];
};

export type ResultadoEstudio = {
  algoritmo: string;
  escenarios: Record<NombreEscenario, ProyeccionEscenario>;
  sensibilidad: Sensibilidad[];
  evidencia: Evidencia;
};

export type MetricaPrediccion = "ventas" | "costos_variables" | "costos_fijos" | "unidades" | "resultado";
export type MetricaReal = "ventas" | "costos_variables" | "costos_fijos" | "unidades";
export const METRICAS_REALES: readonly MetricaReal[] = ["ventas", "costos_variables", "costos_fijos", "unidades"];
export const METRICAS_PREDICCION: readonly MetricaPrediccion[] = ["ventas", "costos_variables", "costos_fijos", "unidades", "resultado"];

export type Prediccion = { estudioVersion: number; creadoMs: number; metrica: MetricaPrediccion; periodo: string; bajo: number; central: number; alto: number };
export type Real = { periodo: string; metrica: MetricaReal; valor: number };
