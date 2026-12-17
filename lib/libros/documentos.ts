/**
 * Modelos de documentos. Se completan y se generan solo en el navegador de la persona: nada se envía.
 * Son textos de apoyo; conviene revisarlos con un abogado cuando el caso sea importante.
 */
import type { Respuestas } from "./tipos";
import { fechaCortaCL } from "./fechas";

export type CampoDoc = { nombre: string; etiqueta: string; ayuda?: string; largo?: boolean; opcional?: boolean; ejemplo?: string };

export type Plantilla = {
  id: string;
  libro: "laboral" | "arriendo" | "consumidor" | "deudas";
  titulo: string;
  paraQue: string;
  destinatario: string;
  asunto: string;
  campos: CampoDoc[];
  cuerpo: (v: Record<string, string>) => string[];
  uso: string;
};

const NOMBRE: CampoDoc = { nombre: "nombre", etiqueta: "Tu nombre completo" };
const RUT: CampoDoc = { nombre: "rut", etiqueta: "Tu RUT", opcional: true };
const rut = (v: Record<string, string>) => (v.rut ? `, RUT ${v.rut}` : "");

export const PLANTILLAS: Plantilla[] = [
  {
    id: "reserva_derechos", libro: "laboral", titulo: "Reserva de derechos en el finiquito",
    paraQue: "Texto para escribir junto a tu firma si firmas un finiquito con el que no estás de acuerdo.",
    destinatario: "Empleador y ministro de fe", asunto: "Reserva de derechos al firmar el finiquito",
    uso: "Escríbelo de tu puño en el finiquito, antes de firmar, y pide una copia. Detalla los conceptos que reservas.",
    campos: [
      NOMBRE, RUT,
      { nombre: "empresa", etiqueta: "Nombre del empleador" },
      { nombre: "conceptos", etiqueta: "Qué conceptos reservas", largo: true, ejemplo: "indemnización por años de servicio, recargo legal, cotizaciones impagas, horas extra" },
    ],
    cuerpo: (v) => [
      `Yo, ${v.nombre}${rut(v)}, firmo el presente finiquito con ${v.empresa} con RESERVA DE DERECHOS respecto de: ${v.conceptos}.`,
      "No renuncio a reclamar estos conceptos ni cualquier otro que no esté pagado o que no se haya detallado, por no estar de acuerdo con su monto, su inclusión o su falta de pago.",
    ],
  },
  {
    id: "pedir_finiquito", libro: "laboral", titulo: "Carta para pedir el finiquito y lo adeudado",
    paraQue: "Pedir por escrito el finiquito, el pago de lo que te deben y el certificado de cotizaciones al día.",
    destinatario: "Empleador", asunto: "Solicitud de finiquito y pago de lo adeudado",
    uso: "Envíala por correo certificado o entrégala con copia firmada de recepción. Guarda el comprobante.",
    campos: [
      NOMBRE, RUT,
      { nombre: "empresa", etiqueta: "Nombre del empleador" },
      { nombre: "fecha", etiqueta: "Fecha en que terminó tu trabajo", ejemplo: "08-11-2026" },
      { nombre: "detalle", etiqueta: "Qué te deben", largo: true, ejemplo: "finiquito, indemnización, vacaciones, horas extra, cotizaciones" },
    ],
    cuerpo: (v) => [
      `Yo, ${v.nombre}${rut(v)}, quien prestó servicios para ${v.empresa} hasta el ${v.fecha}, solicito el pago de lo que se me adeuda: ${v.detalle}.`,
      "Solicito además que se me entregue el finiquito por escrito, con el detalle de cada concepto, y que se acredite el pago de las cotizaciones previsionales y de seguridad social a la fecha de término.",
      "Dejo constancia de que, si no recibo respuesta en un plazo razonable, acudiré a la Inspección del Trabajo y a los tribunales competentes para hacer valer mis derechos.",
    ],
  },
  {
    id: "reclamo_proveedor", libro: "consumidor", titulo: "Reclamo a un proveedor",
    paraQue: "Reclamar por un producto defectuoso o un servicio incumplido y pedir una solución concreta.",
    destinatario: "Proveedor", asunto: "Reclamo por producto o servicio (Ley 19.496)",
    uso: "Envíalo por correo a la empresa y guarda el comprobante. Si no responden, puedes reclamar en el SERNAC con esta misma carta.",
    campos: [
      NOMBRE, RUT,
      { nombre: "empresa", etiqueta: "Nombre de la empresa o tienda" },
      { nombre: "producto", etiqueta: "Producto o servicio", ejemplo: "Refrigerador marca X modelo Y" },
      { nombre: "fecha", etiqueta: "Fecha de compra o del problema", ejemplo: "15-11-2026" },
      { nombre: "monto", etiqueta: "Monto pagado", opcional: true, ejemplo: "$289.990" },
      { nombre: "problema", etiqueta: "Qué ocurrió", largo: true },
      { nombre: "solucion", etiqueta: "Qué solución pides", ejemplo: "reparación gratuita, cambio del producto o devolución del dinero" },
    ],
    cuerpo: (v) => [
      `Yo, ${v.nombre}${rut(v)}, adquirí ${v.producto} en ${v.empresa} con fecha ${v.fecha}${v.monto ? `, por ${v.monto}` : ""}.`,
      `El problema es el siguiente: ${v.problema}.`,
      `De acuerdo con la Ley 19.496 sobre protección de los derechos de los consumidores, solicito: ${v.solucion}.`,
      "Pido una respuesta por escrito. De no tenerla, presentaré el reclamo ante el SERNAC y las acciones que correspondan.",
    ],
  },
  {
    id: "retracto", libro: "consumidor", titulo: "Retracto de una compra a distancia",
    paraQue: "Devolver una compra hecha por internet, teléfono o a domicilio dentro del plazo de retracto.",
    destinatario: "Proveedor", asunto: "Ejercicio del derecho de retracto",
    uso: "Envíala dentro de los 10 días siguientes a la recepción del producto. No todos los productos admiten retracto: revisa las excepciones.",
    campos: [
      NOMBRE, RUT,
      { nombre: "empresa", etiqueta: "Nombre de la empresa" },
      { nombre: "producto", etiqueta: "Producto o servicio" },
      { nombre: "fecha", etiqueta: "Fecha en que lo recibiste", ejemplo: "15-11-2026" },
      { nombre: "pedido", etiqueta: "Número de pedido", opcional: true },
    ],
    cuerpo: (v) => [
      `Yo, ${v.nombre}${rut(v)}, ejerzo mi derecho de retracto respecto de ${v.producto}${v.pedido ? ` (pedido N° ${v.pedido})` : ""}, recibido el ${v.fecha}, conforme al artículo 3 bis de la Ley 19.496.`,
      "Solicito que me indiquen cómo devolver el producto y que me reembolsen el monto pagado.",
    ],
  },
  {
    id: "reparaciones", libro: "arriendo", titulo: "Solicitud de reparaciones al arrendador",
    paraQue: "Dejar constancia escrita de problemas de la propiedad y pedir que se arreglen.",
    destinatario: "Arrendador", asunto: "Solicitud de reparaciones de la propiedad arrendada",
    uso: "Envíala por correo o WhatsApp y guarda fotos con fecha. Una constancia escrita ayuda si hay un conflicto después.",
    campos: [
      NOMBRE, RUT,
      { nombre: "arrendador", etiqueta: "Nombre del arrendador" },
      { nombre: "propiedad", etiqueta: "Propiedad arrendada", ejemplo: "Depto 502, calle y comuna" },
      { nombre: "problemas", etiqueta: "Qué hay que reparar", largo: true, ejemplo: "humedad en el dormitorio, calefón sin funcionar" },
      { nombre: "dias", etiqueta: "Plazo que das (días)", ejemplo: "10" },
    ],
    cuerpo: (v) => [
      `Yo, ${v.nombre}${rut(v)}, arrendatario/a de ${v.propiedad}, le informo los siguientes desperfectos: ${v.problemas}.`,
      `Solicito que se realicen las reparaciones necesarias dentro de ${v.dias} días, de acuerdo con el contrato y la Ley 18.101.`,
      "Dejo constancia de que adjunto o conservo fotografías con fecha del estado de la propiedad.",
    ],
  },
  {
    id: "devolucion_garantia", libro: "arriendo", titulo: "Solicitud de devolución de la garantía",
    paraQue: "Pedir por escrito la devolución de la garantía tras entregar la propiedad.",
    destinatario: "Arrendador", asunto: "Solicitud de devolución de garantía de arriendo",
    uso: "Envíala por correo certificado o por un medio que deje registro. Adjunta fotos de la entrega y comprobantes de cuentas pagadas.",
    campos: [
      NOMBRE, RUT,
      { nombre: "arrendador", etiqueta: "Nombre del arrendador" },
      { nombre: "propiedad", etiqueta: "Propiedad arrendada" },
      { nombre: "fecha", etiqueta: "Fecha de entrega de la propiedad", ejemplo: "30-10-2026" },
      { nombre: "monto", etiqueta: "Monto de la garantía", ejemplo: "$450.000" },
      { nombre: "cuenta", etiqueta: "Cuenta para transferir (opcional)", opcional: true },
    ],
    cuerpo: (v) => [
      `Yo, ${v.nombre}${rut(v)}, entregué la propiedad ${v.propiedad} con fecha ${v.fecha}, y solicito la devolución de la garantía por ${v.monto}.`,
      "Si se pretende descontar algún monto, pido que se detalle por escrito con respaldos de los daños o cuentas impagas que se invocan.",
      v.cuenta ? `Pueden transferir a: ${v.cuenta}.` : "Pido que indiquen cómo se hará la devolución.",
    ],
  },
  {
    id: "aviso_termino", libro: "arriendo", titulo: "Aviso de término de contrato de arriendo",
    paraQue: "Avisar por escrito que terminas el contrato y coordinar la entrega.",
    destinatario: "Arrendador", asunto: "Aviso de término del contrato de arriendo",
    uso: "Revisa en tu contrato la anticipación del aviso y envíalo por un medio que deje registro.",
    campos: [
      NOMBRE, RUT,
      { nombre: "arrendador", etiqueta: "Nombre del arrendador" },
      { nombre: "propiedad", etiqueta: "Propiedad arrendada" },
      { nombre: "fecha", etiqueta: "Fecha en que entregarás la propiedad", ejemplo: "31-01-2027" },
    ],
    cuerpo: (v) => [
      `Yo, ${v.nombre}${rut(v)}, arrendatario/a de ${v.propiedad}, comunico mi decisión de poner término al contrato de arriendo, entregando la propiedad el ${v.fecha}.`,
      "Solicito coordinar una visita para revisar el estado de la propiedad y la devolución de la garantía, previo pago de las cuentas pendientes.",
    ],
  },
  {
    id: "respuesta_cobranza", libro: "deudas", titulo: "Respuesta a una cobranza",
    paraQue: "Pedir el detalle de la deuda y que la cobranza respete los límites de la ley.",
    destinatario: "Empresa de cobranza o acreedor", asunto: "Solicitud de detalle de deuda y límites de la cobranza",
    uso: "Envíala por escrito y guarda el comprobante. Esta carta no reconoce la deuda: solo pide información.",
    campos: [
      NOMBRE, RUT,
      { nombre: "empresa", etiqueta: "Quién te cobra" },
      { nombre: "referencia", etiqueta: "N° de cliente, operación o cobranza", opcional: true },
    ],
    cuerpo: (v) => [
      `Yo, ${v.nombre}${rut(v)}, recibí gestiones de cobranza de ${v.empresa}${v.referencia ? ` (referencia ${v.referencia})` : ""}.`,
      "Solicito, por escrito: (1) el detalle de la deuda, con monto original, intereses y costos, y las fechas; (2) copia del documento que la origina; y (3) la identificación de quien actúa en su nombre.",
      "Pido que las gestiones de cobranza se hagan solo por escrito a este medio y dentro de los límites del artículo 37 de la Ley 19.496: sin hostigamiento, sin contactar a terceros y en los horarios que fija la ley.",
      "Esta carta no implica reconocimiento de deuda.",
    ],
  },
];

export function plantillaPor(id: string): Plantilla | undefined {
  return PLANTILLAS.find((p) => p.id === id);
}

/** Texto completo, listo para copiar, descargar o imprimir. */
export function generarTexto(p: Plantilla, v: Record<string, string>, hoy: string): string {
  const val: Record<string, string> = {};
  for (const c of p.campos) val[c.nombre] = (v[c.nombre] ?? "").trim() || (c.opcional ? "" : `[${c.etiqueta}]`);
  return [
    `Fecha: ${fechaCortaCL(hoy)}`,
    `A: ${p.destinatario}`,
    `Asunto: ${p.asunto}`,
    "",
    ...p.cuerpo(val).filter(Boolean).flatMap((x) => [x, ""]),
    "Atentamente,",
    val.nombre,
    val.rut ? `RUT ${val.rut}` : "",
  ].filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n").trim() + "\n";
}

const dmy = (iso: unknown) => (typeof iso === "string" && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? fechaCortaCL(iso) : "");
const clp = (n: unknown) => (typeof n === "number" ? "$" + Math.round(n).toLocaleString("es-CL") : "");

/** Datos que ya respondió la persona, para adelantar campos. Todo ocurre en el dispositivo. */
export function prefill(id: string, r: Respuestas): Record<string, string> {
  const s: Record<string, string> = {};
  if (id === "pedir_finiquito") s.fecha = dmy(r.fecha_termino);
  if (id === "reclamo_proveedor") { s.fecha = dmy(r.fecha_hecho); s.monto = clp(r.monto); }
  if (id === "retracto") s.fecha = dmy(r.fecha_hecho);
  if (id === "devolucion_garantia") { s.fecha = dmy(r.fecha_hecho); s.monto = clp(r.garantia_monto); }
  for (const k of Object.keys(s)) if (!s[k]) delete s[k];
  return s;
}
