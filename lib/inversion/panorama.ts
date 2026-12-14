import { parseRss, type Noticia } from "@/lib/bolsa/empresa";
import { crearCacheMemoria } from "@/lib/inversion/cache-memoria";

// Las ideas y leyes viven en ./ideas (sin dependencias de servidor, para el navegador). Se reexportan por compatibilidad.
export { IDEAS, LEYES, type Idea } from "@/lib/inversion/ideas";

/**
 * Noticias y contenido web del panel «¿Qué quieres mirar hoy?» de Inversión. Igual que las noticias de cada empresa:
 * RSS público de Google Noticias en español (Chile), sin claves ni cuentas. Si la fuente no responde, la lista queda
 * vacía y la pantalla lo dice; nunca se inventa una noticia.
 *
 *  - tratados:  acuerdos comerciales y aranceles.
 *  - negocios:  noticias de emprendimiento, pymes y startups.
 *  - historias: casos y experiencias de negocios que crecieron (cómo lo hicieron).
 *  - eventos:   ferias, encuentros, talleres, rondas y convocatorias para emprendedores.
 *  - mercado:   titulares recientes sobre índices, acciones, divisas y cripto.
 *  - resultados: reportes y anuncios de resultados empresariales.
 *
 * Rendimiento: una caché en memoria hace que todas las visitas compartan una sola consulta a la fuente cada
 * 10 minutos (y se sirve el dato anterior mientras se actualiza de fondo), así la fuente externa no se satura y
 * la página responde al instante.
 */
export type TemaNoticias = "tratados" | "negocios" | "historias" | "eventos" | "mercado" | "resultados";

const TEMAS: readonly TemaNoticias[] = ["tratados", "negocios", "historias", "eventos", "mercado", "resultados"];

const CONSULTAS: Record<TemaNoticias, string> = {
  tratados: '("tratado de libre comercio" OR "acuerdo comercial" OR "acuerdo de asociación" OR aranceles) Chile when:30d',
  negocios: '(emprendimiento OR emprendedores OR pymes OR startups OR "nuevos negocios") Chile when:14d',
  historias: '(emprendedor OR emprendedora OR startup OR pyme OR "empresa familiar") ("cómo creció" OR "historia de éxito" OR "caso de éxito" OR "pasó de" OR "así logró" OR "cómo lo logró" OR "levantó capital") Chile when:60d',
  eventos: '(feria OR encuentro OR seminario OR taller OR "demo day" OR networking OR convocatoria OR "ronda de inversión" OR "semana del emprendimiento") (emprendimiento OR emprendedores OR startups OR pymes OR inversionistas) Chile when:30d',
  mercado: '("mercados financieros" OR bolsa OR acciones OR "mercado bursátil" OR "Wall Street" OR Nasdaq OR "S&P 500" OR criptomonedas) when:3d',
  resultados: '("resultados trimestrales" OR "resultados financieros" OR "presentó resultados" OR "reporte de resultados" OR earnings OR "earnings report" OR "after-hours") when:14d',
};

export const esTema = (x: unknown): x is TemaNoticias => typeof x === "string" && (TEMAS as readonly string[]).includes(x);

const TTL_MS = 10 * 60_000;
const RANCIO_MS = 20 * 60_000;
const POR_FUENTE = 2;
const MAXIMO = 12;

const cache = crearCacheMemoria<Noticia[]>({ ttlMs: TTL_MS, rancioMs: RANCIO_MS, falloMs: 60_000, max: 8 });

/** Quita repetidas (mismo título), limita cuántas salen de un mismo medio para dar variedad y ordena de más nueva a más antigua. */
export function depurarNoticias(items: Noticia[], max = MAXIMO, porFuente = POR_FUENTE): Noticia[] {
  const vistos = new Set<string>();
  const porMedio = new Map<string, number>();
  const unicas = items
    .filter((n) => {
      const k = n.titulo.toLowerCase().slice(0, 60);
      if (vistos.has(k)) return false;
      vistos.add(k);
      return true;
    })
    .sort((a, b) => (b.fecha ?? 0) - (a.fecha ?? 0));
  const out: Noticia[] = [];
  for (const n of unicas) {
    const usadas = porMedio.get(n.fuente) ?? 0;
    if (usadas >= porFuente) continue;
    porMedio.set(n.fuente, usadas + 1);
    out.push(n);
    if (out.length >= max) break;
  }
  return out;
}

async function consultar(tema: TemaNoticias, forzar = false): Promise<Noticia[] | null> {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(CONSULTAS[tema])}&hl=es-419&gl=CL&ceid=CL:es-419`;
  const control = new AbortController();
  const timer = setTimeout(() => control.abort(), 6000);
  try {
    const opcionesCacheFetch = forzar ? { cache: "no-store" as const } : { next: { revalidate: 600 } };
    const r = await fetch(url, {
      headers: { "user-agent": "Mozilla/5.0 (compatible; NeifeBot/1.0; herramienta educativa)", accept: "application/rss+xml, application/xml, text/xml" },
      signal: control.signal,
      ...opcionesCacheFetch,
    });
    if (!r.ok) return null;
    const xml = (await r.text()).slice(0, 600_000);
    const lista = depurarNoticias(parseRss(xml, 60));
    return lista.length ? lista : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export type Panorama = { noticias: Noticia[]; /** Cuándo se trajo de la fuente (ms desde 1970); null si no hay datos. */ actualizado: number | null };

/** Noticias del tema con su hora de actualización, desde la caché si está vigente. Nunca lanza error. */
export async function traerPanorama(tema: TemaNoticias, forzar = false): Promise<Panorama> {
  const r = await cache.obtener(tema, () => consultar(tema, forzar), forzar);
  return r.valor ? { noticias: r.valor, actualizado: r.creado } : { noticias: [], actualizado: null };
}

export async function traerNoticiasPanorama(tema: TemaNoticias): Promise<Noticia[]> {
  return (await traerPanorama(tema)).noticias;
}

/** ¿Se puede responder este tema sin consultar la fuente? (La ruta lo usa para no gastar límite de uso en lecturas de caché.) */
export const panoramaEnCache = (tema: TemaNoticias): boolean => cache.sePuedeServir(tema);

/** Solo para pruebas. */
export const vaciarCachePanorama = (): void => cache.vaciar();
