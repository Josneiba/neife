import { buscarYahoo, pedirJson, type NoticiaCruda } from "./busqueda";
import { esFuturo, parseCalendario, tonoGeneral, tonoTitular, type FechaEvento, type TonoGeneral, type TonoNoticia } from "./noticias";
import type { Mercado } from "./tipos";

/**
 * Ficha de la empresa o del activo y noticias recientes, SIN claves de API ni servicios de pago:
 *  - nombre, sector, industria y bolsa: buscador público de Yahoo Finance;
 *  - descripción: resumen de Wikipedia (español, luego inglés), citado con su enlace;
 *  - noticias: Google Noticias (RSS, en español) y las de Yahoo Finance;
 *  - para materias primas, divisas e índices: la nota del catálogo propio.
 * Si algo falla, esa parte queda vacía y la pantalla lo dice; nunca se inventa texto.
 */
export type Noticia = NoticiaCruda & { tono?: TonoNoticia; futuro?: boolean };
export type Perfil = {
  nombre: string | null; sector: string | null; industria: string | null; bolsa: string | null;
  descripcion: string | null; fuenteDescripcion: { nombre: string; url: string } | null;
};
export type Proximos = { fechas: FechaEvento[]; titulares: Noticia[]; calendarios: Array<{ nombre: string; url: string }>; aviso: string | null };
export type Empresa = { perfil: Perfil; noticias: Noticia[]; tono: TonoGeneral; proximos: Proximos; enlaces: Array<{ nombre: string; url: string }>; avisos: string[] };
export type EntradaEmpresa = { simbolo: string; mercado: Mercado; nombre?: string | null; nota?: string | null; tv?: string | null };

const UA = "Mozilla/5.0 (compatible; NeifeBot/1.0; herramienta educativa)";

// ---------- Noticias RSS (Google Noticias) ----------
const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
export function decodificar(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
      if (e[0] === "#") {
        const n = e[1]!.toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
      }
      return ENTIDADES[e.toLowerCase()] ?? m;
    })
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
const etiqueta = (bloque: string, nombre: string): string | null => {
  const m = new RegExp(`<${nombre}(?:\\s[^>]*)?>([\\s\\S]*?)</${nombre}>`, "i").exec(bloque);
  return m ? decodificar(m[1]!) : null;
};

/** Lee un RSS de noticias. Descarta lo que no tenga título y enlace https; limpia el « - Fuente» que Google agrega al título. */
export function parseRss(xml: string, max = 8): Noticia[] {
  const out: Noticia[] = [];
  for (const m of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const b = m[1]!;
    let titulo = etiqueta(b, "title");
    const url = etiqueta(b, "link");
    if (!titulo || !url || !/^https:\/\//i.test(url) || url.length > 800) continue;
    const fuente = etiqueta(b, "source") ?? "Noticias";
    if (titulo.endsWith(` - ${fuente}`)) titulo = titulo.slice(0, -(fuente.length + 3));
    const f = Date.parse(etiqueta(b, "pubDate") ?? "");
    out.push({ titulo: titulo.slice(0, 220), url, fuente: fuente.slice(0, 60), fecha: Number.isFinite(f) ? f : null });
    if (out.length >= max) break;
  }
  return out;
}

async function pedirTexto(url: string, ms = 6000, revalidar = 600): Promise<string | null> {
  const control = new AbortController();
  const timer = setTimeout(() => control.abort(), ms);
  try {
    const r = await fetch(url, { headers: { "user-agent": UA, accept: "application/rss+xml, application/xml, text/xml" }, signal: control.signal, next: { revalidate: revalidar } });
    return r.ok ? (await r.text()).slice(0, 600_000) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function consultaNoticias(e: EntradaEmpresa): string {
  const nombre = (e.nombre ?? "").replace(/\s*\(.*?\)\s*/g, " ").trim();
  if (e.mercado === "materia") return `${nombre || e.simbolo} precio mercado`;
  if (e.mercado === "divisa") return `${nombre || e.simbolo} tipo de cambio`;
  if (e.mercado === "indice") return `${nombre || e.simbolo} bolsa`;
  if (e.mercado === "cripto") return `${nombre || e.simbolo} precio`;
  return `${nombre || e.simbolo.replace(/\.[A-Z]{1,3}$/, "")} acciones`;
}

function consultaProximos(e: EntradaEmpresa): string {
  const nombre = (e.nombre ?? "").replace(/\s*\(.*?\)\s*/g, " ").trim() || e.simbolo.replace(/\.[A-Z]{1,3}$/, "");
  if (e.mercado === "accion") return `${nombre} próximos resultados OR "se espera" OR anunciará OR "junta de accionistas"`;
  if (e.mercado === "cripto") return `${nombre} próxima actualización OR "se espera" OR lanzamiento OR calendario`;
  return `${nombre} próxima semana OR "se espera" OR calendario OR decisión`;
}

export function calendariosExternos(e: EntradaEmpresa): Array<{ nombre: string; url: string }> {
  const s = encodeURIComponent(e.simbolo);
  const out: Array<{ nombre: string; url: string }> = [];
  if (e.mercado === "accion") out.push({ nombre: "Calendario de resultados", url: `https://finance.yahoo.com/calendar/earnings?symbol=${s}` });
  if (e.mercado === "cripto") out.push({ nombre: "Calendario de eventos cripto", url: "https://coinmarketcal.com/en/" });
  out.push({ nombre: "Calendario económico", url: "https://www.tradingview.com/economic-calendar/" });
  out.push({ nombre: "Reuniones de la Fed", url: "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm" });
  return out;
}

let sesionYahoo: { cookie: string; crumb: string; hasta: number } | null = null;

async function conTiempo<T>(ms: number, f: (s: AbortSignal) => Promise<T>): Promise<T | null> {
  const control = new AbortController();
  const timer = setTimeout(() => control.abort(), ms);
  try { return await f(control.signal); } catch { return null; } finally { clearTimeout(timer); }
}

async function obtenerSesionYahoo(): Promise<{ cookie: string; crumb: string } | null> {
  if (sesionYahoo && sesionYahoo.hasta > Date.now()) return sesionYahoo;
  const cookie = await conTiempo(5000, async (signal) => {
    const r = await fetch("https://fc.yahoo.com", { headers: { "user-agent": UA }, redirect: "manual", signal });
    return r.headers.getSetCookie().map((c) => c.split(";")[0]).filter(Boolean).join("; ");
  });
  if (!cookie) return null;
  const crumb = await conTiempo(5000, async (signal) => {
    const r = await fetch("https://query1.finance.yahoo.com/v1/test/getcrumb", { headers: { "user-agent": UA, cookie }, signal });
    return r.ok ? (await r.text()).trim() : "";
  });
  if (!crumb || crumb.length > 40 || /[<\s]/.test(crumb)) return null;
  sesionYahoo = { cookie, crumb, hasta: Date.now() + 3_600_000 };
  return sesionYahoo;
}

async function traerFechasProximas(simbolo: string): Promise<{ fechas: FechaEvento[]; aviso: string | null }> {
  const ses = await obtenerSesionYahoo();
  if (!ses) return { fechas: [], aviso: "El calendario de fechas de Yahoo Finance no respondió; consulta los calendarios externos para confirmar." };
  const url = `https://query2.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(simbolo)}?modules=calendarEvents&crumb=${encodeURIComponent(ses.crumb)}`;
  const payload = await conTiempo(6000, async (signal) => {
    const r = await fetch(url, { headers: { "user-agent": UA, cookie: ses.cookie, accept: "application/json" }, signal, next: { revalidate: 3600 } });
    return r.ok ? ((await r.json()) as unknown) : null;
  });
  if (!payload) return { fechas: [], aviso: "El calendario de fechas de Yahoo Finance no respondió; consulta los calendarios externos para confirmar." };
  return { fechas: parseCalendario(payload, Date.now()), aviso: null };
}

// ---------- Descripción (Wikipedia) ----------
const ES_EMPRESA = /empresa|compañ[ií]a|sociedad|company|corporation|corporaci[oó]n|banco|bank|fondo|fund|holding|grupo|conglomerad|multinacional|aerol[ií]nea|airline|minera|mining|cadena|retail|fabricante|manufactur|plataforma|firma|business|negocio|índice|index|criptomoneda|cryptocurrency|moneda|currency|bolsa/i;

export function resumenWikipedia(payload: unknown, nombre: string): { texto: string; url: string } | null {
  if (typeof payload !== "object" || payload === null) return null;
  const p = payload as Record<string, unknown>;
  if (p.type !== "standard" || typeof p.extract !== "string" || !p.extract.trim()) return null;
  const titulo = typeof p.title === "string" ? p.title : "";
  const desc = typeof p.description === "string" ? p.description : "";
  const primera = nombre.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).find((w) => w.length >= 3);
  const plano = `${titulo} ${p.extract}`.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  if (primera && !plano.includes(primera)) return null; // no es la misma cosa
  if (!ES_EMPRESA.test(`${desc} ${p.extract.slice(0, 300)}`)) return null;
  const url = ((p.content_urls as { desktop?: { page?: unknown } } | undefined)?.desktop?.page);
  if (typeof url !== "string" || !/^https:\/\/[a-z]+\.wikipedia\.org\//.test(url)) return null;
  let t = p.extract.replace(/\s+/g, " ").trim();
  if (t.length > 700) {
    const corte = t.slice(0, 700);
    const punto = corte.lastIndexOf(". ");
    t = punto > 300 ? corte.slice(0, punto + 1) : `${corte.trimEnd()}…`;
  }
  return { texto: t, url };
}

async function descripcionWikipedia(nombre: string): Promise<{ texto: string; url: string; idioma: string } | null> {
  const limpio = nombre.replace(/\s*\(.*?\)\s*/g, " ").replace(/\b(inc|corp|corporation|ltd|plc|s\.?a\.?|class [a-c])\b\.?/gi, " ").replace(/\s+/g, " ").trim();
  if (limpio.length < 2) return null;
  for (const idioma of ["es", "en"]) {
    const busq = (await pedirJson(`https://${idioma}.wikipedia.org/w/rest.php/v1/search/title?q=${encodeURIComponent(limpio)}&limit=3`, 5000, 86_400)) as { pages?: Array<{ key?: unknown }> } | null;
    for (const pg of busq?.pages ?? []) {
      if (typeof pg.key !== "string") continue;
      const r = resumenWikipedia(await pedirJson(`https://${idioma}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(pg.key)}`, 5000, 86_400), limpio);
      if (r) return { ...r, idioma };
    }
  }
  return null;
}

// ---------- Armado ----------
export function enlacesExternos(e: EntradaEmpresa): Array<{ nombre: string; url: string }> {
  const s = encodeURIComponent(e.simbolo);
  const out = [{ nombre: "Yahoo Finance", url: `https://finance.yahoo.com/quote/${s}` }];
  if (e.tv && /^[A-Za-z0-9_!.\-]+:[A-Za-z0-9_!.\-]+$/.test(e.tv)) out.push({ nombre: "TradingView", url: `https://www.tradingview.com/symbols/${e.tv.replace(":", "-")}/` });
  if (e.mercado === "accion" && /^[A-Z]{1,5}$/.test(e.simbolo)) out.push({ nombre: "Reportes en la SEC", url: `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${s}&type=10-K` });
  return out;
}

export async function traerEmpresa(e: EntradaEmpresa): Promise<Empresa> {
  const avisos: string[] = [];
  const perfil: Perfil = { nombre: e.nombre ?? null, sector: null, industria: null, bolsa: null, descripcion: e.nota ?? null, fuenteDescripcion: null };

  const consulta = e.simbolo.length <= 24 ? e.simbolo : e.nombre ?? e.simbolo;
  const [yahoo, rss, rssProx, calendario] = await Promise.all([
    buscarYahoo(consulta, { noticias: 8 }),
    pedirTexto(`https://news.google.com/rss/search?q=${encodeURIComponent(consultaNoticias(e))}&hl=es-419&gl=CL&ceid=CL:es-419`),
    pedirTexto(`https://news.google.com/rss/search?q=${encodeURIComponent(consultaProximos(e))}&hl=es-419&gl=CL&ceid=CL:es-419`),
    e.mercado === "accion" ? traerFechasProximas(e.simbolo) : Promise.resolve({ fechas: [] as FechaEvento[], aviso: null }),
  ]);

  const mismo = yahoo.cotizaciones.find((c) => c.simbolo.toUpperCase() === e.simbolo.toUpperCase().replace("-USD", "-USD"));
  if (mismo) {
    perfil.nombre = e.nombre ?? mismo.nombre;
    perfil.sector = mismo.sector; perfil.industria = mismo.industria; perfil.bolsa = mismo.bolsa;
  }

  if (e.mercado !== "materia" && e.mercado !== "divisa") {
    const w = await descripcionWikipedia(e.nombre ?? mismo?.nombre ?? "");
    if (w) { perfil.descripcion = [e.nota, w.texto].filter(Boolean).join(" "); perfil.fuenteDescripcion = { nombre: `Wikipedia (${w.idioma === "es" ? "español" : "inglés"})`, url: w.url }; }
    else if (!perfil.descripcion) avisos.push("No encontré una descripción confiable de este activo. Abre los enlaces de abajo para ver su ficha completa.");
  }

  const vistas = new Set<string>();
  const noticias: Noticia[] = [];
  for (const n of [...(rss ? parseRss(rss, 6) : []), ...yahoo.noticias]) {
    const k = n.titulo.toLowerCase().slice(0, 60);
    if (vistas.has(k)) continue;
    vistas.add(k);
    noticias.push(n);
  }
  noticias.sort((a, b) => (b.fecha ?? 0) - (a.fecha ?? 0));
  if (!noticias.length) avisos.push("No pude traer noticias ahora (las fuentes gratuitas a veces no responden). Prueba de nuevo en unos minutos.");

  const etiquetadas = noticias.slice(0, 8).map((n): Noticia => ({ ...n, tono: tonoTitular(n.titulo), futuro: esFuturo(n.titulo) }));
  const hace14d = Date.now() - 14 * 864e5;
  const vistosProx = new Set<string>();
  const titulares: Noticia[] = [];
  for (const n of [...etiquetadas, ...(rssProx ? parseRss(rssProx, 10) : [])]) {
    const k = n.titulo.toLowerCase().slice(0, 60);
    if (vistosProx.has(k) || !esFuturo(n.titulo) || (n.fecha !== null && n.fecha < hace14d)) continue;
    vistosProx.add(k);
    titulares.push({ ...n, tono: tonoTitular(n.titulo), futuro: true });
  }
  titulares.sort((a, b) => (b.fecha ?? 0) - (a.fecha ?? 0));

  return {
    perfil, noticias: etiquetadas, tono: tonoGeneral(etiquetadas),
    proximos: {
      fechas: calendario.fechas,
      titulares: titulares.slice(0, 4),
      calendarios: calendariosExternos(e),
      aviso: calendario.aviso,
    },
    enlaces: enlacesExternos(e), avisos,
  };
}
