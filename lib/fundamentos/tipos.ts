/** Cifras de una empresa. Estados financieros en MILLONES de US$ (acciones en millones; precio y dividendo en US$ por acción). */
export const CAMPOS = ["precio", "acciones", "ingresos", "ingresosPrev", "utilBruta", "utilOperativa", "utilNeta", "depreciacion", "cfo", "capex", "id", "caja", "deuda", "patrimonio", "intereses", "dividendoAccion"] as const;
export type Campo = (typeof CAMPOS)[number];
export type Cifras = Record<Campo, number | null>;
export type Origen = Partial<Record<Campo, string>>;

export const cifrasVacias = (): Cifras => Object.fromEntries(CAMPOS.map((c) => [c, null])) as Cifras;

/** Supuestos que la persona puede cambiar. Porcentajes en %, p. ej. 4 = 4 %. */
export type Supuestos = {
  tasaLibre: number;
  retornoExigido: number;
  /** Crecimiento anual esperado de las ganancias, si la persona tiene uno. */
  crecimientoEsperado: number | null;
  impuesto: number;
  crecimientoTerminal: number;
};
export const SUPUESTOS_INICIALES: Supuestos = { tasaLibre: 4, retornoExigido: 10, crecimientoEsperado: null, impuesto: 21, crecimientoTerminal: 2.5 };

export type Banda = "bien" | "medio" | "mal" | "info" | "sin_dato";
export type Grupo = "valoracion" | "expectativas" | "calidad" | "gasto" | "solidez" | "precio";

export type Indicador = {
  id: string;
  grupo: Grupo;
  nombre: string;
  /** La ecuación en palabras y símbolos. */
  formula: string;
  /** La misma ecuación con los números de la empresa. */
  calculo: string | null;
  valor: number | null;
  texto: string;
  banda: Banda;
  lectura: string;
  referencia: string;
};

export type Etiqueta = { texto: string; tono: "bien" | "medio" | "mal" | "info" };
