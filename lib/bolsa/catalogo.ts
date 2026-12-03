import type { Mercado } from "./tipos";

/**
 * Catálogo de activos conocidos por nombre, alias o símbolo, para que el buscador entienda «oro», «dólar», «cobre»,
 * «S&P 500», «Falabella» o «bitcoin» sin que la persona sepa el símbolo técnico. Es texto puro: no llama a ningún
 * servicio. Lo que no esté aquí se busca después en Yahoo Finance (ver busqueda.ts).
 *
 * Los símbolos son los de Yahoo Finance (la fuente de velas): «GC=F» es el futuro del oro, «^GSPC» el S&P 500,
 * «USDCLP=X» el dólar en pesos chilenos y «FALABELLA.SN» una acción de la bolsa de Santiago.
 */
export type EntradaCatalogo = {
  /** Texto del símbolo para analizar (lo que se escribe en el buscador). */
  simbolo: string;
  nombre: string;
  mercado: Mercado;
  grupo: "Metales" | "Energía" | "Agrícolas" | "Índices" | "Divisas" | "Cripto" | "Acciones" | "Chile" | "ETF";
  /** Otros nombres y escrituras que la gente usa. */
  alias: string[];
  /** Cómo se muestra el símbolo en pantalla y en TradingView. */
  tv: string;
  /** Símbolo en Yahoo Finance, si no es el mismo que `simbolo`. */
  yahoo?: string;
  /** Aviso cuando no hay una serie automática disponible para este activo. */
  sinDatos?: string;
  /** Una frase que explica qué se está mirando (unidad, tipo de contrato, moneda). */
  nota?: string;
};

const e = (
  grupo: EntradaCatalogo["grupo"], mercado: Mercado, simbolo: string, nombre: string, tv: string, alias: string[], nota?: string, yahoo?: string, sinDatos?: string,
): EntradaCatalogo => ({ grupo, mercado, simbolo, nombre, tv, alias, nota, yahoo, sinDatos });

const FUTURO = "Futuro continuo; el precio al contado puede diferir un poco.";

export const CATALOGO: EntradaCatalogo[] = [
  // ---- Metales ----
  e("Metales", "materia", "GC=F", "Oro (XAU/USD)", "COMEX:GC1!", ["oro", "gold", "xau", "xauusd", "xau/usd", "xau-usd", "oro usd", "oro dolar", "oro dólares", "gold usd", "onza de oro"], `Dólares por onza troy. ${FUTURO}`),
  e("Metales", "materia", "SI=F", "Plata (XAG/USD)", "COMEX:SI1!", ["plata", "silver", "xag", "xagusd", "xag/usd", "plata usd", "silver usd"], `Dólares por onza troy. ${FUTURO}`),
  e("Metales", "materia", "HG=F", "Cobre", "COMEX:HG1!", ["cobre", "copper", "cobre usd", "libra de cobre"], `Dólares por libra. ${FUTURO} Chile es el mayor productor del mundo.`),
  e("Metales", "materia", "PL=F", "Platino (XPT/USD)", "NYMEX:PL1!", ["platino", "platinum", "xpt", "xptusd", "xpt/usd"], `Dólares por onza troy. ${FUTURO}`),
  e("Metales", "materia", "PA=F", "Paladio (XPD/USD)", "NYMEX:PA1!", ["paladio", "palladium", "xpd", "xpdusd", "xpd/usd"], `Dólares por onza troy. ${FUTURO}`),
  // ---- Energía ----
  e("Energía", "materia", "CL=F", "Petróleo WTI", "NYMEX:CL1!", ["petroleo", "petróleo", "wti", "crudo", "oil", "petroleo wti", "petróleo wti", "crude oil", "west texas"], `Dólares por barril. ${FUTURO}`),
  e("Energía", "materia", "BZ=F", "Petróleo Brent", "NYMEX:BZ1!", ["brent", "petroleo brent", "petróleo brent", "brent oil"], `Dólares por barril. ${FUTURO}`),
  e("Energía", "materia", "NG=F", "Gas natural", "NYMEX:NG1!", ["gas natural", "gas", "natural gas", "henry hub"], `Dólares por millón de BTU. ${FUTURO}`),
  // ---- Agrícolas ----
  e("Agrícolas", "materia", "ZC=F", "Maíz", "CBOT:ZC1!", ["maiz", "maíz", "corn"], FUTURO),
  e("Agrícolas", "materia", "ZS=F", "Soja", "CBOT:ZS1!", ["soja", "soya", "soybean", "soybeans"], FUTURO),
  e("Agrícolas", "materia", "ZW=F", "Trigo", "CBOT:ZW1!", ["trigo", "wheat"], FUTURO),
  e("Agrícolas", "materia", "KC=F", "Café", "ICEUS:KC1!", ["cafe", "café", "coffee"], FUTURO),
  e("Agrícolas", "materia", "SB=F", "Azúcar", "ICEUS:SB1!", ["azucar", "azúcar", "sugar"], FUTURO),
  // ---- Índices ----
  e("Índices", "indice", "^GSPC", "S&P 500", "SP:SPX", ["sp500", "s&p 500", "s&p500", "s&p", "sp 500", "spx", "gspc", "standard and poors", "standard & poor's"], "Índice de las 500 mayores empresas de EE. UU. No se compra directamente: se mira."),
  e("Índices", "indice", "^IXIC", "Nasdaq Composite", "NASDAQ:IXIC", ["nasdaq", "nasdaq composite", "ixic", "nasdaq 100 composite"], "Índice de las empresas listadas en Nasdaq. No se compra directamente."),
  e("Índices", "indice", "^NDX", "Nasdaq 100", "NASDAQ:NDX", ["nasdaq 100", "nasdaq100", "ndx", "us100"], "Las 100 mayores no financieras de Nasdaq. No se compra directamente."),
  e("Índices", "indice", "^DJI", "Dow Jones", "DJ:DJI", ["dow jones", "dow", "dji", "dowjones", "us30", "dow jones industrial"], "30 grandes empresas de EE. UU. No se compra directamente."),
  e("Índices", "indice", "^RUT", "Russell 2000", "TVC:RUT", ["russell", "russell 2000", "rut", "russell2000", "small caps"], "Pequeñas empresas de EE. UU. No se compra directamente."),
  e("Índices", "indice", "^VIX", "VIX (volatilidad)", "CBOE:VIX", ["vix", "volatilidad", "indice del miedo", "índice del miedo", "fear index"], "Volatilidad esperada del S&P 500. No es un activo que se compre."),
  e("Índices", "indice", "^IPSA", "IPSA (Chile)", "TVC:IPSA", ["ipsa", "bolsa de santiago", "bolsa chilena", "indice chileno", "índice chileno", "ipsa chile"], "Las 30 acciones más transadas de la Bolsa de Santiago. No se compra directamente.", undefined, "La fuente pública disponible no ofrece un historial descargable del IPSA. Puedes buscar ECH, un ETF chileno que no replica exactamente el índice, o importar una serie histórica en la pestaña Datos."),
  e("Índices", "indice", "^BVSP", "Ibovespa (Brasil)", "BMFBOVESPA:IBOV", ["bovespa", "ibovespa", "ibov", "bolsa de brasil", "bolsa brasil"]),
  e("Índices", "indice", "^MXX", "S&P/BMV IPC (México)", "BMV:ME", ["ipc mexico", "ipc méxico", "bmv", "bolsa mexicana", "bolsa de mexico", "ipc"]),
  e("Índices", "indice", "^MERV", "Merval (Argentina)", "BCBA:IMV", ["merval", "bolsa argentina", "bolsa de argentina"]),
  e("Índices", "indice", "^FTSE", "FTSE 100 (Reino Unido)", "TVC:UKX", ["ftse", "ftse 100", "ftse100", "footsie"]),
  e("Índices", "indice", "^GDAXI", "DAX (Alemania)", "XETR:DAX", ["dax", "dax 40", "gdaxi", "dax alemania"]),
  e("Índices", "indice", "^FCHI", "CAC 40 (Francia)", "EURONEXT:PX1", ["cac", "cac 40", "cac40", "fchi"]),
  e("Índices", "indice", "^IBEX", "IBEX 35 (España)", "BME:IBC", ["ibex", "ibex 35", "ibex35"], undefined, "^IBEX"),
  e("Índices", "indice", "^STOXX50E", "Euro Stoxx 50", "TVC:SX5E", ["eurostoxx", "euro stoxx", "euro stoxx 50", "eurostoxx50", "stoxx50"]),
  e("Índices", "indice", "^N225", "Nikkei 225 (Japón)", "TVC:NI225", ["nikkei", "nikkei 225", "nikkei225", "n225"]),
  e("Índices", "indice", "^HSI", "Hang Seng (Hong Kong)", "TVC:HSI", ["hang seng", "hangseng", "hsi"]),
  e("Índices", "indice", "000001.SS", "Shanghai Composite", "SSE:000001", ["shanghai", "shanghai composite", "sse", "bolsa china", "bolsa de china"]),
  e("Índices", "indice", "^KS11", "KOSPI (Corea del Sur)", "KRX:KOSPI", ["kospi", "ks11"]),
  // ---- Divisas ----
  e("Divisas", "divisa", "USD/CLP", "Dólar en pesos chilenos (USD/CLP)", "FX_IDC:USDCLP", ["dolar", "dólar", "dolares", "dólares", "usd", "usdclp", "usd/clp", "dolar chileno", "dólar chileno", "dolar peso", "dólar peso", "dolar en pesos", "dólar en pesos", "peso chileno", "clp", "usd clp", "dolar hoy", "dólar hoy"], "Pesos chilenos por 1 dólar."),
  e("Divisas", "divisa", "EUR/USD", "Euro en dólares (EUR/USD)", "FX:EURUSD", ["euro", "euros", "eur", "eurusd", "eur/usd", "euro dolar", "euro dólar", "euro usd"], "Dólares por 1 euro."),
  e("Divisas", "divisa", "EUR/CLP", "Euro en pesos chilenos (EUR/CLP)", "FX_IDC:EURCLP", ["eurclp", "eur/clp", "euro peso", "euro en pesos", "euro chileno", "euro clp"], "Pesos chilenos por 1 euro."),
  e("Divisas", "divisa", "GBP/USD", "Libra esterlina (GBP/USD)", "FX:GBPUSD", ["libra", "libra esterlina", "libras", "gbp", "gbpusd", "gbp/usd", "pound", "sterling"], "Dólares por 1 libra."),
  e("Divisas", "divisa", "USD/JPY", "Yen japonés (USD/JPY)", "FX:USDJPY", ["yen", "yenes", "jpy", "usdjpy", "usd/jpy", "yen japones", "yen japonés"], "Yenes por 1 dólar."),
  e("Divisas", "divisa", "USD/CHF", "Franco suizo (USD/CHF)", "FX:USDCHF", ["franco suizo", "franco", "chf", "usdchf", "usd/chf", "swiss franc"], "Francos por 1 dólar."),
  e("Divisas", "divisa", "USD/CAD", "Dólar canadiense (USD/CAD)", "FX:USDCAD", ["dolar canadiense", "dólar canadiense", "cad", "usdcad", "usd/cad", "loonie"], "Dólares canadienses por 1 dólar."),
  e("Divisas", "divisa", "AUD/USD", "Dólar australiano (AUD/USD)", "FX:AUDUSD", ["dolar australiano", "dólar australiano", "aud", "audusd", "aud/usd", "aussie"], "Dólares por 1 dólar australiano."),
  e("Divisas", "divisa", "USD/CNY", "Yuan chino (USD/CNY)", "FX_IDC:USDCNY", ["yuan", "renminbi", "rmb", "cny", "usdcny", "usd/cny", "yuan chino"], "Yuanes por 1 dólar."),
  e("Divisas", "divisa", "USD/MXN", "Peso mexicano (USD/MXN)", "FX:USDMXN", ["peso mexicano", "mxn", "usdmxn", "usd/mxn"], "Pesos mexicanos por 1 dólar."),
  e("Divisas", "divisa", "USD/BRL", "Real brasileño (USD/BRL)", "FX:USDBRL", ["real", "real brasileño", "real brasileno", "reales", "brl", "usdbrl", "usd/brl"], "Reales por 1 dólar."),
  e("Divisas", "divisa", "USD/ARS", "Peso argentino (USD/ARS)", "FX_IDC:USDARS", ["peso argentino", "ars", "usdars", "usd/ars"], "Pesos argentinos por 1 dólar (cotización oficial)."),
  e("Divisas", "divisa", "USD/PEN", "Sol peruano (USD/PEN)", "FX_IDC:USDPEN", ["sol peruano", "soles", "pen", "usdpen", "usd/pen"], "Soles por 1 dólar."),
  e("Divisas", "divisa", "USD/COP", "Peso colombiano (USD/COP)", "FX_IDC:USDCOP", ["peso colombiano", "usdcop", "usd/cop"], "Pesos colombianos por 1 dólar."),
  e("Divisas", "divisa", "USD/UYU", "Peso uruguayo (USD/UYU)", "FX_IDC:USDUYU", ["peso uruguayo", "uyu", "usduyu", "usd/uyu"], "Pesos uruguayos por 1 dólar."),
  e("Divisas", "divisa", "USD/KRW", "Won surcoreano (USD/KRW)", "FX_IDC:USDKRW", ["won", "krw", "usdkrw", "usd/krw", "won coreano"], "Wones por 1 dólar."),
  e("Divisas", "divisa", "USD/INR", "Rupia india (USD/INR)", "FX_IDC:USDINR", ["rupia", "inr", "usdinr", "usd/inr", "rupia india"], "Rupias por 1 dólar."),
  e("Divisas", "divisa", "DX-Y.NYB", "Índice dólar (DXY)", "TVC:DXY", ["dxy", "indice dolar", "índice dólar", "indice del dolar", "índice del dólar", "dollar index"], "Fuerza del dólar frente a una canasta de monedas. No se compra directamente."),
  // ---- Cripto ----
  e("Cripto", "cripto", "BTC-USD", "Bitcoin (BTC/USD)", "COINBASE:BTCUSD", ["bitcoin", "btc", "bitcoin usd", "btcusd", "bitcoin dolar", "bitcoin dólar"]),
  e("Cripto", "cripto", "ETH-USD", "Ethereum (ETH/USD)", "COINBASE:ETHUSD", ["ethereum", "eth", "ether", "ethusd"]),
  e("Cripto", "cripto", "SOL-USD", "Solana (SOL/USD)", "COINBASE:SOLUSD", ["solana", "sol usd", "solusd"]),
  e("Cripto", "cripto", "XRP-USD", "XRP (XRP/USD)", "COINBASE:XRPUSD", ["xrp", "ripple", "xrpusd"]),
  e("Cripto", "cripto", "DOGE-USD", "Dogecoin (DOGE/USD)", "COINBASE:DOGEUSD", ["dogecoin", "doge", "dogeusd"]),
  e("Cripto", "cripto", "ADA-USD", "Cardano (ADA/USD)", "COINBASE:ADAUSD", ["cardano", "ada", "adausd"]),
  e("Cripto", "cripto", "LTC-USD", "Litecoin (LTC/USD)", "COINBASE:LTCUSD", ["litecoin", "ltc", "ltcusd"]),
  e("Cripto", "cripto", "LINK-USD", "Chainlink (LINK/USD)", "COINBASE:LINKUSD", ["chainlink", "link", "linkusd"]),
  e("Cripto", "cripto", "AVAX-USD", "Avalanche (AVAX/USD)", "COINBASE:AVAXUSD", ["avalanche", "avax", "avaxusd"]),
  // ---- Acciones de EE. UU. ----
  e("Acciones", "accion", "AAPL", "Apple", "NASDAQ:AAPL", ["apple", "apple inc", "aapl"]),
  e("Acciones", "accion", "MSFT", "Microsoft", "NASDAQ:MSFT", ["microsoft", "msft"]),
  e("Acciones", "accion", "GOOGL", "Alphabet (Google)", "NASDAQ:GOOGL", ["google", "alphabet", "googl", "goog"]),
  e("Acciones", "accion", "AMZN", "Amazon", "NASDAQ:AMZN", ["amazon", "amzn"]),
  e("Acciones", "accion", "META", "Meta Platforms (Facebook)", "NASDAQ:META", ["meta", "facebook", "meta platforms", "instagram"]),
  e("Acciones", "accion", "NVDA", "Nvidia", "NASDAQ:NVDA", ["nvidia", "nvda"]),
  e("Acciones", "accion", "TSLA", "Tesla", "NASDAQ:TSLA", ["tesla", "tsla"]),
  e("Acciones", "accion", "NFLX", "Netflix", "NASDAQ:NFLX", ["netflix", "nflx"]),
  e("Acciones", "accion", "AMD", "AMD", "NASDAQ:AMD", ["amd", "advanced micro devices"]),
  e("Acciones", "accion", "INTC", "Intel", "NASDAQ:INTC", ["intel", "intc"]),
  e("Acciones", "accion", "BRK-B", "Berkshire Hathaway (B)", "NYSE:BRK.B", ["berkshire", "berkshire hathaway", "brk", "brkb", "brk.b", "brk-b", "buffett"]),
  e("Acciones", "accion", "JPM", "JPMorgan Chase", "NYSE:JPM", ["jpmorgan", "jp morgan", "jpm", "jpmorgan chase"]),
  e("Acciones", "accion", "V", "Visa", "NYSE:V", ["visa"]),
  e("Acciones", "accion", "MA", "Mastercard", "NYSE:MA", ["mastercard"]),
  e("Acciones", "accion", "WMT", "Walmart", "NYSE:WMT", ["walmart", "wmt"]),
  e("Acciones", "accion", "KO", "Coca-Cola", "NYSE:KO", ["coca cola", "cocacola", "coca-cola", "ko"]),
  e("Acciones", "accion", "PEP", "PepsiCo", "NASDAQ:PEP", ["pepsi", "pepsico", "pep"]),
  e("Acciones", "accion", "DIS", "Disney", "NYSE:DIS", ["disney", "walt disney", "dis"]),
  e("Acciones", "accion", "NKE", "Nike", "NYSE:NKE", ["nike", "nke"]),
  e("Acciones", "accion", "MCD", "McDonald's", "NYSE:MCD", ["mcdonalds", "mcdonald's", "mcd"]),
  e("Acciones", "accion", "SBUX", "Starbucks", "NASDAQ:SBUX", ["starbucks", "sbux"]),
  e("Acciones", "accion", "BA", "Boeing", "NYSE:BA", ["boeing"]),
  e("Acciones", "accion", "XOM", "ExxonMobil", "NYSE:XOM", ["exxon", "exxonmobil", "exxon mobil", "xom"]),
  e("Acciones", "accion", "CVX", "Chevron", "NYSE:CVX", ["chevron", "cvx"]),
  e("Acciones", "accion", "PFE", "Pfizer", "NYSE:PFE", ["pfizer", "pfe"]),
  e("Acciones", "accion", "JNJ", "Johnson & Johnson", "NYSE:JNJ", ["johnson", "johnson & johnson", "johnson y johnson", "jnj"]),
  e("Acciones", "accion", "PYPL", "PayPal", "NASDAQ:PYPL", ["paypal", "pypl"]),
  e("Acciones", "accion", "UBER", "Uber", "NYSE:UBER", ["uber"]),
  e("Acciones", "accion", "ABNB", "Airbnb", "NASDAQ:ABNB", ["airbnb", "abnb"]),
  e("Acciones", "accion", "SPOT", "Spotify", "NYSE:SPOT", ["spotify"]),
  e("Acciones", "accion", "COIN", "Coinbase", "NASDAQ:COIN", ["coinbase", "coin"]),
  e("Acciones", "accion", "PLTR", "Palantir", "NASDAQ:PLTR", ["palantir", "pltr"]),
  e("Acciones", "accion", "MELI", "MercadoLibre", "NASDAQ:MELI", ["mercadolibre", "mercado libre", "meli"]),
  e("Acciones", "accion", "TSM", "TSMC", "NYSE:TSM", ["tsmc", "taiwan semiconductor", "tsm"]),
  // ---- Chile ----
  e("Chile", "accion", "SQM", "SQM (ADR en Nueva York)", "NYSE:SQM", ["sqm", "sociedad quimica y minera", "sociedad química y minera", "litio sqm"], "Cotiza en dólares en la bolsa de Nueva York."),
  e("Chile", "accion", "SQM-B.SN", "SQM-B (Bolsa de Santiago)", "BCS:SQM.B", ["sqm-b", "sqm b", "sqmb", "sqm santiago"], "Cotiza en pesos chilenos."),
  e("Chile", "accion", "FALABELLA.SN", "Falabella", "BCS:FALABELLA", ["falabella"], "Cotiza en pesos chilenos."),
  e("Chile", "accion", "COPEC.SN", "Copec", "BCS:COPEC", ["copec"], "Cotiza en pesos chilenos."),
  e("Chile", "accion", "CENCOSUD.SN", "Cencosud", "BCS:CENCOSUD", ["cencosud", "jumbo"], "Cotiza en pesos chilenos."),
  e("Chile", "accion", "CHILE.SN", "Banco de Chile", "BCS:CHILE", ["banco de chile", "bancochile"], "Cotiza en pesos chilenos."),
  e("Chile", "accion", "BCI.SN", "Banco BCI", "BCS:BCI", ["bci", "banco bci", "banco de credito e inversiones"], "Cotiza en pesos chilenos."),
  e("Chile", "accion", "BSANTANDER.SN", "Banco Santander Chile", "BCS:BSANTANDER", ["santander chile", "banco santander chile", "bsantander"], "Cotiza en pesos chilenos."),
  e("Chile", "accion", "ENELAM.SN", "Enel Américas", "BCS:ENELAM", ["enel americas", "enel américas", "enelam"], "Cotiza en pesos chilenos."),
  e("Chile", "accion", "ENTEL.SN", "Entel", "BCS:ENTEL", ["entel"], "Cotiza en pesos chilenos."),
  e("Chile", "accion", "CMPC.SN", "CMPC", "BCS:CMPC", ["cmpc", "papeles y cartones"], "Cotiza en pesos chilenos."),
  e("Chile", "accion", "COLBUN.SN", "Colbún", "BCS:COLBUN", ["colbun", "colbún"], "Cotiza en pesos chilenos."),
  e("Chile", "accion", "LTM.SN", "LATAM Airlines (Santiago)", "BCS:LTM", ["latam", "latam airlines", "ltm"], "Cotiza en pesos chilenos."),
  e("Chile", "accion", "CCU.SN", "CCU", "BCS:CCU", ["ccu", "cervecerias unidas", "cervecerías unidas"], "Cotiza en pesos chilenos."),
  // ---- ETF ----
  e("ETF", "etf", "SPY", "SPDR S&P 500 ETF", "AMEX:SPY", ["spy", "etf sp500", "etf s&p 500"], "Sigue al S&P 500."),
  e("ETF", "etf", "VOO", "Vanguard S&P 500 ETF", "AMEX:VOO", ["voo", "vanguard sp500", "vanguard s&p 500"], "Sigue al S&P 500."),
  e("ETF", "etf", "QQQ", "Invesco QQQ (Nasdaq 100)", "NASDAQ:QQQ", ["qqq", "etf nasdaq"], "Sigue al Nasdaq 100."),
  e("ETF", "etf", "VTI", "Vanguard Total Stock Market", "AMEX:VTI", ["vti", "vanguard total", "todo el mercado de eeuu"], "Todo el mercado accionario de EE. UU."),
  e("ETF", "etf", "GLD", "SPDR Gold Shares (ETF del oro)", "AMEX:GLD", ["gld", "etf oro", "etf del oro", "oro etf"], "ETF respaldado por oro físico."),
  e("ETF", "etf", "SLV", "iShares Silver Trust (ETF de la plata)", "AMEX:SLV", ["slv", "etf plata", "etf de la plata"], "ETF respaldado por plata física."),
  e("ETF", "etf", "COPX", "Global X Copper Miners (cobre)", "AMEX:COPX", ["copx", "etf cobre", "mineras de cobre"], "Empresas mineras de cobre."),
  e("ETF", "etf", "LIT", "Global X Lithium & Battery Tech (litio)", "AMEX:LIT", ["lit", "litio", "lithium", "etf litio"], "Empresas de litio y baterías."),
  e("ETF", "etf", "ECH", "iShares MSCI Chile ETF", "AMEX:ECH", ["ech", "etf chile", "ishares chile", "msci chile"], "Acciones chilenas, cotizado en dólares."),
  e("ETF", "etf", "EEM", "iShares MSCI Emerging Markets", "AMEX:EEM", ["eem", "mercados emergentes", "emergentes", "etf emergentes"], "Acciones de mercados emergentes."),
  e("ETF", "etf", "TLT", "iShares Bonos del Tesoro 20+ años", "NASDAQ:TLT", ["tlt", "bonos largos", "bonos del tesoro", "treasury"], "Bonos del Tesoro de EE. UU. a largo plazo."),
  e("ETF", "etf", "IBIT", "iShares Bitcoin Trust", "NASDAQ:IBIT", ["ibit", "etf bitcoin", "bitcoin etf"], "ETF de bitcoin."),
];

/** Quita tildes, mayúsculas y todo lo que no sea letra o número: «S&P 500» → «sp500», «Coca-Cola» → «cocacola». */
export function clave(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

type Indexada = EntradaCatalogo & { _alias: string[]; _nombre: string; _simbolo: string };
const INDICE: Indexada[] = CATALOGO.map((x) => ({ ...x, _alias: [...new Set(x.alias.map(clave).filter(Boolean))], _nombre: clave(x.nombre), _simbolo: clave(x.simbolo) }));

/** Coincidencia exacta con un nombre, alias o símbolo del catálogo (sin tildes ni mayúsculas). */
export function buscarExacto(texto: string): EntradaCatalogo | null {
  const k = clave(texto);
  if (k.length < 2) return null;
  const x = INDICE.find((i) => i._simbolo === k || i._alias.includes(k) || i._nombre === k);
  return x ?? null;
}

/** Hasta `n` sugerencias, de la mejor a la peor coincidencia; entre iguales manda el orden del catálogo (más populares primero). */
export function buscarCatalogo(texto: string, n = 8): EntradaCatalogo[] {
  const k = clave(texto);
  if (k.length < 2) return [];
  const puntaje = (i: Indexada): number => {
    const palabras = [i.nombre, ...i.alias].flatMap((x) => x.split(/[\s(/)\-&]+/)).map(clave).filter(Boolean);
    if (i._simbolo === k || i._alias.includes(k) || i._nombre === k) return 100;
    if (i._nombre.startsWith(k) || i._alias.some((a) => a.startsWith(k))) return 70;
    if (i.nombre.toLowerCase().split(/[\s(/)\-&]+/).some((w) => clave(w).startsWith(k))) return 55;
    if (k.length >= 3 && palabras.some((p) => p.includes(k))) return 35;
    return 0;
  };
  return INDICE.map((i, orden) => ({ i, p: puntaje(i), orden }))
    .filter((x) => x.p > 0)
    .sort((a, b) => b.p - a.p || a.orden - b.orden)
    .slice(0, n)
    .map(({ i }) => {
      const { _alias, _nombre, _simbolo, ...limpia } = i;
      void _alias; void _nombre; void _simbolo;
      return limpia;
    });
}
