/**
 * Preguntas de cada libro. Se hacen de a una y se saltan las que no corresponden según lo ya respondido.
 * Cuidado con lo personal: no se pide nombre, RUT, dirección ni datos de terceros.
 */
import type { LibroAsistente, Opcion, Pregunta, Respuestas } from "./tipos";

const op = (id: string, texto: string, ...claves: string[]): Opcion => ({ id, texto, claves });
const es = (campo: string, ...vals: string[]) => (r: Respuestas) => vals.includes(String(r[campo]));


/* ============ LABORAL ============ */
const SIT_LAB = ["despido", "autodespido", "no_pago", "finiquito", "honorarios"];

const LABORAL: Pregunta[] = [
  {
    id: "situacion", tipo: "opcion", obligatoria: true,
    texto: "¿Qué te pasó en tu trabajo?",
    ayuda: "Toca una opción o cuéntalo con tus palabras.",
    opciones: [
      op("despido", "Me despidieron", "despid", "echaron", "desvinc", "me sacaron", "finiquitaron", "me terminaron", "termino mi contrato"),
      op("autodespido", "Me incumplen y quiero irme", "autodesp", "irme", "renunciar por", "incumpl", "quiero renunciar"),
      op("no_pago", "No me pagan lo que corresponde", "no me pagan", "me deben", "adeud", "impag", "horas extra", "cotizacion", "atras"),
      op("finiquito", "Me ofrecen un finiquito para firmar", "finiquito", "firmar", "ofrecen"),
      op("honorarios", "Trabajo a honorarios o sin contrato", "honorario", "boleta", "sin contrato", "verbal", "informal", "no tengo contrato"),
      op("acoso", "Sufro acoso, maltrato o discriminación", "acoso", "maltrat", "discrimin", "hostig", "abuso", "humill", "represalia", "karin"),
      op("otra", "Es otra situación laboral", "otra", "otro", "algo distinto"),
    ],
  },
  {
    id: "sigue", tipo: "si_no",
    texto: "¿Sigues trabajando ahí?",
    si: es("situacion", "autodespido", "no_pago", "honorarios", "acoso", "otra"),
  },
  {
    id: "fecha_termino", tipo: "fecha",
    texto: (r) => (r.situacion === "despido" ? "¿Qué día terminó tu trabajo?" : "¿Qué día terminó tu relación laboral?"),
    ayuda: "La fecha en que realmente dejaste de trabajar. Puede ser aproximada: «hace 2 semanas», «15 de noviembre» o solo el mes.",
    si: (r) => r.situacion === "despido" || r.situacion === "finiquito" || r.sigue === false,
  },
  {
    id: "fecha_ultimo", tipo: "fecha",
    texto: "¿Cuándo fue el último hecho de acoso, maltrato o discriminación?",
    ayuda: "Sirve para calcular el plazo. Puede ser aproximada.",
    si: es("situacion", "acoso"),
  },
  {
    id: "inicio", tipo: "fecha",
    texto: "¿Desde cuándo trabajabas (o trabajas) ahí?",
    ayuda: "Sirve para estimar años de servicio y vacaciones. Si no recuerdas el día, escribe el mes: «marzo 2021».",
    si: (r) => SIT_LAB.includes(String(r.situacion)),
  },
  {
    id: "sueldo", tipo: "monto",
    texto: "¿Cuánto ganabas al mes, más o menos?",
    ayuda: "Aproximado, por ejemplo «650 mil». Sirve para estimar indemnizaciones.",
    si: es("situacion", "despido", "autodespido", "finiquito", "no_pago"),
  },
  {
    id: "contrato", tipo: "opcion",
    texto: "¿Tenías contrato de trabajo por escrito?",
    si: es("situacion", "despido", "autodespido", "no_pago", "finiquito"),
    opciones: [
      op("escrito", "Sí, contrato escrito", "escrito", "firmado", "tengo contrato", "=si"),
      op("verbal", "No, solo acuerdo verbal", "verbal", "sin contrato", "no tengo", "no firm", "=no"),
      op("honorarios", "Boletas de honorarios", "honorario", "boleta"),
    ],
  },
  {
    id: "causal", tipo: "opcion",
    texto: (r) => (r.situacion === "finiquito" ? "¿Cómo terminó tu trabajo?" : "¿Qué motivo te dieron para el despido?"),
    si: es("situacion", "despido", "finiquito"),
    opciones: (r) => [
      ...(r.situacion === "finiquito" ? [op("renuncia", "Renuncié o fue de común acuerdo", "renunci", "comun acuerdo", "mutuo acuerdo", "me fui")] : []),
      op("necesidades", "Necesidades de la empresa", "necesidad", "reestructur", "recorte", "crisis", "161", "desahucio", "reduccion"),
      op("falta_grave", "Me acusan de una falta grave", "falta", "grave", "abandono", "conducta", "robo", "probidad", "160", "acusan"),
      op("fin_plazo", "Terminó mi contrato a plazo o por obra", "plazo fijo", "fin de contrato", "vencimiento", "obra", "faena", "temporada", "termino de contrato"),
      op("sin_motivo", "No me dieron un motivo claro", "sin motivo", "sin causa", "no me dieron", "no dijeron", "no explic", "porque si"),
    ],
  },
  {
    id: "carta", tipo: "si_no",
    texto: "¿Te entregaron una carta de despido por escrito?",
    si: es("situacion", "despido"),
  },
  {
    id: "aviso30", tipo: "si_no",
    texto: "¿Te avisaron con al menos 30 días de anticipación?",
    si: (r) => r.situacion === "despido" && (r.causal === "necesidades" || r.causal === "sin_motivo"),
  },
  {
    id: "hechos", tipo: "si_no",
    texto: "¿La carta explica hechos concretos (qué hiciste y cuándo)?",
    si: (r) => r.situacion === "despido" && r.causal === "falta_grave" && r.carta === true,
  },
  {
    id: "fuero", tipo: "si_no",
    texto: "¿Estabas embarazada, de postnatal o eras dirigente sindical?",
    ayuda: "Esas situaciones pueden dar protección especial (fuero).",
    si: es("situacion", "despido"),
  },
  {
    id: "cotiza", tipo: "si_no",
    texto: "¿Tus cotizaciones (AFP, salud, cesantía) estaban pagadas al día?",
    ayuda: "Puedes pedir un certificado en tu AFP. Si no sabes, responde «no sé».",
    si: es("situacion", "despido", "autodespido", "finiquito", "no_pago"),
  },
  {
    id: "finiquito_estado", tipo: "opcion",
    texto: "¿Qué pasó con el finiquito?",
    si: es("situacion", "despido", "finiquito"),
    opciones: [
      op("no_ofrecido", "Aún no me lo ofrecen", "aun no", "todavia no", "no me han", "no hay", "no me lo", "nada"),
      op("ofrecido", "Me lo ofrecieron y no lo he firmado", "ofrecieron", "no lo he firmado", "pendiente", "me lo mostraron", "me piden firmar"),
      op("firmado_reserva", "Lo firmé con reserva de derechos", "con reserva", "reserva de derechos"),
      op("firmado_sin", "Lo firmé sin reserva de derechos", "sin reserva", "ya lo firme", "firme"),
    ],
  },
  {
    id: "oferta", tipo: "monto",
    texto: "¿Cuánto te ofrecen en total en el finiquito?",
    si: (r) => r.finiquito_estado === "ofrecido" || r.situacion === "finiquito",
  },
  {
    id: "vacaciones", tipo: "numero",
    texto: "¿Cuántos días de vacaciones tenías pendientes?",
    ayuda: "Si no lo sabes, responde «no sé».",
    si: es("situacion", "despido", "finiquito"),
  },
  {
    id: "pruebas", tipo: "multi",
    texto: "¿Qué respaldos tienes a mano?",
    ayuda: "Toca los que tengas. Puedes escribir varios o «ninguno».",
    opciones: [
      op("contrato", "Contrato de trabajo", "contrato"),
      op("liquidaciones", "Liquidaciones de sueldo", "liquidacion", "sueldo", "remuneracion"),
      op("carta", "Carta de despido o aviso", "carta", "aviso"),
      op("mensajes", "Mensajes, correos o chats", "mensaje", "whatsapp", "correo", "mail", "chat"),
      op("testigos", "Testigos (compañeros)", "testigo", "companero"),
      op("transferencias", "Transferencias o boletas", "transfer", "deposito", "boleta"),
      op("cotizaciones", "Certificado de cotizaciones", "cotizaci", "previred", "afp", "certificado"),
      op("ninguno", "Ninguno por ahora", "ninguno", "nada", "no tengo"),
    ],
  },
];

/* ============ ARRIENDO ============ */
const ARR_ARRENDATARIO: Opcion[] = [
  op("desalojo", "Me piden que deje la propiedad", "desalojo", "desaloj", "dejar la propiedad", "irme", "demanda", "echar", "sacar", "salir de la casa"),
  op("garantia", "No me devuelven la garantía", "garantia", "deposito", "no me devuelven"),
  op("alza", "Me suben el arriendo", "suben", "alza", "reajuste", "aumento", "mas caro"),
  op("reparaciones", "No arreglan problemas de la propiedad", "repar", "arreglan", "humedad", "filtracion", "gotera", "falla", "mantencion"),
  op("cortes", "Me cortaron servicios o cambiaron chapas", "cortaron", "chapa", "cambiaron", "sacaron mis cosas", "luz", "agua", "gas", "no me dejan entrar"),
  op("termino", "Quiero terminar el contrato antes", "terminar", "salirme", "antes de tiempo", "romper", "termino anticipado"),
  op("mora", "Estoy atrasado/a en el pago", "atras", "no he pagado", "mora", "debo arriendo", "no puedo pagar"),
];
const ARR_ARRENDADOR: Opcion[] = [
  op("no_paga", "No me pagan el arriendo", "no pagan", "no paga", "no me pagan", "mora", "atras", "debe"),
  op("no_devuelve", "No me devuelven la propiedad", "no devuelve", "no se va", "no sale", "no entrega", "ocupa", "no quiere irse"),
  op("danos", "Dejaron daños o cuentas impagas", "dano", "destrozo", "cuentas", "deuda de luz", "deterioro"),
  op("termino_a", "Quiero terminar el contrato", "terminar", "poner termino", "que se vaya", "necesito la propiedad"),
];
const SITUACIONES_ARR = ["desalojo", "garantia", "alza", "reparaciones", "cortes", "termino", "mora", "no_paga", "no_devuelve", "danos", "termino_a"];

const ARRIENDO: Pregunta[] = [
  {
    id: "rol", tipo: "opcion", obligatoria: true,
    texto: "¿Eres quien arrienda o el dueño de la propiedad?",
    opciones: [
      op("arrendatario", "Arriendo (soy arrendatario/a)", "arrendatari", "inquilin", "arriendo yo", "alquilo", "vivo de arriendo", "arriendo una", "arriendo un", "arriendo"),
      op("arrendador", "Soy dueño/a y la arriendo", "arrendador", "dueno", "propietari", "mi propiedad", "arriendo mi", "doy en arriendo"),
    ],
  },
  {
    id: "situacion", tipo: "opcion", obligatoria: true,
    texto: "¿Qué está pasando?",
    ayuda: "Toca una opción o cuéntalo con tus palabras.",
    opciones: (r) => (r.rol === "arrendador" ? ARR_ARRENDADOR : ARR_ARRENDATARIO),
  },
  {
    id: "contrato", tipo: "opcion",
    texto: "¿Hay contrato de arriendo por escrito?",
    opciones: [
      op("escrito", "Sí, por escrito", "escrito", "firmado", "tengo contrato", "notaria", "=si"),
      op("verbal", "No, es un acuerdo verbal", "verbal", "sin contrato", "no tengo", "no hay", "=no"),
    ],
  },
  {
    id: "fecha_hecho", tipo: "fecha",
    texto: (r) => {
      if (r.situacion === "garantia") return "¿Qué día entregaste (o entregaron) la propiedad?";
      if (r.situacion === "alza") return "¿Desde qué fecha rige el aumento?";
      if (r.situacion === "mora" || r.situacion === "no_paga") return "¿Desde cuándo está pendiente el pago?";
      return "¿Qué día ocurrió esto, más o menos?";
    },
    ayuda: "Puede ser aproximada: «hace 3 semanas» o «15 de noviembre».",
    si: (r) => SITUACIONES_ARR.includes(String(r.situacion)),
  },
  {
    id: "renta", tipo: "monto",
    texto: "¿Cuánto es el arriendo mensual?",
    ayuda: "Por ejemplo «450 mil».",
    si: (r) => SITUACIONES_ARR.includes(String(r.situacion)),
  },
  {
    id: "garantia_monto", tipo: "monto",
    texto: "¿Cuánto se dejó de garantía?",
    si: es("situacion", "garantia", "danos", "termino", "termino_a", "no_devuelve"),
  },
  {
    id: "meses_mora", tipo: "numero",
    texto: "¿Cuántos meses de arriendo están pendientes?",
    si: es("situacion", "mora", "no_paga"),
  },
  {
    id: "ocupa", tipo: "si_no",
    texto: "¿Sigues ocupando la propiedad?",
    si: es("situacion", "desalojo", "cortes", "no_devuelve", "mora"),
  },
  {
    id: "notificacion", tipo: "opcion",
    texto: "¿Recibiste algún documento formal?",
    si: es("situacion", "desalojo", "mora", "no_paga", "no_devuelve", "termino_a", "termino"),
    opciones: [
      op("demanda", "Una demanda o notificación del tribunal", "demanda", "tribunal", "notific", "receptor", "juzgado", "citacion"),
      op("carta", "Una carta o aviso de término", "carta", "aviso", "correo", "mail", "escrito"),
      op("verbal", "Solo me lo dijeron", "verbal", "dijeron", "solo", "whatsapp"),
      op("nada", "Nada todavía", "nada", "ninguno", "todavia"),
    ],
  },
  {
    id: "fecha_limite", tipo: "fecha", futuro: true,
    texto: "El documento del tribunal, ¿trae fecha de audiencia o un plazo? ¿Cuál?",
    ayuda: "Si no la ves, responde «no sé».",
    si: (r) => r.notificacion === "demanda",
  },
  {
    id: "pruebas", tipo: "multi",
    texto: "¿Qué respaldos tienes a mano?",
    ayuda: "Toca los que tengas. Puedes escribir varios o «ninguno».",
    opciones: [
      op("contrato", "Contrato de arriendo", "contrato"),
      op("recibos", "Recibos o transferencias de pago", "recibo", "transfer", "comprobante", "deposito"),
      op("mensajes", "Mensajes o correos con la otra parte", "mensaje", "whatsapp", "correo", "mail", "chat"),
      op("fotos", "Fotos o videos de la propiedad", "foto", "video", "imagen"),
      op("inventario", "Inventario o acta de entrega", "inventario", "acta", "entrega"),
      op("documento", "Carta o documento recibido", "carta", "documento", "notificacion"),
      op("ninguno", "Ninguno por ahora", "ninguno", "nada", "no tengo"),
    ],
  },
];

/* ============ CONSUMIDOR ============ */
const CONSUMIDOR: Pregunta[] = [
  {
    id: "situacion", tipo: "opcion", obligatoria: true,
    texto: "¿Qué problema tuviste como consumidor?",
    ayuda: "Toca una opción o cuéntalo con tus palabras.",
    opciones: [
      op("defectuoso", "Un producto salió defectuoso", "defect", "fall", "malo", "no funciona", "roto", "danado", "garantia"),
      op("servicio", "Un servicio no se cumplió", "servicio", "no cumpl", "deficien", "incumpl", "plan", "contrato"),
      op("arrepentimiento", "Compré online y me arrepentí", "arrepent", "retracto", "devolver", "no lo quiero", "online", "internet"),
      op("cobro", "Me cobraron algo que no corresponde", "cobro", "cobraron", "cargo", "indebid", "descuento", "doble"),
      op("no_llego", "Pagué y no me entregaron el producto", "no llego", "no me entreg", "no recib", "estafa", "no despach", "demora"),
      op("publicidad", "La oferta o publicidad no era real", "publicidad", "oferta", "engan", "promocion", "precio", "anuncio"),
    ],
  },
  {
    id: "fecha_hecho", tipo: "fecha",
    texto: (r) => (r.situacion === "arrepentimiento" ? "¿Qué día recibiste el producto o contrataste el servicio?" : "¿En qué fecha compraste o ocurrió el problema?"),
    ayuda: "Puede ser aproximada: «hace 2 semanas» o «15 de noviembre».",
  },
  { id: "monto", tipo: "monto", texto: "¿Cuánto pagaste, más o menos?", ayuda: "Por ejemplo «89 mil»." },
  {
    id: "modalidad", tipo: "opcion",
    texto: "¿Dónde o cómo hiciste la compra?",
    si: (r) => r.situacion !== "arrepentimiento",
    opciones: [
      op("tienda", "En una tienda o local físico", "tienda", "local", "fisic", "presencial", "sucursal"),
      op("distancia", "Por internet, teléfono o a domicilio", "internet", "online", "web", "app", "telefono", "domicilio", "distancia", "whatsapp", "instagram"),
    ],
  },
  {
    id: "estado_producto", tipo: "opcion",
    texto: "¿El producto era nuevo o usado?",
    si: es("situacion", "defectuoso"),
    opciones: [op("nuevo", "Nuevo", "nuevo"), op("usado", "Usado", "usado", "segunda mano")],
  },
  {
    id: "reclamo", tipo: "opcion",
    texto: "¿Ya reclamaste al proveedor?",
    opciones: [
      op("no", "Aún no", "aun no", "todavia no", "no he reclamado", "=no"),
      op("sin_respuesta", "Sí, y no responden", "no responden", "sin respuesta", "ignoran", "silencio"),
      op("rechazado", "Sí, y lo rechazaron", "rechaz", "negaron", "dijeron que no", "no quisieron"),
      op("ofrecen", "Sí, me ofrecen algo parcial", "ofrecen", "parcial", "propusieron", "cupon", "nota de credito"),
    ],
  },
  {
    id: "sernac", tipo: "si_no",
    texto: "¿Ya presentaste un reclamo en el SERNAC?",
    si: (r) => r.reclamo !== "no",
  },
  {
    id: "pruebas", tipo: "multi",
    texto: "¿Qué respaldos tienes a mano?",
    ayuda: "Toca los que tengas. Puedes escribir varios o «ninguno».",
    opciones: [
      op("boleta", "Boleta, factura o comprobante", "boleta", "factura", "comprobante", "voucher"),
      op("contrato", "Contrato o condiciones", "contrato", "condiciones", "terminos"),
      op("publicidad", "Captura o foto de la publicidad", "publicidad", "captura", "pantallazo", "oferta"),
      op("mensajes", "Mensajes o correos con el proveedor", "mensaje", "whatsapp", "correo", "mail", "chat"),
      op("fotos", "Fotos o videos del problema", "foto", "video", "imagen"),
      op("n_reclamo", "Número de reclamo", "numero de reclamo", "reclamo", "folio", "ticket"),
      op("ninguno", "Ninguno por ahora", "ninguno", "nada", "no tengo"),
    ],
  },
];

/* ============ FAMILIA ============ */
const SIT_FAM_HIJOS = ["alimentos_pedir", "alimentos_pagar", "alimentos_deuda", "cuidado"];
const FAMILIA: Pregunta[] = [
  {
    id: "situacion", tipo: "opcion", obligatoria: true,
    texto: "¿Qué necesitas resolver?",
    ayuda: "Toca una opción o cuéntalo con tus palabras.",
    opciones: [
      op("alimentos_pedir", "Necesito pensión de alimentos", "pension", "alimentos", "necesito pension", "pedir pension", "demandar pension"),
      op("alimentos_pagar", "Me demandaron pensión o quiero rebajarla", "me demandaron", "rebajar", "bajar", "no puedo pagar", "pago pension"),
      op("alimentos_deuda", "No me pagan la pensión", "no me pagan", "no paga", "debe pension", "deuda de pension", "atras"),
      op("cuidado", "Quiero regular visitas o el cuidado de mis hijos", "visita", "cuidado", "tuicion", "relacion directa", "ver a mis hijos", "custodia"),
      op("divorcio", "Quiero divorciarme", "divorci", "separ", "terminar el matrimonio"),
      op("violencia", "Vivo violencia en mi familia", "violencia", "golpe", "maltrat", "amenaz", "agred", "miedo", "pega"),
    ],
  },
  {
    id: "hijos", tipo: "numero",
    texto: "¿Cuántos hijos o hijas menores de edad están involucrados?",
    si: (r) => SIT_FAM_HIJOS.includes(String(r.situacion)) || r.situacion === "divorcio",
  },
  {
    id: "acuerdo", tipo: "opcion",
    texto: "¿Ya existe algo fijado para esto?",
    si: es("situacion", "alimentos_pedir", "alimentos_pagar", "alimentos_deuda", "cuidado"),
    opciones: [
      op("ninguno", "No hay nada fijado", "nada", "ninguno", "no hay", "=no"),
      op("tribunal", "Sí, por un tribunal o acuerdo aprobado", "tribunal", "sentencia", "juez", "aprobado", "juzgado"),
      op("privado", "Sí, un acuerdo verbal o privado", "verbal", "privado", "entre nosotros", "acuerdo"),
    ],
  },
  {
    id: "fecha_deuda", tipo: "fecha",
    texto: "¿Desde cuándo no pagan la pensión?",
    ayuda: "Puede ser aproximada: «hace 4 meses» o solo el mes.",
    si: es("situacion", "alimentos_deuda"),
  },
  {
    id: "mediacion", tipo: "si_no",
    texto: "¿Ya hiciste mediación familiar (tienes certificado)?",
    ayuda: "En varios casos es un paso previo y gratuito antes de ir al tribunal.",
    si: es("situacion", "alimentos_pedir", "alimentos_pagar", "cuidado"),
  },
  {
    id: "cese", tipo: "fecha",
    texto: "¿Desde cuándo viven separados?",
    ayuda: "Puede ser aproximada: «hace 2 años» o «marzo 2023».",
    si: es("situacion", "divorcio"),
  },
  {
    id: "forma_div", tipo: "opcion",
    texto: "¿Los dos quieren divorciarse?",
    si: es("situacion", "divorcio"),
    opciones: [
      op("mutuo", "Sí, estamos de acuerdo", "=si", "acuerdo", "los dos", "ambos", "mutuo"),
      op("unilateral", "No, solo lo quiere una persona", "=no", "solo yo", "solo el", "solo ella", "unilateral", "no quiere"),
    ],
  },
  {
    id: "pruebas", tipo: "multi",
    texto: "¿Qué respaldos tienes a mano?",
    ayuda: "Toca los que tengas. Puedes escribir varios o «ninguno».",
    si: (r) => r.situacion !== "violencia",
    opciones: [
      op("sentencia", "Sentencia o acuerdo anterior", "sentencia", "acuerdo", "resolucion"),
      op("nacimiento", "Certificados de nacimiento", "nacimiento", "certificado"),
      op("gastos", "Boletas y gastos de los niños", "boleta", "gasto", "colegio", "salud", "comprobante"),
      op("mensajes", "Mensajes o transferencias", "mensaje", "whatsapp", "transfer", "deposito"),
      op("cert_mediacion", "Certificado de mediación", "mediacion"),
      op("ingresos", "Antecedentes de ingresos", "ingreso", "liquidacion", "sueldo"),
      op("ninguno", "Ninguno por ahora", "ninguno", "nada", "no tengo"),
    ],
  },
];

/* ============ DEUDAS ============ */
const DEUDAS: Pregunta[] = [
  {
    id: "situacion", tipo: "opcion", obligatoria: true,
    texto: "¿Qué está pasando con tu deuda?",
    ayuda: "Toca una opción o cuéntalo con tus palabras.",
    opciones: [
      op("cobranza", "Me llaman o presionan para que pague", "llam", "presion", "amenaz", "cobranza", "hostig", "acos", "cobrador", "molest"),
      op("demanda", "Me notificaron una demanda", "demanda", "notific", "tribunal", "juicio", "receptor", "citacion"),
      op("embargo", "Me embargaron o me retienen el sueldo", "embarg", "retien", "retencion", "descuentan", "bloquearon la cuenta"),
      op("antigua", "Es una deuda muy antigua", "antigu", "prescrib", "vieja", "hace anos", "hace mucho", "prescripcion"),
      op("no_puedo", "No puedo pagar mis deudas", "no puedo", "no alcanza", "sobreendeud", "muchas deudas", "repact", "renegoci", "moroso", "dicom", "boletin"),
    ],
  },
  {
    id: "tipo_deuda", tipo: "opcion",
    texto: "¿Con quién tienes la deuda?",
    opciones: [
      op("banco", "Banco, tarjeta o crédito de consumo", "banco", "tarjeta", "credito", "prestamo"),
      op("retail", "Casa comercial o tienda", "tienda", "retail", "casa comercial", "falabella", "ripley", "paris", "lider", "hites"),
      op("servicios", "Telefonía, luz, agua u otros servicios", "telefon", "luz", "agua", "gas", "internet", "servicio"),
      op("particular", "Un particular (pagaré, letra, cheque)", "particular", "pagare", "letra", "cheque", "persona", "amigo", "familiar"),
    ],
  },
  { id: "monto", tipo: "monto", texto: "¿Cuánto es la deuda, más o menos?", ayuda: "Por ejemplo «1,2 millones»." },
  {
    id: "fecha_venc", tipo: "fecha",
    texto: "¿Desde cuándo está impaga?",
    ayuda: "La fecha del primer atraso o del último pago. Puede ser aproximada.",
    si: es("situacion", "cobranza", "demanda", "embargo", "antigua", "no_puedo"),
  },
  {
    id: "notificado", tipo: "si_no",
    texto: "¿Un tribunal te notificó oficialmente alguna demanda?",
    si: es("situacion", "cobranza", "antigua", "no_puedo"),
  },
  {
    id: "fecha_limite", tipo: "fecha", futuro: true,
    texto: "El documento del tribunal, ¿trae fecha de audiencia o un plazo? ¿Cuál?",
    ayuda: "Si no la ves, responde «no sé».",
    si: (r) => r.situacion === "demanda" || r.situacion === "embargo" || r.notificado === true,
  },
  {
    id: "cobranza_ab", tipo: "multi",
    texto: "¿Qué ha pasado con la cobranza?",
    ayuda: "Marca lo que corresponda.",
    si: es("situacion", "cobranza"),
    opciones: [
      op("horario", "Llaman muy temprano, muy tarde o fines de semana", "horario", "temprano", "tarde", "noche", "domingo", "sabado"),
      op("terceros", "Llaman a familiares, vecinos o a mi trabajo", "familiar", "vecino", "trabajo", "tercero", "jefe"),
      op("amenazas", "Me amenazan con cárcel o con «avisar a todos»", "amenaz", "carcel", "preso", "avisar"),
      op("engano", "Fingen ser abogados o del tribunal", "finge", "abogado", "tribunal", "engan", "falso"),
      op("ninguno", "Nada de eso", "ninguno", "nada"),
    ],
  },
  {
    id: "empleo", tipo: "opcion",
    texto: "¿Cómo son tus ingresos?",
    si: es("situacion", "embargo", "no_puedo", "demanda"),
    opciones: [
      op("dependiente", "Trabajo con contrato (sueldo)", "contrato", "sueldo", "dependiente", "liquidacion"),
      op("indep", "Soy independiente", "indepen", "honorario", "boleta", "emprend"),
      op("sin", "No tengo ingresos fijos", "sin ingreso", "cesante", "desempleado", "no tengo", "no trabajo"),
    ],
  },
  {
    id: "pruebas", tipo: "multi",
    texto: "¿Qué respaldos tienes a mano?",
    ayuda: "Toca los que tengas. Puedes escribir varios o «ninguno».",
    opciones: [
      op("contrato", "Contrato o pagaré", "contrato", "pagare"),
      op("estado", "Estado de cuenta o detalle de la deuda", "estado de cuenta", "detalle", "cartola"),
      op("comprobantes", "Comprobantes de pagos", "comprobante", "pago", "transfer"),
      op("notificacion", "Documento del tribunal", "tribunal", "demanda", "notificacion", "documento"),
      op("llamadas", "Registro de llamadas o mensajes", "llamada", "mensaje", "whatsapp", "grabacion"),
      op("ninguno", "Ninguno por ahora", "ninguno", "nada", "no tengo"),
    ],
  },
];

export const PREGUNTAS: Record<LibroAsistente, Pregunta[]> = {
  laboral: LABORAL,
  arriendo: ARRIENDO,
  consumidor: CONSUMIDOR,
  familia: FAMILIA,
  deudas: DEUDAS,
};

export const LIBROS_ASISTENTE = Object.keys(PREGUNTAS) as LibroAsistente[];

export function esLibroAsistente(x: unknown): x is LibroAsistente {
  return typeof x === "string" && x in PREGUNTAS;
}

/** Preguntas que corresponden hoy, según lo ya respondido. */
export function preguntasActivas(libro: LibroAsistente, r: Respuestas): Pregunta[] {
  return PREGUNTAS[libro].filter((p) => !p.si || p.si(r));
}

/** Siguiente pregunta sin responder, o null si ya no queda ninguna. */
export function siguientePregunta(libro: LibroAsistente, r: Respuestas): Pregunta | null {
  return preguntasActivas(libro, r).find((p) => !(p.id in r)) ?? null;
}

export function textoDe(p: Pregunta, r: Respuestas): string {
  return typeof p.texto === "function" ? p.texto(r) : p.texto;
}
export function ayudaDe(p: Pregunta, r: Respuestas): string | undefined {
  return typeof p.ayuda === "function" ? p.ayuda(r) : p.ayuda;
}
