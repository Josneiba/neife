import { leerNumero } from "../inversion/simulador";
import { ESCENARIO_ADVERSO_BASE, ESCENARIO_FAVORABLE_BASE } from "./base";
import { leerPeriodo } from "./periodos";
import type { Escenario, SenalDemanda, SupuestosEstudio, TipoEstudio } from "./tipos";

/**
 * Convierte lo que llega de un formulario en supuestos válidos. A diferencia del simulador de metas, aquí NO se
 * corrige en silencio: un valor imposible se rechaza con un mensaje, porque un estudio con números inventados por el
 * programa no sirve para decidir.
 */
export const LIMITES_MOTOR = {
  horizonteMeses: [3, 60],
  inversionInicial: [0, 5e10],
  capitalDisponible: [0, 5e10],
  precioUnitario: [1, 1e9],
  costoVariableUnitario: [0, 1e9],
  costosFijosMensuales: [0, 1e10],
  unidadesMesCentral: [1, 1e8],
  mesesRampa: [0, 36],
  rampaInicialPct: [5, 100],
  diasCobro: [0, 180],
  diasPago: [0, 180],
  impuestoPct: [0, 60],
  tasaDescuentoAnual: [0, 100],
  factorRealismo: [0.3, 1.5],
  escVolumenPct: [10, 300],
  escPrecioPct: [50, 150],
  escCostoPct: [50, 250],
  escRetraso: [0, 24],
} as const;

export const SENALES: { id: SenalDemanda; texto: string; ayuda: string }[] = [
  { id: "ninguna", texto: "Ninguna todavía", ayuda: "No he comprobado que alguien pague este precio." },
  { id: "supuesto", texto: "Es un supuesto mío", ayuda: "Estimo cuánto venderé, pero no lo he probado." },
  { id: "prueba_propia", texto: "Tengo una prueba propia", ayuda: "Vendí a clientes reales, tengo pedidos previos o pagos por adelantado." },
  { id: "historial", texto: "Tengo historial de ventas", ayuda: "El negocio ya opera y tengo ventas de varios meses." },
];

export const SUPUESTOS_INICIALES: SupuestosEstudio = {
  tipo: "desde_cero",
  horizonteMeses: 24,
  inicioPeriodo: "2027-01",
  inversionInicial: 5_000_000,
  capitalDisponible: 8_000_000,
  precioUnitario: 5_000,
  costoVariableUnitario: 2_500,
  costosFijosMensuales: 1_200_000,
  unidadesMesCentral: 700,
  capacidadUnidadesMes: null,
  mesesRampa: 6,
  rampaInicialPct: 30,
  diasCobro: 0,
  diasPago: 0,
  impuestoPct: 0,
  tasaDescuentoAnual: null,
  senalDemanda: "supuesto",
  factorRealismo: 1,
  adverso: ESCENARIO_ADVERSO_BASE,
  favorable: ESCENARIO_FAVORABLE_BASE,
};

export type LecturaSupuestos = { ok: true; supuestos: SupuestosEstudio } | { ok: false; errores: string[] };

const TIPOS: TipoEstudio[] = ["desde_cero", "existente", "expansion"];

export function leerSupuestos(crudo: Record<string, unknown>): LecturaSupuestos {
  const errores: string[] = [];
  const vacio = (k: string) => crudo[k] === undefined || crudo[k] === null || String(crudo[k]).trim() === "";
  const num = (k: string, nombre: string, [min, max]: readonly [number, number], opcional = false): number | null => {
    if (vacio(k)) {
      if (!opcional) errores.push(`Falta ${nombre}.`);
      return null;
    }
    const n = leerNumero(crudo[k]);
    const Nombre = `${nombre[0]!.toUpperCase()}${nombre.slice(1)}`;
    if (n === null) {
      errores.push(`${Nombre} no es un número válido.`);
      return null;
    }
    if (n < min || n > max) {
      errores.push(`${Nombre} debe estar entre ${min.toLocaleString("es-CL")} y ${max.toLocaleString("es-CL")}.`);
      return null;
    }
    return n;
  };
  const L = LIMITES_MOTOR;

  const tipo = String(crudo.tipo ?? "desde_cero") as TipoEstudio;
  if (!TIPOS.includes(tipo)) errores.push("El tipo de estudio no es válido.");
  const inicio = leerPeriodo(String(crudo.inicioPeriodo ?? ""));
  if (!inicio) errores.push("Indica el primer mes del estudio (por ejemplo 2027-01).");
  const senal = String(crudo.senalDemanda ?? "") as SenalDemanda;
  if (!SENALES.some((s) => s.id === senal)) errores.push("Indica qué respalda tu estimación de ventas.");

  const horizonteMeses = num("horizonteMeses", "el horizonte (meses)", L.horizonteMeses);
  const inversionInicial = num("inversionInicial", "la inversión inicial", L.inversionInicial);
  const capitalDisponible = num("capitalDisponible", "el capital disponible", L.capitalDisponible);
  const precioUnitario = num("precioUnitario", "el precio por unidad", L.precioUnitario);
  const costoVariableUnitario = num("costoVariableUnitario", "el costo variable por unidad", L.costoVariableUnitario);
  const costosFijosMensuales = num("costosFijosMensuales", "los costos fijos mensuales", L.costosFijosMensuales);
  const unidadesMesCentral = num("unidadesMesCentral", "las unidades por mes", L.unidadesMesCentral);
  const capacidad = num("capacidadUnidadesMes", "la capacidad máxima", [1, 1e8], true);
  const mesesRampa = num("mesesRampa", "los meses de crecimiento inicial", L.mesesRampa);
  const rampaInicialPct = num("rampaInicialPct", "el % de ventas del primer mes", L.rampaInicialPct);
  const diasCobro = num("diasCobro", "los días de cobro", L.diasCobro);
  const diasPago = num("diasPago", "los días de pago a proveedores", L.diasPago);
  const impuestoPct = num("impuestoPct", "el % de impuesto", L.impuestoPct);
  const tasa = num("tasaDescuentoAnual", "la tasa de descuento", L.tasaDescuentoAnual, true);
  const factor = vacio("factorRealismo") ? 1 : num("factorRealismo", "el factor de realismo", L.factorRealismo);

  const esc = (p: "adv" | "fav", nombre: string): Escenario | null => {
    const vol = num(`${p}Volumen`, `el volumen del escenario ${nombre} (%)`, L.escVolumenPct);
    const pre = num(`${p}Precio`, `el precio del escenario ${nombre} (%)`, L.escPrecioPct);
    const cv = num(`${p}CostoVariable`, `el costo variable del escenario ${nombre} (%)`, L.escCostoPct);
    const cf = num(`${p}CostosFijos`, `los costos fijos del escenario ${nombre} (%)`, L.escCostoPct);
    const re = num(`${p}Retraso`, `el retraso del escenario ${nombre} (meses)`, L.escRetraso);
    if ([vol, pre, cv, cf, re].some((x) => x === null)) return null;
    return { volumen: vol! / 100, precio: pre! / 100, costoVariable: cv! / 100, costosFijos: cf! / 100, retrasoMeses: Math.round(re!) };
  };
  const adverso = esc("adv", "adverso");
  const favorable = esc("fav", "favorable");
  if (adverso && favorable && adverso.volumen > favorable.volumen) errores.push("El volumen del escenario adverso no puede ser mayor que el del favorable.");
  if (horizonteMeses !== null && mesesRampa !== null && mesesRampa > horizonteMeses) errores.push("Los meses de crecimiento inicial no pueden superar el horizonte.");

  if (errores.length || !inicio || !adverso || !favorable) return { ok: false, errores: errores.length ? errores : ["Revisa los datos ingresados."] };
  return {
    ok: true,
    supuestos: {
      tipo,
      horizonteMeses: Math.round(horizonteMeses!),
      inicioPeriodo: inicio,
      inversionInicial: Math.round(inversionInicial!),
      capitalDisponible: Math.round(capitalDisponible!),
      precioUnitario: precioUnitario!,
      costoVariableUnitario: costoVariableUnitario!,
      costosFijosMensuales: Math.round(costosFijosMensuales!),
      unidadesMesCentral: unidadesMesCentral!,
      capacidadUnidadesMes: capacidad,
      mesesRampa: Math.round(mesesRampa!),
      rampaInicialPct: rampaInicialPct!,
      diasCobro: Math.round(diasCobro!),
      diasPago: Math.round(diasPago!),
      impuestoPct: impuestoPct!,
      tasaDescuentoAnual: tasa,
      senalDemanda: senal,
      factorRealismo: factor ?? 1,
      adverso,
      favorable,
    },
  };
}

/** Lo inverso: supuestos → campos de formulario (para precargar un estudio nuevo con los datos del anterior). */
export function aCamposFormulario(s: SupuestosEstudio): Record<string, string> {
  const t = (n: number) => String(Math.round(n * 1000) / 1000);
  return {
    tipo: s.tipo, horizonteMeses: t(s.horizonteMeses), inicioPeriodo: s.inicioPeriodo, inversionInicial: t(s.inversionInicial), capitalDisponible: t(s.capitalDisponible),
    precioUnitario: t(s.precioUnitario), costoVariableUnitario: t(s.costoVariableUnitario), costosFijosMensuales: t(s.costosFijosMensuales), unidadesMesCentral: t(s.unidadesMesCentral),
    capacidadUnidadesMes: s.capacidadUnidadesMes === null ? "" : t(s.capacidadUnidadesMes), mesesRampa: t(s.mesesRampa), rampaInicialPct: t(s.rampaInicialPct),
    diasCobro: t(s.diasCobro), diasPago: t(s.diasPago), impuestoPct: t(s.impuestoPct), tasaDescuentoAnual: s.tasaDescuentoAnual === null ? "" : t(s.tasaDescuentoAnual),
    senalDemanda: s.senalDemanda, factorRealismo: t(s.factorRealismo),
    advVolumen: t(s.adverso.volumen * 100), advPrecio: t(s.adverso.precio * 100), advCostoVariable: t(s.adverso.costoVariable * 100), advCostosFijos: t(s.adverso.costosFijos * 100), advRetraso: t(s.adverso.retrasoMeses),
    favVolumen: t(s.favorable.volumen * 100), favPrecio: t(s.favorable.precio * 100), favCostoVariable: t(s.favorable.costoVariable * 100), favCostosFijos: t(s.favorable.costosFijos * 100), favRetraso: t(s.favorable.retrasoMeses),
  };
}
