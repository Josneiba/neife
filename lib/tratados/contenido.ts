import type { Operacion } from "./operaciones";
import type { Fuente } from "./consulta";

/** Textos de tratados. Revisarlos con un abogado antes de publicar (ver TRATADOS.md). */

export const AVISO_TRATADOS =
  "Información educativa tomada de fuentes oficiales (SUBREI, SII, InvestChile). No es asesoría legal, tributaria ni de inversión, y no recomienda invertir, exportar o importar con ningún país o producto. Los tratados, aranceles y normas cambian: verifica siempre en la fuente enlazada y con un profesional antes de decidir.";

export const AVISO_TRATADOS_LARGO = [
  "Aquí se resume lo que dicen las páginas oficiales de cada acuerdo. El texto del tratado manda: si algo difiere, vale el texto del tratado.",
  "Un acuerdo no garantiza un beneficio: usar una preferencia arancelaria exige cumplir reglas de origen y trámites aduaneros, y la protección de una inversión depende de lo que cubra cada capítulo.",
  "No mostramos tasas de retención de impuestos porque no hay una tabla oficial consolidada: están en el texto de cada convenio (enlazado desde cada país).",
  "Neife no recibe dinero, no intermedia operaciones y no recibe comisiones por lo que aquí aparece. Para una operación real, consulta a un abogado de comercio exterior o inversiones y a un contador.",
];

export const TRATADOS = {
  titulo: "Tratados internacionales de Chile",
  bajada:
    "Qué acuerdos tiene Chile con cada país, qué dicen sobre aranceles, inversión y doble tributación, y de dónde sale cada dato. Para quien exporta, importa o invierte, dentro o fuera de Chile.",
};

/** Ley 20.848: inversión extranjera directa. Fuente: minuta de InvestChile y texto en LeyChile. */
export const FUENTE_LEY_20848: Fuente[] = [
  { texto: "InvestChile · minuta Ley 20.848", url: "https://investchile.gob.cl/wp-content/uploads/2017/03/Minuta-Ley-20848.pdf" },
  { texto: "LeyChile · Ley 20.848", url: "https://www.bcn.cl/leychile/navegar?idNorma=1078789" },
];

export const LEY_20848 = {
  titulo: "Invertir en Chile desde el extranjero · Ley 20.848",
  puntos: [
    "Se considera inversión extranjera directa la transferencia de capitales o activos desde el extranjero por un monto mínimo de US$ 5.000.000 (o su equivalente), o la compra de una participación que dé control de al menos 10 % de los votos de una sociedad chilena.",
    "InvestChile emite el Certificado de Inversionista Extranjero, en un plazo de 15 días hábiles desde que se presentan todos los antecedentes.",
    "Según la minuta, el certificado da derecho a remesar el capital y las utilidades líquidas una vez pagados los impuestos, a acceder al mercado cambiario formal y a no ser discriminado frente a inversionistas nacionales.",
    "Los contratos de inversión firmados bajo el antiguo DL 600 hasta el 1 de enero de 2016 mantienen su vigencia.",
  ],
  nota: "Resumen de una minuta de 2015: confirma en LeyChile el texto vigente y sus modificaciones posteriores.",
  fuentes: FUENTE_LEY_20848,
};

export type PasoRevision = { texto: string; fuente?: Fuente };

const OTRAS = {
  clasificacion: { texto: "Aduanas · preguntas de clasificación", url: "https://www.aduana.cl/preguntas-de-clasificacion/aduana/2013-04-12/074704.html" },
  acuerdosAduana: { texto: "Aduanas · certificados de origen, acuerdos y tratados", url: "https://www.aduana.cl/certificados-de-origen-acuerdos-y-tratados-comerciales/aduana/2019-01-04/160331.html" },
  arancelAduana: { texto: "Aduanas · arancel de las importaciones", url: "https://www.aduana.cl/arancel-de-las-importaciones/aduana/2019-04-26/115654.html" },
  origenProchile: { texto: "ProChile · certificación de origen", url: "https://www.prochile.gob.cl/certificacion-de-origen/" },
  cambios: { texto: "Banco Central · compendios de normas de cambios internacionales", url: "https://www.bcentral.cl/en/content/-/detalle/contenido-general-compendios-de-normas-de-cargos-internacionales" },
  convenios: { texto: "SII · convenios tributarios internacionales", url: "https://www.sii.cl/normativa_legislacion/convenios_internacionales.html" },
  buscador: { texto: "SUBREI · buscador de aranceles", url: "https://aranceles.subrei.cl/C_inicio" },
} as const;

/**
 * Qué suele haber que revisar en cada situación, del lado legal. No es un trámite completo ni una opinión:
 * es una lista para llegar mejor preparado a una conversación con un abogado. Cada paso lleva su fuente oficial
 * cuando existe.
 */
export const PASOS_REVISION: Record<Operacion, { titulo: string; pasos: PasoRevision[] }> = {
  exportar: {
    titulo: "Si vas a exportar",
    pasos: [
      { texto: "Clasifica tu producto con su código arancelario: de él depende el arancel que se le aplica.", fuente: OTRAS.clasificacion },
      { texto: "Mira qué acuerdo tiene Chile con el país de destino y el arancel de tu producto.", fuente: OTRAS.buscador },
      { texto: "Si quieres usar la preferencia, acredita el origen del producto según el régimen del acuerdo.", fuente: OTRAS.origenProchile },
      { texto: "Si es un producto agrícola o del mar, revisa los requisitos sanitarios del país comprador.", fuente: { texto: "SUBREI · acceso sanitario", url: "https://www.subrei.gob.cl/estudios-y-documentos/otros-documentos/detalle-otras-fichas-y-reportes/acceso-sanitario-para-exportaciones-de-productos-silvoagropecuarios-y-de-la-pesca-y-acuicultura-procedentes-de-chile" } },
      { texto: "Deja por escrito el contrato de compraventa internacional (precio, plazos, forma de pago, quién asume el riesgo del transporte). Conviene que lo revise un abogado." },
    ],
  },
  importar: {
    titulo: "Si vas a importar",
    pasos: [
      { texto: "Clasifica el producto con su código arancelario y revisa el arancel de importación.", fuente: OTRAS.arancelAduana },
      { texto: "Revisa si el país de origen tiene acuerdo con Chile y qué preferencia arancelaria corresponde.", fuente: OTRAS.acuerdosAduana },
      { texto: "Pide a tu proveedor el documento que acredita el origen: sin él no se aplica la preferencia.", fuente: OTRAS.acuerdosAduana },
      { texto: "Consulta el buscador de aranceles con tu producto exacto.", fuente: OTRAS.buscador },
      { texto: "Deja por escrito las condiciones de la compra (precio, entrega, garantías). Conviene que lo revise un abogado." },
    ],
  },
  invertir_en_chile: {
    titulo: "Si vas a invertir en Chile",
    pasos: [
      { texto: "Revisa si tu inversión califica para el Certificado de Inversionista Extranjero (Ley 20.848) y qué derechos da.", fuente: FUENTE_LEY_20848[0] },
      { texto: "Lee el capítulo de inversión del acuerdo entre Chile y tu país, si existe.", fuente: OTRAS.buscador },
      { texto: "Revisa el convenio para evitar la doble tributación entre tu país y Chile.", fuente: OTRAS.convenios },
      { texto: "Revisa cómo deben ingresarse y retornarse los capitales según la normativa de cambios internacionales.", fuente: OTRAS.cambios },
      { texto: "Elige la forma jurídica de tu inversión (por ejemplo, una sociedad chilena). Esto debe verlo un abogado." },
    ],
  },
  invertir_afuera: {
    titulo: "Si vas a invertir fuera de Chile",
    pasos: [
      { texto: "Lee el capítulo de inversión del acuerdo entre Chile y el país de destino, si existe: dice cómo se protege tu inversión allá." },
      { texto: "Revisa el convenio para evitar la doble tributación con ese país y cómo tributa en Chile lo que obtengas.", fuente: OTRAS.convenios },
      { texto: "Revisa en la normativa de cambios internacionales si la operación debe informarse.", fuente: OTRAS.cambios },
      { texto: "Las leyes del país de destino mandan sobre la inversión allá: necesitas un abogado local de ese país." },
    ],
  },
};

export const CASOS_COMERCIO = {
  titulo: "Comercio exterior e inversión internacional",
  bajada:
    "Antes de exportar, importar o invertir, revisa qué suele haber que cuidar en lo legal y qué tratados de Chile pueden aplicar. Es una guía para ordenar tus dudas y llegar mejor preparado a hablar con un abogado.",
};
