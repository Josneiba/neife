import { pesos, numero } from "../formato";
import { valor } from "../datos";
import type { Aviso, Contexto, Entrada, Faltan, Salida } from "../tipos";
import { filas, num, txt } from "./comunes";

export function repartoComision(base: number, partes: { nombre: string; pct: number }[]) {
  const iva = valor("iva");
  return partes.map((p) => {
    const neto = (base * p.pct) / 100;
    return { nombre: p.nombre, pct: p.pct, neto, iva: neto * iva, total: neto * (1 + iva) };
  });
}

export function calcularComisionCompartida(e: Entrada, _ctx: Contexto): Salida | Faltan {
  const monto = num(e, "monto");
  const pct = num(e, "comision");
  const partes = filas(e, "partes")
    .map((f, i) => ({ nombre: txt(f as Entrada, "nombre") || `Corredor ${i + 1}`, pct: num(f as Entrada, "pct") ?? 0 }))
    .filter((p) => p.pct > 0);
  if (!monto || pct === null || partes.length < 2) return { faltan: [!monto ? "monto" : "", pct === null ? "comision" : "", partes.length < 2 ? "partes" : ""].filter(Boolean) };
  const suma = partes.reduce((a, p) => a + p.pct, 0);
  const base = (monto * pct) / 100;
  const reparto = repartoComision(base, partes);
  const avisos: Aviso[] = [];
  if (Math.abs(suma - 100) > 0.001) avisos.push({ nivel: "alerta", texto: `Los porcentajes suman ${numero(suma, 1)} %: deben sumar 100 %.` });
  avisos.push({ nivel: "info", texto: "Cada corredor emite su propia boleta o factura por su parte más IVA. Confirma con tu contador cómo corresponde documentarlo." });
  const detalle = txt(e, "operacion") || "la operación indicada";
  return {
    principal: { etiqueta: "Comisión total sin IVA", valor: pesos(base), nota: `Con IVA: ${pesos(base * (1 + valor("iva")))}`, tono: Math.abs(suma - 100) > 0.001 ? "alerta" : undefined },
    filas: reparto.map((r) => ({ etiqueta: `${r.nombre} (${numero(r.pct, 1)} %)`, valor: pesos(r.total), nota: `Neto ${pesos(r.neto)} + IVA ${pesos(r.iva)}`, destacado: true })),
    avisos,
    como: ["Comisión = monto de la operación × porcentaje.", "Cada parte recibe su porcentaje de esa comisión, y a eso se suma el IVA."],
    parametros: ["iva"],
    documento: {
      titulo: "Acuerdo de comisión compartida",
      subtitulo: detalle,
      archivo: "acuerdo-comision-compartida",
      bloques: [
        { t: "p", texto: `Las partes firmantes acuerdan repartir la comisión de corretaje que se genere por ${detalle}, calculada sobre ${pesos(monto)} al ${numero(pct, 2)} %, esto es ${pesos(base)} más IVA.` },
        { t: "tabla", filas: reparto.map((r) => [`${r.nombre} (${numero(r.pct, 1)} %)`, `${pesos(r.neto)} + IVA ${pesos(r.iva)} = ${pesos(r.total)}`] as [string, string]) },
        { t: "h", texto: "Condiciones" },
        { t: "lista", items: [
          "El pago a cada parte se hace dentro de los 10 días siguientes a que se perciba la comisión (plazo editable por las partes).",
          "Cada parte emite su propio documento tributario por la porción que le corresponde.",
          "Si la operación no se concreta, ninguna parte tiene derecho a cobro, salvo lo que se pacte por escrito.",
          "Las diferencias se intentarán resolver de buena fe antes de acudir a un tribunal.",
        ] },
        { t: "firmas", etiquetas: reparto.map((r) => r.nombre) },
        { t: "aviso", texto: "Borrador de orientación general, no asesoría jurídica. Revísalo con un abogado antes de firmar." },
      ],
    },
    resumen: [`Comisión compartida: total ${pesos(base)} + IVA entre ${reparto.length} partes.`],
  };
}
