/**
 * Tipos compartidos de las herramientas públicas de Propiedades.
 * Todo lo que describe una herramienta (campos, textos, reglas) es serializable, para que la página del servidor
 * pueda pasárselo a los motores del navegador; las funciones viven en registros por nombre (ver calculos/index.ts).
 */

export type GrupoId = "propietario" | "arrendatario" | "comprar" | "vender" | "corredores" | "todos";
export type MotorId = "calculadora" | "checklist" | "reglas" | "documento" | "plazos" | "mapa" | "busqueda";
export type FrenteAOtros = "Nueva" | "Mejora" | "Ya existe";
export type IdHerramienta =
  | "P01" | "P02" | "P03" | "P04" | "P05" | "P06" | "P07" | "P08" | "P09" | "P10" | "P11" | "P12" | "P13" | "P14"
  | "P15" | "P16" | "P17" | "P18" | "P19" | "P20" | "P21" | "P22" | "P23" | "P24" | "P25" | "P26" | "P27";

export type Grupo = {
  id: GrupoId;
  /** Nombre completo, como en el catálogo. */
  nombre: string;
  /** Etiqueta corta para la barra inferior y las pestañas. */
  corto: string;
  /** Pregunta que ve la persona en la portada. */
  pregunta: string;
  icono: "propiedad" | "usuario" | "edificio" | "negocio" | "usuarios" | "globo";
};

export type FichaHerramienta = {
  id: IdHerramienta;
  slug: string;
  grupo: GrupoId;
  titulo: string;
  /** Qué entrega, en una línea. */
  entrega: string;
  /** Una línea de ayuda (máximo) bajo el título. */
  ayuda: string;
  frente: FrenteAOtros;
  fase: 1 | 2 | 3 | 4;
  motores: MotorId[];
  /** Otros grupos donde aparece como atajo. */
  atajos?: { grupo: GrupoId; titulo?: string }[];
  /** Palabras extra para el buscador. */
  busca?: string[];
};

export type Recorrido = {
  nombre: string;
  titulo: string;
  grupo: GrupoId;
  bajada: string;
  pasos: IdHerramienta[];
};

/* ---------- Estado compartido entre herramientas ---------- */

export type TipoPropiedad = "casa" | "departamento" | "otro";
export type DatosPropiedad = {
  comuna: string;
  tipo: TipoPropiedad | "";
  precio: number | null;
  renta: number | null;
  superficie: number | null;
};
export type ClaveCompartida = keyof DatosPropiedad;

/* ---------- Campos ---------- */

type Base = {
  id: string;
  etiqueta: string;
  ayuda?: string;
  opcional?: boolean;
  /** Solo se muestra si otro campo tiene este valor. */
  visibleSi?: { campo: string; igual: string | boolean | number | string[] };
};

export type Campo =
  | (Base & { tipo: "pesos"; defecto?: number; min?: number; max?: number; compartido?: ClaveCompartida })
  | (Base & { tipo: "numero"; defecto?: number; min?: number; max?: number; sufijo?: string; decimales?: number; compartido?: ClaveCompartida })
  | (Base & { tipo: "entero"; defecto?: number; min?: number; max?: number; sufijo?: string })
  | (Base & { tipo: "porcentaje"; defecto?: number; min?: number; max?: number })
  | (Base & { tipo: "opcion"; opciones: { valor: string; texto: string }[]; defecto?: string; compartido?: ClaveCompartida })
  | (Base & { tipo: "si_no"; defecto?: boolean })
  | (Base & { tipo: "fecha"; defecto?: "hoy" | string })
  | (Base & { tipo: "comuna"; compartido?: "comuna" })
  | (Base & { tipo: "texto"; max: number; multilinea?: boolean; marcador?: string })
  | (Base & { tipo: "filas"; min: number; max: number; columnas: Campo[]; textoAgregar?: string });

export type ValorCampo = string | number | boolean | null | Record<string, unknown>[];
export type Entrada = Record<string, unknown>;

/* ---------- Resultado ---------- */

export type Aviso = { nivel: "info" | "atencion" | "alerta"; texto: string };
export type Fila = { etiqueta: string; valor: string; destacado?: boolean; nota?: string };
export type PasoLinea = { fecha: string | null; titulo: string; detalle: string; cita?: string; tipo?: "hecho" | "plazo" | "accion" };
export type EventoCalendario = { uid: string; fecha: string; titulo: string; descripcion?: string };
export type Carta = { titulo: string; texto: string };

export type Salida = {
  principal: { etiqueta: string; valor: string; nota?: string; tono?: "ok" | "atencion" | "alerta" };
  filas?: Fila[];
  avisos?: Aviso[];
  /** Cómo se calculó, en pasos cortos (va en el bloque plegable). */
  como?: string[];
  /** Ids de cita (data/propiedades/citas.json). */
  citas?: string[];
  /** Parámetros con fecha que se usaron (claves de parametros.json). */
  parametros?: string[];
  linea?: PasoLinea[];
  calendario?: EventoCalendario[];
  cartas?: Carta[];
  documento?: DocumentoPdf;
  /** Líneas para el resumen descargable de un recorrido. */
  resumen?: string[];
};
export type Faltan = { faltan: string[] };

export type Contexto = {
  uf: number;
  utm: number;
  /** Fecha de hoy en Chile, AAAA-MM-DD. */
  hoy: string;
  marca: Marca | null;
  /** Datos compartidos por todas las herramientas (comuna, precio…). */
  compartidos: DatosPropiedad;
};
export type FuncionCalculo = (entrada: Entrada, ctx: Contexto) => Salida | Faltan;
export const faltan = (x: Salida | Faltan): x is Faltan => "faltan" in x;

/* ---------- Documento (PDF) ---------- */

export type Bloque =
  | { t: "h"; texto: string }
  | { t: "p"; texto: string }
  | { t: "nota"; texto: string }
  | { t: "lista"; items: string[] }
  | { t: "tabla"; filas: [string, string][] }
  | { t: "cifra"; etiqueta: string; valor: string; nota?: string }
  | { t: "aviso"; texto: string }
  | { t: "firmas"; etiquetas: string[] }
  | { t: "cita"; texto: string };

export type DocumentoPdf = {
  titulo: string;
  subtitulo?: string;
  bloques: Bloque[];
  /** Nombre del archivo sin extensión. */
  archivo: string;
};

export type Marca = { nombre: string; telefono: string; correo: string; logo?: string };

/* ---------- Definiciones de cada herramienta ---------- */

export type DefCalculadora = {
  motor: "calculadora";
  campos: Campo[];
  /** Nombre en CALCULOS (calculos/index.ts). */
  calculo: string;
  /** Texto del botón de descarga cuando hay documento. */
  textoPdf?: string;
  /** Si el resultado trae cartas o texto para copiar. */
  vistaPrevia?: boolean;
};

export type ItemChecklist = {
  id: string;
  texto: string;
  donde?: string;
  costo?: string;
  alerta?: string;
  cita?: string;
  critico?: boolean;
  /** Muestra un campo de nota (y de foto si la lista las admite). */
  nota?: boolean;
};
export type DefChecklist = {
  motor: "checklist";
  /** Clave para guardar el avance en el navegador. */
  clave: string;
  grupos: { titulo: string; items: ItemChecklist[] }[];
  fotos?: boolean;
  /** Etiqueta del porcentaje, p. ej. «preparación». */
  etiquetaAvance: string;
  /** Si es verdadero, ofrece el PDF del estado de la lista. */
  pdf?: { titulo: string; subtitulo?: string };
};

export type PreguntaBandera = {
  id: string;
  pregunta: string;
  nivel: "alta" | "media" | "baja";
  porque: string;
  que_hacer: string;
  cita?: string;
  /** Herramienta o documento que ayuda a comprobarlo. */
  prueba?: string;
};
export type ReglaTexto = {
  id: string;
  tema: string;
  explicacion: string;
  patrones: string[];
  presente?: { si: string; no_si?: string; nivel: "alta" | "media" | "baja" | "info"; texto: string }[];
  ausente?: { nivel: "alta" | "media" | "baja" | "info"; texto: string };
  citas?: string[];
};
export type ItemGuia = { id: string; seccion: string; texto: string; semaforo: "habitual" | "cuidado" | "evitar"; porque: string; cita?: string };
export type Termino = { termino: string; definicion: string; ejemplo: string };
export type DefReglas =
  | { motor: "reglas"; modo: "texto"; reglas: ReglaTexto[]; textoVacio: string; noEvalua: string[]; pdf: { titulo: string } }
  | { motor: "reglas"; modo: "preguntas"; preguntas: PreguntaBandera[]; pdf: { titulo: string } }
  | { motor: "reglas"; modo: "guia"; items: ItemGuia[]; secciones: { id: string; titulo: string; bajada?: string }[] };

export type DefActa = { motor: "acta"; habitaciones: string[]; elementos: string[] };
export type DefBusqueda = { motor: "busqueda"; fuente: "glosario"; terminos: Termino[] } | { motor: "busqueda"; fuente: "asistente" };
export type DefMapa = { motor: "mapa" };
export type DefCompuesta = { motor: "compuesta"; partes: { titulo: string; def: DefHerramienta }[] };

export type DefHerramienta = DefCalculadora | DefChecklist | DefReglas | DefActa | DefBusqueda | DefMapa | DefCompuesta;

/* ---------- Citas ---------- */

export type Cita = {
  norma: string;
  articulo: string | null;
  tema: string;
  claves: string[];
  estado: "verificada" | "pendiente_biblioteca";
  visto_en?: string;
};

/* ---------- Parámetros ---------- */

export type Parametro = {
  valor: number | number[][] | null;
  unidad: string;
  etiqueta: string;
  fuente: string;
  vigente_desde: string;
  verificado_en: string;
  confianza: "alta" | "media" | "baja";
};
