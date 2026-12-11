import { rangoPeriodos } from "./periodos";
import type { Escenario, FilaMes, ProyeccionEscenario, SupuestosEstudio } from "./tipos";

/**
 * Cálculos financieros del motor. Funciones puras y deterministas: mismos supuestos, mismo resultado.
 *
 * Qué modelan (y qué no):
 *  - Las ventas suben en línea recta desde un % inicial hasta el volumen estable (rampa) y arrancan después del retraso.
 *  - Los costos fijos corren desde el primer mes, aunque todavía no haya ventas.
 *  - Cobros y pagos de costos variables se desplazan según los días de cobro y de pago.
 *  - El impuesto es un % del resultado positivo de cada mes; no arrastra pérdidas (es conservador).
 *  - La inversión inicial se paga antes del primer mes; el capital requerido es la mayor necesidad de caja acumulada.
 *  - No modela inflación, mermas, cierre del negocio ni financiamiento externo.
 */

const redondear = (n: number) => Math.round(n);

/** Fracción del volumen estable que se vende `k` meses después de abrir (k < 0: todavía no abre). */
export function factorRampa(k: number, mesesRampa: number, inicioPct: number): number {
  if (k < 0) return 0;
  if (mesesRampa <= 0 || k >= mesesRampa) return 1;
  const ini = Math.min(1, Math.max(0, inicioPct / 100));
  return Math.min(1, ini + ((1 - ini) * k) / mesesRampa);
}

/** Desplaza una serie mensual `dias` días hacia adelante (30 días = 1 mes), repartiendo entre dos meses si no es exacto. */
export function rezagar(serie: number[], dias: number): number[] {
  const meses = Math.max(0, dias) / 30;
  const k = Math.floor(meses);
  const f = meses - k;
  return serie.map((_, t) => (1 - f) * (serie[t - k] ?? 0) + f * (serie[t - k - 1] ?? 0));
}

export function proyectar(s: SupuestosEstudio, e: Escenario): ProyeccionEscenario {
  const periodos = rangoPeriodos(s.inicioPeriodo, s.horizonteMeses);
  const precio = s.precioUnitario * e.precio;
  const cv = s.costoVariableUnitario * e.costoVariable;
  const fijos = s.costosFijosMensuales * e.costosFijos;
  const estable = Math.min(s.unidadesMesCentral * e.volumen * s.factorRealismo, s.capacidadUnidadesMes ?? Infinity);

  const unidades = periodos.map((_, t) => estable * factorRampa(t - e.retrasoMeses, s.mesesRampa, s.rampaInicialPct));
  const ingresos = unidades.map((u) => u * precio);
  const costosVar = unidades.map((u) => u * cv);
  const resultado = ingresos.map((ing, t) => ing - costosVar[t]! - fijos);
  const impuesto = resultado.map((r) => (r > 0 ? (r * s.impuestoPct) / 100 : 0));
  const cobros = rezagar(ingresos, s.diasCobro);
  const pagosVar = rezagar(costosVar, s.diasPago);

  let acum = -s.inversionInicial;
  let minima = acum;
  const filas: FilaMes[] = periodos.map((periodo, t) => {
    const flujo = cobros[t]! - pagosVar[t]! - fijos - impuesto[t]!;
    acum += flujo;
    minima = Math.min(minima, acum);
    return {
      periodo,
      unidades: redondear(unidades[t]!),
      ingresos: redondear(ingresos[t]!),
      costosVariables: redondear(costosVar[t]!),
      costosFijos: redondear(fijos),
      resultado: redondear(resultado[t]!),
      impuesto: redondear(impuesto[t]!),
      flujo: redondear(flujo),
      cajaAcum: redondear(acum),
    };
  });

  // Recuperación: primer mes, desde el punto más bajo, en que la caja acumulada vuelve a ser >= 0.
  const iMin = filas.reduce((im, f, i) => (f.cajaAcum < (filas[im]?.cajaAcum ?? Infinity) ? i : im), 0);
  let mesesRecuperacion: number | null = null;
  if (s.inversionInicial <= 0 && minima >= 0) mesesRecuperacion = 0;
  else for (let i = Math.max(0, iMin); i < filas.length; i++) if (filas[i]!.cajaAcum >= 0) { mesesRecuperacion = i + 1; break; }

  const mc = precio - cv;
  const mcPct = precio > 0 ? mc / precio : null;
  let vpn: number | null = null;
  if (s.tasaDescuentoAnual !== null) {
    const rm = Math.pow(1 + s.tasaDescuentoAnual / 100, 1 / 12) - 1;
    vpn = redondear(-s.inversionInicial + filas.reduce((a, f, t) => a + f.flujo / Math.pow(1 + rm, t + 1), 0));
  }

  return {
    filas,
    resumen: {
      unidadesMesEstable: redondear(estable),
      mcUnitario: redondear(mc),
      mcPct,
      beUnidades: mc > 0 ? Math.ceil(fijos / mc) : null,
      beVentas: mcPct !== null && mcPct > 0 ? redondear(fijos / mcPct) : null,
      resultadoAcumulado: redondear(filas.reduce((a, f) => a + f.resultado, 0)),
      cajaFinal: filas.at(-1)?.cajaAcum ?? -s.inversionInicial,
      cajaMinima: redondear(minima),
      capitalRequerido: Math.max(0, redondear(-minima)),
      mesesRecuperacion,
      vpn,
    },
  };
}
