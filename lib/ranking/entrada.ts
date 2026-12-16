import type { Candle } from "@/lib/bolsa/motor/types";
import type { Dcf, Entrada, Simulacion } from "./tipos";

const M = 1.5;
const K = 2;
const MARGEN_VALOR = 0.15;
const DIAS_MES = 21;
const DIAS_ANIO = 252;

function normalCdf(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.2316419 * z);
  const densidad = Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
  const cola = densidad * t * (
    0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))
  );
  return x >= 0 ? 1 - cola : cola;
}

function promedioCierres(velas: Candle[], n: number): number | null {
  if (velas.length < n) return null;
  const cierres = velas.slice(-n).map((v) => v.c);
  if (!cierres.every((v) => Number.isFinite(v) && v > 0)) return null;
  return cierres.reduce((a, b) => a + b, 0) / n;
}

function atr14(velas: Candle[]): number | null {
  if (velas.length < 15) return null;
  const tr = velas.slice(-14).map((v, i) => {
    const anterior = velas[velas.length - 15 + i]!.c;
    return Math.max(v.h - v.l, Math.abs(v.h - anterior), Math.abs(v.l - anterior));
  });
  if (!tr.every((v) => Number.isFinite(v) && v >= 0)) return null;
  return tr.reduce((a, b) => a + b, 0) / tr.length;
}

function probabilidadDeTocar(precio: number, nivel: number, sigmaMes: number): number {
  if (nivel <= 0 || sigmaMes <= 0) return 0;
  return Math.min(1, Math.max(0, 2 * normalCdf(-Math.log(precio / nivel) / sigmaMes)));
}

export function calcularEntrada(
  velas: Candle[],
  sim: Pick<Simulacion, "mediana" | "sigma"> | null,
  dcf: Dcf | null,
): Entrada | null {
  if (!sim || velas.length < 15) return null;
  const precio = velas[velas.length - 1]!.c;
  const atr = atr14(velas);
  if (!Number.isFinite(precio) || precio <= 0 || atr === null || atr <= 0
    || !Number.isFinite(sim.mediana) || sim.mediana <= -1
    || !Number.isFinite(sim.sigma) || sim.sigma <= 0) return null;

  const objetivo = precio * (1 + sim.mediana);
  const sigmaMes = sim.sigma * Math.sqrt(DIAS_MES / DIAS_ANIO);
  const topeRB = objetivo - K * M * atr;
  const topeValor = dcf && Number.isFinite(dcf.valorAccion) && dcf.valorAccion > 0
    ? dcf.valorAccion * (1 - MARGEN_VALOR)
    : null;
  const techo = Math.min(precio, topeRB, ...(topeValor === null ? [] : [topeValor]));
  if (![objetivo, sigmaMes, topeRB, techo].every(Number.isFinite) || objetivo <= 0 || techo <= 0 || sigmaMes <= 0) return null;

  const soportes: Array<{ nombre: string; precio: number }> = [];
  const agregarSoporte = (nombre: string, nivel: number | null) => {
    if (nivel !== null && Number.isFinite(nivel) && nivel > 0 && nivel < techo) soportes.push({ nombre, precio: nivel });
  };
  agregarSoporte("media móvil de 50 días", promedioCierres(velas, 50));
  agregarSoporte("media móvil de 200 días", promedioCierres(velas, 200));

  const recientes3m = velas.slice(-63);
  if (recientes3m.length) agregarSoporte("mínimo de 3 meses", Math.min(...recientes3m.map((v) => v.l)));
  const recientes12m = velas.slice(-252);
  if (recientes12m.length) {
    const minimo = Math.min(...recientes12m.map((v) => v.l));
    const maximo = Math.max(...recientes12m.map((v) => v.h));
    agregarSoporte("mínimo de 12 meses", minimo);
    for (const [ratio, nombre] of [[0.382, "Fibonacci 38,2 %"], [0.5, "Fibonacci 50 %"], [0.618, "Fibonacci 61,8 %"]] as const) {
      agregarSoporte(nombre, maximo - (maximo - minimo) * ratio);
    }
  }
  const soporte = soportes.sort((a, b) => b.precio - a.precio)[0] ?? null;
  const piso = soporte?.precio ?? techo * Math.exp(-sigmaMes);
  const ideal = Math.sqrt(piso * techo);
  const stop = ideal - M * atr;
  if (![piso, ideal, stop].every(Number.isFinite) || piso <= 0 || piso >= techo || stop <= 0) return null;

  const riesgo = M * atr;
  const rrIdeal = (objetivo - ideal) / riesgo;
  const rrActual = (objetivo - precio) / (precio - stop);
  const ganancia = objetivo / ideal - 1;
  const perdida = riesgo / ideal;
  const veredicto: Entrada["veredicto"] = rrIdeal < K || objetivo <= ideal
    ? "evitar"
    : precio <= techo
      ? "comprar"
      : "esperar";
  const motivo = veredicto === "comprar"
    ? `El precio está en el techo calculado de compra y el riesgo/beneficio estimado es ${rrIdeal.toFixed(1)}:1.`
    : veredicto === "esperar"
      ? `El precio supera el techo de compra (${techo.toFixed(2)}); esperar reduce el riesgo para el objetivo estimado.`
      : `El objetivo mediano no compensa el riesgo del stop (riesgo/beneficio ${rrIdeal.toFixed(1)}:1; mínimo ${K}:1).`;
  const nivel = (id: string, rol: Entrada["niveles"][number]["rol"], nombre: string, nota: string, valor: number) => ({
    id, rol, nombre, nota, precio: valor, dist: valor / precio - 1, prob21: probabilidadDeTocar(precio, valor, sigmaMes),
  });
  const niveles: Entrada["niveles"] = [
    nivel("objetivo", "objetivo", "Objetivo 12 meses", "Mediana de la simulación", objetivo),
    nivel("techo", "tope", "Techo de compra", "Mínimo entre precio, límite riesgo/beneficio y valor", techo),
    nivel("ideal", "zona", "Entrada ideal", "Media geométrica entre piso y techo", ideal),
    nivel("piso", "zona", "Piso de la zona", soporte?.nombre ?? "Retroceso de un mes", piso),
  ];
  if (soporte) niveles.push(nivel("soporte", "soporte", soporte.nombre, "Soporte histórico bajo el techo de compra", soporte.precio));
  niveles.push(nivel("stop", "stop", "Stop", `${M} × ATR(14) bajo la entrada ideal`, stop));

  return {
    veredicto, motivo, precio, objetivo, techo, piso, ideal, stop, topeRB, topeValor, atr,
    rrIdeal, rrActual, ganancia, perdida, sigmaMes,
    probTecho21: probabilidadDeTocar(precio, techo, sigmaMes),
    probIdeal21: probabilidadDeTocar(precio, ideal, sigmaMes),
    probPiso21: probabilidadDeTocar(precio, piso, sigmaMes),
    soporte,
    params: { m: M, k: K, margenValor: MARGEN_VALOR },
    niveles,
  };
}
