import type { Respuestas } from "../tipos";
import { Acum, aproxDe, armarPruebas, fechaDe, lista, plazoHito, plazoPrescripcion } from "./comun";

export function analizarDeudas(a: Acum, r: Respuestas, hoy: string): string {
  const sit = String(r.situacion);
  const venc = fechaDe(r, "fecha_venc");
  const ap = aproxDe(r, "fecha_venc");
  const particular = r.tipo_deuda === "particular";
  let nombre = "Deudas";

  if (sit === "cobranza") {
    nombre = "Cobranza";
    a.resumen.push("La cobranza extrajudicial tiene límites: no puede hostigar, amenazar ni involucrar a terceros.");
    a.f("La cobranza extrajudicial debe respetar límites: no puede hostigarte, usar amenazas, ni aparentar ser un tribunal o abogado cuando no lo es.", "l19496", "art. 37");
    const ab = lista(r, "cobranza_ab") ?? [];
    if (ab.includes("horario")) a.f("Las gestiones de cobranza tienen días y horarios permitidos por la ley: llamadas fuera de ellos pueden ser una infracción.", "l19496", "art. 37");
    if (ab.includes("terceros")) a.f("No pueden presionarte a través de tus familiares, vecinos o tu empleador: contactar a terceros para cobrar está restringido.", "l19496", "art. 37");
    if (ab.includes("amenazas") || ab.includes("engano")) a.f("Las amenazas y el hacerse pasar por abogados o tribunales son prácticas prohibidas que puedes denunciar.", "l19496", "art. 37");
    a.c("Aunque la cobranza sea indebida, la deuda puede seguir existiendo: son dos temas distintos.");
    a.a("Anota fecha, hora y número de cada llamada o mensaje; guarda capturas.", "Hoy");
    a.a("Pide por escrito el detalle de la deuda y el documento que la origina.", "Esta semana");
    a.a("Reclama en el SERNAC por la forma de la cobranza si hay hostigamiento.", "Esta semana");
    a.doc("respuesta_cobranza");
  }
  if (sit === "demanda") {
    nombre = "Demanda por deuda";
    a.resumen.push("Con una demanda notificada corren plazos cortos: lo más importante es no dejarla pasar.");
    a.f("Tienes derecho a defenderte: puedes oponer excepciones (como la prescripción o el pago), negociar o pagar. Cada vía tiene plazos distintos y cortos.");
    a.c("Si no respondes dentro del plazo, el juicio puede seguir y terminar en embargo de bienes o de parte de tu sueldo.");
    a.al("Con una demanda notificada, busca asesoría esta misma semana. No esperes la audiencia.");
    a.a("Lee la demanda completa: quién demanda, por cuánto, qué documento invoca y qué plazo tienes.", "Hoy");
    a.a("Pide ayuda a la Corporación de Asistencia Judicial o a un abogado esta semana.", "Esta semana");
    a.a("Reúne comprobantes de pagos, contrato o pagaré y fechas.", "Esta semana");
  }
  if (sit === "embargo") {
    nombre = "Embargo o retención";
    a.resumen.push("No todo es embargable: la ley protege una parte del sueldo y ciertos bienes básicos.");
    a.f("Las remuneraciones son inembargables hasta 56 UF; solo puede embargarse la parte que exceda, salvo las pensiones de alimentos.", "ct", "art. 57");
    a.f("La ley declara inembargables algunos bienes básicos, como la cama, la ropa y los útiles de trabajo. Un abogado puede pedir levantar embargos indebidos.", "cpc", "art. 445");
    if (r.empleo === "dependiente") a.f("Como trabajas con sueldo, revisa en tu liquidación cuánto se retiene y si respeta el límite de 56 UF.");
    a.c("Otros bienes y cuentas sí pueden ser embargados si hay una resolución judicial.");
    a.al("Si te retienen el sueldo o la cuenta, pide copia de la resolución del tribunal: sin ella, la retención puede ser irregular.");
    a.a("Pide copia de la resolución de embargo y del expediente.", "Hoy");
    a.a("Consulta con un abogado o la CAJ para pedir el alzamiento de embargos indebidos.", "Esta semana");
  }
  if (sit === "antigua") {
    nombre = "Deuda antigua";
    a.resumen.push("Las deudas prescriben con el tiempo, pero la prescripción debe alegarse y puede interrumpirse.");
    a.f("Las deudas se extinguen por prescripción con el paso del tiempo: la acción ejecutiva suele prescribir a los 3 años y la ordinaria a los 5, contados desde que la deuda era exigible.", "cc", "arts. 2514 y 2515");
    a.c("La prescripción no opera sola: debe alegarse en el juicio. El juez no la declara de oficio.", "cc", "art. 2493");
    a.c("Reconocer la deuda (por ejemplo, abonar o firmar un convenio) puede interrumpir la prescripción y reiniciar el plazo.", "cc", "art. 2518");
    a.al("Antes de abonar, repactar o firmar algo, consulta si la deuda ya prescribió. Un abono puede reiniciar el plazo.");
    a.a("No abones ni firmes convenios hasta confirmar si la deuda prescribió.", "Hoy");
    a.a("Reúne la fecha del último pago, el contrato y toda comunicación con el acreedor.", "Esta semana");
    a.a("Consulta con la Corporación de Asistencia Judicial o un abogado cómo alegar la prescripción.", "Esta semana");
  }
  if (sit === "no_puedo") {
    nombre = "Deudas que no puedo pagar";
    a.resumen.push("Antes de repactar o abonar, conviene conocer las opciones: negociar por escrito o acudir a la Superintendencia de Insolvencia.");
    a.f("Si no puedes pagar tus deudas, existen procedimientos de renegociación para personas deudoras ante la Superintendencia de Insolvencia y Reemprendimiento.", "l20720");
    a.f("Puedes proponer al acreedor un convenio de pago por escrito, con montos que realmente puedas cumplir.");
    a.c("Repactar o firmar un reconocimiento de deuda puede reiniciar plazos de prescripción y aumentar costos: revisa bien intereses y condiciones.", "cc", "art. 2518");
    a.a("Haz una lista de todas tus deudas: acreedor, monto, fecha de vencimiento y estado.", "Esta semana");
    a.a("Calcula cuánto puedes pagar al mes sin dejar de cubrir lo básico, y propón solo eso.", "Esta semana");
    a.a("Consulta en la Superintendencia de Insolvencia por la renegociación, o en la CAJ.", "Esta semana");
  }

  if (venc && ["antigua", "cobranza", "demanda", "no_puedo", "embargo"].includes(sit)) {
    plazoPrescripcion(a, hoy, { id: "prescr_ejec", titulo: "Prescripción de la acción ejecutiva", desde: venc, aprox: ap, anios: 3, base: "3 años desde que la deuda era exigible (Código Civil, art. 2515). Pasado ese plazo, el acreedor suele perder la vía rápida de cobro, pero debe alegarse." });
    plazoPrescripcion(a, hoy, { id: "prescr_ord", titulo: "Prescripción de la acción ordinaria", desde: venc, aprox: ap, anios: 5, base: "5 años desde que la deuda era exigible (Código Civil, art. 2515). Se interrumpe con una demanda notificada o con el reconocimiento de la deuda." });
    if (particular) a.al("Los pagarés, letras y cheques tienen plazos más breves para la acción cambiaria (por ejemplo, 1 año). Consulta cómo aplica a tu documento.");
  }
  const lim = fechaDe(r, "fecha_limite");
  if (lim) plazoHito(a, hoy, { id: "audiencia", titulo: "Fecha que indica el documento del tribunal", fecha: lim, futuroEsLimite: true, base: "Es la fecha que figura en el documento. Confírmala en el original y no la dejes pasar." });

  armarPruebas(a, r, [
    { id: "contrato", texto: "Contrato o pagaré", clave: true },
    { id: "estado", texto: "Estado de cuenta o detalle de la deuda", clave: true },
    { id: "comprobantes", texto: "Comprobantes de pagos realizados", clave: ["antigua", "demanda", "embargo"].includes(sit) },
    { id: "notificacion", texto: "Documento del tribunal", clave: ["demanda", "embargo"].includes(sit) },
    { id: "llamadas", texto: "Registro de llamadas o mensajes de cobranza", clave: sit === "cobranza" },
  ]);

  a.via("caj", "superir", "abogado");
  if (sit === "cobranza") a.via("sernac");
  if (r.tipo_deuda === "banco") a.via("cmf");

  if (sit === "cobranza") {
    a.escenarios.push({
      id: "cobranza", titulo: "Responder por escrito o ignorar la cobranza",
      intro: "Responder por escrito suele ordenar el caso sin reconocer la deuda.",
      opciones: [
        { nombre: "Responder por escrito pidiendo el detalle", encaja: "En la mayoría de los casos.", pros: ["Deja prueba de la comunicación", "Pide información sin reconocer la deuda", "Puede frenar la presión fuera de los límites legales"], contras: ["Puede confirmar que tus datos son válidos para ellos"] },
        { nombre: "Ignorar las gestiones", encaja: "Solo si la cobranza es un fraude evidente.", pros: ["No exige gestiones"], contras: ["La presión puede aumentar", "Sin respuesta escrita queda menos prueba de tu postura"] },
      ],
    });
  }
  if (sit === "no_puedo" || sit === "antigua") {
    a.escenarios.push({
      id: "salida", titulo: "Convenio, renegociación o alegar prescripción",
      intro: "Cada camino sirve para una situación distinta.",
      opciones: [
        { nombre: "Convenio de pago con el acreedor", encaja: "Si la deuda es vigente y puedes pagar cuotas.", pros: ["Evita juicio", "Puedes bajar intereses o cuotas"], contras: ["Reconocer la deuda reinicia plazos", "Si incumples, la situación empeora"] },
        { nombre: "Renegociación en la Superintendencia", encaja: "Si tienes varias deudas vencidas y no puedes pagarlas.", pros: ["Procedimiento ordenado para todas las deudas", "Orientación del organismo"], contras: ["Tiene requisitos", "Toma tiempo y implica trámites"] },
        { nombre: "Alegar prescripción", encaja: "Si la deuda es antigua y no hubo pagos ni reconocimiento recientes.", pros: ["Puede extinguir la deuda"], contras: ["Debe alegarse en juicio", "Si hubo abonos o convenios, el plazo pudo reiniciarse"] },
      ],
    });
  }
  return nombre;
}
