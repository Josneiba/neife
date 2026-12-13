import { clp, numero } from "../motor/formato";
import { canalesCaptacion, clientesObjetivo } from "./captacion";
import type { EconomiaOportunidad } from "./economia";
import type { Plantilla } from "./plantillas";

/**
 * Plan para empezar UNA oportunidad. Se calcula cuando la persona lo pide (no se renderiza con el listado).
 * Cinco pasos, en este orden: comprobar la necesidad, consultar a clientes, contrastar con la rentabilidad,
 * conseguir una primera venta y, recién entonces, constituir. Las cifras son el umbral de referencia.
 */
export type InsumoPlan = {
  id: string;
  nombre: string;
  porQue: string;
  queHacer: string;
  captacion: string;
  clientes: string[];
  canales: string[];
  permisoClave: string;
  precio: number;
  /** Unidades al mes del punto de equilibrio de referencia. Null si el margen no cubre los gastos fijos. */
  equilibrio: number | null;
  unidadPlural: string;
  capitalTotal: number;
  inicioSinCapital: boolean;
  hrefRentable: string;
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
  /** Qué decisión toma la persona al terminar el paso. */
  decision: string;
  acciones: AccionPlan[];
  nota?: NotaPlan;
  enlace?: EnlacePlan;
};

export type PlanEmprender = {
  id: string;
  nombre: string;
  pasos: PasoPlan[];
};

const SII = "https://www.sii.cl/portales/emprendedor/";

export function insumoPlanDe(p: Plantilla, e: EconomiaOportunidad): InsumoPlan {
  const central = e.resultado.escenarios.central.resumen;
  return {
    id: p.id,
    nombre: p.nombre,
    porQue: p.porQue,
    queHacer: p.queHacer,
    captacion: p.captacion,
    clientes: clientesObjetivo(p.quienCompra),
    canales: canalesCaptacion(p),
    permisoClave: p.permisos[0] ?? "Inicio de actividades en el SII.",
    precio: p.modelo.precio,
    equilibrio: central.beUnidades === null ? null : Math.ceil(central.beUnidades),
    unidadPlural: p.modelo.unidadPlural,
    capitalTotal: e.capitalTotal,
    inicioSinCapital: p.inicioSinCapital,
    hrefRentable: `/inversion/motor/rapido?oportunidad=${p.id}`,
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

export function planEmprender(i: InsumoPlan): PlanEmprender {
  const clientes = i.clientes.length ? i.clientes : ["los compradores de este rubro"];
  const canales = i.canales.length ? i.canales : ["WhatsApp / teléfono"];
  const lista = clientes.join(", ");
  const permiso = i.permisoClave.trim() || "Inicio de actividades en el SII.";
  const formalizar = i.inicioSinCapital
    ? "Puedes partir con herramientas que ya tienes. Constituir, los permisos y la primera venta igual tienen costo."
    : `Reúne cerca de ${clp(i.capitalTotal)} antes de comprometer la inversión, o ajusta el alcance hasta que el estimador cierre con el dinero que sí tienes.`;

  const pasos: PasoPlan[] = [
    {
      id: "necesidad",
      titulo: "Comprueba la necesidad en persona",
      texto: `${i.porQue} Primero identifica a una persona real que tenga el problema. La noticia orienta, pero no prueba que alguien vaya a comprarte.`,
      criterio: "Puedes nombrar quién tiene el problema, qué pierde hoy y qué resultado espera.",
      decision: "Avanza solo si la necesidad se puede explicar con una persona concreta.",
      acciones: [
        { id: "necesidad-lei", texto: "Leí la señal y anoté quién tiene el problema hoy." },
        { id: "necesidad-oferta", texto: "Escribí en una frase qué les voy a ofrecer." },
        { id: "necesidad-espera", texto: "Dejé el inicio de actividades para después de las consultas y de los números." },
      ],
    },
    {
      id: "consultas",
      titulo: "Pregunta si te comprarían y cuánto pagarían",
      texto: `Habla con al menos tres personas o empresas reales de estos grupos: ${lista}. Canales para llegar: ${canales.join(", ")}. ${i.captacion} Pregunta por el problema, el precio y la frecuencia; no vendas todavía.`,
      criterio: "Tres conversaciones con nombre, respuesta de compra, precio y frecuencia.",
      decision: "Avanza si varias respuestas muestran una necesidad y un precio plausible. Si no, cambia la oferta o detén el plan.",
      acciones: [
        { id: "consultas-tres", texto: "Elegí al menos tres contactos reales de esa lista y los llamé o les escribí." },
        { id: "consultas-compra", texto: "A cada uno le pregunté si me compraría." },
        { id: "consultas-precio", texto: "Les pregunté cuánto pagarían y cada cuánto lo necesitarían." },
      ],
      nota: {
        id: "llamadas",
        etiqueta: "A quién llamaste y qué te dijo",
        placeholder: "Ejemplo: llamé a la ferretería Los Alerces, dijeron que pagarían $80.000 al mes si les resuelvo el despacho.",
      },
    },
    {
      id: "numeros",
      titulo: "Compara esas respuestas con la rentabilidad",
      texto: `${textoUmbral(i)} Lleva al estimador el precio, la cantidad y el costo que sí te confirmaron. Usa tus cifras, no las de referencia.`,
      criterio: "El estimador muestra que tus cifras cubren gastos y dejan margen con el capital disponible.",
      decision: "Si los números no cierran, cambia la oferta, baja el alcance o detén la constitución.",
      acciones: [
        { id: "numeros-precio", texto: "Anoté el precio que sí pagarían, no el que yo esperaba." },
        { id: "numeros-cantidad", texto: `Anoté cuántos ${i.unidadPlural} al mes podría vender según esas respuestas.` },
        { id: "numeros-estimador", texto: "Revisé el estimador con esos datos y vi si los números cierran." },
      ],
      nota: {
        id: "cifras",
        etiqueta: "Precio y cantidad que te confirmaron",
        placeholder: "Precio que pagarían: …   Cantidad al mes: …   Costo que yo tendría: …",
      },
      enlace: { href: i.hrefRentable, texto: "Evaluar si es rentable con mis números", externo: false },
    },
    {
      id: "prueba",
      titulo: "Consigue una primera venta de prueba",
      texto: `${i.queHacer} Ofrece una entrega pequeña y concreta al precio que ya te confirmaron. Busca un encargo, reserva o acuerdo escrito antes de invertir más.`,
      criterio: "Tienes un sí escrito, alcance definido, plazo y precio acordado.",
      decision: "Avanza si existe una compra real o reserva. Una conversación amable no cuenta.",
      acciones: [
        { id: "prueba-oferta", texto: "Definí qué entrego, en qué plazo y a qué precio." },
        { id: "prueba-si", texto: "Conseguí un sí por mensaje o correo de alguien del paso 2." },
        { id: "prueba-permiso", texto: `Revisé esto antes de cobrar: ${permiso}` },
      ],
    },
    {
      id: "constituir",
      titulo: "Constituye solo si los números cierran",
      texto: `Formaliza cuando tus cifras cubran los gastos y tengas el sí del paso anterior. La orientación para iniciar actividades está en el portal emprendedor del SII. ${formalizar}`,
      criterio: "Números propios, cliente confirmado y permisos críticos revisados.",
      decision: "Constituye solo si las tres condiciones están listas. Si falta una, vuelve al paso correspondiente.",
      acciones: [
        { id: "constituir-cierra", texto: "El estimador con mis números muestra que llego a cubrir los gastos." },
        { id: "constituir-cliente", texto: "Tengo un cliente que ya aceptó el precio." },
        { id: "constituir-tramite", texto: `Inicié actividades o agendé el trámite, cumpliendo: ${permiso}` },
      ],
      enlace: { href: SII, texto: "Abrir el portal emprendedor del SII", externo: true },
    },
  ];

  return { id: i.id, nombre: i.nombre, pasos };
}
