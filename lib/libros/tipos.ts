/**
 * Tipos de los «libros de orientación». Todo este módulo es autocontenido: no depende de la base de datos
 * ni de otras partes del sitio, y nada de lo que se responde se guarda.
 */

export type LibroClave = "urgencia" | "laboral" | "arriendo" | "consumidor" | "familia" | "deudas" | "documentos";
export type LibroAsistente = "laboral" | "arriendo" | "consumidor" | "familia" | "deudas";

/** Un valor ya interpretado: opción, fecha ISO, monto, número, sí/no, lista de opciones o «no sé» (null). */
export type Valor = string | number | boolean | string[] | null;
export type Respuestas = Record<string, Valor>;

export type Opcion = { id: string; texto: string; claves: string[] };

export type TipoPregunta = "opcion" | "si_no" | "fecha" | "monto" | "numero" | "multi";

export type Pregunta = {
  id: string;
  tipo: TipoPregunta;
  texto: string | ((r: Respuestas) => string);
  ayuda?: string | ((r: Respuestas) => string);
  opciones?: Opcion[] | ((r: Respuestas) => Opcion[]);
  /** Solo se pregunta si devuelve true (o si no existe). */
  si?: (r: Respuestas) => boolean;
  /** Las preguntas clave no se pueden saltar. */
  obligatoria?: boolean;
  /** La fecha puede estar en el futuro (audiencias, plazos). */
  futuro?: boolean;
  ejemplo?: string;
};

export type Interpretacion =
  | { ok: true; valor: Valor; eco: string; aprox?: boolean }
  | { ok: false; ayuda: string };

export type TonoPlazo = "ok" | "pronto" | "urgente" | "vencido";

export type PlazoRes = {
  id: string;
  titulo: string;
  /** limite: hay que actuar antes · prescripcion: pasado el plazo suele favorecer al deudor · hito: fecha informativa. */
  tipo: "limite" | "prescripcion" | "hito";
  fecha: string;
  restantes: number;
  tono: TonoPlazo;
  texto: string;
  base: string;
  aprox: boolean;
};

export type Hallazgo = { id: string; texto: string; norma?: string };
export type Accion = { id: string; texto: string; cuando: string };
export type ItemPrueba = { id: string; texto: string; clave: boolean; tengo: boolean };
export type Alerta = { id: string; texto: string };

export type Via = {
  id: string;
  nombre: string;
  paraQue: string;
  gratis: boolean;
  cuando: string;
  lleva: string[];
  url?: string;
  fono?: string;
};

export type OpcionEscenario = { nombre: string; encaja: string; pros: string[]; contras: string[] };
export type Escenario = { id: string; titulo: string; intro: string; opciones: OpcionEscenario[]; nota?: string };

export type LineaCalculo = { concepto: string; monto: number; detalle: string };
export type Calculo = {
  titulo: string;
  lineas: LineaCalculo[];
  total: number;
  avisos: string[];
  /** Segundo escenario (p. ej. «si un tribunal declara injustificado el despido»). */
  alternativo?: { titulo: string; lineas: LineaCalculo[]; total: number };
};

export type Cita = { clave: string; nombre: string; detalle: string; url: string };

export type Resultado = {
  libro: LibroAsistente;
  situacion: string;
  resumen: string[];
  favor: Hallazgo[];
  contra: Hallazgo[];
  acciones: Accion[];
  plazos: PlazoRes[];
  alertas: Alerta[];
  pruebas: ItemPrueba[];
  documentos: string[];
  /** Identificadores de instituciones (ver instituciones.ts), en el orden sugerido. */
  vias: string[];
  escenarios: Escenario[];
  calculo: Calculo | null;
  fuentes: Cita[];
  /** true si hay un plazo urgente o vencido, o una situación de riesgo inmediato. */
  urgente: boolean;
  /** Si es true, la persona describió violencia o riesgo: se prioriza la ruta de emergencia. */
  emergencia: boolean;
  generado: string;
};

export type RespuestaAnalisis = { ok: true; resultado: Resultado; origen: "servidor" | "dispositivo" } | { ok: false; error: string };
