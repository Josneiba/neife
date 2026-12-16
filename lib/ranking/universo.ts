import { CATALOGO } from "@/lib/bolsa/catalogo";
import type { Mercado } from "@/lib/bolsa/tipos";
import type { ActivoUniverso, Clase } from "./tipos";

/**
 * Universo que el motor revisa: todo lo que se puede comprar y vender (acciones, ETF, materias primas, divisas y cripto).
 * Los índices (S&P 500, IPSA…) no se compran directamente y quedan fuera; el S&P 500 se usa como referencia (SPY).
 * Se arma con el catálogo del buscador más una lista ampliada. Para agregar activos, súmalos en EXTRA_*.
 *
 * Un símbolo que Yahoo Finance no conozca no rompe nada: aparece en «sin datos» y el resto sigue.
 */
export const BENCHMARK = { id: "SPY", nombre: "S&P 500 (SPY)" } as const;

const CLASE: Partial<Record<Mercado, Clase>> = { accion: "accion", etf: "etf", materia: "materia", divisa: "divisa", cripto: "cripto" };

/** Acciones de EE. UU. que presentan 10-K en la SEC (permite estados financieros). Orden: grandes, luego crecimiento. */
const EXTRA_ACCIONES: Array<[string, string, string]> = [
  // [símbolo, nombre, grupo]
  ["AAPL", "Apple", "Tecnología"], ["MSFT", "Microsoft", "Tecnología"], ["GOOGL", "Alphabet (Google)", "Tecnología"],
  ["NVDA", "Nvidia", "Tecnología"], ["AMD", "AMD", "Tecnología"], ["INTC", "Intel", "Tecnología"],
  ["META", "Meta Platforms", "Comunicaciones"], ["NFLX", "Netflix", "Comunicaciones"], ["TSLA", "Tesla", "Automoción"], ["AMZN", "Amazon", "Consumo"],
  ["AVGO", "Broadcom", "Tecnología"], ["ORCL", "Oracle", "Tecnología"], ["ADBE", "Adobe", "Tecnología"], ["CRM", "Salesforce", "Tecnología"],
  ["QCOM", "Qualcomm", "Tecnología"], ["TXN", "Texas Instruments", "Tecnología"], ["MU", "Micron", "Tecnología"], ["AMAT", "Applied Materials", "Tecnología"],
  ["LRCX", "Lam Research", "Tecnología"], ["KLAC", "KLA", "Tecnología"], ["ANET", "Arista Networks", "Tecnología"], ["NOW", "ServiceNow", "Tecnología"],
  ["INTU", "Intuit", "Tecnología"], ["CSCO", "Cisco", "Tecnología"], ["IBM", "IBM", "Tecnología"], ["SMCI", "Super Micro Computer", "Tecnología"],
  ["BAC", "Bank of America", "Finanzas"], ["WFC", "Wells Fargo", "Finanzas"], ["GS", "Goldman Sachs", "Finanzas"], ["MS", "Morgan Stanley", "Finanzas"],
  ["BLK", "BlackRock", "Finanzas"], ["AXP", "American Express", "Finanzas"], ["SCHW", "Charles Schwab", "Finanzas"],
  ["UNH", "UnitedHealth", "Salud"], ["LLY", "Eli Lilly", "Salud"], ["ABBV", "AbbVie", "Salud"], ["MRK", "Merck", "Salud"], ["TMO", "Thermo Fisher", "Salud"],
  ["ABT", "Abbott", "Salud"], ["ISRG", "Intuitive Surgical", "Salud"], ["DHR", "Danaher", "Salud"], ["VRTX", "Vertex", "Biotecnología"], ["REGN", "Regeneron", "Biotecnología"],
  ["COST", "Costco", "Consumo"], ["HD", "Home Depot", "Consumo"], ["LOW", "Lowe's", "Consumo"], ["TGT", "Target", "Consumo"], ["PG", "Procter & Gamble", "Consumo"],
  ["CMG", "Chipotle", "Consumo"], ["LULU", "Lululemon", "Consumo"], ["BKNG", "Booking", "Consumo"], ["DECK", "Deckers", "Consumo"],
  ["CMCSA", "Comcast", "Comunicaciones"], ["T", "AT&T", "Comunicaciones"], ["VZ", "Verizon", "Comunicaciones"],
  ["COP", "ConocoPhillips", "Energía"], ["SLB", "Schlumberger", "Energía"], ["OXY", "Occidental", "Energía"], ["FSLR", "First Solar", "Energía"], ["ENPH", "Enphase", "Energía"],
  ["CAT", "Caterpillar", "Industria"], ["DE", "Deere", "Industria"], ["GE", "GE Aerospace", "Industria"], ["HON", "Honeywell", "Industria"], ["RTX", "RTX", "Industria"],
  ["LMT", "Lockheed Martin", "Industria"], ["UPS", "UPS", "Industria"], ["VRT", "Vertiv", "Industria"], ["AXON", "Axon", "Industria"],
  ["NEE", "NextEra Energy", "Servicios públicos"], ["DUK", "Duke Energy", "Servicios públicos"], ["SO", "Southern Company", "Servicios públicos"],
  ["LIN", "Linde", "Materiales"], ["FCX", "Freeport-McMoRan", "Materiales"], ["NEM", "Newmont", "Materiales"],
  // Crecimiento (mid y small caps)
  ["SNOW", "Snowflake", "Crecimiento"], ["CRWD", "CrowdStrike", "Crecimiento"], ["NET", "Cloudflare", "Crecimiento"], ["DDOG", "Datadog", "Crecimiento"],
  ["ZS", "Zscaler", "Crecimiento"], ["PANW", "Palo Alto Networks", "Crecimiento"], ["MDB", "MongoDB", "Crecimiento"], ["DASH", "DoorDash", "Crecimiento"],
  ["HOOD", "Robinhood", "Crecimiento"], ["SOFI", "SoFi", "Crecimiento"], ["AFRM", "Affirm", "Crecimiento"], ["UPST", "Upstart", "Crecimiento"],
  ["RBLX", "Roblox", "Crecimiento"], ["TTD", "The Trade Desk", "Crecimiento"], ["ROKU", "Roku", "Crecimiento"], ["APP", "AppLovin", "Crecimiento"],
  ["DUOL", "Duolingo", "Crecimiento"], ["CELH", "Celsius Holdings", "Crecimiento"], ["CAVA", "CAVA Group", "Crecimiento"], ["TOST", "Toast", "Crecimiento"],
  ["HIMS", "Hims & Hers", "Crecimiento"], ["RKLB", "Rocket Lab", "Crecimiento"], ["IONQ", "IonQ", "Crecimiento"], ["DKNG", "DraftKings", "Crecimiento"],
  ["GTLB", "GitLab", "Crecimiento"], ["PATH", "UiPath", "Crecimiento"], ["ONON", "On Holding", "Crecimiento"], ["CRSP", "CRISPR Therapeutics", "Biotecnología"],
];
/** Empresas que presentan 20-F/40-F u otras formas: la SEC no las trae con el mismo formato, así que van solo con precio. */
const SIN_SEC = new Set(["TSM", "SQM", "SPOT", "ONON", "CRSP", "SHOP"]);

const EXTRA_ETF: Array<[string, string, string]> = [
  ["IWM", "iShares Russell 2000", "Mercado EE. UU."], ["DIA", "SPDR Dow Jones", "Mercado EE. UU."],
  ["XLK", "Sector tecnología", "Sectores"], ["XLF", "Sector financiero", "Sectores"], ["XLE", "Sector energía", "Sectores"], ["XLV", "Sector salud", "Sectores"],
  ["XLY", "Sector consumo discrecional", "Sectores"], ["XLP", "Sector consumo básico", "Sectores"], ["XLI", "Sector industrial", "Sectores"],
  ["XLU", "Sector servicios públicos", "Sectores"], ["XLB", "Sector materiales", "Sectores"], ["XLRE", "Sector inmobiliario", "Sectores"],
  ["SMH", "Semiconductores", "Temáticos"], ["ARKK", "ARK Innovation", "Temáticos"], ["ITA", "Defensa y aeroespacial", "Temáticos"], ["URA", "Uranio", "Temáticos"],
  ["VEA", "Mercados desarrollados", "Internacional"], ["VWO", "Mercados emergentes (Vanguard)", "Internacional"], ["EWZ", "Brasil", "Internacional"],
  ["EWW", "México", "Internacional"], ["FXI", "China", "Internacional"], ["EWJ", "Japón", "Internacional"], ["INDA", "India", "Internacional"],
  ["IEF", "Bonos del Tesoro 7-10 años", "Renta fija"], ["LQD", "Bonos corporativos grado inversión", "Renta fija"], ["HYG", "Bonos de alto rendimiento", "Renta fija"],
  ["USO", "Petróleo (ETF)", "Materias primas"], ["UNG", "Gas natural (ETF)", "Materias primas"], ["DBC", "Canasta de materias primas", "Materias primas"],
  ["VNQ", "Inmobiliario EE. UU.", "Sectores"], ["SCHD", "Dividendos de calidad", "Factores"], ["MTUM", "Momentum (MSCI)", "Factores"], ["QUAL", "Calidad (MSCI)", "Factores"],
];
const EXTRA_CRIPTO: Array<[string, string]> = [["BNB-USD", "BNB"], ["DOT-USD", "Polkadot"], ["TRX-USD", "TRON"], ["BCH-USD", "Bitcoin Cash"], ["XLM-USD", "Stellar"]];

/** «USD/CLP» → «USDCLP=X» (símbolo de divisa en Yahoo Finance). */
const yahooDivisa = (s: string): string => `${s.replace("/", "")}=X`;

function construir(): ActivoUniverso[] {
  const out = new Map<string, ActivoUniverso>();
  const agregar = (a: ActivoUniverso) => { if (!out.has(a.id)) out.set(a.id, a); };

  for (const e of CATALOGO) {
    const clase = CLASE[e.mercado];
    if (!clase || e.sinDatos) continue;
    if (e.simbolo === "DX-Y.NYB") continue; // índice del dólar: no se compra
    const id = e.mercado === "divisa" ? yahooDivisa(e.simbolo) : (e.yahoo ?? e.simbolo);
    const usSec = clase === "accion" && e.grupo === "Acciones" && /^[A-Z]{1,5}(-[A-Z])?$/.test(id) && !SIN_SEC.has(id);
    agregar({ id, nombre: e.nombre, mercado: e.mercado, clase, grupo: e.grupo, sec: usSec, q: e.simbolo });
  }
  for (const [id, nombre, grupo] of EXTRA_ACCIONES) {
    const actual = out.get(id);
    if (actual?.clase === "accion" && actual.grupo === "Acciones") out.set(id, { ...actual, grupo });
    else agregar({ id, nombre, mercado: "accion", clase: "accion", grupo, sec: !SIN_SEC.has(id), q: id });
  }
  for (const [id, nombre, grupo] of EXTRA_ETF) agregar({ id, nombre, mercado: "etf", clase: "etf", grupo, sec: false, q: id });
  for (const [id, nombre] of EXTRA_CRIPTO) agregar({ id, nombre, mercado: "cripto", clase: "cripto", grupo: "Cripto", sec: false, q: id });
  return [...out.values()];
}

export const UNIVERSO: ActivoUniverso[] = construir();
export const UNIVERSO_POR_ID: ReadonlyMap<string, ActivoUniverso> = new Map(UNIVERSO.map((a) => [a.id, a]));
export const AREAS_ACCION = [...new Set(UNIVERSO.filter((a) => a.clase === "accion").map((a) => a.grupo))].sort((a, b) => a.localeCompare(b, "es"));
export const CLASES: Array<{ id: Clase; texto: string }> = [
  { id: "accion", texto: "Acciones" },
  { id: "etf", texto: "ETF" },
  { id: "materia", texto: "Materias primas" },
  { id: "divisa", texto: "Divisas" },
  { id: "cripto", texto: "Cripto" },
];
