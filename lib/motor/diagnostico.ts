import { diferenciaMeses, rangoPeriodos } from "./periodos";
import type { Real } from "./tipos";

/**
 * Diagnóstico de un negocio que ya opera, calculado solo con los resultados reales que la persona cargó.
 * Cada «señal» sale de una regla fija y se presenta como hipótesis comprobable: qué se vio, qué podría explicarlo,
 * qué acción evaluar, cuánto vale, qué riesgo tiene y cómo probarla. El motor no dice que una hipótesis «funcionó»
 * hasta que se carguen los resultados siguientes.
 */
export type MesDiag = { periodo: string; ventas: number; costosVariables: number | null; costosFijos: number | null; mcPct: number | null; resultado: number | null };

export type Hipotesis = {
  id: string;
  senal: string;
  explicacion: string;
  accion: string;
  impacto: string;
  riesgo: string;
  prueba: string;
};

export type Diagnostico = {
  meses: MesDiag[];
  faltantes: string[];
  /** insuficiente: menos de 3 meses con ventas; limitada: menos de 6; adecuada: 6 o más. */
  suficiencia: "insuficiente" | "limitada" | "adecuada";
  /** Promedios de los últimos 3 meses con dato. */
  promedio3: { ventas: number; mcPct: number | null; costosFijos: number | null; resultado: number | null } | null;
  beVentas: number | null;
  /** (ventas − equilibrio) / ventas. Negativo = se vende por debajo del equilibrio. */
  margenSeguridad: number | null;
  /** Ventas de los últimos 3 meses frente a los 3 anteriores. Necesita 6 meses. */
  tendenciaVentas: number | null;
  hipotesis: Hipotesis[];
};

const clp = (n: number) => `$${Math.round(n).toLocaleString("es-CL")}`;
const pct = (x: number, d = 1) => `${(x * 100).toLocaleString("es-CL", { maximumFractionDigits: d })} %`;
const prom = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function diagnosticar(reales: Real[]): Diagnostico {
  const por = new Map<string, Partial<Record<Real["metrica"], number>>>();
  for (const r of reales) por.set(r.periodo, { ...(por.get(r.periodo) ?? {}), [r.metrica]: r.valor });
  const meses: MesDiag[] = [...por.entries()]
    .filter(([, v]) => v.ventas !== undefined)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([periodo, v]) => {
      const ventas = v.ventas!;
      const cv = v.costos_variables ?? null;
      const cf = v.costos_fijos ?? null;
      return { periodo, ventas, costosVariables: cv, costosFijos: cf, mcPct: cv !== null && ventas > 0 ? (ventas - cv) / ventas : null, resultado: cv !== null && cf !== null ? ventas - cv - cf : null };
    });

  const faltantes: string[] = [];
  if (meses.length >= 2) {
    const todos = rangoPeriodos(meses[0]!.periodo, diferenciaMeses(meses[0]!.periodo, meses.at(-1)!.periodo) + 1);
    const tengo = new Set(meses.map((m) => m.periodo));
    for (const p of todos) if (!tengo.has(p)) faltantes.push(p);
  }

  const suficiencia = meses.length < 3 ? "insuficiente" : meses.length < 6 ? "limitada" : "adecuada";
  const base: Diagnostico = { meses, faltantes, suficiencia, promedio3: null, beVentas: null, margenSeguridad: null, tendenciaVentas: null, hipotesis: [] };
  if (suficiencia === "insuficiente") return base;

  const ult3 = meses.slice(-3);
  const ant3 = meses.slice(-6, -3);
  const mcs = ult3.map((m) => m.mcPct).filter((x): x is number => x !== null);
  const cfs = ult3.map((m) => m.costosFijos).filter((x): x is number => x !== null);
  const res = ult3.map((m) => m.resultado).filter((x): x is number => x !== null);
  const ventasProm = prom(ult3.map((m) => m.ventas))!;
  const mcProm = prom(mcs);
  const cfProm = prom(cfs);
  base.promedio3 = { ventas: ventasProm, mcPct: mcProm, costosFijos: cfProm, resultado: prom(res) };
  if (mcProm !== null && mcProm > 0 && cfProm !== null) {
    base.beVentas = cfProm / mcProm;
    base.margenSeguridad = (ventasProm - base.beVentas) / ventasProm;
  }
  if (ant3.length === 3) {
    const antV = prom(ant3.map((m) => m.ventas))!;
    base.tendenciaVentas = antV > 0 ? ventasProm / antV - 1 : null;
  }

  const h: Hipotesis[] = [];
  const ultimo = meses.at(-1)!;

  // Margen de contribución que cae tres meses seguidos.
  const m3 = ult3.map((m) => m.mcPct);
  if (m3.every((x): x is number => x !== null) && m3[0]! > m3[1]! && m3[1]! > m3[2]! && m3[0]! - m3[2]! >= 0.02) {
    h.push({
      id: "margen-cae",
      senal: `El margen de contribución bajó de ${pct(m3[0]!)} a ${pct(m3[2]!)} en tres meses seguidos.`,
      explicacion: "Puede ser que el costo de compra subió y el precio de venta no se ajustó, o que cambió la mezcla hacia productos de menor margen. Con estos datos no se puede saber cuál.",
      accion: "Revisar precios de compra con tus proveedores, ajustar el precio de los productos más afectados o sustituir los de menor margen.",
      impacto: `Recuperar 1 punto de margen equivale a unos ${clp(ultimo.ventas * 0.01)} más por mes con las ventas del último mes.`,
      riesgo: "Si subes precios, las unidades vendidas pueden caer y borrar la ganancia.",
      prueba: "Cambia el precio o el proveedor solo en un grupo de productos durante un mes, y compara margen, unidades y caja contra el mes anterior.",
    });
  }

  // Ventas que caen.
  if (base.tendenciaVentas !== null && base.tendenciaVentas <= -0.1) {
    h.push({
      id: "ventas-caen",
      senal: `Las ventas de los últimos 3 meses son ${pct(Math.abs(base.tendenciaVentas), 0)} menores que las de los 3 anteriores.`,
      explicacion: "Puede ser estacionalidad, pérdida de clientes o más competencia. Con 6 meses de datos no se puede separar la estacionalidad del resto.",
      accion: "Contactar a los clientes que dejaron de comprar y comparar con el mismo período del año anterior si lo tienes.",
      impacto: `Volver al nivel anterior significaría unos ${clp((ventasProm / (1 + base.tendenciaVentas) - ventasProm))} más de ventas por mes.`,
      riesgo: "Invertir en publicidad o promociones sin saber la causa puede gastar caja sin recuperar ventas.",
      prueba: "Pregunta a 10 clientes que compraban antes por qué dejaron de hacerlo, y mide si una acción concreta revierte la caída en el mes siguiente.",
    });
  }

  // Cerca del equilibrio o bajo él.
  if (base.margenSeguridad !== null && base.margenSeguridad < 0.15) {
    h.push({
      id: "cerca-equilibrio",
      senal: base.margenSeguridad < 0
        ? `Vendes ${clp(ventasProm)} al mes y tu punto de equilibrio es ${clp(base.beVentas!)}: estás por debajo.`
        : `Tu margen de seguridad es ${pct(base.margenSeguridad, 0)}: una caída de ventas de ese tamaño te deja en resultado cero.`,
      explicacion: "Los costos fijos son altos en relación con el margen que dejan las ventas actuales.",
      accion: "Evaluar bajar costos fijos, subir el margen por unidad o aumentar el volumen vendido.",
      impacto: `Bajar los costos fijos en 10 % mejoraría el resultado en unos ${clp((cfProm ?? 0) * 0.1)} por mes.`,
      riesgo: "Recortar costos que sostienen las ventas (atención, horario, publicidad) puede reducir ingresos más de lo que ahorra.",
      prueba: "Recorta un solo costo fijo durante 2 meses y compara ventas y resultado antes y después.",
    });
  }

  // Pérdidas repetidas.
  if (res.length === 3 && res.filter((r) => r < 0).length >= 2) {
    h.push({
      id: "perdidas",
      senal: `En ${res.filter((r) => r < 0).length} de los últimos 3 meses el resultado fue negativo (promedio ${clp(prom(res)!)}).`,
      explicacion: "Los ingresos no alcanzan a cubrir costos variables y fijos. Puede ser un problema de volumen, de margen o de costos fijos.",
      accion: "Mirar primero si el margen por unidad es positivo; si lo es, el problema es volumen o costos fijos.",
      impacto: `Para llegar al equilibrio con el margen actual hacen falta unos ${base.beVentas !== null ? clp(base.beVentas) : "—"} de ventas al mes.`,
      riesgo: "Seguir operando con pérdidas consume el capital de trabajo.",
      prueba: "Define una meta de ventas o de costos y revísala cada mes con estos mismos datos.",
    });
  }

  // Costos fijos que suben.
  const cfAnt = prom(ant3.map((m) => m.costosFijos).filter((x): x is number => x !== null));
  if (cfProm !== null && cfAnt !== null && cfAnt > 0 && cfProm / cfAnt - 1 >= 0.1) {
    h.push({
      id: "fijos-suben",
      senal: `Los costos fijos subieron ${pct(cfProm / cfAnt - 1, 0)} frente a los 3 meses anteriores.`,
      explicacion: "Puede ser un reajuste de arriendo, un nuevo contrato o un gasto que se volvió permanente.",
      accion: "Revisar qué costo fijo aumentó y si se puede renegociar o reemplazar.",
      impacto: `Es un aumento de unos ${clp(cfProm - cfAnt)} por mes.`,
      riesgo: "Cambiar de proveedor o local tiene costos de traslado y puede afectar la atención.",
      prueba: "Pide una cotización alternativa y compárala con el costo actual antes de cambiar nada.",
    });
  }

  return { ...base, hipotesis: h };
}
