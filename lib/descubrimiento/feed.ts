/** Lectura de RSS/Atom y de listados HTML. Solo se toman título, enlace, fuente y fecha: nunca el texto de la nota. */
export type ItemFeed = { titulo: string; url: string; fuente: string; fecha: number | null; host?: string };

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
export function decodificar(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/gi, (m, d, h, n) => {
      if (d || h) {
        const c = Number(d ?? parseInt(h, 16));
        return c > 31 && c < 0x10ffff ? String.fromCodePoint(c) : " ";
      }
      return ENT[String(n).toLowerCase()] ?? m;
    })
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const etiqueta = (b: string, t: string): string | null => {
  const m = new RegExp(`<${t}\\b[^>]*>([\\s\\S]*?)</${t}>`, "i").exec(b);
  return m ? decodificar(m[1]!) : null;
};
const hostDe = (u: string): string | undefined => {
  try {
    return new URL(u).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return undefined;
  }
};

export function leerFeed(xml: string, max = 100, fuenteDefecto = "Noticias"): ItemFeed[] {
  const out: ItemFeed[] = [];
  for (const m of xml.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const b = m[2]!;
    let titulo = etiqueta(b, "title");
    let url = etiqueta(b, "link");
    if (!url) url = /<link\b[^>]*href=["']([^"']+)["']/i.exec(b)?.[1] ?? null;
    if (!titulo || !url || !/^https:\/\//i.test(url) || url.length > 800) continue;
    const src = /<source\b([^>]*)>([\s\S]*?)<\/source>/i.exec(b);
    const fuente = (src ? decodificar(src[2]!) : "") || fuenteDefecto;
    const hostFuente = src ? hostDe(/url=["']([^"']+)["']/i.exec(src[1]!)?.[1] ?? "") : hostDe(url);
    if (titulo.endsWith(` - ${fuente}`)) titulo = titulo.slice(0, -(fuente.length + 3));
    const f = Date.parse(etiqueta(b, "pubDate") ?? etiqueta(b, "updated") ?? etiqueta(b, "published") ?? "");
    out.push({ titulo: titulo.slice(0, 220), url, fuente: fuente.slice(0, 60), fecha: Number.isFinite(f) ? f : null, host: hostFuente });
    if (out.length >= max) break;
  }
  return out;
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
function fechaCercana(t: string): number | null {
  const iso = /(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (iso) return Date.UTC(+iso[1]!, +iso[2]! - 1, +iso[3]!);
  const es = /(\d{1,2}) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)(?: de| del)? (\d{4})/i.exec(t);
  if (es) return Date.UTC(+es[3]!, MESES.indexOf(es[2]!.toLowerCase()), +es[1]!);
  const cl = /(\d{1,2})[/-](\d{1,2})[/-](\d{4})/.exec(t);
  if (cl) return Date.UTC(+cl[3]!, +cl[2]! - 1, +cl[1]!);
  return null;
}

const NAV = /^(?:ver mas|leer mas|mas informacion|inicio|contacto|siguiente|anterior|volver|compartir|descargar|ir a|saltar)/i;

/** Titulares de un listado HTML: enlaces con texto largo, del mismo sitio. La fecha se busca en el texto cercano. */
export function leerEnlaces(html: string, base: string, fuente: string, max = 60): ItemFeed[] {
  let baseUrl: URL;
  try {
    baseUrl = new URL(base);
  } catch {
    return [];
  }
  const limpio = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<nav[\s\S]*?<\/nav>|<footer[\s\S]*?<\/footer>/gi, " ");
  const out: ItemFeed[] = [];
  const vistos = new Set<string>();
  for (const m of limpio.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const texto = decodificar(m[2]!);
    if (texto.length < 35 || texto.length > 220 || texto.split(" ").length < 5 || NAV.test(texto)) continue;
    let u: URL;
    try {
      u = new URL(decodificar(m[1]!), baseUrl);
    } catch {
      continue;
    }
    if (u.protocol !== "https:" || u.hostname !== baseUrl.hostname || /\.(?:pdf|jpg|png|zip|xlsx?|docx?)$/i.test(u.pathname)) continue;
    u.hash = "";
    const url = u.toString();
    if (vistos.has(url) || url === baseUrl.toString()) continue;
    vistos.add(url);
    const ini = m.index ?? 0;
    const entorno = decodificar(limpio.slice(Math.max(0, ini - 250), ini + m[0].length + 350)) + " " + (/datetime=["']([^"']+)/i.exec(limpio.slice(Math.max(0, ini - 250), ini + m[0].length + 350))?.[1] ?? "");
    out.push({ titulo: texto, url, fuente, fecha: fechaCercana(entorno), host: baseUrl.hostname.replace(/^www\./, "") });
    if (out.length >= max) break;
  }
  return out;
}
