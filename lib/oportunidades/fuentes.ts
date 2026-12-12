import { parseRss, type Noticia } from "../bolsa/empresa";
import { crearCacheMemoria } from "../inversion/cache-memoria";
import { economiaDe } from "./economia";
import { PLANTILLAS, type Plantilla } from "./plantillas";
import { evaluarSenal, type Senal } from "./senales";

/**
 * Trae las noticias de cada oportunidad desde el RSS público de Google Noticias (Chile), sin claves ni cuentas.
 * Si la fuente no responde, la señal queda vacía y la pantalla lo dice: nunca se inventa una noticia.
 *
 * Rendimiento: una caché en memoria hace que todas las visitas compartan una sola consulta por oportunidad cada
 * 30 minutos (y se sirve el dato anterior mientras se actualiza de fondo). Las consultas salen de a pocas a la vez.
 */
const TTL_MS = 30 * 60_000;
const RANCIO_MS = 3 * 3_600_000;
const SIMULTANEAS = 4;

const cache = crearCacheMemoria<Noticia[]>({ ttlMs: TTL_MS, rancioMs: RANCIO_MS, falloMs: 2 * 60_000, max: 40 });

/** Dirección base del RSS. Se puede cambiar por variable de entorno (por ejemplo, para pruebas); por defecto es Google Noticias. */
const base = () => process.env.NEIFE_NOTICIAS_RSS || "https://news.google.com/rss/search";

async function consultar(p: Plantilla): Promise<Noticia[] | null> {
  const pedir = async (consulta: string): Promise<Noticia[]> => {
    const url = `${base()}?q=${encodeURIComponent(consulta)}&hl=es-419&gl=CL&ceid=CL:es-419`;
    const control = new AbortController();
    const timer = setTimeout(() => control.abort(), 5000);
    try {
      const r = await fetch(url, {
        headers: { "user-agent": "Mozilla/5.0 (compatible; NeifeBot/1.0; herramienta educativa)", accept: "application/rss+xml, application/xml, text/xml" },
        signal: control.signal,
        next: { revalidate: 1800 },
      });
      if (!r.ok) return [];
      return parseRss((await r.text()).slice(0, 800_000), 100);
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  };

  const principal = await pedir(p.consulta);
  const necesitaRespaldo = evaluarSenal(p, principal, Date.now()).fuerza === "ninguna";
  const respaldo = necesitaRespaldo && p.consultaAlternativa ? await pedir(p.consultaAlternativa) : [];
  const lista = [...new Map([...principal, ...respaldo].map((n) => [n.url, n])).values()];
  return lista.length ? lista : null;
}

export type ConsultaPlantilla = { senal: Senal; /** Cuándo se trajo de la fuente (ms) o null si no hubo datos. */ actualizado: number | null; fuenteDisponible: boolean };

export async function senalDe(p: Plantilla, ahora: number = Date.now()): Promise<ConsultaPlantilla> {
  const r = await cache.obtener(p.id, () => consultar(p));
  return { senal: evaluarSenal(p, r.valor ?? [], ahora), actualizado: r.valor ? r.creado : null, fuenteDisponible: r.valor !== null };
}

async function enLotes<T, R>(items: readonly T[], n: number, f: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await f(items[k]!);
      }
    }),
  );
  return out;
}

export type ResumenOportunidad = {
  id: string;
  categoria: string;
  nombre: string;
  resumen: string;
  fuerza: Senal["fuerza"];
  puntaje: number;
  nNoticias: number;
  nMedios: number;
  ultima: number | null;
  evidencia: Noticia[];
  inversionBajo: number;
  inversionTipica: number;
  inversionAlto: number;
  capitalTotal: number;
  gananciaMensual: number;
  mesesRecuperacion: number | null;
  habilidades: string[];
  inicioSinCapital: boolean;
};
export type PanoramaOportunidades = {
  oportunidades: ResumenOportunidad[];
  /** Cuándo se trajo la información más antigua usada (ms) o null si ninguna fuente respondió. */
  actualizado: number | null;
  consultadas: number;
  conDatos: number;
};

/** Todas las oportunidades con su señal actual, ordenadas de más a menos fuerte. */
export async function panoramaOportunidades(ahora: number = Date.now()): Promise<PanoramaOportunidades> {
  const filas = await enLotes(PLANTILLAS, SIMULTANEAS, async (p) => ({ p, c: await senalDe(p, ahora) }));
  const oportunidades = filas
    .map(({ p, c }): ResumenOportunidad => {
      const e = economiaDe(p, new Date(ahora));
      return {
        id: p.id, categoria: p.categoria, nombre: p.nombre, resumen: p.resumen,
        fuerza: c.senal.fuerza, puntaje: c.senal.puntaje, nNoticias: c.senal.noticias.length, nMedios: c.senal.nMedios, ultima: c.senal.ultima,
        evidencia: c.senal.noticias.slice(0, 3),
        inversionBajo: e.inversion.bajo, inversionTipica: e.inversion.tipico, inversionAlto: e.inversion.alto,
        capitalTotal: e.capitalTotal, gananciaMensual: e.gananciaMensual, mesesRecuperacion: e.mesesRecuperacion,
        habilidades: p.habilidades, inicioSinCapital: p.inicioSinCapital,
      };
    })
    .sort((a, b) => b.puntaje - a.puntaje || a.inversionTipica - b.inversionTipica);
  const tiempos = filas.map((f) => f.c.actualizado).filter((x): x is number => x !== null);
  return { oportunidades, actualizado: tiempos.length ? Math.min(...tiempos) : null, consultadas: filas.length, conDatos: tiempos.length };
}

/** Solo para pruebas. */
export const vaciarCacheOportunidades = (): void => cache.vaciar();
export const hayEnCache = (): boolean => PLANTILLAS.every((p) => cache.sePuedeServir(p.id));
