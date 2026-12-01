import type { FuenteId, Mercado } from "./tipos";

/**
 * Reconoce el activo de un enlace (TradingView, Yahoo Finance, Google Finance, Binance, Coinbase, Stooq) o de un símbolo
 * escrito a mano. Es texto puro: NUNCA se pide la dirección pegada desde el servidor, solo se lee. Con eso se arma el
 * gráfico en vivo y se eligen los datos para el análisis.
 */
export type Activo = {
  entrada: string;
  /** Sitio del enlace pegado (sin «www.»), si lo había. */
  sitio: string | null;
  /** Dirección https para mostrar la página original dentro de Neife. */
  urlOriginal: string | null;
  /** Cómo se muestra, p. ej. «AAPL» o «BTC/USD». */
  simbolo: string;
  mercado: Mercado;
  /** Símbolo en formato TradingView, p. ej. «NASDAQ:AAPL». */
  tv: string;
  datos: { fuente: FuenteId; simbolo: string } | null;
  sinDatos?: string;
};
export type Reconocido = { ok: true; activo: Activo } | { ok: false; error: string; urlOriginal: string | null };

const BASES_CRIPTO = new Set(["BTC", "ETH", "SOL", "XRP", "ADA", "DOGE", "BNB", "LTC", "DOT", "AVAX", "LINK", "MATIC", "POL", "SHIB", "TRX", "XLM", "ATOM", "UNI", "NEAR", "APT", "ARB", "OP", "PEPE", "TON", "BCH", "ETC", "FIL", "AAVE", "SUI", "HBAR", "ALGO", "XMR", "USDT", "USDC"]);
const BOLSAS_CRIPTO = new Set(["BINANCE", "COINBASE", "KRAKEN", "BITSTAMP", "BYBIT", "OKX", "BITFINEX", "CRYPTO", "GEMINI", "KUCOIN", "BITGET"]);
const BOLSAS_EEUU = new Set(["NASDAQ", "NYSE", "AMEX", "ARCA", "NYSEARCA", "NYSEAMERICAN", "BATS", "CBOE", "OTC"]);
const OTRAS_BOLSAS = new Set(["BCS", "LSE", "TSX", "TSXV", "XETR", "FWB", "EURONEXT", "MIL", "BME", "SIX", "ASX", "TSE", "HKEX", "SSE", "SZSE", "NSE", "BSE", "BMV", "BVC", "BCBA", "BOVESPA", "BMFBOVESPA"]);
const ETFS = new Set(["SPY", "QQQ", "VOO", "VTI", "IVV", "DIA", "IWM", "EEM", "GLD", "SLV", "TLT", "VEA", "VWO", "ARKK", "XLK", "XLF", "XLE", "XLV", "XLY", "XLP", "VNQ", "AGG", "BND", "SCHD", "VYM", "VT", "VXUS", "IEFA", "IEMG", "EFA", "HYG", "LQD", "SOXX", "SMH", "VIG", "QQQM", "SPLG", "VUG", "VTV"]);
const DIVISAS = new Set(["USD", "CLP", "EUR", "GBP", "JPY", "CHF", "CAD", "AUD", "NZD", "CNY", "HKD", "SGD", "MXN", "BRL", "ARS", "COP", "PEN", "KRW", "INR", "ZAR", "SEK", "NOK", "DKK", "PLN", "TRY", "THB", "IDR", "PHP", "TWD"]);

const SIMBOLO = /^[A-Z0-9.=\/\-_^]{1,20}$/;

const pareja = (base: string, quote: string, bolsa?: string): Activo => {
  const q = quote === "USDC" ? "USD" : quote;
  const enBinance = q === "USDT";
  return {
    entrada: "", sitio: null, urlOriginal: null, simbolo: `${base}/${quote}`, mercado: "cripto",
    tv: `${bolsa && BOLSAS_CRIPTO.has(bolsa) ? bolsa : enBinance ? "BINANCE" : "COINBASE"}:${base}${quote}`,
    datos: enBinance ? { fuente: "binance", simbolo: `${base}USDT` } : { fuente: "coinbase", simbolo: `${base}-${q}` },
  };
};

/** Interpreta un símbolo suelto. Devuelve null si no parece un símbolo. */
export function desdeSimbolo(crudo: string, bolsa?: string): Activo | null {
  const s = crudo.trim().toUpperCase().replace(/\s+/g, "");
  const b = bolsa?.trim().toUpperCase();
  if (!SIMBOLO.test(s)) return null;

  const parDivisas = /^([A-Z]{3})[/-]?([A-Z]{3})(?:=X)?$/.exec(s);
  if (parDivisas && DIVISAS.has(parDivisas[1]!) && DIVISAS.has(parDivisas[2]!) && parDivisas[1] !== parDivisas[2]) {
    const par = `${parDivisas[1]}${parDivisas[2]}`;
    return { entrada: "", sitio: null, urlOriginal: null, simbolo: `${parDivisas[1]}/${parDivisas[2]}`, mercado: "divisa", tv: `FX:${par}`, datos: { fuente: "yahoo", simbolo: `${par}=X` } };
  }

  const par = /^([A-Z0-9]{2,10}?)[-_/]?(USDT|USDC|USD|EUR|BTC)$/.exec(s);
  if (par && (BASES_CRIPTO.has(par[1]!) || (b && BOLSAS_CRIPTO.has(b))) && par[1] !== par[2]) return pareja(par[1]!, par[2]!, b);
  if (BASES_CRIPTO.has(s) && !(b && (BOLSAS_EEUU.has(b) || OTRAS_BOLSAS.has(b)))) return pareja(s, "USD", b);

  if (s.startsWith("^")) return { entrada: "", sitio: null, urlOriginal: null, simbolo: s, mercado: "etf", tv: s.slice(1), datos: null, sinDatos: "Los índices no se analizan con las fuentes gratuitas; el gráfico en vivo sí funciona." };

  const ext = /^([A-Z0-9\-]+)\.([A-Z]{2})$/.exec(s);
  if (ext || (b && OTRAS_BOLSAS.has(b))) {
    const base = ext ? ext[1]! : s;
    const tv = ext?.[2] === "SN" ? `BCS:${base.replace(/-/g, ".")}` : b ? `${b}:${s}` : s;
    return { entrada: "", sitio: null, urlOriginal: null, simbolo: s, mercado: "accion", tv, datos: null, sinDatos: "Las fuentes gratuitas no cubren esa bolsa; el gráfico en vivo sí funciona." };
  }

  if (!/^[A-Z][A-Z0-9]{0,4}(\.[A-Z])?$/.test(s) && !/^[A-Z][A-Z0-9]{0,4}-[A-Z]$/.test(s)) return null;
  const base = s.replace(/[.-][A-Z]$/, "");
  return {
    entrada: "", sitio: null, urlOriginal: null, simbolo: s, mercado: ETFS.has(base) ? "etf" : "accion",
    tv: b && BOLSAS_EEUU.has(b) ? `${b === "NYSEARCA" ? "ARCA" : b}:${s.replace("-", ".")}` : s.replace("-", "."),
    datos: { fuente: "yahoo", simbolo: s.replace(".", "-").toUpperCase() },
  };
}

const AYUDA_SITIO = "Escribe el símbolo (por ejemplo AAPL o BTC-USD) o pega un enlace de TradingView, Yahoo Finance, Google Finance, Binance o Coinbase.";

function aUrl(txt: string): URL | null {
  if (/\s/.test(txt)) return null;
  const conEsquema = /^https?:\/\//i.test(txt) ? txt : /^(www\.[a-z0-9-]+(\.[a-z0-9-]+)+|[a-z0-9-]+(\.[a-z0-9-]+)+\/)/i.test(txt) ? `https://${txt}` : null;
  if (!conEsquema) return null;
  try {
    const u = new URL(conEsquema);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (u.username || u.password || u.port) return null;
    u.protocol = "https:";
    u.hash = "";
    return u;
  } catch {
    return null;
  }
}

const seg = (path: string, i: number) => {
  const p = path.split("/").filter(Boolean)[i];
  if (!p) return undefined;
  try { return decodeURIComponent(p); } catch { return p; }
};

export function reconocer(entrada: string): Reconocido {
  const txt = entrada.trim();
  if (!txt) return { ok: false, error: "Pega un enlace o escribe un símbolo.", urlOriginal: null };
  if (txt.length > 500) return { ok: false, error: "El texto es demasiado largo para ser un enlace o un símbolo.", urlOriginal: null };

  const u = aUrl(txt);
  if (!u) {
    const a = desdeSimbolo(txt.includes(":") ? txt.split(":")[1]! : txt, txt.includes(":") ? txt.split(":")[0] : undefined);
    return a ? { ok: true, activo: { ...a, entrada: txt } } : { ok: false, error: `No reconozco esa entrada como símbolo o enlace. ${AYUDA_SITIO}`, urlOriginal: null };
  }

  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  const dominio = (d: string) => host === d || host.endsWith(`.${d}`);
  const path = u.pathname;
  let a: Activo | null = null;

  if (dominio("tradingview.com")) {
    const q = u.searchParams.get("symbol");
    if (q) {
      const [x, y] = q.includes(":") ? q.split(":") : [undefined, q];
      a = desdeSimbolo(y!, x);
    } else if (seg(path, 0) === "symbols") {
      const t = (seg(path, 1) ?? "").toUpperCase();
      const m = /^([A-Z_]{2,12})-(.+)$/.exec(t);
      a = m && (BOLSAS_CRIPTO.has(m[1]!) || BOLSAS_EEUU.has(m[1]!) || OTRAS_BOLSAS.has(m[1]!)) ? desdeSimbolo(m[2]!, m[1]) : desdeSimbolo(t);
    } else if (seg(path, 0) === "chart") {
      return { ok: false, error: "Ese enlace de gráfico guardado no dice qué activo es. Abre el activo en TradingView y copia el enlace de su página (termina en /symbols/…), o escribe el símbolo.", urlOriginal: u.href };
    }
  } else if (dominio("finance.yahoo.com") || dominio("yahoo.com")) {
    const t = seg(path, 0) === "quote" || seg(path, 0) === "chart" ? seg(path, 1) : undefined;
    if (t) a = desdeSimbolo(t);
  } else if (dominio("google.com") && seg(path, 0) === "finance" && seg(path, 1) === "quote") {
    const [s, x] = (seg(path, 2) ?? "").split(":");
    if (s) a = desdeSimbolo(s, x);
  } else if (dominio("binance.com")) {
    const i = path.split("/").filter(Boolean).indexOf("trade");
    const t = i >= 0 ? seg(path, i + 1) : undefined;
    if (t) a = desdeSimbolo(t, "BINANCE");
  } else if (dominio("coinbase.com")) {
    const partes = path.split("/").filter(Boolean);
    const t = partes.length ? seg(path, partes.length - 1) : undefined;
    if (t) a = desdeSimbolo(t, "COINBASE");
  } else if (dominio("stooq.com")) {
    const s = u.searchParams.get("s");
    if (s) a = desdeSimbolo(s.replace(/\.us$/i, ""));
  } else {
    return { ok: false, error: `No sé leer el activo de ${host}. ${AYUDA_SITIO}`, urlOriginal: u.href };
  }

  if (!a) return { ok: false, error: `No pude sacar el activo de ese enlace. ${AYUDA_SITIO}`, urlOriginal: u.href };
  return { ok: true, activo: { ...a, entrada: txt, sitio: host, urlOriginal: u.href } };
}
