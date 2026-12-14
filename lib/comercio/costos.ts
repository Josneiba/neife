import { leerNumero } from "../inversion/simulador";

/**
 * Costos de importar y de exportar, con cuentas que se pueden rehacer a mano. Todo lo que cambia el resultado lo escribe la
 * persona (tipo de cambio, arancel, gastos): la calculadora no inventa ningún precio.
 *
 * Reglas de referencia de Chile que usa (verifícalas para tu producto en Aduanas y el SII):
 *  - La base del arancel es el valor CIF (mercadería + flete + seguro).
 *  - El IVA (19 %) de una importación se calcula sobre el CIF más el arancel y otros impuestos de aduana.
 *  - Si eres contribuyente de IVA, ese IVA es crédito fiscal: no es un costo, pero hay que tener la caja para pagarlo en aduana.
 *  - Las exportaciones no pagan IVA.
 */
export const IVA_PCT = 19;

export type EntradaImportacion = {
  unidades: number;
  fobUsd: number;
  fleteUsd: number;
  seguroUsd: number;
  tipoCambio: number;
  arancelPct: number;
  otrosImpuestosPct: number;
  recuperaIva: boolean;
  agenteAduana: number;
  puertoAlmacenaje: number;
  transporteInterno: number;
  otrosGastos: number;
  precioVentaUnidad: number | null;
};

export type Linea = { etiqueta: string; monto: number };
export type Sensibilidad = { etiqueta: string; costoUnidad: number; margenUnidad: number | null; margenPct: number | null };

export type ResultadoImportacion = {
  cifUsd: number;
  cif: number;
  arancel: number;
  otrosImpuestos: number;
  iva: number;
  gastosLocales: number;
  /** Costo sin IVA: lo que realmente cuesta si recuperas el IVA. */
  costoNeto: number;
  /** Plata que sale de caja hasta que el IVA se recupera. */
  cajaNecesaria: number;
  costoEfectivo: number;
  costoUnidad: number;
  margenUnidad: number | null;
  margenPct: number | null;
  gananciaLote: number | null;
  /** Precio mínimo por unidad (sin IVA) para no perder. */
  precioMinimo: number;
  lineas: Linea[];
  sensibilidad: Sensibilidad[];
};

export type EntradaExportacion = {
  unidades: number;
  precioUsdUnidad: number;
  incoterm: "FOB" | "CIF";
  fleteUsd: number;
  seguroUsd: number;
  tipoCambio: number;
  costoProduccionUnidad: number;
  transporteInterno: number;
  agenteExportador: number;
  documentos: number;
  embalaje: number;
  otrosGastos: number;
  comisionPct: number;
  diasCobro: number;
};

export type ResultadoExportacion = {
  ingresos: number;
  costoProduccion: number;
  gastos: number;
  comision: number;
  fleteAsumido: number;
  costoTotal: number;
  margen: number;
  margenPct: number | null;
  margenUnidad: number;
  /** Dinero puesto antes de cobrar: se recupera recién a los días de cobro. */
  dineroInmovilizado: number;
  diasCobro: number;
  lineas: Linea[];
  sensibilidad: { etiqueta: string; margen: number; margenPct: number | null }[];
};

const r = (n: number) => Math.round(n);
const pct = (a: number, b: number): number | null => (b > 0 ? a / b : null);

function calcImp(e: EntradaImportacion) {
  const cifUsd = e.fobUsd + e.fleteUsd + e.seguroUsd;
  const cif = cifUsd * e.tipoCambio;
  const arancel = (cif * e.arancelPct) / 100;
  const otrosImpuestos = (cif * e.otrosImpuestosPct) / 100;
  const iva = ((cif + arancel + otrosImpuestos) * IVA_PCT) / 100;
  const gastosLocales = e.agenteAduana + e.puertoAlmacenaje + e.transporteInterno + e.otrosGastos;
  const costoNeto = cif + arancel + otrosImpuestos + gastosLocales;
  const cajaNecesaria = costoNeto + iva;
  const costoEfectivo = e.recuperaIva ? costoNeto : cajaNecesaria;
  return { cifUsd, cif, arancel, otrosImpuestos, iva, gastosLocales, costoNeto, cajaNecesaria, costoEfectivo };
}

export function calcularImportacion(e: EntradaImportacion): ResultadoImportacion {
  const c = calcImp(e);
  const costoUnidad = c.costoEfectivo / e.unidades;
  const margenUnidad = e.precioVentaUnidad === null ? null : e.precioVentaUnidad - costoUnidad;
  const sens = (etiqueta: string, ent: EntradaImportacion): Sensibilidad => {
    const cu = calcImp(ent).costoEfectivo / ent.unidades;
    const m = ent.precioVentaUnidad === null ? null : ent.precioVentaUnidad - cu;
    return { etiqueta, costoUnidad: r(cu), margenUnidad: m === null ? null : r(m), margenPct: m === null ? null : pct(m, ent.precioVentaUnidad!) };
  };
  return {
    cifUsd: c.cifUsd,
    cif: r(c.cif),
    arancel: r(c.arancel),
    otrosImpuestos: r(c.otrosImpuestos),
    iva: r(c.iva),
    gastosLocales: r(c.gastosLocales),
    costoNeto: r(c.costoNeto),
    cajaNecesaria: r(c.cajaNecesaria),
    costoEfectivo: r(c.costoEfectivo),
    costoUnidad: r(costoUnidad),
    margenUnidad: margenUnidad === null ? null : r(margenUnidad),
    margenPct: margenUnidad === null ? null : pct(margenUnidad, e.precioVentaUnidad!),
    gananciaLote: margenUnidad === null ? null : r(margenUnidad * e.unidades),
    precioMinimo: r(costoUnidad),
    lineas: [
      { etiqueta: "Mercadería (FOB)", monto: r(e.fobUsd * e.tipoCambio) },
      { etiqueta: "Flete y seguro internacional", monto: r((e.fleteUsd + e.seguroUsd) * e.tipoCambio) },
      { etiqueta: `Arancel (${e.arancelPct}% del CIF)`, monto: r(c.arancel) },
      ...(e.otrosImpuestosPct > 0 ? [{ etiqueta: `Otros impuestos de aduana (${e.otrosImpuestosPct}% del CIF)`, monto: r(c.otrosImpuestos) }] : []),
      { etiqueta: "Agente de aduana", monto: r(e.agenteAduana) },
      { etiqueta: "Puerto y almacenaje", monto: r(e.puertoAlmacenaje) },
      { etiqueta: "Transporte hasta tu bodega", monto: r(e.transporteInterno) },
      ...(e.otrosGastos > 0 ? [{ etiqueta: "Otros gastos", monto: r(e.otrosGastos) }] : []),
    ],
    sensibilidad: [
      sens("Dólar 5 % más barato", { ...e, tipoCambio: e.tipoCambio * 0.95 }),
      sens("Con tus datos", e),
      sens("Dólar 5 % más caro", { ...e, tipoCambio: e.tipoCambio * 1.05 }),
      sens("Dólar 10 % más caro", { ...e, tipoCambio: e.tipoCambio * 1.1 }),
      sens("Flete 50 % más caro", { ...e, fleteUsd: e.fleteUsd * 1.5 }),
    ],
  };
}

function calcExp(e: EntradaExportacion) {
  const ingresos = e.precioUsdUnidad * e.unidades * e.tipoCambio;
  const costoProduccion = e.costoProduccionUnidad * e.unidades;
  const gastos = e.transporteInterno + e.agenteExportador + e.documentos + e.embalaje + e.otrosGastos;
  const comision = (ingresos * e.comisionPct) / 100;
  // Con CIF el vendedor paga flete y seguro internacionales, que vienen incluidos en el precio.
  const fleteAsumido = e.incoterm === "CIF" ? (e.fleteUsd + e.seguroUsd) * e.tipoCambio : 0;
  const costoTotal = costoProduccion + gastos + comision + fleteAsumido;
  return { ingresos, costoProduccion, gastos, comision, fleteAsumido, costoTotal, margen: ingresos - costoTotal };
}

export function calcularExportacion(e: EntradaExportacion): ResultadoExportacion {
  const c = calcExp(e);
  const sens = (etiqueta: string, ent: EntradaExportacion) => {
    const x = calcExp(ent);
    return { etiqueta, margen: r(x.margen), margenPct: pct(x.margen, x.ingresos) };
  };
  return {
    ingresos: r(c.ingresos),
    costoProduccion: r(c.costoProduccion),
    gastos: r(c.gastos),
    comision: r(c.comision),
    fleteAsumido: r(c.fleteAsumido),
    costoTotal: r(c.costoTotal),
    margen: r(c.margen),
    margenPct: pct(c.margen, c.ingresos),
    margenUnidad: r(c.margen / e.unidades),
    dineroInmovilizado: r(c.costoTotal),
    diasCobro: e.diasCobro,
    lineas: [
      { etiqueta: "Producir o comprar lo que exportas", monto: r(c.costoProduccion) },
      { etiqueta: "Transporte interno, agente, documentos, embalaje y otros", monto: r(c.gastos) },
      ...(c.comision > 0 ? [{ etiqueta: `Comisión (${e.comisionPct}% de la venta)`, monto: r(c.comision) }] : []),
      ...(c.fleteAsumido > 0 ? [{ etiqueta: "Flete y seguro internacional (vendes CIF)", monto: r(c.fleteAsumido) }] : []),
    ],
    sensibilidad: [
      sens("Dólar 10 % más barato", { ...e, tipoCambio: e.tipoCambio * 0.9 }),
      sens("Dólar 5 % más barato", { ...e, tipoCambio: e.tipoCambio * 0.95 }),
      sens("Con tus datos", e),
      sens("Precio de venta 10 % menor", { ...e, precioUsdUnidad: e.precioUsdUnidad * 0.9 }),
    ],
  };
}

/* ---------- Lectura de formularios ---------- */

type Crudo = Record<string, string | undefined>;
export type Lectura<T> = { ok: true; entrada: T } | { ok: false; errores: string[] };

function num(c: Crudo, k: string, nombre: string, errores: string[], o: { min?: number; max?: number; requerido?: boolean; entero?: boolean } = {}): number {
  const crudo = (c[k] ?? "").trim();
  if (crudo === "") {
    if (o.requerido) errores.push(`Falta ${nombre}.`);
    return 0;
  }
  const n = leerNumero(crudo);
  const { min = 0, max = 1e13 } = o;
  if (n === null || n < min || n > max || (o.entero && !Number.isInteger(n))) {
    errores.push(`${nombre[0]!.toUpperCase()}${nombre.slice(1)} no es válido${o.entero ? " (un número entero)" : ""}.`);
    return 0;
  }
  return n;
}

export function leerImportacion(c: Crudo): Lectura<EntradaImportacion> {
  const errores: string[] = [];
  const unidades = num(c, "unidades", "la cantidad de unidades", errores, { requerido: true, min: 1, entero: true });
  const fobUsd = num(c, "fobUsd", "el valor de la mercadería en dólares", errores, { requerido: true, min: 0.01 });
  const fleteUsd = num(c, "fleteUsd", "el flete en dólares", errores, { requerido: true });
  const seguroUsd = num(c, "seguroUsd", "el seguro en dólares (puede ser 0)", errores, { requerido: true });
  const tipoCambio = num(c, "tipoCambio", "el tipo de cambio ($ por dólar)", errores, { requerido: true, min: 1, max: 100000 });
  const arancelPct = num(c, "arancelPct", "el arancel (%)", errores, { requerido: true, max: 100 });
  const otrosImpuestosPct = num(c, "otrosImpuestosPct", "otros impuestos (%)", errores, { max: 200 });
  const agenteAduana = num(c, "agenteAduana", "lo que cobra el agente de aduana", errores, { requerido: true });
  const puertoAlmacenaje = num(c, "puertoAlmacenaje", "el puerto y almacenaje", errores, { requerido: true });
  const transporteInterno = num(c, "transporteInterno", "el transporte hasta tu bodega", errores, { requerido: true });
  const otrosGastos = num(c, "otrosGastos", "otros gastos", errores);
  const precio = (c.precioVentaUnidad ?? "").trim() === "" ? null : num(c, "precioVentaUnidad", "el precio de venta por unidad", errores, { min: 1 });
  if (c.recuperaIva !== "si" && c.recuperaIva !== "no") errores.push("Indica si recuperas el IVA (si eres contribuyente de IVA, es crédito fiscal).");
  if (errores.length) return { ok: false, errores };
  return { ok: true, entrada: { unidades, fobUsd, fleteUsd, seguroUsd, tipoCambio, arancelPct, otrosImpuestosPct, recuperaIva: c.recuperaIva === "si", agenteAduana, puertoAlmacenaje, transporteInterno, otrosGastos, precioVentaUnidad: precio } };
}

export function leerExportacion(c: Crudo): Lectura<EntradaExportacion> {
  const errores: string[] = [];
  const unidades = num(c, "unidades", "la cantidad de unidades", errores, { requerido: true, min: 1, entero: true });
  const precioUsdUnidad = num(c, "precioUsdUnidad", "el precio por unidad en dólares", errores, { requerido: true, min: 0.01 });
  const tipoCambio = num(c, "tipoCambio", "el tipo de cambio ($ por dólar)", errores, { requerido: true, min: 1, max: 100000 });
  const costoProduccionUnidad = num(c, "costoProduccionUnidad", "el costo de producir cada unidad", errores, { requerido: true });
  const transporteInterno = num(c, "transporteInterno", "el transporte interno", errores, { requerido: true });
  const agenteExportador = num(c, "agenteExportador", "el agente de aduana o exportación", errores, { requerido: true });
  const documentos = num(c, "documentos", "los documentos y certificados (puede ser 0)", errores, { requerido: true });
  const embalaje = num(c, "embalaje", "el embalaje (puede ser 0)", errores, { requerido: true });
  const otrosGastos = num(c, "otrosGastos", "otros gastos", errores);
  const comisionPct = num(c, "comisionPct", "la comisión (%)", errores, { max: 100 });
  const diasCobro = num(c, "diasCobro", "los días hasta cobrar", errores, { requerido: true, max: 720, entero: true });
  const incoterm = c.incoterm === "CIF" ? "CIF" : c.incoterm === "FOB" ? "FOB" : null;
  if (!incoterm) errores.push("Indica si vendes FOB (el comprador paga el flete) o CIF (tú pagas flete y seguro).");
  const fleteUsd = incoterm === "CIF" ? num(c, "fleteUsd", "el flete en dólares", errores, { requerido: true }) : 0;
  const seguroUsd = incoterm === "CIF" ? num(c, "seguroUsd", "el seguro en dólares (puede ser 0)", errores, { requerido: true }) : 0;
  if (errores.length) return { ok: false, errores };
  return { ok: true, entrada: { unidades, precioUsdUnidad, incoterm: incoterm!, fleteUsd, seguroUsd, tipoCambio, costoProduccionUnidad, transporteInterno, agenteExportador, documentos, embalaje, otrosGastos, comisionPct, diasCobro } };
}
