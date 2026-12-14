/**
 * Catálogo de apoyos públicos y de financiamiento para emprender en Chile. Es una GUÍA para orientarse, no el listado oficial:
 * los requisitos, montos y fechas cambian en cada convocatoria. Por eso cada ficha manda al sitio oficial, y las cifras que
 * aparecen son solo «referencia» de una convocatoria concreta, con su fecha. Para ver lo vigente hoy, la fuente es
 * Chile Emprende (Ministerio de Economía), que reúne la oferta pública completa.
 *
 * Para mantenerlo: edita este archivo. `proximoCierre` (AAAA-MM-DD) hace que la ficha muestre «cierra el …» mientras esa
 * fecha no haya pasado; si lo dejas vacío se le dice a la persona que revise las fechas vigentes en el sitio oficial.
 */
export type EtapaFondo = "idea" | "validando" | "operando" | "escalando";
export type TipoProyecto = "tradicional" | "innovador" | "agro" | "exportador";

export type Fondo = {
  id: string;
  nombre: string;
  institucion: string;
  /** Una frase simple: qué es. */
  queEs: string;
  /** Para quién es, en lenguaje llano. */
  paraQuien: string;
  tipoApoyo: "Fondo no reembolsable" | "Cofinanciamiento" | "Crédito o garantía" | "Programa de apoyo" | "Buscador oficial";
  etapas: EtapaFondo[];
  /** true: exige inicio de actividades; false: exige NO tenerlo; null: da lo mismo. */
  formalizado: boolean | null;
  /** Solo para personas desempleadas. */
  soloCesantes?: boolean;
  /** Solo para negocios liderados por mujeres. */
  soloMujeres?: boolean;
  /** Si se indica, solo calza con estos tipos de proyecto. */
  tipos?: TipoProyecto[];
  /** Cifra de una convocatoria pasada, con su año, solo como orden de magnitud. */
  referencia?: string;
  /** Si hay una convocatoria con cierre conocido (AAAA-MM-DD). */
  proximoCierre?: string;
  /** Lo que conviene saber antes de postular. */
  ojo: string;
  url: string;
  verificado: string;
};

export const FONDOS: Fondo[] = [
  {
    id: "chile-emprende",
    nombre: "Chile Emprende (buscador oficial)",
    institucion: "Ministerio de Economía, Fomento y Turismo",
    queEs: "Reúne la oferta pública de apoyo para micro, pequeñas y medianas empresas, con buscador de convocatorias por etapa.",
    paraQuien: "Cualquier persona o empresa: sirve para ver todo lo que está abierto hoy.",
    tipoApoyo: "Buscador oficial",
    etapas: ["idea", "validando", "operando", "escalando"],
    formalizado: null,
    ojo: "Es la fuente para confirmar fechas y requisitos vigentes. Ofrece una búsqueda personalizada con Clave Única.",
    url: "https://www.chileemprende.gob.cl/chile-emprende/inicio",
    verificado: "2026-12",
  },
  {
    id: "capital-semilla-modo-empleo",
    nombre: "Capital Semilla Modo Empleo",
    institucion: "Sercotec",
    queEs: "Fondo concursable para que una persona sin empleo cree y formalice su negocio.",
    paraQuien: "Personas mayores de 18 años, desempleadas, que aún no tienen inicio de actividades en primera categoría.",
    tipoApoyo: "Fondo no reembolsable",
    etapas: ["idea", "validando"],
    formalizado: false,
    soloCesantes: true,
    referencia: "En la convocatoria de agosto de 2026 fueron $3.000.000 no reembolsables, con asesoría; postulaciones del 25 de agosto al 8 de septiembre.",
    ojo: "Piden, entre otras cosas, no tener deudas laborales, previsionales o tributarias morosas, y domicilio en la región donde postulas. Las bases son por región.",
    url: "https://www.sercotec.cl",
    verificado: "2026-12",
  },
  {
    id: "capital-semilla-emprende",
    nombre: "Capital Semilla Emprende",
    institucion: "Sercotec",
    queEs: "Fondo concursable para empezar un negocio pequeño con un plan de trabajo aprobado.",
    paraQuien: "Personas que parten un negocio o llevan muy poco tiempo con él. Los requisitos exactos cambian según la convocatoria y la región.",
    tipoApoyo: "Fondo no reembolsable",
    etapas: ["idea", "validando"],
    formalizado: null,
    ojo: "Suele financiar compra de activos y capital de trabajo inicial contra un plan; hay que rendir cuentas del uso del dinero.",
    url: "https://www.sercotec.cl",
    verificado: "2026-12",
  },
  {
    id: "capital-abeja-emprende",
    nombre: "Capital Abeja Emprende",
    institucion: "Sercotec",
    queEs: "Fondo concursable para negocios de mujeres.",
    paraQuien: "Mujeres emprendedoras. Revisa en las bases si piden o no inicio de actividades en esa convocatoria.",
    tipoApoyo: "Fondo no reembolsable",
    etapas: ["idea", "validando", "operando"],
    formalizado: null,
    soloMujeres: true,
    ojo: "Las bases se publican por región y año; confirma etapa, rubro y monto en el sitio oficial.",
    url: "https://www.sercotec.cl",
    verificado: "2026-12",
  },
  {
    id: "crece",
    nombre: "Crece",
    institucion: "Sercotec",
    queEs: "Apoyo a microempresas ya funcionando para invertir y crecer.",
    paraQuien: "Negocios con inicio de actividades y algún tiempo operando.",
    tipoApoyo: "Cofinanciamiento",
    etapas: ["operando", "escalando"],
    formalizado: true,
    ojo: "Normalmente se aporta una parte propia. Se postula con un plan de inversión; revisa las recomendaciones de postulación de cada año.",
    url: "https://www.sercotec.cl",
    verificado: "2026-12",
  },
  {
    id: "semilla-inicia",
    nombre: "Semilla Inicia",
    institucion: "Corfo",
    queEs: "Cofinancia la puesta en marcha de emprendimientos con un componente de innovación.",
    paraQuien: "Emprendedores en etapa temprana con una solución diferenciada, aún sin escalar.",
    tipoApoyo: "Cofinanciamiento",
    etapas: ["idea", "validando"],
    formalizado: null,
    tipos: ["innovador"],
    ojo: "Corfo evalúa la innovación y el equipo. Se postula con una entidad patrocinadora según las bases del año.",
    url: "https://www.corfo.gob.cl",
    verificado: "2026-12",
  },
  {
    id: "expande",
    nombre: "Expande",
    institucion: "Corfo",
    queEs: "Cofinancia el despegue comercial de emprendimientos que ya validaron su solución y tienen ventas iniciales.",
    paraQuien: "Emprendimientos innovadores con ventas, que quieren expandirse en Chile o afuera.",
    tipoApoyo: "Cofinanciamiento",
    etapas: ["escalando"],
    formalizado: true,
    tipos: ["innovador", "exportador"],
    referencia: "En la primera convocatoria de 2026: hasta 75% del costo, con tope de $25 millones (y hasta $20 millones más en una segunda etapa); 10% adicional si lo lidera una mujer.",
    ojo: "Exige patrocinador y un plan de expansión. Los cupos y prioridades cambian en cada convocatoria.",
    url: "https://www.corfo.gob.cl",
    verificado: "2026-12",
  },
  {
    id: "startup-chile",
    nombre: "Start-Up Chile",
    institucion: "Corfo",
    queEs: "Programa de aceleración para startups de base tecnológica, nacionales y extranjeras.",
    paraQuien: "Startups con tecnología y vocación de escalar a nivel global.",
    tipoApoyo: "Programa de apoyo",
    etapas: ["validando", "operando", "escalando"],
    formalizado: null,
    tipos: ["innovador"],
    ojo: "Es muy competitivo. Hay varias líneas según la etapa; revisa cuál abre y sus plazos.",
    url: "https://www.startupchile.org",
    verificado: "2026-12",
  },
  {
    id: "emprendamos-fosis",
    nombre: "Emprendamos (antes Yo Emprendo)",
    institucion: "Fosis",
    queEs: "Apoyo con capacitación y financiamiento para que personas en situación de vulnerabilidad inicien o fortalezcan un negocio.",
    paraQuien: "Personas que cumplan los criterios sociales del programa (por ejemplo, según el Registro Social de Hogares).",
    tipoApoyo: "Programa de apoyo",
    etapas: ["idea", "validando", "operando"],
    formalizado: null,
    ojo: "Se accede por convocatoria regional. Confirma los criterios de elegibilidad en el sitio de Fosis o en ChileAtiende.",
    url: "https://www.fosis.gob.cl",
    verificado: "2026-12",
  },
  {
    id: "indap",
    nombre: "Programas de fomento productivo",
    institucion: "INDAP",
    queEs: "Asesoría técnica, créditos e incentivos para la pequeña agricultura y la agricultura familiar.",
    paraQuien: "Pequeños productores agrícolas y campesinos que cumplan los requisitos de INDAP.",
    tipoApoyo: "Programa de apoyo",
    etapas: ["validando", "operando", "escalando"],
    formalizado: null,
    tipos: ["agro"],
    ojo: "Se atiende en las agencias de área de INDAP. Hay requisitos sobre tamaño y tipo de la explotación.",
    url: "https://www.indap.gob.cl",
    verificado: "2026-12",
  },
  {
    id: "prochile",
    nombre: "Apoyo a la exportación",
    institucion: "ProChile",
    queEs: "Información de mercados, capacitación, ferias y programas para empresas que quieren exportar o ya exportan.",
    paraQuien: "Empresas con un producto o servicio listo para vender afuera, o que lo estén preparando.",
    tipoApoyo: "Programa de apoyo",
    etapas: ["operando", "escalando"],
    formalizado: true,
    tipos: ["exportador"],
    ojo: "Parte por la oficina regional de ProChile. Conviene tener claro el costo y el margen de exportar antes de pedir apoyo.",
    url: "https://www.prochile.gob.cl",
    verificado: "2026-12",
  },
  {
    id: "credito-garantia",
    nombre: "Crédito con garantía del Estado (FOGAPE)",
    institucion: "Bancos e instituciones financieras",
    queEs: "Crédito para micro, pequeñas y medianas empresas donde el Estado respalda una parte, lo que facilita que te lo aprueben.",
    paraQuien: "Negocios con inicio de actividades y algo de historial de ventas.",
    tipoApoyo: "Crédito o garantía",
    etapas: ["operando", "escalando"],
    formalizado: true,
    ojo: "Es deuda: se paga con intereses. Pregunta a tu banco por la garantía y compara el costo total (CAE) antes de aceptar.",
    url: "https://www.bancoestado.cl",
    verificado: "2026-12",
  },
];

export const fondoPorId = (id: string): Fondo | undefined => FONDOS.find((f) => f.id === id);
