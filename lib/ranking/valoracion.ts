import { derivar, valorDcf } from "@/lib/fundamentos/indicadores";
import type { Cifras } from "@/lib/fundamentos/tipos";
import { limitar } from "./matematica";
import type { Dcf, MetricasFundamentales, SupuestosRanking } from "./tipos";

const div = (a: number | null, b: number | null): number | null => (a !== null && b !== null && b !== 0 ? a / b : null);
const pos = (x: number | null): number | null => (x !== null && x > 0 ? x : null);

/** Cifras (millones de US$) → razones de valoración, calidad, solidez y crecimiento. Lo que no se puede calcular queda en null. */
export function metricasDesdeCifras(c: Cifras, s: SupuestosRanking, cierre: string | null = null): MetricasFundamentales {
  const d = derivar(c);
  const pe = d.eps !== null && d.eps > 0 && c.precio !== null ? c.precio / d.eps : null;
  const capitalInvertido = d.capital !== null && d.capital > 0 ? d.capital : null;
  const nopat = c.utilOperativa !== null ? c.utilOperativa * (1 - s.impuesto / 100) : null;
  return {
    pe,
    earningsYield: pe ? 1 / pe : null,
    evEbitda: d.ev !== null && d.ebitda !== null && d.ebitda > 0 ? d.ev / d.ebitda : null,
    pb: d.mcap !== null && c.patrimonio !== null && c.patrimonio > 0 ? d.mcap / c.patrimonio : null,
    fcfYield: d.fcf !== null && d.mcap !== null && d.mcap > 0 ? d.fcf / d.mcap : null,
    roic: div(nopat, capitalInvertido),
    roe: c.utilNeta !== null && c.patrimonio !== null && c.patrimonio > 0 ? c.utilNeta / c.patrimonio : null,
    margenFcf: div(d.fcf, pos(c.ingresos)),
    margenBruto: div(c.utilBruta, pos(c.ingresos)),
    margenOperativo: div(c.utilOperativa, pos(c.ingresos)),
    deudaPatrimonio: c.deuda !== null && c.patrimonio !== null && c.patrimonio > 0 ? c.deuda / c.patrimonio : null,
    deudaNetaEbitda: d.deudaNeta !== null && d.ebitda !== null && d.ebitda > 0 ? d.deudaNeta / d.ebitda : null,
    cobertura: c.utilOperativa !== null && c.intereses !== null && c.intereses > 0 ? c.utilOperativa / c.intereses : null,
    crecIngresos: d.crecIng !== null ? d.crecIng / 100 : null,
    cierre,
  };
}

/**
 * Valor intrínseco por Flujo de Caja Descontado: V0 = Σ FCFt ÷ (1+r)^t + VT ÷ (1+r)^n.
 * El crecimiento de los próximos 10 años es una mezcla prudente del crecimiento de ingresos observado y del terminal
 * (50 % / 50 %, acotado a −5 %…+20 %). El flujo base es caja operativa − inversión en activos (ya descuenta intereses),
 * por lo que el resultado es valor del PATRIMONIO y se divide por las acciones. No aplica a empresas con flujo negativo ni
 * a bancos y aseguradoras (su «caja operativa» no mide lo mismo).
 */
export function dcfDesdeCifras(c: Cifras, s: SupuestosRanking, crecIngresos: number | null): Dcf | null {
  const d = derivar(c);
  if (d.fcf === null || !(d.fcf > 0) || c.acciones === null || !(c.acciones > 0) || c.precio === null || !(c.precio > 0)) return null;
  const r = s.retornoExigido / 100, gt = s.crecimientoTerminal / 100;
  if (!(r > gt)) return null;
  const g = limitar(0.5 * (crecIngresos ?? gt) + 0.5 * gt, -0.05, 0.2);
  const porAccion = (g_: number, r_: number) => valorDcf(d.fcf!, g_, r_, gt) / c.acciones!;
  const valor = porAccion(g, r);
  const tasas = [r - 0.01, r, r + 0.01];
  const crecs = [g - 0.03, g, g + 0.03];
  const valores = tasas.map((r_) => crecs.map((g_) => (r_ > gt ? porAccion(g_, r_) : NaN)));
  const todos = valores.flat().filter(Number.isFinite);
  return {
    valorAccion: valor,
    upside: (valor - c.precio) / c.precio,
    margenSeguridad: valor > 0 ? (valor - c.precio) / valor : -Infinity,
    fcf: d.fcf, g, r, gt, acciones: c.acciones,
    minimo: Math.min(...todos), maximo: Math.max(...todos),
    matriz: { tasas, crecimientos: crecs, valores },
  };
}
