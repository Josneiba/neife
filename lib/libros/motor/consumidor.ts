import type { Respuestas } from "../tipos";
import { Acum, aproxDe, armarPruebas, fechaDe, plazoLimite } from "./comun";

export function analizarConsumidor(a: Acum, r: Respuestas, hoy: string): string {
  const sit = String(r.situacion);
  const fecha = fechaDe(r, "fecha_hecho");
  const ap = aproxDe(r, "fecha_hecho");
  const reclamo = String(r.reclamo ?? "");
  let nombre = "Consumo";

  if (sit === "defectuoso") {
    nombre = "Producto defectuoso";
    a.resumen.push("Si el producto falla dentro de la garantía legal, puedes elegir entre reparación gratuita, cambio o devolución del dinero.");
    a.f("Si el producto tiene fallas dentro de la garantía legal, puedes elegir entre reparación gratuita, cambio o devolución del dinero. La garantía legal suele ser de 6 meses para productos nuevos.", "l19496", "arts. 20 y 21");
    if (r.estado_producto === "usado") a.c("Para productos usados, la garantía legal suele ser más corta (por ejemplo, 3 meses): verifica en tu boleta.", "l19496", "art. 21");
    a.c("Si el defecto se debe a mal uso, la garantía puede no aplicar.", "l19496", "art. 21");
    if (fecha) {
      const meses = r.estado_producto === "usado" ? 3 : 6;
      plazoLimite(a, hoy, { id: "garantia", titulo: "Garantía legal", desde: fecha, aprox: ap, meses, base: `${meses} meses desde la compra (Ley 19.496, art. 21). Los plazos pueden variar según el producto y la garantía del fabricante.` });
    }
  }
  if (sit === "servicio") {
    nombre = "Servicio incumplido";
    a.resumen.push("El proveedor debe cumplir lo ofrecido y pactado; si no, puedes exigir cumplimiento, rebaja o devolución.");
    a.f("El proveedor debe respetar los términos y condiciones ofrecidos y convenidos. Si no cumple, puedes exigir el cumplimiento, una rebaja o la devolución, según el caso.", "l19496", "arts. 12 y 20");
    a.c("Conviene poder mostrar qué se ofreció y qué no se cumplió: contrato, publicidad, correos o capturas.");
  }
  if (sit === "arrepentimiento") {
    nombre = "Arrepentimiento de compra";
    a.resumen.push("En compras a distancia hay un plazo breve de retracto: 10 días desde que recibes el producto.");
    a.f("En compras por internet, teléfono u otras a distancia, puedes retractarte dentro de 10 días desde la recepción del producto o la contratación del servicio.", "l19496", "art. 3 bis, letra b");
    a.c("Hay excepciones: productos hechos a medida, perecibles, servicios ya prestados, entre otros. Revisa si el tuyo entra.", "l19496", "art. 3 bis");
    a.c("En compras en tienda física no hay retracto legal, salvo que la tienda tenga una política voluntaria de cambio.");
    if (fecha) {
      const p = plazoLimite(a, hoy, { id: "retracto", titulo: "Retracto", desde: fecha, aprox: ap, dias: 10, base: "10 días desde la recepción del producto o la contratación del servicio (Ley 19.496, art. 3 bis)." });
      if (p.tono === "vencido") a.c("El plazo de retracto de 10 días ya habría pasado. Aun así, algunas tiendas ofrecen plazos mayores: consulta, y revisa si el producto tiene defectos.", "l19496", "art. 3 bis");
      else a.a("Envía hoy la carta de retracto por escrito y guarda el comprobante.", "Hoy");
    }
    a.doc("retracto");
  }
  if (sit === "cobro") {
    nombre = "Cobro que no corresponde";
    a.resumen.push("Un cobro que no corresponde o no está pactado se puede reclamar; si no reconoces un cargo, avisa de inmediato.");
    a.f("Un cobro que no corresponde, que no estaba pactado o que es mayor al informado puede reclamarse. El proveedor debe respetar el precio y las condiciones convenidas.", "l19496", "art. 12");
    a.al("Si es un cargo en tu tarjeta que no reconoces, avisa a tu banco de inmediato: la ley limita tu responsabilidad cuando avisas a tiempo.");
    a.norma("l20009");
    a.a("Pide por escrito el detalle del cobro y reclama al proveedor o al banco, con número de reclamo.", "Hoy");
    a.via("cmf");
  }
  if (sit === "no_llego") {
    nombre = "Producto o servicio no entregado";
    a.resumen.push("Si pagaste y no recibiste, puedes exigir la entrega o la devolución del dinero.");
    a.f("Si pagaste y no recibiste lo comprado, puedes exigir el cumplimiento o la devolución del dinero.", "l19496", "arts. 12 y 20");
    a.al("Si sospechas una estafa, avisa a tu banco para reclamar el cargo y denuncia en Carabineros, PDI o Fiscalía.");
    a.norma("l20009");
    a.a("Reúne comprobante de pago, capturas de la publicidad y mensajes con el vendedor.", "Hoy");
    a.via("cmf", "fiscalia");
  }
  if (sit === "publicidad") {
    nombre = "Oferta o publicidad engañosa";
    a.resumen.push("La publicidad forma parte de lo que el proveedor debe cumplir.");
    a.f("Lo ofrecido en la publicidad forma parte de lo que el proveedor debe cumplir, y la publicidad engañosa es una infracción.", "l19496", "arts. 12 y 28");
    a.c("Necesitarás mostrar la publicidad original: captura de pantalla con fecha, folleto o grabación.");
    a.a("Guarda de inmediato capturas o fotos de la publicidad antes de que cambie o desaparezca.", "Hoy");
  }

  /* Plazo general de reclamo */
  if (fecha && sit !== "arrepentimiento") {
    const p = plazoLimite(a, hoy, { id: "infraccion", titulo: "Demandar por infracción a la Ley del Consumidor", desde: fecha, aprox: ap, meses: 6, base: "6 meses desde la infracción (Ley 19.496, art. 26)." });
    if (p.tono === "vencido") a.c("El plazo general de 6 meses para demandar por infracción a la Ley del Consumidor puede haber vencido: consulta si aún hay opciones (por ejemplo, el reclamo ante el SERNAC o vías civiles).", "l19496", "art. 26");
  }
  if (fecha === null && sit !== "arrepentimiento") a.al("Sin la fecha de compra no podemos calcular tus plazos. Revisa tu boleta o tu correo de confirmación.");

  /* Reclamo previo */
  if (reclamo === "no") {
    a.a("Reclama por escrito al proveedor, pidiendo una solución concreta, y guarda el comprobante.", "Hoy");
    a.a("Si no responden en unos días, presenta el reclamo en el SERNAC.", "Después de reclamar");
    a.doc("reclamo_proveedor");
  } else if (reclamo) {
    if (r.sernac !== true) a.a("Presenta tu reclamo en el SERNAC con el número de reclamo y las pruebas que tengas.", "Esta semana");
    a.a("Si el reclamo no resulta, puedes demandar en el Juzgado de Policía Local de tu domicilio o de donde ocurrió el hecho, dentro del plazo.", "Antes de que venza el plazo");
    a.doc("reclamo_proveedor");
    if (reclamo === "ofrecen") a.al("Si te ofrecen una solución parcial, revisa si la aceptas por escrito y si cierra todo el reclamo: aceptar puede ponerle fin.");
  }
  if (reclamo === "rechazado") a.c("Que el proveedor rechace tu reclamo no pone fin a tus opciones: puedes insistir ante el SERNAC o un tribunal.");

  armarPruebas(a, r, [
    { id: "boleta", texto: "Boleta, factura o comprobante de pago", clave: true },
    { id: "contrato", texto: "Contrato o condiciones del servicio", clave: sit === "servicio" },
    { id: "publicidad", texto: "Captura o foto de la publicidad", clave: sit === "publicidad" },
    { id: "mensajes", texto: "Mensajes o correos con el proveedor", clave: true },
    { id: "fotos", texto: "Fotos o videos del problema", clave: sit === "defectuoso" },
    { id: "n_reclamo", texto: "Número de reclamo" },
  ]);

  a.via("sernac", "jpl", "abogado");

  if (reclamo === "no" || sit === "defectuoso") {
    a.escenarios.push({
      id: "ruta", titulo: "Reclamo directo, SERNAC o Juzgado de Policía Local",
      intro: "Suelen usarse en ese orden, pero cada uno sirve para algo distinto.",
      opciones: [
        { nombre: "Reclamo directo a la empresa", encaja: "Siempre como primer paso.", pros: ["Gratis y rápido", "Deja prueba escrita"], contras: ["La empresa puede no responder"] },
        { nombre: "Reclamo en el SERNAC", encaja: "Si la empresa no responde o rechaza.", pros: ["Gratis y sin abogado", "El SERNAC lo envía a la empresa para buscar una solución"], contras: ["Es voluntario para la empresa: no obliga a pagar"] },
        { nombre: "Demanda en el Juzgado de Policía Local", encaja: "Si no hay solución y estás dentro de 6 meses.", pros: ["Un juez puede ordenar indemnizaciones y multas", "Puede presentarse sin abogado en muchos casos"], contras: ["Toma tiempo", "Debes cuidar el plazo y las pruebas"] },
      ],
    });
  }
  return nombre;
}
