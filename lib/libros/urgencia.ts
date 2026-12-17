/** Libro de urgencia: qué hacer ahora, sin preguntas. Cada tarjeta enlaza al libro con más detalle. */

export type TarjetaUrgencia = {
  id: string;
  titulo: string;
  cuando: string;
  critica?: boolean;
  haz: string[];
  evita: string[];
  plazo?: string;
  vias: string[];
  normas: string[];
  libro?: { clave: string; texto: string };
};

export const EMERGENCIA =
  "Si hay peligro inmediato para tu vida o la de otra persona: Carabineros 133 · PDI 134 · Ambulancia 131.";

export const URGENCIAS: TarjetaUrgencia[] = [
  {
    id: "violencia", titulo: "Vivo violencia o temo por mi seguridad", cuando: "Golpes, amenazas, control o miedo dentro de tu casa o con tu pareja.", critica: true,
    haz: [
      "Si estás en peligro ahora, llama al 133 (Carabineros) o al 134 (PDI) y aléjate de la persona agresora.",
      "Avisa a alguien de confianza dónde estás y pide que te acompañe.",
      "Llama al 1455 (orientación por violencia contra la mujer) o al 149 (Fono Familia) para recibir orientación.",
      "Puedes pedir medidas de protección a través de una denuncia o ante el Tribunal de Familia (Ley 20.066).",
      "Si puedes, guarda pruebas: fotos de lesiones, mensajes, certificado médico.",
    ],
    evita: ["Quedarte a solas con la persona agresora si temes por tu seguridad.", "Borrar mensajes, fotos o registros que sirvan de prueba."],
    vias: ["carabineros", "violencia_mujer", "fono_familia", "tribunal_familia"], normas: ["l20066"],
    libro: { clave: "familia", texto: "Abrir el libro de Familia" },
  },
  {
    id: "nino", titulo: "Un niño, niña o adolescente está en riesgo", cuando: "Maltrato, abandono, abuso o peligro para un menor de edad.", critica: true,
    haz: [
      "Si hay peligro inmediato, llama al 133 (Carabineros) o al 134 (PDI).",
      "Denuncia en Carabineros, PDI, Fiscalía o pide una medida de protección en el Tribunal de Familia.",
      "Llama a la línea 147 (orientación para niños) o al 149 (Fono Familia).",
      "Anota lo que viste o supiste: fecha, hora, lugar y quién estaba.",
    ],
    evita: ["Confrontar a la persona agresora en forma que ponga en riesgo al niño o niña.", "Esperar: ante la duda, pide orientación."],
    vias: ["carabineros", "fono_familia", "tribunal_familia", "fiscalia"], normas: ["l19968"],
  },
  {
    id: "detenido", titulo: "Me detuvieron o me citó la policía o la fiscalía", cuando: "Detención, citación a declarar o a una audiencia penal.",
    haz: [
      "Mantén la calma y no te resistas.",
      "Tienes derecho a guardar silencio y a pedir un abogado (Código Procesal Penal, art. 94).",
      "Pide que avisen a un familiar o a la persona que indiques.",
      "Si no tienes abogado, pide la Defensoría Penal Pública: es gratuita.",
      "Una persona detenida debe ser puesta a disposición de un juez dentro de 24 horas.",
    ],
    evita: ["Declarar sin abogado.", "Firmar documentos que no entiendas."],
    vias: ["defensoria_penal", "abogado"], normas: ["cpp"],
  },
  {
    id: "demanda", titulo: "Me notificaron una demanda o me citaron a un tribunal", cuando: "Recibiste un documento judicial o te entregó un receptor.",
    haz: [
      "Lee el documento completo y anota la fecha y hora de la audiencia y el plazo para responder.",
      "Guarda el documento, el sobre y cuándo y cómo lo recibiste.",
      "No lo ignores: si no respondes o no vas, el juicio puede seguir sin ti.",
      "Busca asesoría esta misma semana: Corporación de Asistencia Judicial o un abogado.",
      "Junta contrato, recibos, mensajes y todo lo relacionado.",
    ],
    evita: ["Firmar algo que no entiendas.", "Dejar pasar los plazos esperando un arreglo solo de palabra."],
    plazo: "Los plazos para responder suelen ser cortos. Revisa el documento hoy mismo.",
    vias: ["caj", "abogado"], normas: [],
    libro: { clave: "deudas", texto: "Si es por una deuda, abre el libro de Deudas" },
  },
  {
    id: "finiquito", titulo: "Me despidieron hoy o me piden firmar un finiquito ahora", cuando: "Te avisaron del despido o te presentaron un finiquito.",
    haz: [
      "Pide tiempo para revisar el finiquito: no estás obligado a firmar en el momento.",
      "Pide la carta de despido por escrito y una copia del finiquito.",
      "Si firmas, escribe de tu puño «con reserva de derechos» y detalla qué conceptos reservas.",
      "Revisa tus cotizaciones de AFP, salud y cesantía.",
      "Anota fecha, hora y quién te informó del despido.",
    ],
    evita: ["Firmar un documento en blanco o sin copia.", "Renunciar por presión: puede cerrar reclamos."],
    plazo: "Para reclamar por un despido el plazo general es de 60 días hábiles (Código del Trabajo, art. 168).",
    vias: ["inspeccion_trabajo", "caj"], normas: ["ct"],
    libro: { clave: "laboral", texto: "Abrir el libro Laboral" },
  },
  {
    id: "desalojo", titulo: "Me quieren sacar de mi casa o me cortaron servicios", cuando: "Te piden que te vayas, cambiaron chapas o cortaron luz o agua.",
    haz: [
      "Si cortaron servicios o cambiaron chapas, toma fotos y videos y anota fecha y hora.",
      "Guarda el contrato, los recibos de pago y los mensajes.",
      "En general, el arrendador debe pedir el desalojo a un tribunal: no puede hacerse justicia por sí mismo (Ley 18.101).",
      "Si te sacaron por la fuerza o te impiden entrar, puedes denunciarlo.",
      "Si te notificaron una demanda, no pierdas el plazo para responder.",
    ],
    evita: ["Firmar un «acuerdo de salida» sin leerlo.", "Dejar de pagar sin dejar constancia: puede perjudicarte."],
    vias: ["caj", "abogado", "carabineros"], normas: ["l18101", "l21461"],
    libro: { clave: "arriendo", texto: "Abrir el libro de Arriendos" },
  },
  {
    id: "cobranza", titulo: "Me amenazan con embargo o me cobran con presión", cuando: "Llamadas, mensajes, visitas o cartas con amenazas.",
    haz: [
      "Pide por escrito el detalle de la deuda y el documento que la origina.",
      "Anota fecha, hora y número de cada llamada o mensaje; guarda capturas.",
      "En general, un embargo requiere un proceso judicial: si te notificó un receptor, revisa los plazos del documento.",
      "El sueldo hasta 56 UF es inembargable, salvo por pensiones de alimentos (Código del Trabajo, art. 57).",
      "No pagues a un «cobrador» sin comprobar que representa al acreedor real.",
    ],
    evita: ["Pagar bajo presión sin tener el detalle de la deuda.", "Entregar claves o datos de tu cuenta."],
    vias: ["sernac", "superir", "caj"], normas: ["l19496", "ct"],
    libro: { clave: "deudas", texto: "Abrir el libro de Deudas y cobros" },
  },
  {
    id: "fraude", titulo: "Me estafaron o veo un cargo que no reconozco", cuando: "Cargo desconocido, compra que no llegó o engaño por transferencia.",
    haz: [
      "Bloquea la tarjeta o la clave de inmediato con tu banco y avisa del cargo desconocido.",
      "Pide un número de reclamo por escrito y guarda capturas, comprobantes y mensajes.",
      "Denuncia en Carabineros, PDI o Fiscalía y guarda el comprobante de la denuncia.",
      "La Ley 20.009 limita tu responsabilidad por fraudes con tarjetas si avisas a tiempo.",
      "Cambia las claves del correo y de las cuentas relacionadas.",
    ],
    evita: ["Compartir códigos o claves que te lleguen por mensaje.", "Esperar: avisa lo antes posible."],
    plazo: "Los plazos para avisar al banco son breves: hazlo hoy.",
    vias: ["cmf", "fiscalia", "carabineros", "sernac"], normas: ["l20009"],
  },
];
