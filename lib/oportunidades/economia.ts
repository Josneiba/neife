import { calcularRapido, entradaVacia, type EntradaRapida } from "../motor/rapido";
import type { ResultadoEstudio, SupuestosEstudio } from "../motor/tipos";
import type { EtapaInversion, ItemInversion, Plantilla } from "./plantillas";

/**
 * Economía de una oportunidad: toma las cifras de REFERENCIA de la plantilla y las pasa por el MISMO motor del estudio
 * (escenarios, punto de equilibrio, capital necesario, estado de la evidencia). Como la demanda solo está sugerida por
 * noticias, la señal de demanda se declara «supuesto» y el motor no deja pasar de «requiere validación».
 */
export type RangoInversion = { bajo: number; tipico: number; alto: number };

export const rangoInversion = (p: Plantilla): RangoInversion =>
  p.inversion.reduce((a, i) => ({ bajo: a.bajo + i.bajo, tipico: a.tipico + i.tipico, alto: a.alto + i.alto }), { bajo: 0, tipico: 0, alto: 0 });

/**
 * Para qué sirve cada gasto. Si la plantilla no lo indica, se deduce del nombre: trámites, permisos y registros son
 * «formalizar»; capacitación, portafolio, avisos y primeros contactos son «prueba» (aprender y buscar clientes);
 * el resto (equipos, stock, local, vehículos) es «operar».
 */
export function etapaDe(i: ItemInversion): EtapaInversion {
  if (i.etapa) return i.etapa;
  const t = i.item.toLowerCase();
  if (/constituci|inicio de actividades|registro|inscripci|permiso|patente|tr[aá]mite|sanitari|licencia|certificaci[oó]n de producto|habilitaci[oó]n sanitaria/.test(t)) return "formalizar";
  if (/capacitaci|curso|formaci[oó]n|portafolio|prototipo|muestra|piloto|marketing|primeros contactos|avisos|visitas a|prospecci/.test(t)) return "prueba";
  return "operar";
}

export type DesgloseEtapas = Record<EtapaInversion, number>;

/** Inversión inicial típica separada por para qué sirve cada gasto. La suma es igual a la inversión típica. */
export function desgloseEtapas(p: Plantilla): DesgloseEtapas {
  const r: DesgloseEtapas = { prueba: 0, formalizar: 0, operar: 0 };
  for (const i of p.inversion) r[etapaDe(i)] += i.tipico;
  return r;
}

export const redondearArriba = (n: number, paso = 500_000): number => Math.ceil(n / paso) * paso;

/** Entrada del estimador con las cifras de referencia de la oportunidad. */
export function entradaDe(p: Plantilla, capital?: number): EntradaRapida {
  const r = rangoInversion(p);
  const m = p.modelo;
  return {
    ...entradaVacia(),
    capital: String(capital ?? r.tipico),
    inversion: String(r.tipico),
    precio: String(m.precio),
    costoVariablePct: String(m.costoVariablePct),
    costosFijos: String(m.costosFijos),
    unidadesMes: String(m.unidadesMes),
    horizonteMeses: String(m.horizonteMeses ?? 24),
    mesesRampa: String(m.mesesRampa),
    diasCobro: String(m.diasCobro),
    diasPago: String(m.diasPago),
    senalDemanda: "supuesto",
    modelo: p.tipo === "servicio" ? "servicio" : p.tipo === "producto" ? "producto" : "mixto",
  };
}

export type EconomiaOportunidad = {
  inversion: RangoInversion;
  supuestos: SupuestosEstudio;
  resultado: ResultadoEstudio;
  /** Dinero total que hace falta (central), de inversión más sostener los primeros meses. */
  capitalTotal: number;
  /** Ganancia mensual cuando el negocio está estable, antes de impuestos (central). */
  gananciaMensual: number;
  mesesRecuperacion: number | null;
  mesesRecuperacionAdverso: number | null;
  /** Cifras para precargar el estimador rápido como sugerencias. */
  sugerencias: Record<"capital" | "inversion" | "precio" | "costoVariablePct" | "costosFijos" | "unidadesMes" | "mesesRampa" | "horizonteMeses" | "diasCobro" | "diasPago", number>;
};

const memo = new Map<string, EconomiaOportunidad>();

export function economiaDe(p: Plantilla, hoy: Date = new Date()): EconomiaOportunidad {
  const clave = `${p.id}:${hoy.getUTCFullYear()}-${hoy.getUTCMonth()}`;
  const previa = memo.get(clave);
  if (previa) return previa;
  const inversion = rangoInversion(p);
  // Primera pasada: cuánto dinero hace falta en total. Segunda: se evalúa a quien reúne ese dinero (así el estado no
  // dice «no recomendable» solo porque faltaba capital, sino por si los números cierran o no).
  const primera = calcularRapido(entradaDe(p), hoy);
  if (!primera.ok) throw new Error(`La plantilla «${p.id}» no pasa la validación del motor: ${primera.errores.join(" ")}`);
  const capitalInicial = Math.max(primera.resultado.escenarios.central.resumen.capitalRequerido, inversion.tipico);
  const c = calcularRapido(entradaDe(p, redondearArriba(capitalInicial)), hoy);
  if (!c.ok) throw new Error(`La plantilla «${p.id}» no pasa la validación del motor: ${c.errores.join(" ")}`);
  const capitalTotal = redondearArriba(Math.max(c.resultado.escenarios.central.resumen.capitalRequerido, inversion.tipico));
  const final = calcularRapido(entradaDe(p, capitalTotal), hoy);
  if (!final.ok) throw new Error(`La plantilla «${p.id}» no pasa la validación del motor: ${final.errores.join(" ")}`);
  const central = final.resultado.escenarios.central.resumen;
  const e: EconomiaOportunidad = {
    inversion,
    supuestos: final.supuestos,
    resultado: final.resultado,
    capitalTotal,
    gananciaMensual: central.unidadesMesEstable * central.mcUnitario - final.supuestos.costosFijosMensuales,
    mesesRecuperacion: central.mesesRecuperacion,
    mesesRecuperacionAdverso: final.resultado.escenarios.adverso.resumen.mesesRecuperacion,
    sugerencias: {
      capital: capitalTotal,
      inversion: inversion.tipico,
      precio: p.modelo.precio,
      costoVariablePct: p.modelo.costoVariablePct,
      costosFijos: p.modelo.costosFijos,
      unidadesMes: p.modelo.unidadesMes,
      mesesRampa: p.modelo.mesesRampa,
      horizonteMeses: p.modelo.horizonteMeses ?? 24,
      diasCobro: p.modelo.diasCobro,
      diasPago: p.modelo.diasPago,
    },
  };
  if (memo.size > 200) memo.clear();
  memo.set(clave, e);
  return e;
}
