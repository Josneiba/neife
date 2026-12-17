import { pesos } from "../formato";
import { valor } from "../datos";
import type { Aviso, Contexto, Entrada, Faltan, Salida } from "../tipos";
import { num, txt } from "./comunes";


export type NetoVenta = {
  comision: number;
  iva: number;
  comisionTotal: number;
  gastos: number;
  gastosEstimados: boolean;
  mayorValor: number | null;
  exento: number;
  excedente: number | null;
  impuesto: number;
  netoCon: number;
  netoSin: number;
  precioSinCorredor: number;
};

export function netoVenta(p: {
  precio: number; hipoteca: number; comisionPct: number; gastos: number | null; costo: number | null; mejoras: number; exencionUsadaUf: number; uf: number;
}): NetoVenta {
  const comision = (p.precio * p.comisionPct) / 100;
  const iva = comision * valor("iva");
  const comisionTotal = comision + iva;
  const estimados = p.gastos === null;
  const gastos = p.gastos ?? ((valor("notaria_uf_min") + valor("notaria_uf_max")) / 2) * p.uf;
  const mayorValor = p.costo === null ? null : Math.max(0, p.precio - p.costo - p.mejoras);
  const exento = Math.max(0, valor("exencion_mayor_valor_uf") - p.exencionUsadaUf) * p.uf;
  const excedente = mayorValor === null ? null : Math.max(0, mayorValor - exento);
  const impuesto = (excedente ?? 0) * valor("impuesto_unico_mayor_valor");
  const base = p.precio - p.hipoteca - gastos - impuesto;
  return {
    comision, iva, comisionTotal, gastos, gastosEstimados: estimados, mayorValor, exento, excedente, impuesto,
    netoCon: base - comisionTotal,
    netoSin: base,
    precioSinCorredor: p.precio - comisionTotal,
  };
}

export function calcularNetoVenta(e: Entrada, ctx: Contexto): Salida | Faltan {
  const precio = num(e, "precio");
  if (!precio || precio <= 0) return { faltan: ["precio"] };
  const r = netoVenta({
    precio,
    hipoteca: num(e, "hipoteca") ?? 0,
    comisionPct: num(e, "comision") ?? valor("comision_venta_pct") * 100,
    gastos: num(e, "gastos"),
    costo: num(e, "costo"),
    mejoras: num(e, "mejoras") ?? 0,
    exencionUsadaUf: num(e, "exencionUsada") ?? 0,
    uf: ctx.uf,
  });
  const avisos: Aviso[] = [{ nivel: "atencion", texto: "El impuesto es una referencia: depende de tu situación tributaria (costo reajustado, mejoras acreditadas, ventas anteriores). Confírmalo con un contador o con el SII." }];
  if (r.gastosEstimados) avisos.push({ nivel: "info", texto: "Gastos de escritura estimados con el punto medio del rango de notaría; reemplázalos por tu cotización." });
  if (r.mayorValor === null) avisos.push({ nivel: "info", texto: "Sin el costo de compra no se puede estimar el impuesto al mayor valor: aquí va en cero. Ingrésalo para verlo." });
  return {
    principal: { etiqueta: "Te quedan, con corredor", valor: pesos(r.netoCon), nota: `Sin corredor: ${pesos(r.netoSin)}` },
    filas: [
      { etiqueta: "Precio de venta", valor: pesos(precio) },
      { etiqueta: "Hipoteca por pagar", valor: `− ${pesos(num(e, "hipoteca") ?? 0)}` },
      { etiqueta: "Comisión de corretaje + IVA", valor: `− ${pesos(r.comisionTotal)}`, nota: `${pesos(r.comision)} más IVA ${pesos(r.iva)}` },
      { etiqueta: "Gastos de escritura y certificados", valor: `− ${pesos(r.gastos)}` },
      { etiqueta: "Impuesto al mayor valor (referencia)", valor: `− ${pesos(r.impuesto)}`, nota: r.mayorValor === null ? "Falta el costo de compra" : `Mayor valor ${pesos(r.mayorValor)}; exento hasta ${pesos(r.exento)}` },
      { etiqueta: "Neto con corredor", valor: pesos(r.netoCon), destacado: true },
      { etiqueta: "Neto sin corredor", valor: pesos(r.netoSin), destacado: true },
      { etiqueta: "Sin corredor igualas el neto vendiendo por", valor: pesos(r.precioSinCorredor), nota: "Ignora cambios en el impuesto" },
    ],
    avisos,
    como: [
      "Comisión = precio × porcentaje, más IVA.",
      "Mayor valor = precio − costo de compra reajustado − mejoras. No es renta hasta 8.000 UF acumuladas de por vida para personas naturales (UF al 31 de diciembre del año de venta; aquí se usa la UF de hoy).",
      "Lo que excede la exención se muestra con el impuesto único de 10 %, una de las dos opciones que tiene el contribuyente.",
      "Neto = precio − hipoteca − comisión − gastos − impuesto.",
    ],
    parametros: ["iva", "comision_venta_pct", "exencion_mayor_valor_uf", "impuesto_unico_mayor_valor", "notaria_uf_min", "notaria_uf_max"],
    resumen: [`Neto de venta: ${pesos(r.netoCon)} con corredor y ${pesos(r.netoSin)} sin corredor.`],
  };
}

export function calcularCaptacion(e: Entrada, ctx: Contexto): Salida | Faltan {
  const precio = num(e, "precio");
  const pct = num(e, "comision");
  if (!precio || pct === null) return { faltan: [!precio ? "precio" : "", pct === null ? "comision" : ""].filter(Boolean) };
  const r = netoVenta({ precio, hipoteca: num(e, "hipoteca") ?? 0, comisionPct: pct, gastos: num(e, "gastos"), costo: null, mejoras: 0, exencionUsadaUf: 0, uf: ctx.uf });
  const propiedad = txt(e, "propiedad") || "su propiedad";
  const propietario = txt(e, "propietario");
  return {
    principal: { etiqueta: "Neto del propietario con corredor", valor: pesos(r.netoCon), nota: `Sin corredor, al mismo precio: ${pesos(r.netoSin)}` },
    filas: [
      { etiqueta: "Precio de publicación", valor: pesos(precio) },
      { etiqueta: "Comisión más IVA", valor: pesos(r.comisionTotal) },
      { etiqueta: "Gastos de escritura (referencia)", valor: pesos(r.gastos) },
      { etiqueta: "Neto con corredor", valor: pesos(r.netoCon), destacado: true },
      { etiqueta: "Neto sin corredor", valor: pesos(r.netoSin) },
    ],
    avisos: [{ nivel: "info", texto: "El PDF no incluye impuestos del propietario ni promete un precio de venta." }],
    como: ["Comisión = precio × porcentaje, más IVA.", "Neto = precio − hipoteca − comisión − gastos de escritura."],
    parametros: ["iva", "notaria_uf_min", "notaria_uf_max"],
    documento: {
      titulo: "Propuesta de captación",
      subtitulo: `${propiedad}${propietario ? ` · Para ${propietario}` : ""}`,
      archivo: "propuesta-de-captacion",
      bloques: [
        { t: "cifra", etiqueta: "Lo que te queda, con corredor", valor: pesos(r.netoCon), nota: `Sin corredor, al mismo precio: ${pesos(r.netoSin)}` },
        { t: "tabla", filas: [
          ["Precio de publicación", pesos(precio)],
          ["Hipoteca por pagar", pesos(num(e, "hipoteca") ?? 0)],
          [`Comisión (${pct} %) más IVA`, pesos(r.comisionTotal)],
          ["Gastos de escritura y certificados (referencia)", pesos(r.gastos)],
          ["Neto con corredor", pesos(r.netoCon)],
          ["Neto sin corredor, al mismo precio", pesos(r.netoSin)],
        ] },
        { t: "p", texto: `Para igualar lo que te queda con corredor, vendiendo por tu cuenta tendrías que lograr al menos ${pesos(r.precioSinCorredor)}.` },
        { t: "aviso", texto: "Cálculo informativo, sin impuestos. No es una tasación ni una promesa de precio de venta; la comisión final es la que se pacte por escrito." },
      ],
    },
    resumen: [`Propuesta: neto ${pesos(r.netoCon)} con corredor.`],
  };
}

