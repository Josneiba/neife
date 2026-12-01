import type { Candle } from "./motor/types";

export type FuenteId = "binance" | "coinbase" | "stooq" | "yahoo";
export type Mercado = "cripto" | "accion" | "etf" | "divisa";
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

export type VelasOk = { ok: true; velas: Candle[]; tfMs: number; calidad: Calidad; fuente: FuenteInfo; obtenidoEn: number };
export type VelasError = { ok: false; error: string };
export type ResultadoVelas = VelasOk | VelasError;

export const TF_15M = 9e5;
export const TF_1D = 864e5;
