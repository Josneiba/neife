import { numero, pesos } from "../formato";
import { valor } from "../datos";
import type { Bloque, Contexto, Entrada, Faltan, Salida } from "../tipos";
import { bool, num, txt } from "./comunes";

/** Generador de cláusulas de un contrato de corretaje (P19), cada una con su explicación y lo que suele generar reclamos. */
export function calcularClausulasCorretaje(e: Entrada, _ctx: Contexto): Salida | Faltan {
  const corredor = txt(e, "corredor");
  const propietario = txt(e, "propietario");
  const pct = num(e, "comision");
  if (!corredor || !propietario || pct === null) return { faltan: [!corredor ? "corredor" : "", !propietario ? "propietario" : "", pct === null ? "comision" : ""].filter(Boolean) };
  const operacion = txt(e, "operacion") === "arriendo" ? "arriendo" : "venta";
  const plazo = Math.round(num(e, "plazo") ?? 90);
  const exclusiva = bool(e, "exclusividad", false);
  const directa = bool(e, "ventaDirecta", false);
  const renovacion = bool(e, "renovacionAutomatica", false);
  const gastos = bool(e, "gastosPublicidad", false);
  const iva = Math.round(valor("iva") * 100);
  const cl: { t: string; x: string; s: string; r: string }[] = [
    { t: "Objeto", x: `${propietario} encarga a ${corredor} gestionar la ${operacion} del inmueble ubicado en ${txt(e, "direccion") || "[dirección]"}${txt(e, "precio") ? `, con un precio de publicación de ${pesos(num(e, "precio") ?? 0)}` : ""}.`, s: "Qué se encarga y por qué precio.", r: "Promesas ambiguas: no prometas precios ni plazos de venta." },
    { t: "Comisión", x: `La comisión es de ${numero(pct, 2)} % ${operacion === "venta" ? "del precio de venta efectivo" : "de un mes de renta"}, más IVA (${iva} %), y se devenga solo si la operación se concreta por gestión del corredor durante la vigencia del contrato.`, s: "Cuánto cobra el corredor, sobre qué base y cuándo nace el derecho al cobro.", r: "Cobros cuestionados: define la base de cálculo y el momento exacto del pago." },
    { t: "Plazo", x: `El encargo dura ${plazo} días${renovacion ? " y se renueva automáticamente por períodos iguales salvo aviso escrito con 15 días de anticipación" : ", sin renovación automática: cualquier extensión requiere acuerdo escrito"}.`, s: "Cuánto dura el encargo y si se renueva solo.", r: "Plazos poco claros y renovaciones que el propietario no recuerda." },
    { t: "Exclusividad", x: exclusiva ? `El corredor tendrá exclusividad durante el plazo: el propietario no encargará la gestión a otro corredor.${directa ? " Si el propietario vende directamente a un comprador presentado por el corredor, se debe la comisión." : " Si el propietario concreta la operación por su cuenta con alguien no presentado por el corredor, no se debe comisión."}` : "El encargo es sin exclusividad: el propietario puede trabajar con otros corredores. La comisión se debe solo al corredor que concrete la operación.", s: "Si el propietario puede o no usar a otros corredores.", r: "Es la fuente típica de disputas: pacta qué pasa si el propietario vende por su cuenta." },
    { t: "Gastos de publicidad", x: gastos ? "Los gastos de publicidad serán de cargo del propietario, previa cotización aprobada por escrito." : "Los gastos de publicidad serán de cargo del corredor.", s: "Quién paga fotos, avisos y portales.", r: "Cobros sorpresa: exige cotización previa y aprobación escrita." },
    { t: "Obligaciones del corredor", x: "El corredor informará por escrito el avance de la gestión, las ofertas recibidas y las visitas realizadas, y no recibirá dineros en nombre del propietario sin autorización escrita.", s: "Qué debe hacer el corredor y qué no.", r: "Reclamos por falta de información y manejo de dineros." },
    { t: "Reserva y arras", x: "Las sumas entregadas como reserva se mantendrán en depósito del corredor o de un tercero indicado por escrito y se restituirán si la operación no se concreta por causa no imputable al interesado.", s: "Qué pasa con la plata de reserva.", r: "Garantías no devueltas: precisa dónde se deposita y cuándo se devuelve." },
    { t: "Datos personales", x: "El corredor tratará los datos personales de interesados y propietarios solo para esta gestión, los resguardará y los eliminará cuando ya no sean necesarios.", s: "Cuidado de documentos y cédulas de terceros.", r: "Custodia de antecedentes sensibles: revisa también la herramienta de validación de postulantes." },
    { t: "Término anticipado", x: "Cualquiera de las partes podrá terminar el encargo con aviso escrito de 10 días, sin perjuicio de la comisión por operaciones ya concretadas o con oferta aceptada antes del aviso.", s: "Cómo se sale del contrato.", r: "Multas desproporcionadas y salidas sin salida: pacta un camino claro." },
  ];
  const bloques: Bloque[] = [{ t: "aviso", texto: "BORRADOR de cláusulas. Revísalas con un abogado antes de usarlas: son orientación general, no asesoría jurídica." }];
  cl.forEach((c, i) => {
    bloques.push({ t: "h", texto: `${i + 1}. ${c.t}` }, { t: "p", texto: c.x }, { t: "nota", texto: `En simple: ${c.s}` }, { t: "nota", texto: `Lo que suele generar reclamos: ${c.r}` });
  });
  bloques.push({ t: "firmas", etiquetas: [propietario, corredor] });
  return {
    principal: { etiqueta: "Cláusulas listas", valor: String(cl.length), nota: "Cada una con su explicación y el riesgo de reclamo" },
    filas: cl.map((c) => ({ etiqueta: c.t, valor: c.s })),
    avisos: [{ nivel: "atencion", texto: "Los reclamos habituales contra corredores son contratos mal redactados, promesas ambiguas, garantías no devueltas y cobros cuestionados. Cada cláusula marca el riesgo asociado." }],
    parametros: ["iva", "comision_venta_pct", "comision_arriendo_meses"],
    documento: { titulo: "Contrato de corretaje (cláusulas)", subtitulo: txt(e, "direccion"), archivo: "contrato-de-corretaje", bloques },
    resumen: ["Contrato de corretaje: cláusulas generadas."],
  };
}
