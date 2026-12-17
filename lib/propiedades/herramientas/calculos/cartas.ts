import { fechaLarga, pesos } from "../formato";
import type { Bloque, Carta, Contexto, DocumentoPdf, Entrada, Faltan, Salida } from "../tipos";
import { citar } from "../datos";
import { num, txt } from "./comunes";

export type TipoCarta = "reajuste" | "cobro" | "termino" | "restitucion" | "reconvencion";

export type DatosCarta = {
  tipo: TipoCarta;
  remitente: string;
  destinatario: string;
  direccion: string;
  ciudad: string;
  fecha: string;
  monto?: number | null;
  montoNuevo?: number | null;
  periodos?: string;
  desde?: string;
  limite?: string;
  fundamento?: string;
  numeroReconvencion?: 1 | 2;
};

const TITULOS: Record<TipoCarta, string> = {
  reajuste: "Aviso de reajuste de renta",
  cobro: "Carta de cobro de renta",
  reconvencion: "Reconvención por mora en el pago de la renta",
  termino: "Aviso de término de contrato de arriendo",
  restitucion: "Requerimiento de restitución del inmueble",
};
export const CITAS_CARTA: Record<TipoCarta, string[]> = {
  reajuste: ["cc-1545", "cc-1944"],
  cobro: ["cc-1942", "cc-1944"],
  reconvencion: ["cc-1977", "cc-1944"],
  termino: ["cc-1976"],
  restitucion: ["cc-1947", "cc-1948", "cc-1949"],
};

export function construirCarta(d: DatosCarta): { titulo: string; parrafos: string[]; citas: string[] } {
  const enc = `${d.ciudad ? `${d.ciudad}, ` : ""}${fechaLarga(d.fecha)}`;
  const para = `Señor(a) ${d.destinatario || "[destinatario]"}:`;
  const inmueble = d.direccion || "[dirección del inmueble]";
  const p: string[] = [enc, para];
  switch (d.tipo) {
    case "reajuste":
      p.push(`Por medio de la presente le comunico que, conforme a lo pactado en el contrato de arrendamiento del inmueble ubicado en ${inmueble}${d.fundamento ? ` (${d.fundamento})` : ""}, la renta mensual se reajusta${d.monto ? ` desde ${pesos(d.monto)}` : ""}${d.montoNuevo ? ` a ${pesos(d.montoNuevo)}` : ""}${d.desde ? `, a contar del ${fechaLarga(d.desde)}` : ""}.`);
      p.push("El contrato es una ley para las partes (Código Civil, art. 1545); por eso el reajuste se aplica en los términos y con la periodicidad que allí se establecieron. Ante cualquier duda sobre el cálculo, quedo disponible para entregar el detalle.");
      break;
    case "cobro":
      p.push(`Le recuerdo que a la fecha se encuentra impaga la renta de arrendamiento del inmueble ubicado en ${inmueble}${d.periodos ? `, correspondiente a ${d.periodos}` : ""}${d.monto ? `, por un total de ${pesos(d.monto)}` : ""}.`);
      p.push(`Solicito regularizar el pago${d.limite ? ` a más tardar el ${fechaLarga(d.limite)}` : " a la brevedad"}. El pago de la renta es la obligación principal del arrendatario y debe hacerse en los períodos pactados (Código Civil, arts. 1942 y 1944).`);
      p.push("De no regularizarse, me veré en la necesidad de ejercer las acciones que la ley otorga.");
      break;
    case "reconvencion":
      p.push(`Por medio de la presente efectúo la ${d.numeroReconvencion === 2 ? "segunda" : "primera"} reconvención por el no pago de la renta de arrendamiento del inmueble ubicado en ${inmueble}${d.periodos ? `, de ${d.periodos}` : ""}${d.monto ? `, por ${pesos(d.monto)}` : ""}.`);
      p.push("El artículo 1977 del Código Civil permite al arrendador, ante la mora de un período entero de renta y después de dos reconvenciones separadas por al menos cuatro días, hacer cesar el arriendo si no se presta seguridad competente de que el pago se hará dentro de un plazo razonable, que no baja de treinta días.");
      p.push(`Le solicito pagar${d.limite ? ` a más tardar el ${fechaLarga(d.limite)}` : " de inmediato"} o ofrecer la seguridad señalada.`);
      break;
    case "termino":
      p.push(`Por medio de la presente le comunico mi decisión de poner término al contrato de arrendamiento del inmueble ubicado en ${inmueble}${d.limite ? `, el que concluirá el ${fechaLarga(d.limite)}` : ""}.`);
      p.push("El desahucio debe darse con la anticipación de un período entero de los designados para el pago de la renta (Código Civil, art. 1976), sin perjuicio de los plazos que fije el contrato o la Ley 18.101.");
      p.push("Coordinemos la fecha de entrega, el acta de restitución y la devolución de la garantía.");
      break;
    case "restitucion":
      p.push(`Por medio de la presente le requiero restituir el inmueble ubicado en ${inmueble}${d.limite ? ` a más tardar el ${fechaLarga(d.limite)}` : ""}.`);
      p.push("La restitución consiste en desocupar enteramente el inmueble, ponerlo a disposición del arrendador y entregar las llaves (Código Civil, art. 1948), en el estado en que fue entregado, considerando el desgaste del uso legítimo (art. 1947). Este requerimiento constituye el que exige el artículo 1949 para constituir en mora de restituir.");
      break;
  }
  p.push(`Atentamente,\n${d.remitente || "[remitente]"}`);
  return { titulo: TITULOS[d.tipo], parrafos: p, citas: CITAS_CARTA[d.tipo] };
}

export function cartaComoDocumento(c: { titulo: string; parrafos: string[]; citas: string[] }, archivo: string): DocumentoPdf {
  const bloques: Bloque[] = c.parrafos.map((t) => ({ t: "p", texto: t }));
  bloques.push({ t: "firmas", etiquetas: [""] });
  bloques.push({ t: "aviso", texto: `Borrador de orientación general, no asesoría jurídica. Respaldo: ${c.citas.map((id) => citar(id).texto).join("; ")}.` });
  return { titulo: c.titulo, archivo, bloques };
}

export function calcularCartas(e: Entrada, ctx: Contexto): Salida | Faltan {
  const tipo = txt(e, "tipo") as TipoCarta;
  if (!tipo || !(tipo in TITULOS)) return { faltan: ["tipo"] };
  if (!txt(e, "remitente") || !txt(e, "destinatario") || !txt(e, "direccion")) {
    return { faltan: [!txt(e, "remitente") ? "remitente" : "", !txt(e, "destinatario") ? "destinatario" : "", !txt(e, "direccion") ? "direccion" : ""].filter(Boolean) };
  }
  const datos: DatosCarta = {
    tipo,
    remitente: txt(e, "remitente"), destinatario: txt(e, "destinatario"), direccion: txt(e, "direccion"), ciudad: txt(e, "ciudad"),
    fecha: txt(e, "fecha") || ctx.hoy,
    monto: num(e, "monto"), montoNuevo: num(e, "montoNuevo"), periodos: txt(e, "periodos"), desde: txt(e, "desde"), limite: txt(e, "limite"), fundamento: txt(e, "fundamento"),
    numeroReconvencion: 1,
  };
  const c = construirCarta(datos);
  const texto = c.parrafos.join("\n\n");
  return {
    principal: { etiqueta: "Carta lista", valor: c.titulo, nota: "Revísala, cópiala o descárgala en PDF" },
    avisos: [{ nivel: "info", texto: "Envíala de modo que puedas probar la fecha de recepción (carta certificada, notarial o correo con acuse)." }],
    cartas: [{ titulo: c.titulo, texto }],
    citas: c.citas,
    documento: cartaComoDocumento(c, `carta-${tipo}`),
    resumen: [`Carta preparada: ${c.titulo}.`],
  };
}
