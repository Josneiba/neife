import type { FichaHerramienta, Grupo, GrupoId, IdHerramienta, Recorrido } from "./tipos";
import { sinTildes } from "./texto";

export const GRUPOS: Grupo[] = [
  { id: "propietario", nombre: "Arrendar mi propiedad", corto: "Dueño", pregunta: "Quiero arrendar mi propiedad", icono: "propiedad" },
  { id: "arrendatario", nombre: "Arrendar", corto: "Arriendo", pregunta: "Busco o tengo un arriendo", icono: "usuario" },
  { id: "comprar", nombre: "Comprar", corto: "Comprar", pregunta: "Quiero comprar una propiedad", icono: "edificio" },
  { id: "vender", nombre: "Vender", corto: "Vender", pregunta: "Quiero vender mi propiedad", icono: "negocio" },
  { id: "corredores", nombre: "Corredores", corto: "Corredor", pregunta: "Soy corredor de propiedades", icono: "usuarios" },
  { id: "todos", nombre: "Para todos", corto: "Todos", pregunta: "Quiero consultar algo general", icono: "globo" },
];
export const grupoPorId = (id: string): Grupo | undefined => GRUPOS.find((g) => g.id === id);

export const HERRAMIENTAS: FichaHerramienta[] = [
  { id: "P01", slug: "checklist-antes-de-publicar", grupo: "propietario", titulo: "Checklist antes de publicar", entrega: "Lista con avance y porcentaje de preparación", ayuda: "Marca lo que ya tienes y mira cuán lista está tu propiedad.", frente: "Mejora", fase: 1, motores: ["checklist"] },
  { id: "P02", slug: "que-puedo-pedir-al-postulante", grupo: "propietario", titulo: "¿Qué puedo pedir al postulante?", entrega: "Documentos permitidos, qué evitar y qué cuidar, con artículo", ayuda: "Antes de pedir papeles, revisa qué es habitual y qué conviene evitar.", frente: "Nueva", fase: 2, motores: ["reglas"], atajos: [{ grupo: "corredores" }], busca: ["requisitos", "postulante", "garantía", "aval"] },
  { id: "P03", slug: "generador-de-contrato", grupo: "propietario", titulo: "Generador de contrato", entrega: "Borrador en PDF con cada cláusula explicada", ayuda: "Responde unas preguntas y descarga un borrador explicado cláusula por cláusula.", frente: "Ya existe", fase: 2, motores: ["calculadora", "documento"], busca: ["contrato de arriendo", "borrador"] },
  { id: "P04", slug: "acta-de-entrega", grupo: "propietario", titulo: "Acta de entrega con fotos", entrega: "PDF por habitación con fotos y estado", ayuda: "Deja constancia del estado de cada habitación, con fotos que no salen de tu teléfono.", frente: "Nueva", fase: 2, motores: ["documento"], atajos: [{ grupo: "corredores", titulo: "Acta de entrega" }, { grupo: "arrendatario" }], busca: ["inventario", "fotos", "estado del inmueble"] },
  { id: "P05", slug: "si-no-me-pagan", grupo: "propietario", titulo: "Si no me pagan", entrega: "Línea de tiempo de cobro y restitución (Ley 21.461) y cartas listas", ayuda: "Ingresa desde cuándo no pagan y mira los pasos y plazos para cobrar.", frente: "Nueva", fase: 2, motores: ["plazos", "documento"], atajos: [{ grupo: "corredores", titulo: "Ruta de cobro" }], busca: ["moroso", "desalojo", "cobro", "devuélveme mi casa", "monitorio"] },
  { id: "P06", slug: "checklist-de-visita", grupo: "arrendatario", titulo: "Checklist de visita", entrega: "Qué revisar en el lugar, con notas y fotos", ayuda: "Llévalo en el teléfono cuando vayas a ver un arriendo.", frente: "Mejora", fase: 1, motores: ["checklist"], busca: ["visitar", "ver departamento"] },
  { id: "P07", slug: "revisor-de-contrato", grupo: "arrendatario", titulo: "Revisor de contrato", entrega: "Informe cláusula por cláusula contra la ley", ayuda: "Pega o sube tu contrato: se revisa en tu teléfono y no se envía a ningún servidor.", frente: "Nueva", fase: 2, motores: ["reglas"], atajos: [{ grupo: "corredores", titulo: "Revisor de contrato" }, { grupo: "propietario" }], busca: ["contrato", "cláusulas", "revisar"] },
  { id: "P08", slug: "mis-derechos", grupo: "arrendatario", titulo: "Mis derechos", entrega: "Guía por situación (alza, corte, desalojo, garantía) con pasos y plazos", ayuda: "Elige tu situación y ve qué hacer, en qué orden y con qué plazos.", frente: "Mejora", fase: 2, motores: ["reglas", "plazos"], busca: ["alza de renta", "corte de servicios", "desalojo", "garantía"] },
  { id: "P09", slug: "devolucion-de-garantia", grupo: "arrendatario", titulo: "Devolución de garantía", entrega: "Cuánto corresponde devolver y carta de reclamo", ayuda: "Calcula lo que corresponde devolver y descarga la carta de reclamo.", frente: "Nueva", fase: 1, motores: ["calculadora", "documento"], busca: ["mes de garantía", "depósito", "reclamo"] },
  { id: "P10", slug: "garantia-o-sin-garantia", grupo: "arrendatario", titulo: "Garantía o sin garantía", entrega: "Mes desde el que conviene cada opción", ayuda: "Compara dejar un mes de garantía con un seguro o fianza que lo reemplace.", frente: "Nueva", fase: 1, motores: ["calculadora"], busca: ["seguro de arriendo", "fianza", "aval"] },
  { id: "P11", slug: "dossier-de-compra", grupo: "comprar", titulo: "Dossier de compra", entrega: "Ruta de certificados con costo, dónde pedirlos y alertas; PDF", ayuda: "Los certificados que debes reunir antes de firmar, en orden.", frente: "Mejora", fase: 1, motores: ["checklist"], atajos: [{ grupo: "corredores", titulo: "Dossier de compra" }], busca: ["certificados", "estudio de títulos", "conservador", "documentos"] },
  { id: "P12", slug: "costo-real-de-compra", grupo: "comprar", titulo: "Costo real de compra", entrega: "Pie, notaría, Conservador, timbres, tasación y seguros", ayuda: "Cuánto necesitas en caja, además del precio.", frente: "Ya existe", fase: 1, motores: ["calculadora"], busca: ["gastos operacionales", "timbres", "notaría", "pie"] },
  { id: "P13", slug: "me-alcanza", grupo: "comprar", titulo: "¿Me alcanza?", entrega: "Dividendo, ingreso necesario y comprar frente a arrendar", ayuda: "Dividendo estimado, ingreso que necesitas y comparación con arrendar.", frente: "Ya existe", fase: 1, motores: ["calculadora"], busca: ["dividendo", "crédito hipotecario", "ingreso"] },
  { id: "P14", slug: "banderas-rojas", grupo: "comprar", titulo: "Banderas rojas", entrega: "Preguntas sí/no que detectan casos de riesgo (comunidad, subsidio, ampliaciones)", ayuda: "Responde sí o no y mira qué señales de riesgo aparecen.", frente: "Nueva", fase: 2, motores: ["reglas"], busca: ["riesgo", "comunidad", "subsidio", "ampliación", "hipoteca"] },
  { id: "P15", slug: "estoy-listo-para-vender", grupo: "vender", titulo: "¿Estoy listo para vender?", entrega: "Checklist de papeles y de estado de la propiedad", ayuda: "Revisa tus papeles y el estado de la propiedad antes de publicar.", frente: "Mejora", fase: 1, motores: ["checklist"] },
  { id: "P16", slug: "neto-de-venta", grupo: "vender", titulo: "Neto de venta y método", entrega: "Cuánto queda tras comisión, hipoteca, impuestos y gastos; con o sin corredor", ayuda: "Cuánto te queda en la mano al vender, con y sin corredor.", frente: "Mejora", fase: 1, motores: ["calculadora"], busca: ["comisión", "impuesto", "mayor valor", "hipoteca"] },
  { id: "P17", slug: "propuesta-de-captacion", grupo: "corredores", titulo: "Propuesta de captación", entrega: "PDF para el propietario con su neto, con la marca del corredor", ayuda: "Una página para el propietario con cuánto le queda, con y sin corredor.", frente: "Nueva", fase: 4, motores: ["calculadora", "documento"], busca: ["captación", "propuesta", "comisión"] },
  { id: "P18", slug: "informe-de-valor-con-comparables", grupo: "corredores", titulo: "Informe de valor con comparables", entrega: "Rango de precio desde comparables que ingresa el corredor; PDF", ayuda: "Hasta 8 comparables con sus ajustes; sale el rango y un PDF con tu marca.", frente: "Mejora", fase: 4, motores: ["calculadora", "documento"], busca: ["comparables", "tasación", "valor"] },
  { id: "P19", slug: "contrato-de-corretaje", grupo: "corredores", titulo: "Contrato de corretaje", entrega: "Revisor y generador de cláusulas: exclusividad, plazo, comisión", ayuda: "Revisa un contrato existente o arma cláusulas claras con su explicación.", frente: "Nueva", fase: 4, motores: ["reglas", "calculadora", "documento"], busca: ["exclusividad", "corretaje", "mandato"] },
  { id: "P20", slug: "comision-compartida", grupo: "corredores", titulo: "Comisión compartida", entrega: "Reparto entre dos corredores y acuerdo firmable", ayuda: "Reparte la comisión con IVA entre dos o tres partes y genera el acuerdo.", frente: "Nueva", fase: 4, motores: ["calculadora", "documento"], busca: ["canje", "reparto", "iva"] },
  { id: "P21", slug: "validacion-y-datos-del-postulante", grupo: "corredores", titulo: "Validación y datos del postulante", entrega: "Protocolo, consentimiento y plazo de eliminación", ayuda: "Verifica antecedentes, pide consentimiento y fija cuándo se eliminan.", frente: "Nueva", fase: 4, motores: ["checklist", "documento"], busca: ["datos personales", "consentimiento", "documentos falsos", "verificación"] },
  { id: "P22", slug: "cartas-y-avisos", grupo: "corredores", titulo: "Cartas y avisos", entrega: "Reajuste, cobro, término y restitución con respaldo legal", ayuda: "Elige el tipo de carta, completa los datos y descárgala.", frente: "Mejora", fase: 4, motores: ["documento"], atajos: [{ grupo: "propietario" }], busca: ["carta", "aviso", "reajuste", "término de contrato"] },
  { id: "P23", slug: "cuanto-vale", grupo: "todos", titulo: "¿Cuánto vale?", entrega: "Valor de la casa y renta sugerida por comuna", ayuda: "Con comparables del barrio, arma un rango de valor o de renta.", frente: "Mejora", fase: 3, motores: ["calculadora"], atajos: [{ grupo: "propietario", titulo: "Renta sugerida" }, { grupo: "comprar", titulo: "Valor de la propiedad" }, { grupo: "vender", titulo: "Valor de la propiedad" }], busca: ["tasación", "valor", "arriendo sugerido", "renta"] },
  { id: "P24", slug: "mapa-del-entorno", grupo: "todos", titulo: "Mapa del entorno", entrega: "Transporte, salud, colegios y comercio a 5, 10 y 15 minutos", ayuda: "Escribe una dirección y mira qué hay a 5, 10 y 15 minutos caminando.", frente: "Mejora", fase: 3, motores: ["mapa"], busca: ["entorno", "barrio", "transporte", "colegios"] },
  { id: "P25", slug: "glosario", grupo: "todos", titulo: "Glosario", entrega: "Buscador de términos con ejemplos cortos", ayuda: "Busca un término y lee su significado con un ejemplo.", frente: "Ya existe", fase: 1, motores: ["busqueda"] },
  { id: "P26", slug: "calendario-de-plazos", grupo: "todos", titulo: "Calendario de plazos", entrega: "Fechas de contribuciones, reajustes y vencimientos; descarga .ics", ayuda: "Elige qué te interesa y descarga las fechas para tu calendario.", frente: "Mejora", fase: 1, motores: ["plazos"], busca: ["contribuciones", "reajuste", "vencimiento", "ics"] },
  { id: "P27", slug: "asistente-de-preguntas", grupo: "todos", titulo: "Asistente de preguntas", entrega: "Respuestas con artículo citado desde la biblioteca de leyes", ayuda: "Escribe tu duda y lee los artículos que se relacionan, con su fuente.", frente: "Nueva", fase: 3, motores: ["busqueda"], busca: ["pregunta", "ley", "artículo"] },
];

export const RECORRIDOS: Recorrido[] = [
  { nombre: "comprar", titulo: "Comprar una propiedad", grupo: "comprar", bajada: "De «¿me alcanza?» al costo real, en una sola pantalla.", pasos: ["P13", "P23", "P14", "P11", "P12"] },
  { nombre: "vender", titulo: "Vender mi propiedad", grupo: "vender", bajada: "Papeles, valor y cuánto te queda al final.", pasos: ["P15", "P23", "P16", "P26"] },
  { nombre: "arrendar-mi-propiedad", titulo: "Arrendar mi propiedad", grupo: "propietario", bajada: "Prepara, fija la renta, define qué pedir y deja todo por escrito.", pasos: ["P01", "P23", "P02", "P03", "P04"] },
  { nombre: "arrendar", titulo: "Arrendar una propiedad", grupo: "arrendatario", bajada: "Visita, decide la garantía, revisa el contrato y conoce tus derechos.", pasos: ["P06", "P10", "P07", "P08"] },
];

export const fichaPorId = (id: string): FichaHerramienta | undefined => HERRAMIENTAS.find((h) => h.id === id);
export const fichaPorSlug = (slug: string): FichaHerramienta | undefined => HERRAMIENTAS.find((h) => h.slug === slug);
export const recorridoPorNombre = (n: string): Recorrido | undefined => RECORRIDOS.find((r) => r.nombre === n);

/** Herramientas de un grupo: las propias más los atajos que otros grupos le dan. */
export function herramientasDeGrupo(grupo: GrupoId): (FichaHerramienta & { tituloEnGrupo: string; esAtajo: boolean })[] {
  const propias = HERRAMIENTAS.filter((h) => h.grupo === grupo).map((h) => ({ ...h, tituloEnGrupo: h.titulo, esAtajo: false }));
  const atajos = HERRAMIENTAS.filter((h) => h.grupo !== grupo && h.atajos?.some((a) => a.grupo === grupo)).map((h) => ({
    ...h,
    tituloEnGrupo: h.atajos?.find((a) => a.grupo === grupo)?.titulo ?? h.titulo,
    esAtajo: true,
  }));
  return [...propias, ...atajos];
}

/** Búsqueda simple por título, entrega y palabras extra, sin tildes. */
export function buscarHerramientas(consulta: string, grupo?: GrupoId | ""): FichaHerramienta[] {
  const q = sinTildes(consulta).toLowerCase().trim();
  const palabras = q.split(/\s+/).filter(Boolean);
  const lista = grupo ? herramientasDeGrupo(grupo) : HERRAMIENTAS;
  if (palabras.length === 0) return lista;
  return lista.filter((h) => {
    const pajar = sinTildes([h.titulo, h.entrega, h.ayuda, h.id, ...(h.busca ?? [])].join(" ")).toLowerCase();
    return palabras.every((p) => pajar.includes(p));
  });
}

export const URL_HERRAMIENTA = (h: Pick<FichaHerramienta, "slug">) => `/propiedades/herramientas/${h.slug}`;
export const idsValidos = (ids: string[]): ids is IdHerramienta[] => ids.every((i) => HERRAMIENTAS.some((h) => h.id === i));
