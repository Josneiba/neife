import { parseYahoo, parseYahooMeta } from "./fuentes";
import { pedirJson } from "./busqueda";
import type { Mercado } from "./tipos";

/**
 * «Mercado ahora»: precio, variación del día y mini gráfico de acciones, cripto, divisas y materias primas. Se arma con
 * datos públicos de Yahoo; si un símbolo no responde, simplemente no aparece. Nada se inventa ni se rellena.
 */
export type Movimiento = { q: string; simbolo: string; nombre: string; mercado: Mercado; precio: number; cambioPct: number; serie: number[]; moneda: string | null };
export type CategoriaMov = { id: string; nombre: string; items: Movimiento[] };

type Def = { y: string; q: string; s: string; n: string; m: Mercado };
const d = (y: string, q: string, s: string, n: string, m: Mercado): Def => ({ y, q, s, n, m });
export const GRUPOS: Array<{ id: string; nombre: string; items: Def[] }> = [
  { id: "cripto", nombre: "Cripto", items: [d("BTC-USD", "BTC-USD", "BTC", "Bitcoin", "cripto"), d("ETH-USD", "ETH-USD", "ETH", "Ethereum", "cripto"), d("SOL-USD", "SOL-USD", "SOL", "Solana", "cripto"), d("XRP-USD", "XRP-USD", "XRP", "XRP", "cripto"), d("DOGE-USD", "DOGE-USD", "DOGE", "Dogecoin", "cripto"), d("ADA-USD", "ADA-USD", "ADA", "Cardano", "cripto"), d("LTC-USD", "LTC-USD", "LTC", "Litecoin", "cripto"), d("LINK-USD", "LINK-USD", "LINK", "Chainlink", "cripto"), d("AVAX-USD", "AVAX-USD", "AVAX", "Avalanche", "cripto")] },
  { id: "tech", nombre: "Tecnológicas", items: [d("NVDA", "NVDA", "NVDA", "NVIDIA", "accion"), d("AAPL", "AAPL", "AAPL", "Apple", "accion"), d("MSFT", "MSFT", "MSFT", "Microsoft", "accion"), d("TSLA", "TSLA", "TSLA", "Tesla", "accion"), d("META", "META", "META", "Meta", "accion"), d("AMD", "AMD", "AMD", "AMD", "accion"), d("GOOGL", "GOOGL", "GOOGL", "Alphabet", "accion"), d("AMZN", "AMZN", "AMZN", "Amazon", "accion"), d("NFLX", "NFLX", "NFLX", "Netflix", "accion"), d("INTC", "INTC", "INTC", "Intel", "accion")] },
  { id: "chile", nombre: "Chile", items: [d("^IPSA", "IPSA", "IPSA", "IPSA", "indice"), d("SQM-B.SN", "SQM-B", "SQM-B", "SQM serie B", "accion"), d("FALABELLA.SN", "FALABELLA", "FALABELLA", "Falabella", "accion"), d("COPEC.SN", "COPEC", "COPEC", "Copec", "accion"), d("CHILE.SN", "CHILE", "CHILE", "Banco de Chile", "accion"), d("CENCOSUD.SN", "CENCOSUD", "CENCOSUD", "Cencosud", "accion"), d("BCI.SN", "BCI", "BCI", "Banco BCI", "accion"), d("BSANTANDER.SN", "BSANTANDER", "BSANTANDER", "Banco Santander Chile", "accion"), d("ENELAM.SN", "ENELAM", "ENELAM", "Enel Américas", "accion"), d("CMPC.SN", "CMPC", "CMPC", "CMPC", "accion")] },
  { id: "acciones", nombre: "Acciones globales", items: [d("COIN", "COIN", "COIN", "Coinbase", "accion"), d("PLTR", "PLTR", "PLTR", "Palantir", "accion"), d("BA", "BA", "BA", "Boeing", "accion"), d("SMCI", "SMCI", "SMCI", "Super Micro", "accion"), d("JPM", "JPM", "JPM", "JPMorgan Chase", "accion"), d("WMT", "WMT", "WMT", "Walmart", "accion"), d("XOM", "XOM", "XOM", "ExxonMobil", "accion"), d("JNJ", "JNJ", "JNJ", "Johnson & Johnson", "accion")] },
  { id: "indices", nombre: "Índices globales", items: [d("^GSPC", "S&P 500", "S&P 500", "S&P 500", "indice"), d("^IXIC", "Nasdaq", "NASDAQ", "Nasdaq Composite", "indice"), d("^DJI", "Dow Jones", "DOW", "Dow Jones", "indice"), d("^STOXX50E", "Euro Stoxx 50", "EURO STOXX 50", "Euro Stoxx 50", "indice"), d("^N225", "Nikkei 225", "NIKKEI 225", "Nikkei 225", "indice"), d("^FTSE", "FTSE 100", "FTSE 100", "FTSE 100", "indice")] },
  { id: "divisas", nombre: "Divisas", items: [d("USDCLP=X", "USDCLP", "USD/CLP", "Dólar / peso chileno", "divisa"), d("EURUSD=X", "EURUSD", "EUR/USD", "Euro / dólar", "divisa"), d("USDJPY=X", "USDJPY", "USD/JPY", "Dólar / yen", "divisa"), d("GBPUSD=X", "GBPUSD", "GBP/USD", "Libra / dólar", "divisa"), d("USDBRL=X", "USDBRL", "USD/BRL", "Dólar / real", "divisa"), d("USDMXN=X", "USDMXN", "USD/MXN", "Dólar / peso mexicano", "divisa"), d("USDCHF=X", "USDCHF", "USD/CHF", "Dólar / franco suizo", "divisa"), d("USDCAD=X", "USDCAD", "USD/CAD", "Dólar / dólar canadiense", "divisa"), d("AUDUSD=X", "AUDUSD", "AUD/USD", "Dólar australiano / dólar", "divisa"), d("USDCNY=X", "USDCNY", "USD/CNY", "Dólar / yuan", "divisa")] },
  { id: "materias", nombre: "Materias primas", items: [d("GC=F", "oro", "ORO", "Oro", "materia"), d("SI=F", "plata", "PLATA", "Plata", "materia"), d("HG=F", "cobre", "COBRE", "Cobre", "materia"), d("CL=F", "petroleo", "WTI", "Petróleo WTI", "materia"), d("NG=F", "gas natural", "GAS", "Gas natural", "materia"), d("PL=F", "platino", "PLATINO", "Platino", "materia"), d("BZ=F", "brent", "BRENT", "Petróleo Brent", "materia"), d("PA=F", "paladio", "PALADIO", "Paladio", "materia"), d("ZC=F", "maiz", "MAÍZ", "Maíz", "materia"), d("ZS=F", "soja", "SOJA", "Soja", "materia")] },
];

/** Convierte la respuesta del gráfico de Yahoo (30 días) en precio, variación del día y serie para el mini gráfico. */
export function resumirMovimiento(payload: unknown): { precio: number; cambioPct: number; serie: number[]; moneda: string | null } | null {
  try {
    const velas = parseYahoo(payload).filter((v) => Number.isFinite(v.c) && v.c > 0);
    if (velas.length < 3) return null;
    const meta = parseYahooMeta(payload);
    const ult = velas[velas.length - 1]!, previa = velas[velas.length - 2]!;
    const vivo = meta?.precio && meta.precio > 0 && meta.precioT && meta.precioT >= ult.t ? meta.precio : null;
    const precio = vivo ?? ult.c;
    const base = vivo ? ult.c : previa.c;
    if (!(base > 0)) return null;
    const serie = velas.slice(-20).map((v) => v.c);
    if (vivo) serie.push(vivo);
    return { precio, cambioPct: (precio / base - 1) * 100, serie, moneda: meta?.moneda ?? null };
  } catch {
    return null;
  }
}

async function uno(x: Def): Promise<Movimiento | null> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(x.y)}?interval=1d&range=1mo`;
  const r = resumirMovimiento(await pedirJson(url, 5000, 60));
  return r ? { q: x.q, simbolo: x.s, nombre: x.n, mercado: x.m, ...r } : null;
}

export async function traerMovimientos(): Promise<CategoriaMov[]> {
  const todos = [...new Map(GRUPOS.flatMap((g) => g.items).map((x) => [x.y, x])).values()];
  const res = new Map<string, Movimiento>();
  await Promise.all(todos.map(async (x) => { const m = await uno(x); if (m) res.set(x.y, m); }));
  const cats: CategoriaMov[] = [];
  const movidos = [...res.values()].filter((m) => m.mercado !== "indice").sort((a, b) => Math.abs(b.cambioPct) - Math.abs(a.cambioPct)).slice(0, 6);
  if (movidos.length >= 3) cats.push({ id: "mov", nombre: "Mayores movimientos", items: movidos });
  for (const g of GRUPOS) {
    const items = g.items.map((x) => res.get(x.y)).filter((m): m is Movimiento => Boolean(m));
    if (items.length >= 3) cats.push({ id: g.id, nombre: g.nombre, items });
  }
  return cats;
}
