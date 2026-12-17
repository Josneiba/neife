import { fechaLarga, numero, pesos } from "../formato";
import { valor } from "../datos";
import type { Aviso, Contexto, Entrada, Faltan, Salida } from "../tipos";
import { num, txt } from "./comunes";
import { sumarDias } from "../../../crm/fechas";

export function devolucionGarantia(p: { garantia: number; ipcAcumuladoPct: number; rentaImpaga: number; cuentasImpagas: number; danos: number }) {
  const reajuste = (p.garantia * p.ipcAcumuladoPct) / 100;
  const garantiaActualizada = p.garantia + reajuste;
  const descuentos = p.rentaImpaga + p.cuentasImpagas + p.danos;
  return { reajuste, garantiaActualizada, descuentos, devolver: garantiaActualizada - descuentos };
}

export function calcularDevolucion(e: Entrada, ctx: Contexto): Salida | Faltan {
  const garantia = num(e, "garantia");
  if (!garantia || garantia <= 0) return { faltan: ["garantia"] };
  const r = devolucionGarantia({
    garantia,
    ipcAcumuladoPct: num(e, "ipc") ?? 0,
    rentaImpaga: num(e, "rentaImpaga") ?? 0,
    cuentasImpagas: num(e, "cuentas") ?? 0,
    danos: num(e, "danos") ?? 0,
  });
  const llaves = txt(e, "llaves");
  const dias = num(e, "plazoDias");
  const limite = llaves && dias ? sumarDias(llaves, Math.round(dias)) : null;
  const saldoContra = r.devolver < 0;
  const avisos: Aviso[] = [
    { nivel: "info", texto: "Solo puede descontarse lo que el dueño pueda justificar: deudas de renta o cuentas, y daños que excedan el desgaste normal del uso. Pide comprobantes y cotizaciones." },
    { nivel: "atencion", texto: "No se encontró un plazo legal general para devolver la garantía: vale el que fija tu contrato. Si el contrato no dice, fija uno razonable por escrito." },
  ];
  if (saldoContra) avisos.push({ nivel: "alerta", texto: "Los descuentos superan la garantía: el dueño podría reclamar la diferencia. Revisa cada monto." });
  const arrendatario = txt(e, "arrendatario") || "[Tu nombre]";
  const arrendador = txt(e, "arrendador") || "[Nombre del arrendador]";
  const direccion = txt(e, "direccion") || "[Dirección de la propiedad]";
  return {
    principal: { etiqueta: saldoContra ? "Saldo que podrían cobrarte" : "Corresponde que te devuelvan", valor: pesos(Math.abs(r.devolver)), tono: saldoContra ? "alerta" : "ok", nota: limite ? `Plazo del contrato vence el ${fechaLarga(limite)}` : undefined },
    filas: [
      { etiqueta: "Garantía entregada", valor: pesos(garantia) },
      ...(r.reajuste ? [{ etiqueta: `Reajuste pactado (${numero(num(e, "ipc") ?? 0, 1)} %)`, valor: `+ ${pesos(r.reajuste)}` }] : []),
      { etiqueta: "Renta impaga", valor: `− ${pesos(num(e, "rentaImpaga") ?? 0)}` },
      { etiqueta: "Cuentas y gastos comunes impagos", valor: `− ${pesos(num(e, "cuentas") ?? 0)}` },
      { etiqueta: "Daños más allá del desgaste normal", valor: `− ${pesos(num(e, "danos") ?? 0)}` },
      { etiqueta: saldoContra ? "Saldo en tu contra" : "A devolver", valor: pesos(Math.abs(r.devolver)), destacado: true },
    ],
    avisos,
    como: [
      "Garantía actualizada = garantía + reajuste, solo si el contrato lo pactó.",
      "Se restan solo deudas y daños que el dueño pueda acreditar.",
      "El Código Civil exige restituir la propiedad como se recibió, considerando el deterioro del uso legítimo (art. 1947).",
    ],
    citas: ["cc-1947", "cc-1948", "cc-1698", "l18101-8"],
    documento: {
      titulo: "Solicitud de devolución de garantía",
      subtitulo: direccion,
      archivo: "carta-devolucion-garantia",
      bloques: [
        { t: "p", texto: `${arrendador}:` },
        { t: "p", texto: `Yo, ${arrendatario}, arrendatario de la propiedad ubicada en ${direccion}, restituí el inmueble${llaves ? ` el ${fechaLarga(llaves)}` : ""}, desocupado y con entrega de llaves, conforme al artículo 1948 del Código Civil.` },
        { t: "p", texto: `Solicito la devolución de la garantía entregada, por ${pesos(garantia)}${r.reajuste ? `, reajustada a ${pesos(r.garantiaActualizada)} según lo pactado` : ""}.` },
        { t: "tabla", filas: [["Garantía actualizada", pesos(r.garantiaActualizada)], ["Renta impaga", pesos(num(e, "rentaImpaga") ?? 0)], ["Cuentas impagas", pesos(num(e, "cuentas") ?? 0)], ["Daños acreditados", pesos(num(e, "danos") ?? 0)], [saldoContra ? "Saldo" : "Monto a devolver", pesos(Math.abs(r.devolver))]] },
        { t: "p", texto: "El artículo 1947 del Código Civil obliga a restituir la cosa en el estado en que fue entregada, considerando el deterioro por el uso y goce legítimos. Si se pretende descontar algún monto, solicito el detalle y los comprobantes que lo respalden." },
        { t: "p", texto: `Pido que el pago se realice${limite ? ` a más tardar el ${fechaLarga(limite)}` : " dentro de un plazo razonable"}, por transferencia a la cuenta que indicaré. De no haber respuesta, evaluaré acudir al tribunal competente conforme a las reglas de los juicios de arrendamiento.` },
        { t: "firmas", etiquetas: [arrendatario] },
        { t: "aviso", texto: "Borrador de orientación general, no asesoría jurídica. Citas: Código Civil arts. 1947 y 1948; Ley 18.101 art. 8 (pendiente de la biblioteca)." },
      ],
    },
    resumen: [`Garantía: corresponde ${saldoContra ? "pagar" : "recibir"} ${pesos(Math.abs(r.devolver))}.`],
  };
}

/** Primer mes en que un sustituto de la garantía cuesta menos que dejarla inmovilizada. */
export function mesDeCruce(p: { garantia: number; rentabilidadAnualPct: number; costoUnico: number; costoMensual: number; limite?: number }): number | null {
  const rm = Math.pow(1 + p.rentabilidadAnualPct / 100, 1 / 12) - 1;
  const lim = p.limite ?? 120;
  for (let n = 1; n <= lim; n++) {
    const costoGarantia = p.garantia * (Math.pow(1 + rm, n) - 1);
    const costoSustituto = p.costoUnico + p.costoMensual * n;
    if (costoSustituto < costoGarantia) return n;
  }
  return null;
}

export function calcularGarantiaOSin(e: Entrada, _ctx: Contexto): Salida | Faltan {
  const renta = num(e, "renta");
  const rent = num(e, "rentabilidad");
  if (!renta || rent === null) return { faltan: [!renta ? "renta" : "", rent === null ? "rentabilidad" : ""].filter(Boolean) };
  const meses = num(e, "meses") ?? valor("garantia_habitual_meses");
  const unico = num(e, "costoUnico") ?? 0;
  const mensual = num(e, "costoMensual") ?? 0;
  const plazo = Math.round(num(e, "plazo") ?? 12);
  const garantia = renta * meses;
  const cruce = mesDeCruce({ garantia, rentabilidadAnualPct: rent, costoUnico: unico, costoMensual: mensual });
  const rm = Math.pow(1 + rent / 100, 1 / 12) - 1;
  const costoGarantiaPlazo = garantia * (Math.pow(1 + rm, plazo) - 1);
  const costoSustitutoPlazo = unico + mensual * plazo;
  const conviene = cruce !== null && cruce <= plazo;
  return {
    principal: cruce === null
      ? { etiqueta: "Dejar la garantía conviene", valor: "en todo el plazo", nota: "El sustituto nunca sale más barato que lo que rendiría tu dinero (hasta 10 años)." }
      : { etiqueta: "Sin garantía conviene desde el mes", valor: String(cruce), nota: conviene ? `Dentro de tu plazo de ${plazo} meses` : `Pero tu plazo es de ${plazo} meses: antes de eso conviene dejar la garantía` },
    filas: [
      { etiqueta: `Garantía (${numero(meses, 1)} mes${meses === 1 ? "" : "es"} de renta)`, valor: pesos(garantia) },
      { etiqueta: `Lo que dejas de ganar en ${plazo} meses`, valor: pesos(costoGarantiaPlazo), nota: "Rendimiento perdido de tu dinero inmovilizado" },
      { etiqueta: `Costo del sustituto en ${plazo} meses`, valor: pesos(costoSustitutoPlazo) },
      { etiqueta: "Diferencia a favor de…", valor: costoSustitutoPlazo < costoGarantiaPlazo ? "Sin garantía" : "Dejar la garantía", destacado: true },
    ],
    avisos: [
      { nivel: "info", texto: "No cuenta el riesgo de que no te devuelvan la garantía ni que el arrendador acepte el sustituto: esos factores pueden cambiar la decisión." },
      { nivel: "atencion", texto: "La rentabilidad y el costo del seguro o fianza los pones tú, con una cotización real." },
    ],
    como: [
      "Costo de dejar la garantía en el mes n = garantía × ((1 + rentabilidad mensual)^n − 1): lo que ese dinero habría rendido.",
      "Costo del sustituto en el mes n = costo único + costo mensual × n.",
      "Se busca el primer mes en que el sustituto cuesta menos.",
    ],
    parametros: ["garantia_habitual_meses"],
    resumen: [cruce === null ? "Garantía: conviene dejarla." : `Garantía: sin garantía conviene desde el mes ${cruce}.`],
  };
}
