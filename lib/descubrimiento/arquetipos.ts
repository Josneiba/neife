import type { ItemInversion, ModeloEconomico, Plantilla } from "../oportunidades/plantillas";
import type { ArquetipoId } from "./tipos";

/**
 * Arquetipos: la «forma» económica de un tipo de negocio (qué se vende, cuánto cuesta, cuánto se tarda en cobrar).
 *
 * IMPORTANTE: las cifras son ÓRDENES DE MAGNITUD por tipo de negocio, no datos medidos de un rubro concreto.
 * Sirven para saber qué preguntar (cuánto pagarían, cuántos comprarían) y pasan por el mismo motor de estudio que
 * el resto de las oportunidades, con la demanda como «supuesto». La persona debe reemplazarlas con cotizaciones reales.
 */
export type Arquetipo = {
  id: ArquetipoId;
  nombre: string;
  tipo: Plantilla["tipo"];
  modelo: ModeloEconomico;
  inversion: ItemInversion[];
  habilidades: string[];
  inicioSinCapital: boolean;
  permisos: string[];
  riesgos: string[];
  /** Pasos de comprobación; «{quien}» se reemplaza por los clientes objetivo. */
  validar: string[];
  /** Primera prueba de captación; «{quien}» se reemplaza por los clientes objetivo. */
  captacion: string;
  fuentes: Plantilla["fuentes"];
};

const SII = { texto: "Servicio de Impuestos Internos (portal emprendedor)", href: "https://www.sii.cl/portales/emprendedor/" };
const SERCOTEC = { texto: "Sercotec", href: "https://www.sercotec.cl" };
const CORFO = { texto: "Corfo", href: "https://www.corfo.cl" };
const SENCE = { texto: "SENCE", href: "https://www.sence.gob.cl" };

const CONSTITUCION: ItemInversion = { item: "Constitución e inicio de actividades", bajo: 300_000, tipico: 600_000, alto: 1_200_000 };

export const ARQUETIPOS: Record<ArquetipoId, Arquetipo> = {
  "servicio-profesional": {
    id: "servicio-profesional", nombre: "Servicio profesional o consultoría", tipo: "servicio",
    modelo: { unidad: "proyecto o mes de servicio", unidadPlural: "proyectos o meses de servicio", precio: 450_000, costoVariablePct: 20, costosFijos: 350_000, unidadesMes: 5, mesesRampa: 5, diasCobro: 30, diasPago: 15 },
    inversion: [
      { item: "Computador y herramientas propias", bajo: 0, tipico: 0, alto: 0, nota: "Se puede iniciar con el equipo que ya tienes." },
      CONSTITUCION,
      { item: "Capacitación o certificación en la materia", bajo: 300_000, tipico: 800_000, alto: 2_000_000 },
      { item: "Sitio web, portafolio y primeras ventas", bajo: 300_000, tipico: 700_000, alto: 1_500_000 },
      { item: "Software, plantillas y seguros", bajo: 100_000, tipico: 300_000, alto: 700_000 },
    ],
    habilidades: ["Conocimiento técnico de la materia", "Comunicación con clientes", "Redacción de propuestas", "Gestión de proyectos"],
    inicioSinCapital: true,
    permisos: ["Inicio de actividades en el SII.", "Si la materia es regulada (salud, legal, financiera, prevención de riesgos), verifica si exige título, registro o certificación para ofrecer el servicio."],
    riesgos: ["Clientes que piden cambios sin límite: define alcance y entregables por escrito.", "Dependes de muy pocos clientes al inicio.", "Ventas de ciclo largo: puedes pasar meses sin cobrar mientras te evalúan.", "Competencia de estudios más grandes con marca conocida."],
    validar: ["Conversa con 8 clientes potenciales ({quien}) y pregunta cuánto pagan hoy por resolver esto y quién lo hace.", "Ofrece un diagnóstico o una primera entrega acotada a bajo costo a 3 de ellos y mide si compran.", "Define precio, alcance y qué incluye cada mes antes de constituir."],
    captacion: "Contacta 10 clientes del segmento ({quien}) por correo, LinkedIn o referencias; ofrece un diagnóstico breve y mide cuántos aceptan una segunda reunión.",
    fuentes: [SII, SERCOTEC, SENCE],
  },
  "servicio-digital": {
    id: "servicio-digital", nombre: "Servicio digital o tecnológico", tipo: "servicio",
    modelo: { unidad: "proyecto o mes de servicio", unidadPlural: "proyectos o meses de servicio", precio: 380_000, costoVariablePct: 15, costosFijos: 400_000, unidadesMes: 6, mesesRampa: 5, diasCobro: 30, diasPago: 15 },
    inversion: [
      { item: "Computador y herramientas propias", bajo: 0, tipico: 0, alto: 0, nota: "Se puede iniciar con el equipo que ya tienes." },
      CONSTITUCION,
      { item: "Licencias de herramientas y servidores", bajo: 200_000, tipico: 500_000, alto: 1_200_000 },
      { item: "Portafolio, demostraciones y marketing", bajo: 300_000, tipico: 700_000, alto: 1_500_000 },
      { item: "Capacitación o certificaciones", bajo: 200_000, tipico: 600_000, alto: 1_500_000 },
    ],
    habilidades: ["Desarrollo o configuración de herramientas digitales", "Diseño de procesos", "Atención y soporte a clientes", "Ventas consultivas"],
    inicioSinCapital: true,
    permisos: ["Inicio de actividades en el SII.", "Si manejas datos personales de tus clientes, cumple la normativa de protección de datos (consulta a un abogado).", "Contratos de servicio con alcance, soporte y propiedad de lo desarrollado."],
    riesgos: ["Las herramientas cambian rápido: lo que vendes hoy puede quedar obsoleto o ser gratuito mañana.", "Clientes que subestiman el tiempo de implementación.", "Competencia de freelancers y plataformas muy baratas.", "Soporte posterior no cobrado si no se define en el contrato."],
    validar: ["Muestra una demo o maqueta a 8 posibles clientes ({quien}) y pregunta qué pagarían por tenerla funcionando.", "Haz una implementación piloto a precio reducido con 2 clientes y mide cuánto tiempo toma realmente.", "Mide cuántas horas de soporte exige cada cliente al mes antes de fijar el precio."],
    captacion: "Contacta 10 negocios del segmento ({quien}) por WhatsApp, Instagram o LinkedIn con una demostración de 3 minutos de lo que resolverías.",
    fuentes: [SII, SENCE, CORFO],
  },
  "servicio-oficio": {
    id: "servicio-oficio", nombre: "Servicio técnico o de oficio", tipo: "servicio",
    modelo: { unidad: "trabajo", unidadPlural: "trabajos", precio: 220_000, costoVariablePct: 45, costosFijos: 600_000, unidadesMes: 14, mesesRampa: 4, diasCobro: 15, diasPago: 15 },
    inversion: [
      { item: "Herramientas y equipos", bajo: 600_000, tipico: 1_500_000, alto: 3_500_000 },
      { item: "Vehículo o transporte de materiales", bajo: 0, tipico: 1_500_000, alto: 5_000_000, nota: "Puedes partir con el que ya tienes." },
      { item: "Certificaciones y permisos del oficio (según corresponda)", bajo: 300_000, tipico: 900_000, alto: 2_500_000 },
      { item: "Seguros y garantías", bajo: 300_000, tipico: 700_000, alto: 1_500_000 },
      CONSTITUCION,
      { item: "Marketing local y primeras ventas", bajo: 200_000, tipico: 500_000, alto: 1_200_000 },
    ],
    habilidades: ["Dominio técnico del oficio", "Presupuestar trabajos", "Atención al cliente", "Cumplimiento de plazos"],
    inicioSinCapital: false,
    permisos: ["Inicio de actividades en el SII.", "Certificaciones o inscripciones del oficio cuando corresponda (por ejemplo, instalaciones eléctricas o de gas ante la SEC).", "Permisos municipales o de la copropiedad según el trabajo."],
    riesgos: ["Reclamos por calidad o plazos que dañan la reputación en un barrio pequeño.", "Costo de materiales que sube antes de entregar el trabajo.", "Competencia informal que cobra menos.", "Trabajo muy disperso: se pierde tiempo en traslados."],
    validar: ["Cotiza materiales con 3 proveedores y calcula tu margen real por trabajo.", "Pregunta a 8 clientes potenciales ({quien}) qué hacen hoy, cuánto pagan y qué los molesta del servicio actual.", "Haz 2 trabajos de prueba con garantía y mide horas reales y reclamos."],
    captacion: "Ofrece una visita de diagnóstico gratuita a 10 clientes del segmento ({quien}) y cuenta cuántos aceptan un presupuesto.",
    fuentes: [SII, SERCOTEC, { texto: "Superintendencia de Electricidad y Combustibles", href: "https://www.sec.cl" }],
  },
  "servicio-personas": {
    id: "servicio-personas", nombre: "Servicio a personas", tipo: "servicio",
    modelo: { unidad: "cliente por mes", unidadPlural: "clientes por mes", precio: 450_000, costoVariablePct: 60, costosFijos: 500_000, unidadesMes: 8, mesesRampa: 5, diasCobro: 15, diasPago: 15 },
    inversion: [
      CONSTITUCION,
      { item: "Capacitación y certificaciones del equipo", bajo: 300_000, tipico: 800_000, alto: 2_000_000 },
      { item: "Seguros de responsabilidad civil", bajo: 300_000, tipico: 800_000, alto: 1_800_000 },
      { item: "Materiales, equipamiento o espacio", bajo: 200_000, tipico: 700_000, alto: 2_000_000 },
      { item: "Marketing local y referidos", bajo: 300_000, tipico: 700_000, alto: 1_500_000 },
    ],
    habilidades: ["Trato con personas", "Conocimiento técnico del servicio", "Organización de turnos y agenda", "Comunicación con familias o clientes"],
    inicioSinCapital: false,
    permisos: ["Inicio de actividades en el SII.", "Autorización sanitaria o registro cuando el servicio es de salud, educación o cuidado (consulta a la SEREMI de Salud o al Mineduc según corresponda).", "Verificación de antecedentes del personal."],
    riesgos: ["Es un negocio de personas: la rotación del equipo afecta la calidad.", "Responsabilidad si ocurre un accidente o mal servicio: necesitas seguros y contratos.", "Muchos clientes pagan tarde o piden descuentos.", "Los costos de personal suben antes que los precios."],
    validar: ["Conversa con 8 familias o clientes del segmento ({quien}) y pregunta qué pagan hoy, quién lo hace y qué falta.", "Ofrece un servicio piloto a 2 clientes y registra horas reales y costo de personal.", "Revisa qué autorización o certificación exige el servicio antes de ofrecerlo."],
    captacion: "Pide referencias a 10 contactos del segmento ({quien}) (consultorios, colegios, juntas de vecinos, comunidades) y ofrece una primera sesión o prueba.",
    fuentes: [SII, SENCE, { texto: "Ministerio de Salud", href: "https://www.minsal.cl" }],
  },
  "comercio-distribucion": {
    id: "comercio-distribucion", nombre: "Comercio o distribución", tipo: "producto",
    modelo: { unidad: "venta", unidadPlural: "ventas", precio: 90_000, costoVariablePct: 72, costosFijos: 900_000, unidadesMes: 40, mesesRampa: 6, diasCobro: 30, diasPago: 30, horizonteMeses: 30 },
    inversion: [
      { item: "Stock mínimo inicial", bajo: 2_000_000, tipico: 5_000_000, alto: 12_000_000 },
      { item: "Bodega y habilitación", bajo: 500_000, tipico: 1_500_000, alto: 4_000_000 },
      { item: "Vehículo o sistema de reparto", bajo: 0, tipico: 3_000_000, alto: 8_000_000 },
      { item: "Constitución y permisos", bajo: 500_000, tipico: 1_000_000, alto: 2_000_000 },
      { item: "Sitio web, marketing y primeras ventas", bajo: 300_000, tipico: 800_000, alto: 2_000_000 },
    ],
    habilidades: ["Compras y negociación con proveedores", "Control de inventario", "Ventas", "Logística de entrega"],
    inicioSinCapital: false,
    permisos: ["Inicio de actividades en el SII.", "Patente municipal del local o bodega.", "Autorizaciones sanitarias o de etiquetado si el producto lo exige."],
    riesgos: ["Capital inmovilizado en inventario que no se vende.", "Márgenes bajos frente a grandes cadenas.", "Dependes de pocos proveedores y del tipo de cambio si importas.", "Mermas, devoluciones y cobros atrasados."],
    validar: ["Cotiza con 3 proveedores y calcula tu margen real después de flete y mermas.", "Haz una compra pequeña (preventa o lote mínimo) y mide cuánto tarda en venderse.", "Pregunta a 8 clientes del segmento ({quien}) qué precio y qué plazo de entrega esperan."],
    captacion: "Prueba con una preventa o lote pequeño a 10 clientes del segmento ({quien}) y mide cuántos compran antes de hacer una compra grande.",
    fuentes: [SII, SERCOTEC],
  },
  "produccion-local": {
    id: "produccion-local", nombre: "Producción local", tipo: "producto",
    modelo: { unidad: "pedido", unidadPlural: "pedidos", precio: 150_000, costoVariablePct: 55, costosFijos: 1_100_000, unidadesMes: 20, mesesRampa: 6, diasCobro: 30, diasPago: 30, horizonteMeses: 30 },
    inversion: [
      { item: "Equipos de producción", bajo: 2_000_000, tipico: 5_000_000, alto: 12_000_000 },
      { item: "Taller o local: habilitación", bajo: 1_000_000, tipico: 3_000_000, alto: 8_000_000 },
      { item: "Permisos y resolución sanitaria o técnica según el producto", bajo: 400_000, tipico: 1_200_000, alto: 3_000_000 },
      { item: "Materia prima inicial", bajo: 800_000, tipico: 2_000_000, alto: 5_000_000 },
      { item: "Marca, envases y packaging", bajo: 400_000, tipico: 1_000_000, alto: 2_500_000 },
      CONSTITUCION,
    ],
    habilidades: ["Producción y control de calidad", "Costeo de recetas o piezas", "Ventas a empresas o canales directos", "Cumplimiento sanitario o técnico"],
    inicioSinCapital: false,
    permisos: ["Inicio de actividades en el SII.", "Resolución sanitaria o autorización técnica según el producto (alimentos, cosmética, envases, etc.).", "Patente municipal del taller o local."],
    riesgos: ["Costo de materia prima que sube y no se puede traspasar.", "Calidad irregular al escalar la producción.", "Capital de trabajo por pagar a proveedores antes de cobrar.", "Canales de venta concentrados en pocos compradores."],
    validar: ["Haz un lote de prueba y calcula el costo real por unidad, incluyendo tu tiempo.", "Pide a 8 clientes del segmento ({quien}) que prueben el producto y digan cuánto pagarían y cada cuánto comprarían.", "Cotiza materia prima con 3 proveedores y revisa qué permisos exige el producto."],
    captacion: "Lleva muestras a 10 compradores del segmento ({quien}) y pide una compra de prueba pequeña antes de invertir en equipos.",
    fuentes: [SII, SERCOTEC, CORFO],
  },
  "agro-produccion": {
    id: "agro-produccion", nombre: "Producción agrícola o del mar", tipo: "producto",
    modelo: { unidad: "venta de temporada", unidadPlural: "ventas de temporada", precio: 600_000, costoVariablePct: 60, costosFijos: 800_000, unidadesMes: 12, mesesRampa: 8, diasCobro: 45, diasPago: 30, horizonteMeses: 36 },
    inversion: [
      { item: "Terreno o arriendo y preparación", bajo: 1_000_000, tipico: 3_000_000, alto: 10_000_000 },
      { item: "Riego e insumos", bajo: 1_000_000, tipico: 3_000_000, alto: 8_000_000 },
      { item: "Herramientas y equipos", bajo: 800_000, tipico: 2_500_000, alto: 7_000_000 },
      { item: "Permisos sanitarios y agrícolas", bajo: 300_000, tipico: 900_000, alto: 2_500_000 },
      { item: "Packing y transporte", bajo: 500_000, tipico: 1_500_000, alto: 4_000_000 },
      CONSTITUCION,
    ],
    habilidades: ["Conocimiento agrícola o del recurso", "Manejo de insumos y plagas", "Comercialización directa", "Planificación de la temporada"],
    inicioSinCapital: false,
    permisos: ["Inicio de actividades en el SII.", "Registros ante el SAG o Sernapesca según el producto.", "Autorizaciones sanitarias y de uso de agua cuando corresponda."],
    riesgos: ["Riesgo climático (heladas, sequía) que puede perder una temporada completa.", "Precios que varían mucho entre temporadas.", "Cobros al final de la temporada: necesitas capital para esperar.", "Dependencia de intermediarios para llegar al mercado."],
    validar: ["Visita a 8 productores o compradores del segmento ({quien}) y averigua precios, plazos de pago y márgenes reales.", "Cotiza insumos con 3 proveedores y calcula el costo por unidad cosechada.", "Parte con una superficie o lote pequeño y registra rendimiento y pérdidas."],
    captacion: "Visita 8 compradores del segmento ({quien}) y averigua qué compran, a quién, a qué precio y con qué plazo de pago.",
    fuentes: [SII, { texto: "INDAP", href: "https://www.indap.gob.cl" }, { texto: "Servicio Agrícola y Ganadero", href: "https://www.sag.gob.cl" }],
  },
  "logistica-transporte": {
    id: "logistica-transporte", nombre: "Logística o transporte", tipo: "servicio",
    modelo: { unidad: "servicio de transporte", unidadPlural: "servicios de transporte", precio: 85_000, costoVariablePct: 60, costosFijos: 1_200_000, unidadesMes: 60, mesesRampa: 4, diasCobro: 30, diasPago: 15, horizonteMeses: 36 },
    inversion: [
      { item: "Vehículo o capacidad de transporte", bajo: 5_000_000, tipico: 10_000_000, alto: 25_000_000 },
      { item: "Permisos, seguros y revisión técnica", bajo: 800_000, tipico: 2_000_000, alto: 4_000_000 },
      { item: "GPS y software de rutas", bajo: 200_000, tipico: 500_000, alto: 1_200_000 },
      CONSTITUCION,
      { item: "Marketing y primeros clientes", bajo: 200_000, tipico: 500_000, alto: 1_200_000 },
    ],
    habilidades: ["Planificación de rutas", "Atención a clientes empresa", "Control de costos operativos", "Cumplimiento de plazos de entrega"],
    inicioSinCapital: false,
    permisos: ["Inicio de actividades en el SII.", "Inscripción del vehículo para el servicio y permisos de circulación según la normativa de transporte.", "Seguros de carga y responsabilidad civil."],
    riesgos: ["Costo de combustible y mantención que sube.", "Márgenes bajos y competencia de plataformas grandes.", "Un vehículo detenido es un negocio detenido.", "Pagos a 30 días mientras los costos son diarios."],
    validar: ["Calcula tu costo real por kilómetro y por entrega con cotizaciones de combustible, seguro y mantención.", "Pide a 8 comercios o empresas del segmento ({quien}) un volumen semanal y el precio que pagan hoy.", "Haz una semana de prueba con un cliente y mide tiempos y reclamos."],
    captacion: "Ofrece una semana de prueba a 8 comercios del segmento ({quien}) con precio por entrega y mide tiempos reales.",
    fuentes: [SII, { texto: "Ministerio de Transportes", href: "https://www.mtt.gob.cl" }],
  },
  "plataforma-suscripcion": {
    id: "plataforma-suscripcion", nombre: "Plataforma o suscripción", tipo: "servicio",
    modelo: { unidad: "suscripción mensual", unidadPlural: "suscripciones mensuales", precio: 15_000, costoVariablePct: 25, costosFijos: 900_000, unidadesMes: 120, mesesRampa: 8, diasCobro: 0, diasPago: 30, horizonteMeses: 36 },
    inversion: [
      { item: "Desarrollo del producto mínimo", bajo: 1_500_000, tipico: 4_000_000, alto: 12_000_000 },
      { item: "Marketing de lanzamiento", bajo: 800_000, tipico: 2_000_000, alto: 5_000_000 },
      { item: "Asesoría legal y de datos", bajo: 300_000, tipico: 900_000, alto: 2_500_000 },
      CONSTITUCION,
    ],
    habilidades: ["Desarrollo de producto", "Marketing digital", "Atención a usuarios", "Análisis de métricas"],
    inicioSinCapital: false,
    permisos: ["Inicio de actividades en el SII.", "Términos y condiciones y política de privacidad.", "Cumplimiento de la normativa de protección de datos y del consumidor."],
    riesgos: ["Alto riesgo: muchas plataformas no logran suficientes usuarios que paguen.", "Costo de captar cada cliente puede superar lo que pagan en el año.", "Problema del huevo y la gallina si necesitas oferta y demanda a la vez.", "Dependencia de plataformas de terceros (apps, pagos)."],
    validar: ["Antes de programar, vende una versión manual a 10 clientes y mide si pagan y repiten.", "Mide cuánto cuesta conseguir cada cliente con una campaña pequeña.", "Comprueba que el precio cubre tus costos con menos del 30 % de abandono mensual."],
    captacion: "Arma una página simple y una lista de espera con precio y mide cuántas personas del segmento ({quien}) dejan un medio de pago o reservan.",
    fuentes: [SII, CORFO],
  },
  "comercio-exterior": {
    id: "comercio-exterior", nombre: "Comercio exterior (agencia)", tipo: "servicio",
    modelo: { unidad: "operación", unidadPlural: "operaciones", precio: 350_000, costoVariablePct: 25, costosFijos: 700_000, unidadesMes: 8, mesesRampa: 6, diasCobro: 30, diasPago: 30 },
    inversion: [
      CONSTITUCION,
      { item: "Capacitación en comercio exterior", bajo: 300_000, tipico: 800_000, alto: 2_000_000 },
      { item: "Muestras, ferias y viajes", bajo: 800_000, tipico: 2_500_000, alto: 7_000_000 },
      { item: "Alianza con agente de aduana y software", bajo: 200_000, tipico: 600_000, alto: 1_500_000 },
      { item: "Seguros", bajo: 200_000, tipico: 500_000, alto: 1_200_000 },
    ],
    habilidades: ["Negociación internacional", "Trámites aduaneros", "Idiomas", "Logística internacional"],
    inicioSinCapital: false,
    permisos: ["Inicio de actividades en el SII.", "Registro e inscripciones ante Aduana y organismos sectoriales según el producto.", "Agente de aduana para el despacho."],
    riesgos: ["Variación del tipo de cambio y de aranceles.", "Retrasos y costos de flete internacional.", "Productos retenidos por incumplir normas de etiquetado o sanitarias.", "Ciclos de pago largos entre países."],
    validar: ["Pide cotizaciones reales de producto y flete para una operación pequeña y calcula tu margen.", "Conversa con 8 importadores o exportadores del segmento ({quien}) y averigua qué compran y qué les falla.", "Revisa con un agente de aduana qué trámites exige tu producto."],
    captacion: "Contacta 10 empresas del segmento ({quien}) con una cotización concreta de una operación pequeña.",
    fuentes: [SII, { texto: "ProChile", href: "https://www.prochile.gob.cl" }, { texto: "Servicio Nacional de Aduanas", href: "https://www.aduana.cl" }],
  },
};

export const ARQUETIPO_IDS = Object.keys(ARQUETIPOS) as ArquetipoId[];

/** Reemplaza «{quien}» por los clientes objetivo (sin punto final). */
export const conQuien = (texto: string, quien: string): string => texto.replaceAll("{quien}", quien.replace(/[.!?]+$/, "").toLowerCase());
