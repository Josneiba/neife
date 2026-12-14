import { leerEnlaces, leerFeed, type ItemFeed } from "./feed";

/**
 * Acceso a la red del motor: Google Noticias (RSS), feeds y páginas públicas. Respeta robots.txt, limita el tamaño de
 * lo descargado y no repite pedidos al mismo sitio en paralelo. Si algo falla devuelve «ok: false»: nunca inventa datos.
 */
export type Respuesta = { ok: boolean; items: ItemFeed[]; limitada?: boolean; estado?: number };

const UA = () => `Mozilla/5.0 (compatible; NeifeBot/1.0; herramienta educativa${process.env.NEIFE_BOT_CONTACTO ? `; ${process.env.NEIFE_BOT_CONTACTO}` : ""})`;
const baseNoticias = () => process.env.NEIFE_NOTICIAS_RSS || "https://news.google.com/rss/search";
const MAX_BYTES = 900_000;

async function pedir(url: string, ms: number, accept: string): Promise<{ estado: number; texto: string } | null> {
  const control = new AbortController();
  const timer = setTimeout(() => control.abort(), ms);
  try {
    const r = await fetch(url, { headers: { "user-agent": UA(), accept }, signal: control.signal, redirect: "follow" });
    const texto = r.ok ? (await r.text()).slice(0, MAX_BYTES) : "";
    return { estado: r.status, texto };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function consultarNoticias(q: string, ms = 6000): Promise<Respuesta> {
  const r = await pedir(`${baseNoticias()}?q=${encodeURIComponent(q)}&hl=es-419&gl=CL&ceid=CL:es-419`, ms, "application/rss+xml, application/xml, text/xml");
  if (!r) return { ok: false, items: [] };
  if (r.estado === 429 || r.estado === 403 || r.estado === 503) return { ok: false, items: [], limitada: true, estado: r.estado };
  if (r.estado < 200 || r.estado >= 300) return { ok: false, items: [], estado: r.estado };
  return { ok: true, items: leerFeed(r.texto, 100), estado: r.estado };
}

// ── robots.txt ──
const robotsCache = new Map<string, { en: number; reglas: { permitir: boolean; ruta: string }[] }>();

export function reglasRobots(txt: string): { permitir: boolean; ruta: string }[] {
  const grupos: { agentes: string[]; reglas: { permitir: boolean; ruta: string }[] }[] = [];
  let actual: (typeof grupos)[number] | null = null;
  let leyendoAgentes = false;
  for (const crudo of txt.split(/\r?\n/)) {
    const linea = crudo.replace(/#.*/, "").trim();
    const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(linea);
    if (!m) continue;
    const k = m[1]!.toLowerCase();
    const v = m[2]!.trim();
    if (k === "user-agent") {
      if (!leyendoAgentes || !actual) {
        actual = { agentes: [], reglas: [] };
        grupos.push(actual);
      }
      actual.agentes.push(v.toLowerCase());
      leyendoAgentes = true;
    } else if ((k === "disallow" || k === "allow") && actual) {
      leyendoAgentes = false;
      if (v) actual.reglas.push({ permitir: k === "allow", ruta: v });
    } else leyendoAgentes = false;
  }
  const propio = grupos.find((g) => g.agentes.some((a) => a !== "*" && "neifebot".includes(a.replace(/\/.*/, ""))));
  return (propio ?? grupos.find((g) => g.agentes.includes("*")))?.reglas ?? [];
}

export function permiteRuta(reglas: { permitir: boolean; ruta: string }[], ruta: string): boolean {
  let mejor: { permitir: boolean; largo: number } | null = null;
  for (const r of reglas) {
    const patron = new RegExp("^" + r.ruta.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$"));
    if (patron.test(ruta) && (!mejor || r.ruta.length > mejor.largo || (r.ruta.length === mejor.largo && r.permitir))) mejor = { permitir: r.permitir, largo: r.ruta.length };
  }
  return mejor ? mejor.permitir : true;
}

export async function robotsPermite(url: string): Promise<boolean> {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  const hit = robotsCache.get(u.host);
  let reglas = hit && Date.now() - hit.en < 6 * 3_600_000 ? hit.reglas : null;
  if (!reglas) {
    const r = await pedir(`${u.origin}/robots.txt`, 4000, "text/plain");
    reglas = r && r.estado >= 200 && r.estado < 300 ? reglasRobots(r.texto) : [];
    if (robotsCache.size > 100) robotsCache.clear();
    robotsCache.set(u.host, { en: Date.now(), reglas });
  }
  return permiteRuta(reglas, u.pathname + u.search);
}

export async function consultarPagina(url: string, formato: "rss" | "html", fuente: string, ms = 7000): Promise<Respuesta> {
  if (!/^https:\/\//i.test(url) || !(await robotsPermite(url))) return { ok: false, items: [] };
  const r = await pedir(url, ms, "text/html, application/rss+xml, application/atom+xml, application/xml");
  if (!r || r.estado < 200 || r.estado >= 300) return { ok: false, items: [], estado: r?.estado };
  return { ok: true, items: formato === "rss" ? leerFeed(r.texto, 80, fuente) : leerEnlaces(r.texto, url, fuente), estado: r.estado };
}
