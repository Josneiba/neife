import type { FuerzaSenal } from "../oportunidades/senales";

/**
 * Tipos del motor de descubrimiento de oportunidades.
 *
 * Una «evidencia» es un enlace público (título + fuente + fecha): nunca se guarda el texto de la nota.
 * Un «hallazgo» es una oportunidad respaldada por una o más evidencias, con su puntaje desglosado.
 */
export type TipoEvidencia = "noticia" | "oficial" | "informe" | "norma";

/** Qué clase de necesidad delata la evidencia. */
export type Patron = "escasez" | "alza" | "norma" | "demanda" | "riesgo" | "apoyo" | "vacio" | "informe" | "tendencia";

export type ArquetipoId =
  | "servicio-profesional"
  | "servicio-digital"
  | "servicio-oficio"
  | "servicio-personas"
  | "comercio-distribucion"
  | "produccion-local"
  | "agro-produccion"
  | "logistica-transporte"
  | "plataforma-suscripcion"
  | "comercio-exterior";

/** De dónde sale la consulta que trajo la evidencia (determina cuánto pesa y cómo se rotula). */
export type ClaseConsulta = "catalogo" | "patron" | "informe" | "oficial" | "refuerzo" | "directa";

export type Evidencia = {
  url: string;
  titulo: string;
  fuente: string;
  /** Milisegundos desde 1970, o null si la fuente no informa fecha. */
  fecha: number | null;
  tipo: TipoEvidencia;
};

export type Desglose = {
  recencia: number;
  diversidad: number;
  tipos: number;
  persistencia: number;
  patron: number;
  total: number;
};

export type Origen = "catalogo" | "emergente";

export type Hallazgo = {
  /** Identificador público estable (va en la URL). Los emergentes empiezan con «d-». */
  slug: string;
  /** Clave de agrupación: sector + ancla + patrón. Dos evidencias con la misma clave son la misma oportunidad. */
  clave: string;
  origen: Origen;
  sector: string;
  categoria: string;
  patron: Patron | null;
  arquetipo: ArquetipoId;
  titulo: string;
  resumen: string;
  tema: string;
  /** Por qué existe la necesidad (inferencia, no hecho). */
  mecanismo: string;
  /** Formas concretas de convertirlo en negocio, para explorar. */
  angulos: string[];
  puntaje: number;
  desglose: Desglose;
  fuerza: FuerzaSenal;
  /** ≥2 medios distintos, o al menos una fuente oficial, informe o norma. */
  respaldada: boolean;
  evidencias: Evidencia[];
  nMedios: number;
  tipos: TipoEvidencia[];
  primeraVez: number;
  ultimaVez: number;
  ultimaEvidencia: number | null;
  estado: "activo" | "archivado";
};

/** Lo que devuelven las listas (sin el detalle de cada cifra). */
export type ResumenHallazgo = Omit<Hallazgo, "clave" | "desglose" | "estado"> & { nuevo: boolean };

export type Consulta = {
  /** Identificador estable de la consulta dentro de la frontera. */
  clave: string;
  clase: ClaseConsulta;
  /** Texto de búsqueda (sintaxis de Google Noticias). */
  q: string;
  /** Si la consulta es de un solo sitio/oficial/informe, el tipo de evidencia que produce por defecto. */
  tipo: TipoEvidencia;
  /** Sector al que pertenece, si aplica (acelera la clasificación). */
  sector?: string;
  /** Semilla del catálogo asociada, si aplica. */
  semilla?: string;
  /** Prioridad base (más alto = antes). */
  peso: number;
  /** Los resultados de una consulta internacional exigen «Chile» en el título. */
  exigeChile: boolean;
};

export type EstadoConsulta = {
  clave: string;
  ultima: number;
  corridas: number;
  hallazgos: number;
  fallos: number;
  reservadaHasta: number;
};

export type ResultadoCorrida = {
  id: number | null;
  origen: "cron" | "usuario" | "manual";
  inicio: number;
  fin: number;
  consultas: number;
  consultasFallidas: number;
  evidenciasLeidas: number;
  nuevos: number;
  actualizados: number;
  /** Slugs de los hallazgos creados en esta corrida (para mostrarlos primero). */
  slugsNuevos: string[];
  /** Otra corrida ya estaba en curso o no quedaban consultas disponibles. */
  omitida: boolean;
  motivo?: string;
  fuentesCaidas: string[];
};

export type Orden = "respaldo" | "nuevas" | "recientes";

export type FiltroLista = {
  categoria?: string;
  tipo?: TipoEvidencia;
  q?: string;
  orden?: Orden;
  /** Incluye hipótesis con una sola fuente y sin respaldo oficial. */
  debiles?: boolean;
  /** Incluye ideas del catálogo que hoy no tienen noticias que las respalden. */
  sinSenal?: boolean;
  limite: number;
  desde: number;
  excluirSlugs?: string[];
};

export type PaginaHallazgos = { items: Hallazgo[]; total: number };

export type Estadisticas = {
  total: number;
  conSenal: number;
  nuevas24h: number;
  ultimaCorrida: number | null;
  enCurso: boolean;
  consultasTotales: number;
  consultasCubiertas: number;
};
