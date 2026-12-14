import { clp, numero } from "../motor/formato";
import { canalesCaptacion, clientesObjetivo, formulaOfertaMinima, guionEntrevista, metaConversaciones, minimoConfirmados, type GuionEntrevista } from "./captacion";
import { desgloseEtapas, type DesgloseEtapas, type EconomiaOportunidad } from "./economia";
import type { Plantilla } from "./plantillas";

/**
 * Plan para empezar UNA oportunidad. Se calcula cuando la persona lo pide (no se renderiza con el listado).
 * Cinco pasos, en este orden: comprobar el problema (y quién ya lo resuelve), hablar con clientes, poner los números
 * reales, comprobar que puedes cumplir la necesidad y, recién entonces, formalizar. No se exige vender: se mide si hay clientes potenciales y si tienes la habilidad. Cada paso trae una meta medible, una señal para
 * detenerse y qué hacer concretamente. Las cifras son el umbral de referencia, no una promesa.
 */
export type InsumoPlan = {
  id: string;
  nombre: string;
  categoria: string;
  porQue: string;
  queHacer: string;
  captacion: string;
  clientes: string[];
  canales: string[];
  permisoClave: string;
  permisos: string[];
  /** Habilidades que se necesitan para cumplir la necesidad. */
  habilidades: string[];
  precio: number;
  /** Unidades al mes del punto de equilibrio de referencia. Null si el margen no cubre los gastos fijos. */
  equilibrio: number | null;
  unidad: string;
  unidadPlural: string;
  capitalTotal: number;
  inicioSinCapital: boolean;
  hrefRentable: string;
  /** Quién resuelve hoy el problema (puede estar vacío en las oportunidades más antiguas). */
  competencia: string[];
  /** Si es un negocio de local o de zona: qué contar en el mapa. Null si no aplica. */
  local: { buscarEn: string; radioM: number } | null;
  /** Margen por unidad vendida en el caso esperado (precio menos costo variable). */
  mcUnitario: number;
  costosFijos: number;
  costoVariablePct: number;
  mesesRampa: number;
  etapas: DesgloseEtapas;
  /** ¿Hay que tramitar patente municipal antes de instalarse? */
  requierePatente: boolean;
};

export type AccionPlan = { id: string; texto: string };
export type NotaPlan = { id: string; etiqueta: string; placeholder: string };
export type EnlacePlan = { href: string; texto: string; externo: boolean };

export type PasoPlan = {
  id: "necesidad" | "consultas" | "numeros" | "prueba" | "constituir";
  titulo: string;
  texto: string;
  /** Qué evidencia mínima tiene que existir para considerar el paso listo. */
  criterio: string;
  /** Meta medible del paso. */
  meta: string;
  /** Cuándo conviene frenar o cambiar de idea. */
  detener: string;
  /** Qué hacer, concretamente, en orden. */
  como: string[];
  /** Qué decisión toma la persona al terminar el paso. */
  decision: string;
  acciones: AccionPlan[];
  notas: NotaPlan[];
  enlaces: EnlacePlan[];
  guion?: GuionEntrevista;
  /** Herramienta interactiva que acompaña al paso. */
  herramienta?: "sustento";
};

export type PlanEmprender = {
  id: string;
  nombre: string;
  pasos: PasoPlan[];
};

/** Identificadores de las cifras que guarda la calculadora de sustento del paso 3 (se incluyen en el PDF). */
export const CAMPOS_SUSTENTO = [
  { id: "calc-precio", etiqueta: "Precio que sí te aceptaron" },
  { id: "calc-unidades", etiqueta: "Unidades al mes que sí te comprarían" },
  { id: "calc-sueldo", etiqueta: "Lo que necesitas ganar al mes para vivir" },
] as const;

const SII = "https://www.sii.cl/portales/emprendedor/";
const TU_EMPRESA = "https://www.tuempresaenundia.cl";
const SERCOTEC = "https://www.sercotec.cl";
const CHILEATIENDE = "https://www.chileatiende.gob.cl";

export function insumoPlanDe(p: Plantilla, e: EconomiaOportunidad): InsumoPlan {
  const central = e.resultado.escenarios.central.resumen;
  return {
    id: p.id,
    nombre: p.nombre,
    categoria: p.categoria,
    porQue: p.porQue,
    queHacer: p.queHacer,
    captacion: p.captacion,
    clientes: clientesObjetivo(p.quienCompra),
    canales: canalesCaptacion(p),
    permisoClave: p.permisos[0] ?? "Inicio de actividades en el SII.",
    permisos: p.permisos,
    habilidades: p.habilidades,
    precio: p.modelo.precio,
    equilibrio: central.beUnidades === null ? null : Math.ceil(central.beUnidades),
    unidad: p.modelo.unidad,
    unidadPlural: p.modelo.unidadPlural,
    capitalTotal: e.capitalTotal,
    inicioSinCapital: p.inicioSinCapital,
    hrefRentable: `/inversion/motor/rapido?oportunidad=${p.id}`,
    competencia: p.competencia ?? [],
    local: p.local ? { buscarEn: p.local.buscarEn, radioM: p.local.radioM } : null,
    mcUnitario: central.mcUnitario,
    costosFijos: e.supuestos.costosFijosMensuales,
    costoVariablePct: p.modelo.costoVariablePct,
    mesesRampa: p.modelo.mesesRampa,
    etapas: desgloseEtapas(p),
    requierePatente: !!p.local || p.permisos.some((x) => /patente/i.test(x)),
  };
}

export function textoUmbral(i: Pick<InsumoPlan, "precio" | "equilibrio" | "unidadPlural" | "capitalTotal">): string {
  const precio = clp(i.precio);
  const capital = clp(i.capitalTotal);
  if (i.equilibrio === null) {
    return `Con los supuestos de referencia el margen no alcanza a pagar los gastos fijos, así que vender más ${i.unidadPlural} no arregla el caso de partida. El precio de referencia es ${precio} y el dinero total de referencia es ${capital}. Reemplaza ambos con lo que te confirmen y con tus costos.`;
  }
  return `El caso de referencia se sostiene si vendes al menos ${numero(i.equilibrio)} ${i.unidadPlural} al mes a cerca de ${precio}. Ese es el umbral para comparar con lo que te respondan. El dinero total de referencia es ${capital}.`;
}

/** Resultado de la calculadora de sustento: ¿lo que queda alcanza para vivir? Es aritmética simple, antes de impuestos. */
export type Sustento = {
  margenUnidad: number;
  gananciaMes: number;
  cubreSueldo: boolean;
  /** Unidades al mes que hacen falta para pagar los gastos fijos y tu sueldo. Null si el margen por unidad no es positivo. */
  unidadesNecesarias: number | null;
  /** Ganancia con 30 % menos de ventas. */
  gananciaConMenos: number;
};

export function calcularSustento(i: { costoVariablePct: number; costosFijos: number }, precio: number, unidades: number, sueldo: number): Sustento | null {
  if (![precio, unidades, sueldo].every((n) => Number.isFinite(n) && n >= 0) || precio <= 0) return null;
  const margenUnidad = precio * (1 - i.costoVariablePct / 100);
  const gananciaMes = margenUnidad * unidades - i.costosFijos;
  return {
    margenUnidad,
    gananciaMes,
    cubreSueldo: sueldo > 0 && gananciaMes >= sueldo,
    unidadesNecesarias: margenUnidad > 0 ? Math.ceil((i.costosFijos + sueldo) / margenUnidad) : null,
    gananciaConMenos: margenUnidad * unidades * 0.7 - i.costosFijos,
  };
}

export function planEmprender(i: InsumoPlan): PlanEmprender {
  const clientes = i.clientes.length ? i.clientes : ["los compradores de este rubro"];
  const canales = i.canales.length ? i.canales : ["WhatsApp / teléfono"];
  const lista = clientes.join(", ");
  const permiso = i.permisoClave.trim() || "Inicio de actividades en el SII.";
  const precio = clp(i.precio);
  const meta = metaConversaciones(i.precio);
  const minimo = minimoConfirmados(meta);
  const competencia = i.competencia.length
    ? `Hoy se resuelve así: ${i.competencia.join(" ")}`
    : "Antes de seguir, busca quién ya ofrece algo parecido: cuántos son, qué cobran y qué reclaman sus clientes.";
  const local = i.local
    ? ` Es un negocio de zona: busca «${i.local.buscarEn}» en un mapa, cuenta cuántos hay a menos de ${numero(i.local.radioM)} m y usa el verificador de saturación antes de arrendar o comprar nada.`
    : "";
  const formalizar = i.inicioSinCapital
    ? "Puedes partir con herramientas que ya tienes. Formalizar, los permisos y la primera venta igual tienen costo."
    : `Reúne cerca de ${clp(i.capitalTotal)} antes de comprometer la inversión, o ajusta el alcance hasta que el estimador cierre con el dinero que sí tienes.`;
  const { prueba, formalizar: costoFormalizar, operar } = i.etapas;
  const estimadorEnlace: EnlacePlan = { href: i.hrefRentable, texto: "Evaluar si es rentable con mis números", externo: false };

  const pasos: PasoPlan[] = [
    {
      id: "necesidad",
      titulo: "Comprueba que el problema existe y que nadie lo resuelve bien cerca",
      texto: `${i.porQue} Esto es una hipótesis: las noticias y los datos generales muestran qué pasa, no que alguien te vaya a comprar. ${competencia}${local}`,
      criterio: "Puedes nombrar quién tiene el problema, qué pierde hoy y qué alternativas ya existen.",
      meta: "Una persona o empresa concreta con el problema, lo que le cuesta hoy y al menos 3 alternativas existentes revisadas.",
      detener: "Si no puedes nombrar a nadie con el problema, o la zona está saturada y no encuentras un ángulo distinto, cambia de idea o de zona. Este es el momento más barato para detenerte.",
      como: [
        "Escribe en una frase quién tiene el problema, qué le cuesta hoy (plata, tiempo o riesgo) y cómo lo resuelve ahora.",
        i.local
          ? `Busca «${i.local.buscarEn}» en un mapa, cuenta los negocios dentro de ${numero(i.local.radioM)} m, lee 5 a 10 reseñas de cada uno y anota los reclamos que se repiten. Usa el verificador de la ficha.`
          : "Busca quién ofrece algo parecido (mapa, Instagram, Marketplace, Google): anota cuántos son, qué precios publican y qué reclaman sus clientes.",
        "Lee completas 2 o 3 noticias de la señal y fíjate si el hecho afecta a tu comuna o solo al país. Si no hay noticias recientes no es un problema: lo que cuenta es lo que confirmen las personas en el paso 2.",
        "Escribe qué tendría que pasar para que esta idea NO sirva (ya hay muchos, nadie paga ese precio, necesitas un permiso que no puedes obtener).",
      ],
      decision: "Avanza solo si el problema es concreto y hay un espacio que las alternativas actuales no cubren.",
      acciones: [
        { id: "necesidad-lei", texto: "Leí la señal (o confirmé que no hay) y anoté quién tiene el problema hoy y cuánto le cuesta." },
        { id: "necesidad-competencia", texto: "Revisé quién ya lo ofrece cerca: cuántos son, qué cobran y qué reclaman sus clientes." },
        ...(i.local ? [{ id: "necesidad-local", texto: "Usé el verificador de saturación y el resultado no fue «zona saturada» (o encontré un ángulo distinto)." }] : []),
        { id: "necesidad-oferta", texto: "Escribí en una frase qué voy a ofrecer y en qué me diferencio de lo que ya existe." },
        { id: "necesidad-espera", texto: "Dejé el inicio de actividades y las compras grandes para después de las consultas y de los números." },
      ],
      notas: [{
        id: "competencia",
        etiqueta: "Quién lo resuelve hoy y qué le falta",
        placeholder: "Ejemplo: encontré 5 talleres a menos de 1 km; 3 cierran a las 18:00 y las reseñas de 2 reclaman demoras.",
      }],
      enlaces: [],
    },
    {
      id: "consultas",
      titulo: "Habla con clientes reales: pregunta, no vendas todavía",
      texto: `Habla con al menos ${meta} personas o empresas reales de estos grupos: ${lista}. Canales para llegar: ${canales.join(", ")}. ${i.captacion} Pregunta por lo que ya les pasó y pagaron, no si «les gustaría»: casi todos dicen que sí a una idea.`,
      criterio: `Registro de ${meta} conversaciones con nombre, qué hacen hoy, precio que aceptan y cada cuánto lo necesitan.`,
      meta: `${meta} conversaciones anotadas y al menos ${minimo} personas que ya gastaron tiempo o dinero en este problema y aceptan un precio cercano a ${precio}.`,
      detener: `Si menos de ${minimo} aceptan un precio cercano a ${precio}, no insistas con la misma oferta: cambia el cliente, el servicio o el precio, o detén el plan.`,
      como: [
        `Arma una lista de ${meta * 2} contactos para conseguir ${meta} conversaciones; pide 15 minutos, no una compra.`,
        "Usa el guion de abajo y anota las respuestas con sus palabras, sobre todo cifras y fechas.",
        "Pide a cada persona que te presente a otra que tenga el mismo problema: así consigues las siguientes conversaciones.",
        "Cuenta como «sí» solo a quien ya gastó tiempo o dinero en resolverlo. «Me parece buena idea» no cuenta.",
        "Usa contactos oficiales y públicos y confirma la identidad de cada persona; evita enviar mensajes masivos.",
      ],
      guion: guionEntrevista(precio, i.unidad),
      decision: `Avanza si al menos ${minimo} personas tienen una necesidad real y aceptan un precio plausible. Si no, cambia la oferta o detén el plan.`,
      acciones: [
        { id: "consultas-tres", texto: `Hablé con al menos ${meta} personas reales de esa lista y anoté nombre y respuesta de cada una.` },
        { id: "consultas-compra", texto: "Pregunté cómo lo resuelven hoy y cuánto les cuesta, sin ofrecer todavía." },
        { id: "consultas-precio", texto: "Les dije un precio cercano al de referencia y anoté si les parece caro, justo o barato y cada cuánto lo necesitarían." },
        { id: "consultas-referidos", texto: "Pedí que me presentaran a otra persona con el mismo problema." },
        { id: "consultas-resumen", texto: `Conté cuántas personas ya gastaron tiempo o dinero en esto y aceptan un precio cercano a ${precio}.` },
      ],
      notas: [
        {
          id: "llamadas",
          etiqueta: "A quién hablaste y qué te dijo",
          placeholder: "Ejemplo: Ferretería Los Alerces: hoy paga $80.000 al mes por despacho y dice que si resuelvo los atrasos pagaría $90.000.",
        },
        {
          id: "patrones",
          etiqueta: "Lo que más se repitió (problemas, objeciones y precios)",
          placeholder: "Ejemplo: 6 de 10 mencionan atrasos; 3 dicen que $90.000 es caro; nadie pide boleta electrónica.",
        },
      ],
      enlaces: [],
    },
    {
      id: "numeros",
      titulo: "Pon tus números reales y comprueba que alcanzan para vivir",
      texto: `${textoUmbral(i)} Lleva al estimador el precio, la cantidad y el costo que sí te confirmaron, no los de referencia. Ojo: el modelo no descuenta un sueldo para ti, así que lo que queda es lo que te pagas tú más la utilidad: calcula abajo si alcanza para vivir. De la inversión típica, ${clp(prueba)} sirve para aprender y probar, ${clp(costoFormalizar)} para formalizar y ${clp(operar)} para operar; busca comprobar la necesidad y tu capacidad con la menor parte posible (muestras, arriendo del equipo, subcontratar) antes de comprar lo que sirve para operar.`,
      criterio: "Con tus cifras, la ganancia cubre los gastos y deja lo que necesitas para vivir, con el dinero disponible.",
      meta: "Ganancia mensual (con tu precio confirmado y un volumen que sí te comprarían) mayor o igual a lo que necesitas ganar para vivir, y el dinero total necesario disponible o un alcance reducido que sí puedas financiar.",
      detener: "Si para vivir necesitas vender más de lo que las conversaciones sugieren, o no hay dinero para sostener los primeros meses, reduce el alcance, cambia el precio o la oferta, o detén el plan antes de gastar.",
      como: [
        "Anota el precio que sí te aceptaron y cuántos clientes seguros tienes (no los que «quizás»).",
        "Pon esas cifras en la calculadora de abajo y en el estimador, y compara con el punto de equilibrio.",
        `Calcula cuánto necesitas ganar al mes para vivir: tu negocio debería alcanzar ese nivel al terminar el período de arranque (${i.mesesRampa} meses).`,
        "Pide precios reales a 2 o 3 proveedores de lo más caro que comprarías y reemplaza las cifras de referencia.",
        "Si el dinero total no alcanza, reduce el alcance antes de buscar financiamiento; los fondos y apoyos son un complemento que puedes revisar, no un plan base.",
      ],
      herramienta: "sustento",
      decision: "Si los números no cierran, cambia la oferta, baja el alcance o detén el plan antes de gastar.",
      acciones: [
        { id: "numeros-precio", texto: "Anoté el precio que sí pagarían, no el que yo esperaba." },
        { id: "numeros-cantidad", texto: `Anoté cuántos ${i.unidadPlural} al mes podría vender según esas respuestas.` },
        { id: "numeros-estimador", texto: "Revisé el estimador con esos datos y vi si los números cierran." },
        { id: "numeros-sueldo", texto: "Calculé cuánto necesito ganar al mes para vivir y comprobé si ese volumen es realista." },
        { id: "numeros-cotizar", texto: "Pedí precios reales de los gastos más grandes y cambié las cifras de referencia." },
        { id: "numeros-colchon", texto: "Tengo (o puedo conseguir) el dinero para sostener los primeros meses, o reduje el alcance hasta que sí me alcance." },
      ],
      notas: [{
        id: "cifras",
        etiqueta: "Precio y cantidad que te confirmaron",
        placeholder: "Precio que pagarían: …   Cantidad al mes: …   Costo que yo tendría: …",
      }],
      enlaces: [
        estimadorEnlace,
        { href: "/inversion/oportunidades/fondos-postulacion", texto: "Ver la oportunidad de postulación a fondos y concursos", externo: false },
        { href: SERCOTEC, texto: "Sercotec: orientación y fondos para emprendedores (revisa requisitos y cupos)", externo: true },
      ],
    },
    {
      id: "prueba",
      titulo: "Comprueba que sabes y puedes cumplir lo que necesitan",
      texto: `${i.queHacer} Este paso no es vender: es descubrir si tienes la habilidad para satisfacer la necesidad. Haz una muestra o una entrega pequeña para una persona real (gratis o pagada, como prefieras) y mide si logras la calidad, el plazo y el costo que supusiste. Si esa persona dice que lo contrataría, o te deja una carta de intención, es una buena señal; pero no es obligatorio que te pague. Si tu rubro exige un permiso, revisa antes de ofrecerlo en serio.`,
      criterio: "Hiciste una muestra real y sabes si puedes cumplir con la calidad, el plazo y el costo que supusiste.",
      meta: "Una muestra o entrega pequeña hecha para una persona real, con el tiempo y el costo medidos, la opinión de esa persona y claridad sobre qué habilidades te faltan.",
      detener: "Si la muestra sale mucho peor o más cara de lo supuesto y no ves cómo mejorar, o te faltan habilidades que tardarías demasiado en conseguir, aprende primero o busca una oferta que sí puedas cumplir. No inviertas en local, equipos ni stock mientras tanto.",
      como: [
        `Revisa las habilidades que pide este negocio (${i.habilidades.join(", ")}) y marca con honestidad cuáles ya tienes, cuáles puedes aprender en pocas semanas y cuáles te faltan o podrías cubrir con alguien más.`,
        formulaOfertaMinima(clientes[0] ?? "mi cliente", precio, i.unidad),
        "Haz una muestra o entrega pequeña, con un alcance cerrado, para una persona del paso 2.",
        "Mide cuánto tiempo y cuánto dinero te costó en realidad, y compáralo con tus supuestos.",
        "Pregunta a esa persona: ¿esto resolvió tu problema?, ¿lo contratarías?, ¿a qué precio? Si quiere dejar una carta de intención o reservar, anótalo; no hace falta que pague.",
        `Antes de ofrecerlo en serio, revisa: ${permiso}`,
      ],
      decision: "Avanza si logras cumplir la necesidad y al menos una persona dice que lo contrataría. Si no puedes cumplirla todavía, aprende lo que falta o cambia la oferta.",
      acciones: [
        { id: "prueba-oferta", texto: "Definí qué entrego, en qué plazo y a qué precio, y qué no incluye." },
        { id: "prueba-habilidades", texto: "Comparé mis habilidades con lo que se necesita y sé qué me falta aprender o a quién sumar." },
        { id: "prueba-muestra", texto: "Hice una muestra o entrega pequeña para una persona real." },
        { id: "prueba-medicion", texto: "Medí el tiempo y el costo reales y los comparé con mis supuestos." },
        { id: "prueba-si", texto: "Alguien del paso 2 me dijo que lo contrataría (idealmente por escrito)." },
        { id: "prueba-permiso", texto: `Revisé esto antes de ofrecerlo en serio: ${permiso}` },
      ],
      notas: [
        {
          id: "oferta",
          etiqueta: "Mi oferta mínima en una frase",
          placeholder: formulaOfertaMinima(clientes[0] ?? "mi cliente", precio, i.unidad),
        },
        {
          id: "resultado-prueba",
          etiqueta: "Qué pasó en la muestra y qué habilidades me faltan",
          placeholder: "Ejemplo: la muestra me tomó 6 horas en vez de 3; la persona quedó conforme y dijo que pagaría $90.000; me falta aprender a cotizar materiales.",
        },
      ],
      enlaces: [{ href: "https://www.sence.gob.cl", texto: "SENCE: cursos para completar habilidades que te falten (revisa costos y vigencia)", externo: true }],
    },
    {
      id: "constituir",
      titulo: "Formaliza lo justo y arranca, solo si los números y el cliente cierran",
      texto: `Formaliza cuando tus cifras cubran los gastos, hayas comprobado que puedes cumplir la necesidad y haya personas dispuestas a comprar. Para cobrar con boleta necesitas iniciar actividades; es un trámite sin costo. ${formalizar} Elegir la forma legal importa: como persona natural usas tu propio RUT, no necesitas constituir una sociedad y respondes con tus bienes; una sociedad (por ejemplo una SpA) tiene RUT propio, limita lo que arriesgas y puede constituirse en línea y sin costo en Tu Empresa en un Día. Un contador o un Centro de Negocios te ayuda a decidir qué te conviene.`,
      criterio: "Números propios que cierran, capacidad comprobada, personas dispuestas a comprar, permisos críticos resueltos y fecha de revisión a los 90 días.",
      meta: "Permisos críticos resueltos, inicio de actividades hecho, cuentas del negocio separadas de las tuyas y una fecha a 90 días para decidir si sigues, ajustas o cierras.",
      detener: "Si falta alguien dispuesto a comprar, tu capacidad comprobada o tus números propios, no firmes arriendos, créditos ni compras grandes. Si un permiso crítico no se puede obtener, detén el plan.",
      como: [
        `Resuelve primero los permisos críticos de tu rubro: ${i.permisos.length ? i.permisos.join(" ") : permiso}`,
        "Elige persona natural o sociedad con ayuda de un contador o de un Centro de Negocios, pensando en socios, contratos grandes y el riesgo de daños.",
        "Inicia actividades en el SII (el trámite no tiene costo) y pide ayuda para definir el giro y el tipo de documento de venta.",
        ...(i.requierePatente ? ["Si necesitas un local fijo, tramita la patente municipal antes de instalarte; el monto y los requisitos dependen de la comuna y del rubro."] : []),
        "Abre una cuenta separada para el negocio y anota ingresos y gastos desde el primer día.",
        "Fija metas para los primeros 90 días (ventas, margen y caja) y una fecha para decidir si sigues, ajustas o cierras.",
      ],
      decision: "Formaliza solo si están listas: números propios, capacidad comprobada, personas dispuestas a comprar y permisos críticos. Si falta una, vuelve al paso correspondiente.",
      acciones: [
        { id: "constituir-cierra", texto: "El estimador con mis números muestra que llego a cubrir los gastos y lo que necesito para vivir." },
        { id: "constituir-cliente", texto: "Tengo al menos una persona o empresa que dijo que me compraría al precio de mis números (idealmente por escrito)." },
        { id: "constituir-capaz", texto: "Comprobé que puedo cumplir la necesidad con la calidad, el plazo y el costo que supuse." },
        { id: "constituir-forma", texto: "Elegí entre persona natural y sociedad después de consultar a un contador o a un Centro de Negocios." },
        { id: "constituir-tramite", texto: `Inicié actividades o agendé el trámite, cumpliendo: ${permiso}` },
        { id: "constituir-caja", texto: "Abrí una cuenta separada para el negocio y empecé a anotar ingresos y gastos." },
        { id: "constituir-90", texto: "Fijé metas y una fecha de revisión a los 90 días." },
      ],
      notas: [{
        id: "plan90",
        etiqueta: "Mis metas para los primeros 90 días",
        placeholder: "Ejemplo: mes 1: 5 clientes; mes 2: $600.000 de ventas; mes 3: $900.000. El día 90 decido si sigo, ajusto o cierro.",
      }],
      enlaces: [
        { href: SII, texto: "Portal emprendedor del SII (inicio de actividades)", externo: true },
        { href: TU_EMPRESA, texto: "Tu Empresa en un Día (si decides constituir una sociedad)", externo: true },
        { href: SERCOTEC, texto: "Sercotec: Centros de Negocios y fondos (revisa requisitos y cupos)", externo: true },
        { href: CHILEATIENDE, texto: "ChileAtiende: fichas de trámites y permisos", externo: true },
      ],
    },
  ];

  return { id: i.id, nombre: i.nombre, pasos };
}
