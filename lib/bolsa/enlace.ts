import { buscarExacto, CATALOGO, clave, type EntradaCatalogo } from "./catalogo";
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
  /** Nombre legible («Oro (XAU/USD)», «Apple»), si se conoce. */
  nombre?: string;
  /** Qué se está mirando: unidad, tipo de contrato, moneda. */
  nota?: string;
};
export type Reconocido = { ok: true; activo: Activo } | { ok: false; error: string; urlOriginal: string | null };

const BASES_CRIPTO = new Set(["BTC", "ETH", "SOL", "XRP", "ADA", "DOGE", "BNB", "LTC", "DOT", "AVAX", "LINK", "MATIC", "POL", "SHIB", "TRX", "XLM", "ATOM", "UNI", "NEAR", "APT", "ARB", "OP", "PEPE", "TON", "BCH", "ETC", "FIL", "AAVE", "SUI", "HBAR", "ALGO", "XMR", "USDT", "USDC"]);
const BOLSAS_CRIPTO = new Set(["BINANCE", "COINBASE", "KRAKEN", "BITSTAMP", "BYBIT", "OKX", "BITFINEX", "CRYPTO", "GEMINI", "KUCOIN", "BITGET"]);
const BOLSAS_EEUU = new Set(["NASDAQ", "NYSE", "AMEX", "ARCA", "NYSEARCA", "NYSEAMERICAN", "BATS", "CBOE", "OTC"]);
const OTRAS_BOLSAS = new Set(["BCS", "LSE", "TSX", "TSXV", "XETR", "FWB", "EURONEXT", "MIL", "BME", "SIX", "ASX", "TSE", "HKEX", "SSE", "SZSE", "NSE", "BSE", "BMV", "BVC", "BCBA", "BOVESPA", "BMFBOVESPA"]);
const ETFS = new Set(["SPY", "QQQ", "VOO", "VTI", "IVV", "DIA", "IWM", "EEM", "GLD", "SLV", "TLT", "VEA", "VWO", "ARKK", "XLK", "XLF", "XLE", "XLV", "XLY", "XLP", "VNQ", "AGG", "BND", "SCHD", "VYM", "VT", "VXUS", "IEFA", "IEMG", "EFA", "HYG", "LQD", "SOXX", "SMH", "VIG", "QQQM", "SPLG", "VUG", "VTV"]);
const DIVISAS = new Set(["USD", "CLP", "EUR", "GBP", "JPY", "CHF", "CAD", "AUD", "NZD", "CNY", "HKD", "SGD", "MXN", "BRL", "ARS", "COP", "PEN", "KRW", "INR", "ZAR", "SEK", "NOK", "DKK", "PLN", "TRY", "THB", "IDR", "PHP", "TWD", "UYU", "BOB", "PYG", "DOP", "CRC", "GTQ", "HNL", "NIO", "PAB", "AED", "SAR", "ILS", "CZK", "HUF", "RON", "RUB", "EGP", "VND", "MYR", "UAH", "KZT"]);
/** Sufijos de bolsa que Yahoo Finance entiende (SN = Santiago, L = Londres, TO = Toronto, SA = São Paulo…). */
const SUFIJOS_YAHOO = new Set(["SN", "L", "TO", "V", "MX", "SA", "BA", "DE", "F", "PA", "MC", "MI", "AS", "BR", "LS", "SW", "ST", "HE", "OL", "CO", "AX", "NZ", "HK", "T", "KS", "KQ", "TW", "SS", "SZ", "NS", "BO", "SI", "JK", "KL", "BK", "TA", "JO", "VI", "WA", "IS", "CN", "NYB"]);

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

/** Datos de la ficha del catálogo (nombre, nota, tipo de mercado y símbolo de TradingView) sobre un activo ya reconocido. */
function conFicha(a: Activo, x: EntradaCatalogo): Activo {
  return {
    ...a,
    datos: x.sinDatos ? null : a.datos,
    simbolo: x.mercado === "divisa" || x.mercado === "cripto" ? a.simbolo : x.simbolo,
    mercado: x.mercado,
    tv: x.tv,
    nombre: x.nombre,
    ...(x.nota ? { nota: x.nota } : {}),
    ...(x.sinDatos ? { sinDatos: x.sinDatos } : {}),
  };
}

/** Busca la ficha de un activo ya reconocido, por su símbolo de Yahoo o el que se muestra. */
function fichaDe(a: Activo): EntradaCatalogo | undefined {
  const ids = new Set([clave(a.simbolo), clave(a.datos?.simbolo ?? "")]);
  return CATALOGO.find((x) => ids.has(clave(x.simbolo)) || ids.has(clave(x.yahoo ?? "")));
}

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

  // Índices («^GSPC», «^IPSA»): Yahoo entrega su historial como el de cualquier otro activo.
  if (/^\^[A-Z0-9]{1,10}$/.test(s)) return { entrada: "", sitio: null, urlOriginal: null, simbolo: s, mercado: "indice", tv: s.slice(1), datos: { fuente: "yahoo", simbolo: s } };
  // Futuros de materias primas («GC=F» oro, «CL=F» petróleo, «HG=F» cobre…).
  if (/^[A-Z0-9]{1,4}=F$/.test(s)) return { entrada: "", sitio: null, urlOriginal: null, simbolo: s, mercado: "materia", tv: s.replace("=F", "1!"), datos: { fuente: "yahoo", simbolo: s } };

  // Acciones de otras bolsas con sufijo de Yahoo («FALABELLA.SN», «VOD.L», «SHOP.TO»).
  const ext = /^([A-Z0-9\-]+)\.([A-Z]{1,3})$/.exec(s);
  if (ext && SUFIJOS_YAHOO.has(ext[2]!)) {
    const base = ext[1]!;
    const tv = ext[2] === "SN" ? `BCS:${base.replace(/-/g, ".")}` : s;
    return { entrada: "", sitio: null, urlOriginal: null, simbolo: s, mercado: ext[2] === "NYB" ? "indice" : "accion", tv, datos: { fuente: "yahoo", simbolo: s } };
  }
  if (b && OTRAS_BOLSAS.has(b)) {
    const yahooSufijo = b === "BCS" ? ".SN" : b === "LSE" ? ".L" : b === "TSX" ? ".TO" : b === "XETR" ? ".DE" : b === "ASX" ? ".AX" : b === "BMV" ? ".MX" : b === "BOVESPA" || b === "BMFBOVESPA" ? ".SA" : null;
    const simboloYahoo = yahooSufijo && !s.includes(".") ? `${s.replace(/\./g, "-")}${yahooSufijo}` : null;
    return { entrada: "", sitio: null, urlOriginal: null, simbolo: simboloYahoo ?? s, mercado: "accion", tv: `${b}:${s}`, datos: simboloYahoo ? { fuente: "yahoo", simbolo: simboloYahoo } : null, ...(simboloYahoo ? {} : { sinDatos: "Esa bolsa no tiene datos gratuitos para el análisis; el gráfico en vivo sí funciona." }) };
  }

  if (!/^[A-Z][A-Z0-9]{0,4}(\.[A-Z])?$/.test(s) && !/^[A-Z][A-Z0-9]{0,4}-[A-Z]$/.test(s)) return null;
  const base = s.replace(/[.-][A-Z]$/, "");
  return {
    entrada: "", sitio: null, urlOriginal: null, simbolo: s, mercado: ETFS.has(base) ? "etf" : "accion",
    tv: b && BOLSAS_EEUU.has(b) ? `${b === "NYSEARCA" ? "ARCA" : b}:${s.replace("-", ".")}` : s.replace("-", "."),
    datos: { fuente: "yahoo", simbolo: s.replace(".", "-").toUpperCase() },
  };
}

const AYUDA_SITIO = "Escribe un nombre (oro, dólar, Apple, S&P 500), un símbolo (AAPL, BTC-USD, GC=F) o pega un enlace de TradingView, Yahoo Finance, Google Finance, Binance o Coinbase.";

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
    // 1) Nombres y alias conocidos («oro», «dólar», «S&P 500», «Falabella»): se entienden sin saber el símbolo.
    const conocido = buscarExacto(txt);
    if (conocido && txt.trim().toUpperCase() !== conocido.simbolo.toUpperCase()) {
      const base = desdeSimbolo(conocido.yahoo ?? conocido.simbolo);
      if (base) return { ok: true, activo: { ...conFicha(base, conocido), entrada: txt } };
    }
    // 2) Un símbolo escrito tal cual («AAPL», «GC=F», «BTC-USD»), con su ficha si la tenemos.
    const a = desdeSimbolo(txt.includes(":") ? txt.split(":")[1]! : txt, txt.includes(":") ? txt.split(":")[0] : undefined);
    const ficha = a ? fichaDe(a) : undefined;
    return a ? { ok: true, activo: { ...(ficha ? conFicha(a, ficha) : a), entrada: txt } } : { ok: false, error: `No reconozco esa entrada como símbolo o enlace. ${AYUDA_SITIO}`, urlOriginal: null };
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
