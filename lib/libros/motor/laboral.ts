import type { Calculo, LineaCalculo, Respuestas } from "../tipos";
import { aniosDeServicio } from "../fechas";
import { Acum, aproxDe, armarPruebas, fechaDe, numDe, pesos, plazoLimite, sino } from "./comun";

/** Cálculo referencial de finiquito. No reemplaza el cálculo de un abogado o de la Inspección del Trabajo. */
export function calcularLaboral(r: Respuestas): Calculo | null {
  const sit = String(r.situacion);
  const inicio = fechaDe(r, "inicio");
  const termino = fechaDe(r, "fecha_termino");
  const sueldo = numDe(r, "sueldo");
  if (!["despido", "finiquito", "autodespido"].includes(sit) || !inicio || !termino || !sueldo || termino < inicio) return null;

  const causal = sit === "autodespido" ? "autodespido" : String(r.causal ?? "");
  const anios = aniosDeServicio(inicio, termino);
  const dv = numDe(r, "vacaciones") ?? 0;
  const base = sueldo;
  const sinAviso = r.aviso30 === false;
  const avisos: string[] = [
    "Es una estimación referencial: no incluye remuneraciones impagas, gratificación, horas extra, cotizaciones adeudadas ni reajustes.",
    "Los años de servicio se cuentan completos, más uno si la fracción pasa de 6 meses, con tope de 11 años (Código del Trabajo, art. 163).",
  ];
  if (sueldo >= 2_000_000) avisos.push("Las indemnizaciones por años de servicio tienen un tope de 90 UF por mes de remuneración: con tu sueldo, el monto real podría ser menor.");
  if (anios === 0) avisos.push("Con menos de un año de servicio no corresponde indemnización por años de servicio.");
  if (r.contrato === "honorarios" || r.contrato === "verbal") avisos.push("El cálculo supone que la relación laboral queda reconocida; sin contrato escrito, eso puede requerir un juicio.");

  const vac: LineaCalculo[] = dv > 0 ? [{ concepto: "Vacaciones pendientes (feriado)", monto: Math.round((sueldo / 30) * dv), detalle: `${dv} día${dv === 1 ? "" : "s"} × valor del día (sueldo ÷ 30)` }] : [];
  const lineasAnios = (): LineaCalculo[] => (anios > 0 ? [{ concepto: "Indemnización por años de servicio", monto: Math.round(base * anios), detalle: `${anios} año${anios === 1 ? "" : "s"} × 1 mes de remuneración` }] : []);
  const aviso = (forzar: boolean): LineaCalculo[] => (forzar ? [{ concepto: "Indemnización sustitutiva del aviso previo", monto: Math.round(base), detalle: "No avisaron con 30 días: 1 mes de remuneración" }] : []);
  const suma = (l: LineaCalculo[]) => l.reduce((s, x) => s + x.monto, 0);

  let principal: LineaCalculo[] = [...vac];
  let alt: Calculo["alternativo"];
  if (causal === "necesidades" || causal === "sin_motivo") {
    principal = [...lineasAnios(), ...aviso(sinAviso), ...vac];
    if (anios > 0) {
      const l = [...lineasAnios(), ...aviso(sinAviso), { concepto: "Recargo legal del 30%", monto: Math.round(base * anios * 0.3), detalle: "30% sobre la indemnización por años de servicio (art. 168, letra a)" }, ...vac];
      alt = { titulo: "Si un tribunal declara el despido injustificado", lineas: l, total: suma(l) };
    }
  } else if (causal === "falta_grave") {
    const l = [...lineasAnios(), ...aviso(true), ...(anios > 0 ? [{ concepto: "Recargo legal del 50%", monto: Math.round(base * anios * 0.5), detalle: "50% sobre la indemnización por años de servicio (art. 168, letra b)" }] : []), ...vac];
    alt = { titulo: "Si un tribunal declara la falta grave no acreditada", lineas: l, total: suma(l) };
  } else if (causal === "autodespido") {
    const l = [...lineasAnios(), ...aviso(true), ...(anios > 0 ? [{ concepto: "Recargo legal del 50%", monto: Math.round(base * anios * 0.5), detalle: "Recargo sobre la indemnización por años de servicio (art. 171)" }] : []), ...vac];
    alt = { titulo: "Si un tribunal acoge el autodespido", lineas: l, total: suma(l) };
  }
  return { titulo: "Cálculo referencial", lineas: principal, total: suma(principal), avisos, alternativo: alt };
}

export function analizarLaboral(a: Acum, r: Respuestas, hoy: string): string {
  const sit = String(r.situacion);
  const termino = fechaDe(r, "fecha_termino");
  const ap = aproxDe(r, "fecha_termino");
  const calc = calcularLaboral(r);
  a.calculo = calc;
  let nombre = "";

  if (sit === "despido" || sit === "finiquito") {
    nombre = sit === "despido" ? "Despido" : "Finiquito";
    const causal = String(r.causal ?? "");
    if (sit === "despido") a.resumen.push("El despido debe cumplir requisitos de fondo (una causal legal) y de forma (carta con la causal y los hechos).");

    if (causal === "necesidades") {
      a.f("Si llevabas más de un año, por «necesidades de la empresa» corresponde indemnización por años de servicio (1 mes por año, tope de 11) y aviso previo de 30 días o su equivalente en dinero.", "ct", "arts. 161, 162 y 163");
      if (r.aviso30 === false) a.f("Como no te avisaron con 30 días, corresponde además la indemnización sustitutiva del aviso previo (1 mes de remuneración).", "ct", "art. 162");
      a.c("La empresa puede invocar esta causal sin que hayas hecho nada mal: lo que cambia es el pago de indemnizaciones, no que el despido sea válido.", "ct", "art. 161");
    } else if (causal === "falta_grave") {
      a.f("Ante una falta grave, el empleador debe probar ante el tribunal los hechos que imputa en la carta. Si no los prueba, el despido puede declararse injustificado, con un recargo de 50% sobre la indemnización.", "ct", "arts. 160, 168 y 454");
      if (r.carta === true && r.hechos === false) a.f("La carta no explica hechos concretos. La ley exige indicar los hechos en que se funda la causal, y esa falta puede debilitar el despido.", "ct", "art. 162");
      a.c("Si la falta grave se acredita, no corresponde indemnización por años de servicio ni aviso previo: solo vacaciones y lo adeudado.", "ct", "art. 160");
    } else if (causal === "sin_motivo") {
      a.f("Un despido sin causa legal, o cuya causa no se explica, puede declararse injustificado, con indemnizaciones y recargo de al menos 30%.", "ct", "arts. 161 y 168");
      if (r.aviso30 === false) a.f("Como no te avisaron con 30 días, corresponde además la indemnización sustitutiva del aviso previo.", "ct", "art. 162");
    } else if (causal === "fin_plazo") {
      a.c("Si tu contrato era realmente a plazo fijo o por obra y terminó en la fecha pactada, el término puede ser válido y no corresponde indemnización por años de servicio.", "ct", "art. 159");
      a.f("Si el contrato se renovó más de una vez o duró más de un año seguido, puede considerarse indefinido, y ahí cambia el análisis.", "ct", "art. 159");
    } else if (causal === "renuncia") {
      a.c("Si renunciaste o hubo mutuo acuerdo, en general solo corresponden vacaciones pendientes y lo adeudado. Si la renuncia fue forzada, consulta cuanto antes.", "ct", "art. 159");
    }

    if (sit === "despido" && r.carta === false) {
      a.f("Si no te entregaron carta de despido por escrito con la causal y los hechos, el empleador no cumplió una formalidad que la ley exige. Pídela y anota la fecha en que la solicitaste.", "ct", "art. 162");
      a.a("Pide por escrito la carta de despido (con la causal y los hechos) y guarda el comprobante.", "Hoy");
    }
    if (r.fuero === true) {
      a.f("Con fuero (embarazo, postnatal, dirigente sindical) el empleador no puede despedirte sin autorización previa de un juez. Un despido sin ese permiso puede dejar de tener efecto y dar derecho a reintegro o a pagos.", "ct", "arts. 174 y 201");
      a.al("Esto es urgente: con fuero, acude de inmediato a la Inspección del Trabajo o a la Corporación de Asistencia Judicial.");
    }
    if (sit === "despido" && r.contrato === "verbal") {
      a.f("Aunque no haya contrato escrito, la relación laboral se presume por prestar servicios bajo subordinación, y la falta de escrituración se atribuye al empleador.", "ct", "arts. 8 y 9");
      a.c("Sin contrato escrito tendrás que poder probar la relación: transferencias, mensajes, testigos o liquidaciones.");
    }
  }

  if (sit === "autodespido") {
    nombre = "Autodespido";
    a.resumen.push("El autodespido es terminar tú el contrato por incumplimientos graves del empleador (no pago de sueldo o cotizaciones, acoso, etc.) y reclamar indemnizaciones.");
    a.f("La ley permite poner término al contrato cuando el empleador incumple gravemente sus obligaciones, y pedir después indemnizaciones con recargo si un tribunal acoge el reclamo.", "ct", "art. 171");
    a.c("Tendrás que probar el incumplimiento. Si el tribunal lo rechaza, el término se considera renuncia y no hay indemnización.", "ct", "art. 171");
    a.c("Irse sin cumplir la forma (comunicación escrita con la causal y copia a la Inspección del Trabajo en el plazo legal) puede debilitar el reclamo.", "ct", "art. 171");
    a.a("Antes de irte, consulta en la Inspección del Trabajo o con un abogado: la forma y los plazos importan.", "Antes de actuar");
    a.a("Reúne pruebas del incumplimiento: liquidaciones, certificado de cotizaciones, mensajes, citaciones.", "Esta semana");
    if (sino(r, "sigue") === true) a.al("Mientras sigas trabajando no corre el plazo de 60 días hábiles; empezará a contar desde que termines el contrato.");
  }

  if (sit === "no_pago") {
    nombre = "Pagos adeudados";
    a.resumen.push("Las remuneraciones y cotizaciones adeudadas se pueden cobrar, pero los derechos laborales prescriben: no conviene esperar.");
    a.f("Los derechos laborales se pueden reclamar mientras no prescriban: 2 años desde que eran exigibles y, como máximo, 6 meses desde que terminó el contrato.", "ct", "art. 510");
    a.f("El no pago de remuneraciones o de cotizaciones es un incumplimiento que puedes denunciar en la Inspección del Trabajo, que puede citar al empleador a un comparendo.", "ct", "arts. 162 y 171");
    a.c("Si el contrato ya terminó, el plazo de 6 meses corre; reclamar tarde puede hacerte perder el derecho a cobrar.", "ct", "art. 510");
    a.a("Anota cada mes o concepto adeudado y reúne liquidaciones, transferencias o mensajes que lo respalden.", "Esta semana");
    a.a("Denuncia el incumplimiento en la Inspección del Trabajo para pedir un comparendo de conciliación.", "Esta semana");
    if (sino(r, "sigue") === true) a.a("Si la situación se vuelve insostenible, consulta antes de renunciar: renunciar puede hacerte perder indemnizaciones. El autodespido es otra vía con requisitos.", "Antes de decidir");
  }

  if (sit === "honorarios") {
    nombre = "Honorarios o sin contrato";
    a.resumen.push("Si trabajas bajo órdenes, con horario y jefatura, la ley puede reconocerte como trabajador aunque emitas boletas.");
    a.f("La ley presume relación laboral cuando se prestan servicios bajo subordinación y dependencia, aunque se emitan boletas de honorarios o no haya contrato escrito.", "ct", "arts. 7 y 8");
    a.c("Tendrás que probar la subordinación: horario fijo, órdenes, jefatura, herramientas de la empresa, pagos periódicos y exclusividad.", "ct", "art. 8");
    a.c("Si el vínculo terminó, el plazo para reclamar es breve (6 meses desde el término).", "ct", "art. 510");
    a.a("Junta pruebas de subordinación: mensajes con instrucciones, horarios, correos de la empresa, testigos.", "Esta semana");
    a.a("Consulta en la Inspección del Trabajo o en la Corporación de Asistencia Judicial si corresponde pedir el reconocimiento de la relación laboral.", "Esta semana");
  }

  if (sit === "acoso") {
    nombre = "Acoso, maltrato o discriminación";
    a.resumen.push("El acoso y la violencia en el trabajo están prohibidos: el empleador debe prevenirlos, investigarlos y proteger a quien denuncia.");
    a.f("La ley prohíbe el acoso laboral, el acoso sexual y la violencia en el trabajo, y obliga al empleador a investigar las denuncias y a adoptar medidas de resguardo.", "karin", "Código del Trabajo reformado");
    a.f("Puedes denunciar a tu empleador o directamente en la Inspección del Trabajo.", "karin");
    a.f("Si se vulneraron tus derechos fundamentales, puedes pedir tutela laboral en el tribunal.", "ct", "arts. 485 y 486");
    a.c("Tendrás que acreditar los hechos: guarda mensajes, correos, fechas, lugares y testigos.");
    a.c("Si denuncias y luego te despiden, la ley protege contra represalias, pero hay que reaccionar rápido.", "ct", "art. 489");
    a.a("Anota cada episodio con fecha, hora, lugar, qué pasó y quién lo presenció. Guarda capturas y correos.", "Hoy");
    a.a("Presenta una denuncia por escrito al empleador o en la Inspección del Trabajo.", "Esta semana");
    a.a("Si necesitas apoyo emocional, consulta con tu centro de salud o con tu mutualidad.", "Cuando lo necesites");
    const ult = fechaDe(r, "fecha_ultimo");
    if (ult) plazoLimite(a, hoy, { id: "tutela", titulo: "Demandar tutela laboral", desde: ult, aprox: aproxDe(r, "fecha_ultimo"), habiles: 60, base: "60 días hábiles desde la vulneración (Código del Trabajo, art. 486)." });
  }

  if (sit === "otra") {
    nombre = "Otra situación laboral";
    a.resumen.push("Tu caso no calza con uno de los esquemas conocidos. Lo más útil es reunir tus documentos y consultar en un organismo público.");
    a.a("Reúne contrato, liquidaciones, cotizaciones y todo lo que tengas.", "Esta semana");
    a.a("Consulta en la Inspección del Trabajo: orientan gratis sobre derechos laborales.", "Esta semana");
  }

  /* Cotizaciones, finiquito y oferta */
  if (["despido", "autodespido", "finiquito", "no_pago"].includes(sit)) {
    if (r.cotiza === false) {
      a.f("Si las cotizaciones no estaban pagadas, el despido puede no producir efecto hasta que el empleador las pague (nulidad del despido), y se siguen devengando tus remuneraciones hasta que lo haga.", "ct", "art. 162, incisos 5 a 7");
      a.a("Pide el certificado de cotizaciones a tu AFP, a tu seguro de cesantía y a tu salud, y revisa los períodos impagos.", "Esta semana");
    } else if (r.cotiza === null) {
      a.al("No sabes si tus cotizaciones estaban al día: pide los certificados. Si faltan, puede ser clave en tu caso.");
      a.a("Pide el certificado de cotizaciones a tu AFP, a tu seguro de cesantía y a tu salud.", "Esta semana");
    }
  }
  if (sit === "despido" || sit === "finiquito") {
    const est = String(r.finiquito_estado ?? "");
    if (est === "firmado_sin") {
      a.c("Firmaste sin reserva de derechos: el finiquito ratificado puede tener efecto de pago respecto de lo que incluye. Hay derechos irrenunciables, pero conviene consultar cuanto antes cuáles puedes todavía reclamar.", "ct", "arts. 5 y 177");
      a.a("Consulta de inmediato con la Corporación de Asistencia Judicial o un abogado si aún puedes reclamar algo.", "Hoy");
    } else if (est === "firmado_reserva") {
      a.f("Firmaste con reserva de derechos: conservas la posibilidad de reclamar lo que reservaste.", "ct", "art. 177");
    } else if (est === "ofrecido" || sit === "finiquito") {
      a.al("No estás obligado a firmar en el momento. Revisa cada concepto y monto; si no estás de acuerdo, firma solo con reserva de derechos.");
      a.a("Antes de firmar, revisa que incluya indemnizaciones, vacaciones, sueldo del último mes y cotizaciones al día.", "Antes de firmar");
      a.a("Ratifica el finiquito ante un ministro de fe (notario o inspector del trabajo): el finiquito debe constar por escrito y ratificarse para tener mérito.", "Al firmar");
    }
    const oferta = numDe(r, "oferta");
    if (oferta && calc && calc.total > 0) {
      const dif = calc.total - oferta;
      if (dif > calc.total * 0.05) a.f(`La oferta (${pesos(oferta)}) es menor que el cálculo referencial (${pesos(calc.total)}) por unos ${pesos(dif)}. Revisa qué conceptos faltan antes de firmar.`);
      else if (dif < -calc.total * 0.05) a.f(`La oferta (${pesos(oferta)}) es mayor que el cálculo referencial (${pesos(calc.total)}). Aun así, revisa que incluya todo.`);
      else a.f(`La oferta (${pesos(oferta)}) es parecida al cálculo referencial (${pesos(calc.total)}). Revisa igualmente cada concepto.`);
    }
  }

  /* Plazos */
  if (termino && ["despido", "finiquito", "autodespido"].includes(sit)) {
    {
      const p = plazoLimite(a, hoy, { id: "despido", titulo: sit === "autodespido" ? "Reclamar por autodespido" : "Reclamar por despido", desde: termino, aprox: ap, habiles: 60, base: "60 días hábiles desde la separación (Código del Trabajo, art. 168). Un reclamo en la Inspección del Trabajo puede suspenderlo, con tope de 90 días hábiles en total." });
      a.norma("ct");
      if (p.tono === "vencido") a.c("El plazo general de 60 días hábiles para reclamar el despido puede haber vencido. Aun así consulta de inmediato: puede haber otras vías, como cobrar prestaciones adeudadas.", "ct", "art. 168");
    }
    plazoLimite(a, hoy, { id: "prestaciones", titulo: "Cobrar prestaciones adeudadas", desde: termino, aprox: ap, meses: 6, base: "6 meses desde el término de los servicios (Código del Trabajo, art. 510)." });
    a.a("Reclama en la Inspección del Trabajo: puede suspender el plazo para demandar. Pide también asesoría en la Corporación de Asistencia Judicial.", "Esta semana");
    a.a("Si decides demandar, hazlo dentro del plazo. Una demanda fuera de plazo puede perder el derecho.", "Antes de que venza el plazo");
  } else if (sit === "despido" && !termino) {
    a.al("No indicaste la fecha de término: sin ella no podemos calcular tu plazo. El plazo general para reclamar un despido es de 60 días hábiles.");
  }
  if (sit === "no_pago" && termino) plazoLimite(a, hoy, { id: "prestaciones", titulo: "Cobrar lo adeudado", desde: termino, aprox: ap, meses: 6, base: "6 meses desde el término de los servicios (Código del Trabajo, art. 510)." });
  if (sit === "honorarios" && termino) plazoLimite(a, hoy, { id: "reconocimiento", titulo: "Pedir el reconocimiento de la relación laboral", desde: termino, aprox: ap, meses: 6, base: "6 meses desde el término de la relación (Código del Trabajo, art. 510)." });
  if (sit === "autodespido" && !termino && sino(r, "sigue") === false) a.al("Indica la fecha en que terminó la relación para calcular tu plazo.");

  /* Vacaciones */
  const vac = numDe(r, "vacaciones");
  if ((sit === "despido" || sit === "finiquito") && vac && vac > 0) a.f(`Tenías ${vac} día${vac === 1 ? "" : "s"} de vacaciones pendientes: el finiquito debe pagarlos (feriado proporcional y pendiente).`, "ct", "art. 73");

  /* Pruebas */
  armarPruebas(a, r, [
    { id: "contrato", texto: "Contrato de trabajo y anexos", clave: sit !== "honorarios" },
    { id: "liquidaciones", texto: "Últimas liquidaciones de sueldo", clave: true },
    ...(sit === "despido" ? [{ id: "carta", texto: "Carta de despido o aviso de término", clave: true }] : [{ id: "carta", texto: "Carta o aviso de término, si existe" }]),
    { id: "cotizaciones", texto: "Certificado de cotizaciones de AFP, salud y cesantía", clave: ["despido", "autodespido", "no_pago", "finiquito"].includes(sit) },
    { id: "mensajes", texto: "Mensajes, correos o chats con la empresa", clave: sit === "acoso" || sit === "honorarios" },
    { id: "transferencias", texto: "Transferencias, boletas o comprobantes de pago", clave: sit === "honorarios" },
    { id: "testigos", texto: "Nombres de compañeros que puedan declarar", clave: sit === "acoso" },
  ]);

  /* Documentos, vías y escenarios */
  if (sit === "despido" || sit === "finiquito") a.doc("reserva_derechos", "pedir_finiquito");
  if (sit === "no_pago" || sit === "autodespido" || sit === "honorarios") a.doc("pedir_finiquito");
  a.via("inspeccion_trabajo", "caj", "defensoria_laboral", "juzgado_trabajo", "abogado");

  if (sit === "despido" || sit === "finiquito") {
    a.escenarios.push({
      id: "firma", titulo: "Qué pasa si firmo, si firmo con reserva o si no firmo",
      intro: "Tres caminos frente a un finiquito. Las diferencias son de riesgo y de tiempo, no de «bueno» o «malo».",
      opciones: [
        { nombre: "Firmar sin reserva", encaja: "Si estás de acuerdo con todos los conceptos y montos y no tienes dudas sobre las cotizaciones.", pros: ["Cobras de inmediato", "Cierras el tema rápido"], contras: ["Puede cerrar reclamos por lo que incluye", "Si había cotizaciones impagas o conceptos faltantes, pierdes fuerza para reclamar"] },
        { nombre: "Firmar con reserva de derechos", encaja: "Si necesitas el dinero ya, pero hay conceptos con los que no estás de acuerdo.", pros: ["Recibes lo que te pagan", "Mantienes el derecho a reclamar lo reservado"], contras: ["Debes detallar qué reservas", "La empresa puede negarse a ratificar con reserva"] },
        { nombre: "No firmar y reclamar", encaja: "Si hay diferencias grandes de monto, un despido que consideras injustificado o fuero.", pros: ["Conservas todas las vías de reclamo", "Puedes pedir indemnizaciones y recargos"], contras: ["Tardas más en cobrar", "El plazo de 60 días hábiles sigue corriendo"] },
      ],
      nota: r.cotiza === false ? "Con cotizaciones impagas, consulta antes de firmar sin reserva: puede ser un punto central de tu caso." : undefined,
    });
    a.escenarios.push({
      id: "via", titulo: "Reclamar primero en la Inspección o ir directo al tribunal",
      intro: "Ambas vías pueden convivir: lo habitual es reclamar primero y demandar después, cuidando el plazo.",
      opciones: [
        { nombre: "Reclamo en la Inspección del Trabajo", encaja: "Si quieres intentar un acuerdo y ganar tiempo con el plazo.", pros: ["Gratuito y sin abogado", "Puede suspender el plazo para demandar"], contras: ["No obliga a la empresa a pagar", "Suma días a todo el proceso"] },
        { nombre: "Demandar directamente", encaja: "Si el plazo está cerca de vencer o no esperas un acuerdo.", pros: ["Un juez decide y puede ordenar pagos", "Puedes pedir recargos"], contras: ["Requiere abogado o Defensoría Laboral", "Es más lento y formal"] },
      ],
    });
  }
  return nombre;
}
