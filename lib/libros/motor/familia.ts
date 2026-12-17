import type { Respuestas } from "../tipos";
import { Acum, aproxDe, armarPruebas, fechaDe, numDe, plazoHito } from "./comun";
import { diasEntre, sumarMeses } from "../fechas";

export function analizarFamilia(a: Acum, r: Respuestas, hoy: string): string {
  const sit = String(r.situacion);
  const hijos = numDe(r, "hijos");
  let nombre = "Familia";

  if (sit === "violencia") {
    a.emergencia = true;
    a.resumen.push("Tu seguridad es lo primero. Hay vías para protegerte, y no tienes que resolver todo hoy.");
    a.f("La ley sanciona la violencia intrafamiliar y permite pedir medidas de protección: por ejemplo, la salida del agresor del hogar común o la prohibición de acercarse.", "l20066");
    a.f("Puedes denunciar en Carabineros, PDI, Fiscalía o en el Tribunal de Familia. No necesitas abogado para pedir ayuda inmediata.", "l20066");
    a.c("Las medidas de protección requieren que se acrediten o den cuenta los hechos: guardar pruebas ayuda, pero tu seguridad va primero.");
    a.al("Si estás en peligro ahora: Carabineros 133 · PDI 134 · Ambulancia 131.");
    a.a("Si estás en peligro, llama al 133 o al 134 y aléjate de la persona agresora.", "Ahora");
    a.a("Llama al 1455 (violencia contra la mujer) o al 149 (Fono Familia) para recibir orientación.", "Hoy");
    a.a("Cuéntale a alguien de confianza dónde estás y qué necesitas.", "Hoy");
    a.a("Si puedes hacerlo con seguridad, guarda fotos, mensajes y certificados médicos.", "Cuando puedas");
    a.via("carabineros", "violencia_mujer", "fono_familia", "tribunal_familia", "fiscalia");
    return "Violencia intrafamiliar";
  }

  if (sit === "alimentos_pedir") {
    nombre = "Pensión de alimentos";
    a.resumen.push("Los hijos menores tienen derecho a alimentos; lo habitual es pasar primero por mediación y luego demandar en el Tribunal de Familia.");
    a.f("Los hijos menores de edad tienen derecho a alimentos: lo necesario para su sustento, habitación, vestuario, educación y salud. Ambos padres deben aportar según sus posibilidades.", "l14908");
    a.f("La ley fija un monto mínimo (un porcentaje del ingreso mínimo, que varía si son uno o más hijos). El juez fija el monto según las necesidades del niño y los ingresos de quien paga.", "l14908");
    if (r.mediacion === false) a.c("Antes de demandar suele ser obligatorio pasar por mediación familiar (gratuita) y obtener el certificado. Hay excepciones, como la violencia.", "l19968");
    a.a("Reúne gastos de los niños: colegio, salud, alimentación, vivienda. Guarda boletas y comprobantes.", "Esta semana");
    if (r.mediacion === false) a.a("Solicita una mediación familiar y pide el certificado al terminar.", "Esta semana");
    a.a("Con el certificado de mediación, presenta la demanda en el Tribunal de Familia (puedes pedir apoyo a la Corporación de Asistencia Judicial).", "Después de la mediación");
    if (r.acuerdo === "privado") a.c("Un acuerdo verbal o privado no tiene la misma fuerza que uno aprobado por el tribunal: si no se cumple, es difícil cobrarlo.");
    if (r.acuerdo === "ninguno" || r.acuerdo === "privado") {
      a.escenarios.push({
        id: "acuerdo", titulo: "Acuerdo privado o acuerdo aprobado por el tribunal",
        intro: "Ambas partes pueden llegar a un acuerdo, pero no tienen la misma fuerza si se incumple.",
        opciones: [
          { nombre: "Acuerdo privado", encaja: "Solo si hay mucha confianza y es provisorio.", pros: ["Rápido", "Sin trámites"], contras: ["Difícil de cobrar si se incumple", "No tiene los mismos efectos que una sentencia"] },
          { nombre: "Acuerdo aprobado por el tribunal", encaja: "Para dar certeza y poder exigir el pago.", pros: ["Puede cobrarse con medidas de apremio", "Queda por escrito con valor legal"], contras: ["Requiere trámite en tribunal", "Puede tomar algo más de tiempo"] },
        ],
      });
    }
  }
  if (sit === "alimentos_pagar") {
    nombre = "Pensión de alimentos (quien paga)";
    a.resumen.push("Mientras no haya una nueva resolución, lo fijado sigue vigente: dejar de pagar genera deuda y medidas de apremio.");
    a.f("Si cambiaron tus ingresos o las necesidades de los hijos, puedes pedir al tribunal que rebaje o modifique la pensión. El juez evalúa los antecedentes.", "l14908");
    a.c("Mientras no haya una nueva resolución, debes seguir pagando lo fijado. Dejar de pagar genera deuda y puede llevar a medidas de apremio: arresto nocturno, retención de la devolución de impuestos o suspensión de la licencia de conducir.", "l14908");
    a.c("Las medidas por deuda también incluyen el registro de deudores de pensiones de alimentos.", "l21389");
    a.a("Sigue pagando lo fijado mientras tramitas, y guarda todos los comprobantes.", "Siempre");
    a.a("Reúne antecedentes de tus ingresos y gastos actuales para pedir la modificación.", "Esta semana");
    if (r.mediacion === false) a.a("Solicita una mediación familiar antes de demandar.", "Esta semana");
  }
  if (sit === "alimentos_deuda") {
    nombre = "Pensión adeudada";
    a.resumen.push("Hay medidas para cobrar pensiones adeudadas, pero se necesita una resolución que fije el monto.");
    a.f("Hay medidas para exigir el pago de la pensión: retención de la devolución de impuestos, arresto nocturno, suspensión de la licencia de conducir y registro nacional de deudores.", "l14908");
    a.f("El registro nacional de deudores de pensiones de alimentos se creó para facilitar el cobro.", "l21389");
    if (r.acuerdo === "tribunal") a.f("Al existir una resolución del tribunal, puedes pedir el cumplimiento del pago en el mismo tribunal, sin empezar de cero.");
    else if (r.acuerdo === "privado") a.c("Con un acuerdo privado es más difícil cobrar: conviene formalizarlo ante el tribunal.");
    else a.c("Si aún no hay una pensión fijada, primero hay que pedirla en el tribunal; la deuda se cobra después.");
    const f = fechaDe(r, "fecha_deuda");
    if (f) {
      const meses = Math.max(0, Math.round(diasEntre(f, hoy) / 30));
      a.f(`Llevan alrededor de ${meses} mes${meses === 1 ? "" : "es"} sin pagar${aproxDe(r, "fecha_deuda") ? " (aprox.)" : ""}. Reúne el detalle mes a mes.`);
    }
    a.a("Reúne la resolución o acuerdo, el detalle de los meses impagos y cualquier comprobante de pagos parciales.", "Esta semana");
    a.a("Pide en el tribunal el cumplimiento de la pensión adeudada (la Corporación de Asistencia Judicial puede ayudarte).", "Esta semana");
  }
  if (sit === "cuidado") {
    nombre = "Cuidado y visitas";
    a.resumen.push("Las decisiones se guían por el interés superior del niño; lo habitual es pasar por mediación antes del tribunal.");
    a.f("Cada niño tiene derecho a mantener una relación directa y regular con el progenitor con quien no vive, salvo que perjudique su bienestar.", "cc", "art. 229");
    a.f("Las decisiones sobre cuidado personal y visitas se guían por el interés superior del niño.", "l19968");
    if (r.mediacion === false) a.c("Antes de demandar suele ser obligatorio pasar por mediación familiar (gratuita). Hay excepciones, como la violencia.", "l19968");
    a.c("Un acuerdo verbal no se puede exigir como una resolución judicial.");
    a.a("Anota el régimen actual y el que propones: días, horarios, vacaciones.", "Esta semana");
    if (r.mediacion === false) a.a("Solicita una mediación familiar y pide el certificado.", "Esta semana");
    a.a("Si no hay acuerdo, presenta la demanda en el Tribunal de Familia.", "Después de la mediación");
  }
  if (sit === "divorcio") {
    nombre = "Divorcio";
    a.resumen.push("El divorcio depende del tiempo de separación y de si ambos están de acuerdo.");
    const cese = fechaDe(r, "cese");
    if (cese) {
      const anios = r.forma_div === "unilateral" ? 3 : 1;
      const fecha = sumarMeses(cese, anios * 12);
      plazoHito(a, hoy, { id: "cese", titulo: anios === 1 ? "Un año de separación (mutuo acuerdo)" : "Tres años de separación (unilateral)", fecha, aprox: aproxDe(r, "cese"), base: `${anios === 1 ? "Con acuerdo de ambos" : "Si solo una persona lo pide"} se exige que haya pasado ${anios === 1 ? "al menos 1 año" : "más de 3 años"} de cese de convivencia (Ley 19.947, art. 55).` });
    }
    a.f("Si ambos están de acuerdo, el divorcio requiere al menos 1 año de separación y un acuerdo completo y suficiente. Si solo uno lo pide, el plazo es de 3 años.", "l19947", "art. 55");
    a.f("Si dejaste de trabajar o trabajaste menos por el matrimonio, puedes pedir una compensación económica. Se solicita dentro del mismo juicio de divorcio.", "l19947", "art. 61");
    if (hijos && hijos > 0) a.c("Con hijos menores deben regularse alimentos, cuidado y relación directa: el acuerdo debe cubrirlos o el tribunal los fijará.", "l19947");
    a.a("Anota la fecha desde la cual viven separados y reúne pruebas del cese de convivencia (por ejemplo, domicilios distintos).", "Esta semana");
    a.a("Si hay acuerdo, redacten un acuerdo completo y suficiente con apoyo legal; si no, consulta por el divorcio unilateral.", "Esta semana");
    a.a("Consulta en la Corporación de Asistencia Judicial o con un abogado antes de demandar.", "Esta semana");
    if (r.forma_div === "mutuo" || r.forma_div === "unilateral") {
      a.escenarios.push({
        id: "div", titulo: "Divorcio de mutuo acuerdo o unilateral",
        intro: "Los plazos y los requisitos cambian según haya o no acuerdo.",
        opciones: [
          { nombre: "Mutuo acuerdo", encaja: "Si ambos quieren divorciarse y pueden acordar los efectos.", pros: ["Desde 1 año de separación", "Más rápido y menos conflictivo"], contras: ["Requiere un acuerdo completo y suficiente sobre hijos, pensión y bienes"] },
          { nombre: "Unilateral", encaja: "Si solo una persona lo pide.", pros: ["No requiere el consentimiento de la otra parte"], contras: ["Requiere 3 años de separación", "Puede ser más largo y contencioso"] },
        ],
      });
    }
  }

  armarPruebas(a, r, [
    { id: "sentencia", texto: "Sentencia o acuerdo anterior", clave: ["alimentos_deuda", "alimentos_pagar"].includes(sit) },
    { id: "nacimiento", texto: "Certificados de nacimiento de los hijos", clave: ["alimentos_pedir", "cuidado", "alimentos_deuda"].includes(sit) },
    { id: "gastos", texto: "Boletas y gastos de los niños", clave: ["alimentos_pedir", "alimentos_pagar"].includes(sit) },
    { id: "mensajes", texto: "Mensajes o transferencias", clave: sit === "alimentos_deuda" },
    { id: "cert_mediacion", texto: "Certificado de mediación", clave: ["alimentos_pedir", "alimentos_pagar", "cuidado"].includes(sit) && r.mediacion === false },
    { id: "ingresos", texto: "Antecedentes de ingresos", clave: sit === "alimentos_pagar" },
  ]);
  a.via("mediacion", "tribunal_familia", "caj", "registro_civil", "abogado");
  return nombre;
}
