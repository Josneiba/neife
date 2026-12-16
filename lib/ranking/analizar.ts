import type { Candle } from "@/lib/bolsa/motor/types";
import type { MetaActivo } from "@/lib/bolsa/tipos";
import type { Cifras } from "@/lib/fundamentos/tipos";
import { retornosLog } from "./matematica";
import { calcularEntrada } from "./entrada";
import { simular } from "./simulacion";
import { calcularTecnico, filasEntrenamiento, retornosMensuales } from "./tecnico";
import { dcfDesdeCifras, metricasDesdeCifras } from "./valoracion";
import { SUPUESTOS_RANKING, type ActivoUniverso, type Crudo, type SupuestosRanking } from "./tipos";

export type FundamentosSec = { cifras: Cifras; nombre: string; cierre: string | null };
export type EntradaAnalisis = {
  activo: ActivoUniverso;
  velas: Candle[];
  referencia: Candle[];
  meta: MetaActivo | null;
  sec: FundamentosSec | null;
  /** Por qué no hay estados financieros aunque el activo los debería tener (SEC sin respuesta, etc.). */
  errorSec: string | null;
  diaClave: string;
  caminos?: number;
};

export const MIN_VELAS = 270;

/**
 * Análisis completo de UN activo: indicadores de precio, fundamentos y DCF (si hay), simulación Monte Carlo a 12 meses y
 * filas de entrenamiento para la regresión logística. Es pura (sin red), así que se prueba con velas inventadas.
 */
export function analizarActivo(e: EntradaAnalisis, s: SupuestosRanking = SUPUESTOS_RANKING): { ok: true; crudo: Crudo } | { ok: false; error: string } {
  const v = e.velas;
  if (v.length < MIN_VELAS) return { ok: false, error: `Historial corto: ${v.length} velas diarias (se necesitan al menos ${MIN_VELAS}).` };
  const ult = v[v.length - 1]!;
  const precio = ult.c;
  const tecnico = calcularTecnico(v, e.referencia, s.tasaLibre / 100);

  let fundamentos: Crudo["fundamentos"] = null;
  let sinFundamentos: string | null = null;
  if (e.activo.sec) {
    if (e.sec) {
      const cifras: Cifras = { ...e.sec.cifras, precio };
      const metricas = metricasDesdeCifras(cifras, s, e.sec.cierre);
      fundamentos = { metricas, dcf: dcfDesdeCifras(cifras, s, metricas.crecIngresos), nombre: e.sec.nombre, origen: "SEC EDGAR (10-K anual)" };
    } else sinFundamentos = e.errorSec ?? "La SEC no entregó estados financieros.";
  } else if (e.activo.clase === "accion") sinFundamentos = "Empresa fuera de EE. UU. o que no presenta 10-K: solo se analiza el precio.";

  const sim = simular(e.activo.id, e.activo.clase, tecnico, fundamentos?.dcf ?? null, fundamentos?.metricas ?? null, retornosLog(v.map((k) => k.c)), s, e.diaClave, e.caminos);
  const entrada = calcularEntrada(v, sim, fundamentos?.dcf ?? null);
  return {
    ok: true,
    crudo: {
      id: e.activo.id, precio, moneda: e.meta?.moneda ?? null, t: ult.t, dias: v.length,
      tecnico, fundamentos, sinFundamentos, sim, entrada,
      mensual: retornosMensuales(v, 60),
      filas: filasEntrenamiento(v, e.referencia),
    },
  };
}
