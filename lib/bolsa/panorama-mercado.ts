import { GRUPOS } from "./movimientos";
import { pedirJson } from "./busqueda";
import { parseYahoo, parseYahooMeta } from "./fuentes";

export type RangoHistoricoMercado = { bajo: number; medio: number; alto: number; muestras: number; probabilidadAlza: number };
export type ReferenciaMercado = {
  simbolo: string;
  nombre: string;
  moneda: string | null;
  precio: number;
  apertura: number;
  cierre: number;
  cierreAnterior: number;
  variacionDia: number;
  desdeApertura: number;
  semana: number | null;
  mes: number | null;
  fechaSesion: number;
  actualizado: number;
  rangoSemana: RangoHistoricoMercado | null;
  rangoMes: RangoHistoricoMercado | null;
};

const PASOS_SEMANA = 5;
const PASOS_MES = 21;
const INDICES_SESION = new Set(["^GSPC", "^IXIC", "^DJI"]);
const cuantil = (valores: number[], q: number): number => {
  const posicion = (valores.length - 1) * q;
  const abajo = Math.floor(posicion);
  return valores[abajo]! + (valores[Math.min(abajo + 1, valores.length - 1)]! - valores[abajo]!) * (posicion - abajo);
};

export function rangoHistoricoMercado(cierres: number[], pasos: number): RangoHistoricoMercado | null {
  if (!Number.isSafeInteger(pasos) || pasos < 1) return null;
  const validos = cierres.filter((x) => Number.isFinite(x) && x > 0);
  const rendimientos: number[] = [];
  for (let i = pasos; i < validos.length; i++) rendimientos.push(validos[i]! / validos[i - pasos]! - 1);
  if (rendimientos.length < Math.max(40, pasos * 3)) return null;
  rendimientos.sort((a, b) => a - b);
  return {
    bajo: cuantil(rendimientos, 0.1) * 100,
    medio: cuantil(rendimientos, 0.5) * 100,
    alto: cuantil(rendimientos, 0.9) * 100,
    muestras: rendimientos.length,
    probabilidadAlza: rendimientos.filter((x) => x > 0).length / rendimientos.length,
  };
}

export function resumirReferenciaMercado(def: { y: string; s: string; n: string }, payload: unknown): ReferenciaMercado | null {
  try {
    const velas = parseYahoo(payload).filter((v) => Number.isFinite(v.c) && v.c > 0);
    if (velas.length < PASOS_MES + 2) return null;
    const meta = parseYahooMeta(payload);
    const ultima = velas[velas.length - 1]!;
    const previa = velas[velas.length - 2]!;
    const precioVivo = meta?.precio && meta.precio > 0 && meta.precioT && meta.precioT >= ultima.t ? meta.precio : null;
    const precio = precioVivo ?? ultima.c;
    const semana = velas[velas.length - PASOS_SEMANA - 1]?.c;
    const mes = velas[velas.length - PASOS_MES - 1]?.c;
    const cierresCompletos = velas.slice(0, -1).map((v) => v.c);
    if (!(ultima.o > 0 && previa.c > 0 && precio > 0)) return null;
    return {
      simbolo: def.s,
      nombre: def.n,
      moneda: meta?.moneda ?? null,
      precio,
      apertura: ultima.o,
      cierre: ultima.c,
      cierreAnterior: previa.c,
      variacionDia: (precio / previa.c - 1) * 100,
      desdeApertura: (precio / ultima.o - 1) * 100,
      semana: semana && semana > 0 ? (precio / semana - 1) * 100 : null,
      mes: mes && mes > 0 ? (precio / mes - 1) * 100 : null,
      fechaSesion: ultima.t,
      actualizado: precioVivo && meta?.precioT ? meta.precioT : ultima.t,
      rangoSemana: rangoHistoricoMercado(cierresCompletos, PASOS_SEMANA),
      rangoMes: rangoHistoricoMercado(cierresCompletos, PASOS_MES),
    };
  } catch {
    return null;
  }
}

export async function traerPanoramaMercado(): Promise<ReferenciaMercado[]> {
  const grupo = GRUPOS.find((x) => x.id === "indices");
  if (!grupo) return [];
  const indices = grupo.items.filter((x) => INDICES_SESION.has(x.y));
  const datos = await Promise.all(indices.map(async (x) => {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(x.y)}?interval=1d&range=1y`;
    return resumirReferenciaMercado(x, await pedirJson(url, 6000, 60));
  }));
  return datos.filter((x): x is ReferenciaMercado => x !== null);
}
