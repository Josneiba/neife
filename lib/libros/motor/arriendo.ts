import type { Respuestas } from "../tipos";
import { Acum, aproxDe, armarPruebas, fechaDe, numDe, pesos, plazoHito, sino } from "./comun";

export function analizarArriendo(a: Acum, r: Respuestas, hoy: string): string {
  const rol = String(r.rol);
  const sit = String(r.situacion);
  const notif = String(r.notificacion ?? "");
  const renta = numDe(r, "renta");
  const garantia = numDe(r, "garantia_monto");
  let nombre = "Arriendo";

  if (r.contrato === "verbal") {
    a.c("Sin contrato escrito es más difícil probar las condiciones pactadas. Los recibos, transferencias y mensajes pasan a ser tus mejores pruebas.", "l18101");
    a.al("Aunque el arriendo sea verbal, sigue siendo válido: guarda todo comprobante de pago y toda conversación sobre el arriendo.");
  }

  if (rol === "arrendatario") {
    if (sit === "desalojo") {
      nombre = "Me piden dejar la propiedad";
      a.resumen.push("En general, un desalojo debe pasar por un juicio: el arrendador no puede sacarte por la fuerza.");
      a.f("En general, el arrendador debe demandar la restitución ante un tribunal: no puede sacarte, cortar servicios ni cambiar chapas para presionarte.", "l18101");
      a.f("La Ley «Devuélveme mi casa» aceleró los juicios de restitución, pero mantiene el derecho a defenderte y a ser notificado.", "l21461");
      if (notif === "verbal" || notif === "nada") a.f("Una petición solo verbal no es un trámite judicial: el arrendador debe seguir los pasos que fija la ley.", "l18101");
      if (notif === "carta") a.f("Revisa si la carta cumple el aviso y las causales que fija el contrato y la ley: no cualquier carta pone término al arriendo.", "l18101");
      if (notif === "demanda") {
        a.al("Recibiste una demanda: no la ignores. Si no respondes ni asistes a la audiencia, el juicio puede seguir sin ti y terminar en un desalojo.");
        a.a("Anota la fecha y hora de la audiencia y el plazo para responder, y busca asesoría esta semana.", "Hoy");
      }
      a.c("Si hay rentas impagas o el contrato terminó por una causal legal, el tribunal puede ordenar la restitución. Los plazos del juicio son cortos.", "l18101");
      a.a("Guarda contrato, recibos de pago y mensajes: demuestran que estás al día y cómo se acordó el arriendo.", "Esta semana");
      a.a("No firmes un «acuerdo de salida» sin leerlo y sin asesoría.", "Antes de firmar");
    }
    if (sit === "garantia") {
      nombre = "Garantía no devuelta";
      a.resumen.push("La garantía responde por daños y cuentas impagas; el arrendador debe respaldar cualquier descuento.");
      a.f("La garantía sirve para cubrir daños y cuentas impagas. Si no hay daños ni deudas acreditadas, corresponde devolverla.", "l18101");
      a.f("Quien descuenta de la garantía debe poder mostrar el daño o la cuenta impaga con respaldos.");
      a.c("Si hay daños más allá del desgaste normal o cuentas pendientes, el arrendador puede descontarlos con respaldo.");
      a.c("Sin fotos ni acta de entrega será más difícil discutir los descuentos.");
      a.a("Envía una carta pidiendo la devolución y el detalle de cualquier descuento.", "Esta semana");
      a.a("Reúne fotos de la entrega, comprobantes de pago de luz, agua y gas, y el contrato.", "Esta semana");
      a.a("Si no responden, consulta en la Corporación de Asistencia Judicial por una demanda de cobro.", "Después de la carta");
      a.doc("devolucion_garantia");
    }
    if (sit === "alza") {
      nombre = "Aumento del arriendo";
      a.resumen.push("La renta solo puede subir según lo pactado en el contrato o con tu acuerdo.");
      a.f("El arrendador solo puede subir la renta según lo pactado en el contrato (por ejemplo, reajuste en UF o IPC) o con tu acuerdo.", "l18101");
      a.c("Si el contrato permite reajustes, un alza conforme a esa cláusula es válida.");
      a.a("Revisa la cláusula de reajuste del contrato y compara con lo que te cobran.", "Hoy");
      a.a("Si no estás de acuerdo, responde por escrito y negocia. Ten presente que el arrendador puede poner término al arriendo con el aviso que fija la ley.", "Esta semana");
    }
    if (sit === "reparaciones") {
      nombre = "Reparaciones pendientes";
      a.resumen.push("El arrendador debe mantener la propiedad en estado de servir para lo arrendado, salvo daños por mal uso.");
      a.f("El arrendador debe mantener la propiedad en estado de servir para el fin arrendado y hacer las reparaciones necesarias.", "cc", "art. 1927");
      a.c("Los daños por mal uso o el desgaste menor (reparaciones locativas) suelen ser responsabilidad del arrendatario.", "cc");
      a.a("Toma fotos con fecha y pide por escrito las reparaciones, fijando un plazo razonable.", "Hoy");
      a.a("No dejes de pagar la renta sin asesoría: podría perjudicarte.", "Siempre");
      a.doc("reparaciones");
    }
    if (sit === "cortes") {
      nombre = "Cortes de servicios o cambio de chapas";
      a.resumen.push("Presionar con cortes o cambios de chapa suele ser una forma de hacerse justicia por mano propia.");
      a.f("Cortar servicios básicos, cambiar chapas o sacar tus cosas para presionar equivale a hacerse justicia por mano propia: en general, el arrendador debe acudir a un tribunal.", "l18101");
      a.f("Según las circunstancias, estas conductas pueden ser denunciables. Un abogado o la CAJ pueden orientarte.");
      a.al("Registra hoy mismo: fotos, videos, hora, quién estuvo presente y mensajes. Eso puede ser lo más valioso de tu caso.");
      a.a("Toma fotos y videos y anota fecha, hora y testigos.", "Hoy");
      a.a("Consulta de inmediato en la Corporación de Asistencia Judicial o con un abogado; puedes también denunciar en Carabineros o Fiscalía.", "Hoy");
      a.via("carabineros", "fiscalia");
    }
    if (sit === "termino") {
      nombre = "Terminar el contrato antes";
      a.resumen.push("Terminar antes de tiempo depende de lo que diga el contrato: puede haber multas o pérdida de garantía.");
      a.f("Si el contrato permite término anticipado, o si el arrendador incumplió, puedes salir sin penalidad. Revisa las cláusulas.", "l18101");
      a.c("Si no hay cláusula de término anticipado, el arrendador podría cobrarte rentas pendientes o descontar de la garantía.");
      a.a("Lee tu contrato: busca plazo, aviso previo y multas de término anticipado.", "Hoy");
      a.a("Avisa por escrito con la anticipación que fije el contrato.", "Esta semana");
      a.doc("aviso_termino");
    }
    if (sit === "mora") {
      nombre = "Atraso en el pago";
      a.resumen.push("El no pago es causal de término del contrato; conversar y dejar acuerdos por escrito puede evitar un juicio.");
      a.c("El no pago de la renta es causal de término del contrato y puede llevar a un juicio de desalojo y cobro.", "l18101");
      a.f("Puedes proponer un plan de pago por escrito. Pagar lo adeudado a tiempo y mantener el arriendo al día puede evitar un juicio.");
      const m = numDe(r, "meses_mora");
      if (m && m >= 2) a.al(`Con ${m} meses pendientes aumenta el riesgo de una demanda. Conversa cuanto antes y deja los acuerdos por escrito.`);
      a.a("Escribe al arrendador proponiendo un plan de pago concreto con fechas.", "Esta semana");
      a.a("Guarda todos los comprobantes de pago y respuestas.", "Siempre");
    }
  }

  if (rol === "arrendador") {
    if (sit === "no_paga") {
      nombre = "El arrendatario no paga";
      a.resumen.push("Puedes demandar el cobro y la restitución, pero sin cortar servicios ni sacar al arrendatario por tu cuenta.");
      a.f("El no pago es causal de término del contrato y permite demandar el cobro de rentas y la restitución de la propiedad.", "l18101");
      a.f("Los juicios de restitución se agilizaron con la Ley «Devuélveme mi casa».", "l21461");
      a.c("No puedes cortar servicios, cambiar chapas ni sacar sus cosas: debes acudir al tribunal. Hacerlo por tu cuenta puede traerte responsabilidad.", "l18101");
      const m = numDe(r, "meses_mora");
      if (m) a.f(`Tienes ${m} mes${m === 1 ? "" : "es"} de renta pendiente: reúne los comprobantes de lo adeudado para cuantificar la demanda.`);
      a.a("Envía un requerimiento de pago por escrito, con plazo y monto, y guarda el comprobante.", "Hoy");
      a.a("Reúne contrato, comprobantes de pagos recibidos y el detalle de lo adeudado.", "Esta semana");
      a.a("Si no hay pago, consulta con un abogado por la demanda de cobro y restitución.", "Después del requerimiento");
    }
    if (sit === "no_devuelve") {
      nombre = "No me devuelven la propiedad";
      a.resumen.push("Si el contrato terminó y no entregan la propiedad, corresponde demandar la restitución.");
      a.f("Si el contrato terminó y no entregan la propiedad, puedes demandar la restitución.", "l18101");
      a.c("No puedes sacar a la persona ni cortar servicios por tu cuenta.", "l18101");
      a.a("Deja constancia por escrito del término del contrato y pide la entrega en una fecha concreta.", "Hoy");
      a.a("Consulta con un abogado por la demanda de restitución.", "Esta semana");
    }
    if (sit === "danos") {
      nombre = "Daños o cuentas impagas";
      a.resumen.push("Puedes descontar de la garantía solo lo que puedas respaldar.");
      a.f("La garantía, el inventario y las fotos de entrega ayudan a acreditar daños. Puedes descontar lo que puedas respaldar.", "l18101");
      a.c("Sin inventario o fotos previas es difícil probar que el daño ocurrió durante el arriendo.");
      a.a("Reúne fotos de la entrega, cotizaciones de reparación y boletas de cuentas impagas.", "Esta semana");
      a.a("Envía al arrendatario el detalle de descuentos con respaldos antes de devolver el saldo.", "Esta semana");
    }
    if (sit === "termino_a") {
      nombre = "Terminar el contrato";
      a.resumen.push("Puedes terminar el contrato por las causales legales o contractuales, con el aviso que corresponda.");
      a.f("Puedes terminar el contrato por no pago, vencimiento del plazo o desahucio con el aviso que fije la ley.", "l18101");
      a.c("Si hay un plazo fijo vigente y no hay incumplimiento, no puedes terminar antes sin acuerdo.");
      a.a("Revisa tu contrato: plazo, causales y forma del aviso.", "Hoy");
      a.a("Comunica el término por escrito, con la anticipación que corresponda, y guarda el comprobante.", "Esta semana");
    }
  }

  if (garantia && renta && garantia > renta * 2) a.al(`La garantía (${pesos(garantia)}) equivale a más de dos meses de renta (${pesos(renta)}). Verifica en el contrato cómo se pactó y cómo debe devolverse.`);

  const lim = fechaDe(r, "fecha_limite");
  if (lim) plazoHito(a, hoy, { id: "audiencia", titulo: "Fecha que indica tu notificación", fecha: lim, futuroEsLimite: true, base: "Es la fecha que figura en el documento del tribunal. Confírmala en el documento y no la dejes pasar." });
  if (sino(r, "ocupa") === true && (sit === "mora" || sit === "desalojo")) a.al("Mientras sigas ocupando la propiedad, sigue pagando la renta y guarda los comprobantes.");
  void aproxDe;

  armarPruebas(a, r, [
    { id: "contrato", texto: "Contrato de arriendo", clave: true },
    { id: "recibos", texto: "Recibos o transferencias de pago", clave: ["mora", "no_paga", "desalojo", "garantia"].includes(sit) },
    { id: "mensajes", texto: "Mensajes o correos con la otra parte", clave: ["desalojo", "cortes", "reparaciones"].includes(sit) },
    { id: "fotos", texto: "Fotos o videos de la propiedad", clave: ["garantia", "danos", "reparaciones", "cortes"].includes(sit) },
    { id: "inventario", texto: "Inventario o acta de entrega", clave: ["garantia", "danos"].includes(sit) },
    { id: "documento", texto: "Carta o documento recibido", clave: sit === "desalojo" },
  ]);

  a.via("caj", "abogado");
  if (sit === "mora" || sit === "no_paga") {
    a.escenarios.push({
      id: "pago", titulo: "Plan de pago por escrito o juicio",
      intro: "Cuando hay atraso en el arriendo, estos son los caminos más habituales.",
      opciones: [
        { nombre: "Acuerdo de pago por escrito", encaja: "Si ambos quieren mantener el arriendo y hay voluntad de pagar.", pros: ["Evita un juicio", "Fija montos y fechas", "Más rápido y barato"], contras: ["Si se incumple, igual puede haber demanda", "Requiere confianza y un buen respaldo escrito"] },
        { nombre: "Demanda de cobro y restitución", encaja: "Si no hay acuerdo o el atraso es largo.", pros: ["Un tribunal ordena el pago y la restitución", "Mayor presión para cumplir"], contras: ["Es formal, requiere abogado o asistencia", "Puede tardar y tiene costos"] },
      ],
    });
  }
  if (rol === "arrendatario" && sit === "desalojo" && notif === "demanda") {
    a.escenarios.push({
      id: "demanda", titulo: "Responder la demanda o no hacerlo",
      intro: "Frente a una demanda de restitución, el camino que más cuida tus derechos es responder.",
      opciones: [
        { nombre: "Responder y asistir a la audiencia", encaja: "En casi todos los casos.", pros: ["Puedes explicar tu situación y mostrar tus pagos", "Puedes negociar un plazo de salida o un pago"], contras: ["Requiere ordenar documentos y ayuda legal"] },
        { nombre: "No responder", encaja: "No suele ser recomendable.", pros: ["No exige gestiones"], contras: ["El juicio sigue sin tu versión", "Puede terminar en desalojo y cobro"] },
      ],
    });
  }
  return nombre;
}
