import type { Candle } from "./motor/types";

export type FuenteId = "binance" | "coinbase" | "stooq" | "yahoo";
/** materia: oro, petróleo, cobre… (futuros); indice: S&P 500, IPSA… (no se compran directamente, se miran). */
export type Mercado = "cripto" | "accion" | "etf" | "divisa" | "materia" | "indice";
/** intradia: velas de 15 min; swing: velas diarias (días a semanas); largo: años. */
export type Horizonte = "intradia" | "swing" | "largo";

export type FuenteInfo = {
  id: FuenteId;
  nombre: string;
  mercados: Mercado[];
  intradia: boolean;
  nota: string;
  url: string;
};

export type Calidad = { invalidas: number; duplicadas: number; huecos: number; velasFaltantes: number };

/** Datos de la ficha que algunos proveedores entregan junto con las velas (Yahoo: nombre, moneda, bolsa, cotización actual…). */
export type MetaActivo = {
  nombre: string | null; moneda: string | null; bolsa: string | null; tipo: string | null;
  precio: number | null; precioT: number | null;
  max52: number | null; min52: number | null; maxDia: number | null; minDia: number | null; volumen: number | null;
};

export type VelasOk = { ok: true; velas: Candle[]; tfMs: number; calidad: Calidad; fuente: FuenteInfo; obtenidoEn: number; meta: MetaActivo | null };
export type VelasError = { ok: false; error: string };
export type ResultadoVelas = VelasOk | VelasError;

export const TF_15M = 9e5;
export const TF_1D = 864e5;
