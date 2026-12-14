import { parseRss, type Noticia } from "../bolsa/empresa";
import { crearCacheMemoria } from "../inversion/cache-memoria";
import { economiaDe } from "./economia";
import { PLANTILLAS, type Plantilla } from "./plantillas";
import { evaluarSenal, normalizarLocalidad, type Senal } from "./senales";
import { crearAlmacenPg } from "../descubrimiento/almacen-pg";
import { plantillaDeHallazgo } from "../descubrimiento/resolver";
import type { Hallazgo } from "../descubrimiento/tipos";
import { esDeChile } from "../descubrimiento/extraccion";
import { repuntuar } from "../descubrimiento/hallazgos";
import { mismoTemaDeNegocio } from "./filtros";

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

const cache = crearCacheMemoria<Noticia[]>({ ttlMs: TTL_MS, rancioMs: RANCIO_MS, falloMs: 2 * 60_000, max: 100 });
/** Noticias por comuna: una clave por oportunidad y comuna, con tope para que la memoria no crezca sin límite. */
const cacheLocal = crearCacheMemoria<Noticia[]>({ ttlMs: TTL_MS, rancioMs: RANCIO_MS, falloMs: 2 * 60_000, max: 200 });

/** Dirección base del RSS. Se puede cambiar por variable de entorno (por ejemplo, para pruebas); por defecto es Google Noticias. */
const base = () => process.env.NEIFE_NOTICIAS_RSS || "https://news.google.com/rss/search";

async function pedirRss(consulta: string): Promise<Noticia[]> {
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
}

async function consultar(p: Plantilla): Promise<Noticia[] | null> {
  const principal = await pedirRss(p.consulta);
  const necesitaRespaldo = evaluarSenal(p, principal, Date.now()).fuerza === "ninguna";
  const respaldo = necesitaRespaldo && p.consultaAlternativa ? await pedirRss(p.consultaAlternativa) : [];
  const lista = [...new Map([...principal, ...respaldo].map((n) => [n.url, n])).values()];
  return lista.length ? lista : null;
}

/** Consulta de noticias de una comuna: la consulta simple de la oportunidad, sin «Chile» ni ventana, más el nombre de la comuna. */
export const consultaLocal = (p: Plantilla, localidad: string): string =>
  `${(p.consultaAlternativa ?? p.consulta).replace(/\bChile\b/gi, "").replace(/when:\d+d/gi, "").replace(/\s+/g, " ").trim()} "${localidad}" when:60d`;

async function consultarLocal(p: Plantilla, localidad: string): Promise<Noticia[] | null> {
  const lista = await pedirRss(consultaLocal(p, localidad));
  return lista.length ? lista : null;
}

export type ConsultaPlantilla = { senal: Senal; /** Cuándo se trajo de la fuente (ms) o null si no hubo datos. */ actualizado: number | null; fuenteDisponible: boolean };

export async function senalDe(p: Plantilla, ahora: number = Date.now()): Promise<ConsultaPlantilla> {
  const r = await cache.obtener(p.id, () => consultar(p));
  return { senal: evaluarSenal(p, r.valor ?? [], ahora), actualizado: r.valor ? r.creado : null, fuenteDisponible: r.valor !== null };
}

/** Noticias de una comuna o ciudad sobre esta oportunidad. Devuelve null si el nombre no es válido. */
export async function senalLocalDe(p: Plantilla, localidad: string, ahora: number = Date.now()): Promise<(ConsultaPlantilla & { localidad: string }) | null> {
  const loc = normalizarLocalidad(localidad);
  if (!loc) return null;
  const r = await cacheLocal.obtener(`${p.id}|${loc.toLowerCase()}`, () => consultarLocal(p, loc));
  return { localidad: loc, senal: evaluarSenal(p, r.valor ?? [], ahora, { localidad: loc }), actualizado: r.valor ? r.creado : null, fuenteDisponible: r.valor !== null };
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
  /** Es un negocio de local o de zona: conviene comprobar la saturación antes de abrir. */
  local: boolean;
  /** Tema usado para evitar duplicados entre motores; no se presenta en la tarjeta. */
  temaClave?: string;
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
        local: !!p.local,
        temaClave: p.tema.join(" "),
      };
    })
    .sort((a, b) => b.puntaje - a.puntaje || a.inversionTipica - b.inversionTipica);
  const tiempos = filas.map((f) => f.c.actualizado).filter((x): x is number => x !== null);
  return { oportunidades, actualizado: tiempos.length ? Math.min(...tiempos) : null, consultadas: filas.length, conDatos: tiempos.length };
}

export function hallazgoConEvidenciaChilena(guardado: Hallazgo, ahora: number): Hallazgo | null {
  const evidencias = guardado.evidencias.filter((x) => esDeChile(x.titulo, x.fuente, undefined, x.url));
  const h = repuntuar({
    ...guardado,
    evidencias,
    ultimaEvidencia: evidencias.reduce<number | null>((ultima, x) => (
      x.fecha !== null && (ultima === null || x.fecha > ultima) ? x.fecha : ultima
    ), null),
  }, ahora);
  return h.respaldada && h.puntaje > 0 ? h : null;
}

export function oportunidadDesdeHallazgo(h: Hallazgo, ahora: number): ResumenOportunidad {
  const p = plantillaDeHallazgo(h);
  const e = economiaDe(p, new Date(ahora));
  const evidencia = h.evidencias
    .filter((x) => x.fecha !== null)
    .slice(0, 3)
    .map((x) => ({ titulo: x.titulo, fuente: x.fuente, fecha: x.fecha, url: x.url }));
  return {
    id: h.slug,
    categoria: h.categoria,
    nombre: h.titulo,
    resumen: h.resumen,
    fuerza: h.fuerza,
    puntaje: h.puntaje,
    nNoticias: evidencia.length,
    nMedios: h.nMedios,
    ultima: h.ultimaEvidencia,
    evidencia,
    inversionBajo: e.inversion.bajo,
    inversionTipica: e.inversion.tipico,
    inversionAlto: e.inversion.alto,
    capitalTotal: e.capitalTotal,
    gananciaMensual: e.gananciaMensual,
    mesesRecuperacion: e.mesesRecuperacion,
    habilidades: p.habilidades,
    inicioSinCapital: p.inicioSinCapital,
    local: !!p.local,
    temaClave: h.tema,
  };
}

/** Une las señales propias con el motor complementario y conserva el formato de las tarjetas principales. */
export async function panoramaOportunidadesUnificado(ahora: number = Date.now()): Promise<PanoramaOportunidades> {
  const base = await panoramaOportunidades(ahora);
  try {
    const almacen = crearAlmacenPg();
    const descubiertos = await almacen.listar({
      limite: 200,
      desde: 0,
      debiles: false,
      sinSenal: false,
      orden: "respaldo",
      excluirSlugs: [],
    });
    const ids = new Set(base.oportunidades.map((o) => o.id));
    const temasElegidos: { categoria: string; tema: string }[] = [];
    const temasBase = base.oportunidades
      .filter((o) => o.fuerza !== "ninguna")
      .flatMap((o) => {
        const p = PLANTILLAS.find((x) => x.id === o.id);
        return p ? [{ categoria: o.categoria, tema: [...p.tema, p.nombre].join(" ") }] : [];
      });
    const adicionales: ResumenOportunidad[] = [];
    for (const guardado of descubiertos.items as Hallazgo[]) {
      const h = hallazgoConEvidenciaChilena(guardado, ahora);
      if (!h) continue;
      if (ids.has(h.slug)) continue;
      if (temasBase.some((x) => x.categoria === h.categoria && mismoTemaDeNegocio(h.tema, x.tema))) continue;
      if (temasElegidos.some((x) => x.categoria === h.categoria && mismoTemaDeNegocio(h.tema, x.tema))) continue;
      adicionales.push(oportunidadDesdeHallazgo(h, ahora));
      temasElegidos.push({ categoria: h.categoria, tema: h.tema });
      ids.add(h.slug);
    }
    const oportunidades = [...base.oportunidades, ...adicionales]
      .sort((a, b) => b.puntaje - a.puntaje || a.inversionTipica - b.inversionTipica);
    const tiempos = [
      ...base.oportunidades.flatMap((o) => (o.ultima === null ? [] : [o.ultima])),
      ...adicionales.flatMap((o) => (o.ultima === null ? [] : [o.ultima])),
    ];
    return {
      oportunidades,
      actualizado: tiempos.length ? Math.min(...tiempos) : base.actualizado,
      consultadas: base.consultadas + adicionales.length,
      conDatos: base.conDatos + adicionales.filter((o) => o.nNoticias > 0).length,
    };
  } catch (error) {
    console.error("[oportunidades] No pude añadir el motor complementario; mantengo la lista principal.", error);
    return base;
  }
}

/** Solo para pruebas. */
export const vaciarCacheOportunidades = (): void => {
  cache.vaciar();
  cacheLocal.vaciar();
};
export const hayEnCache = (): boolean => PLANTILLAS.every((p) => cache.sePuedeServir(p.id));
