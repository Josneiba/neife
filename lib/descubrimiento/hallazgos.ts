import { normalizar } from "../motor/idea";
import type { FuerzaSenal } from "../oportunidades/senales";
import type { Semilla } from "./semillas-a";
import { claveCandidata, slugDe, type Candidata } from "./extraccion";
import { NOMBRE_PATRON, PATRON_POR_ID } from "./lexico";
import type { Desglose, Evidencia, Hallazgo, Patron, TipoEvidencia } from "./tipos";

/**
 * Agrupa evidencias en oportunidades y calcula el puntaje.
 *
 * El puntaje (0–100) es transparente: se desglosa en cuánta evidencia reciente hay (recencia), de cuántos medios distintos
 * viene (diversidad), de cuántos tipos de fuente (noticia, oficial, informe, norma), durante cuántos días se repite
 * (persistencia) y qué tan fuerte es la clase de necesidad (patrón). No es una probabilidad de éxito: mide cuán
 * respaldada está la NECESIDAD, no que el negocio vaya a ser rentable.
 */
const DIA = 86_400_000;
const VIDA_MEDIA_DIAS = 14;
export const VENTANA_NOTICIA_DIAS = 45;
export const VENTANA_INFORME_DIAS = 120;
export const MAX_EVIDENCIAS = 12;
const PESO_TIPO: Record<TipoEvidencia, number> = { noticia: 1, oficial: 1.4, informe: 1.3, norma: 1.3 };

const clamp = (n: number, max: number) => Math.min(max, Math.max(0, n));
const r1 = (n: number) => Math.round(n * 10) / 10;

export const claveTitulo = (t: string): string => normalizar(t).replace(/[^a-z0-9]+/g, " ").trim().slice(0, 60);

export function fuerzaDe(puntaje: number): FuerzaSenal {
  return puntaje >= 50 ? "alta" : puntaje >= 28 ? "media" : puntaje > 0 ? "baja" : "ninguna";
}

export type Puntuacion = { desglose: Desglose; puntaje: number; fuerza: FuerzaSenal; respaldada: boolean; nMedios: number; tipos: TipoEvidencia[] };

export function puntuar(evidencias: readonly Evidencia[], patron: Patron | null, ahora: number): Puntuacion {
  const ordenadas = [...evidencias].sort((a, b) => (b.fecha ?? 0) - (a.fecha ?? 0));
  const porMedio = new Map<string, number>();
  const tipos = new Set<TipoEvidencia>();
  let suma = 0;
  let minF: number | null = null;
  let maxF: number | null = null;
  for (const e of ordenadas) {
    const edad = e.fecha === null ? 30 : (ahora - e.fecha) / DIA;
    const ventana = e.tipo === "noticia" ? VENTANA_NOTICIA_DIAS : VENTANA_INFORME_DIAS;
    if (edad > ventana || edad < -1) continue;
    const previas = porMedio.get(e.fuente) ?? 0;
    porMedio.set(e.fuente, previas + 1);
    tipos.add(e.tipo);
    suma += Math.pow(0.5, Math.max(0, edad) / VIDA_MEDIA_DIAS) * PESO_TIPO[e.tipo] * (previas === 0 ? 1 : 0.4);
    if (e.fecha !== null) {
      minF = minF === null ? e.fecha : Math.min(minF, e.fecha);
      maxF = maxF === null ? e.fecha : Math.max(maxF, e.fecha);
    }
  }
  const nMedios = porMedio.size;
  const tiposLista = [...tipos];
  if (nMedios === 0) {
    return { desglose: { recencia: 0, diversidad: 0, tipos: 0, persistencia: 0, patron: 0, total: 0 }, puntaje: 0, fuerza: "ninguna", respaldada: false, nMedios: 0, tipos: [] };
  }
  const span = minF !== null && maxF !== null ? (maxF - minF) / DIA : 0;
  const desglose: Desglose = {
    recencia: r1(clamp(suma * 14, 40)),
    diversidad: r1(clamp((nMedios - 1) * 8, 20)),
    tipos: r1(clamp((tiposLista.length - 1) * 8, 16)),
    persistencia: r1(clamp(Math.min(span, 30) * 0.4, 12)),
    patron: patron ? PATRON_POR_ID.get(patron)!.peso : 5,
    total: 0,
  };
  desglose.total = r1(clamp(desglose.recencia + desglose.diversidad + desglose.tipos + desglose.persistencia + desglose.patron, 100));
  return {
    desglose,
    puntaje: desglose.total,
    fuerza: fuerzaDe(desglose.total),
    respaldada: nMedios >= 2 || tiposLista.some((t) => t !== "noticia"),
    nMedios,
    tipos: tiposLista,
  };
}

/** Une listas de evidencias sin repetir enlaces ni titulares casi idénticos (la misma nota replicada en varios medios cuenta una vez). */
export function unirEvidencias(...listas: readonly (readonly Evidencia[])[]): Evidencia[] {
  const urls = new Set<string>();
  const titulos = new Set<string>();
  const out: Evidencia[] = [];
  for (const lista of listas) {
    for (const e of lista) {
      const k = claveTitulo(e.titulo);
      if (urls.has(e.url) || (k && titulos.has(k))) continue;
      urls.add(e.url);
      if (k) titulos.add(k);
      out.push(e);
    }
  }
  return out;
}

/** Recorta a las más útiles: primero las recientes, procurando conservar un medio y un tipo distinto cada vez. */
export function recortarEvidencias(evs: readonly Evidencia[], max = MAX_EVIDENCIAS): Evidencia[] {
  const orden = [...evs].sort((a, b) => (b.fecha ?? 0) - (a.fecha ?? 0));
  if (orden.length <= max) return orden;
  const elegidas: Evidencia[] = [];
  const medios = new Set<string>();
  for (const e of orden) {
    if (elegidas.length >= max) break;
    if (!medios.has(e.fuente) || e.tipo !== "noticia") {
      elegidas.push(e);
      medios.add(e.fuente);
    }
  }
  for (const e of orden) {
    if (elegidas.length >= max) break;
    if (!elegidas.includes(e)) elegidas.push(e);
  }
  return elegidas.sort((a, b) => (b.fecha ?? 0) - (a.fecha ?? 0));
}

// ───────────────────────── Oportunidades emergentes ─────────────────────────

export type Grupo = {
  clave: string;
  sector: Candidata["sector"];
  ancla: string;
  patron: Patron;
  temas: Map<string, number>;
  evidencias: Evidencia[];
};

export function agrupar(candidatas: readonly Candidata[]): Grupo[] {
  const grupos = new Map<string, Grupo>();
  for (const c of candidatas) {
    const clave = claveCandidata(c);
    let g = grupos.get(clave);
    if (!g) {
      g = { clave, sector: c.sector, ancla: c.ancla, patron: c.patron, temas: new Map(), evidencias: [] };
      grupos.set(clave, g);
    }
    g.temas.set(c.tema, (g.temas.get(c.tema) ?? 0) + 1);
    g.evidencias = unirEvidencias(g.evidencias, [c.evidencia]);
  }
  return [...grupos.values()];
}

/** El tema más repetido (en empate, el más corto). Se muestra en minúsculas para que lea natural dentro de una frase. */
export function temaRepresentativo(temas: ReadonlyMap<string, number>): string {
  const orden = [...temas.entries()].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length);
  const t = orden[0]?.[0] ?? "";
  return t.charAt(0).toLowerCase() + t.slice(1);
}

export function hallazgoDeGrupo(g: Grupo, ahora: number, previo?: Pick<Hallazgo, "primeraVez" | "evidencias">): Hallazgo {
  const evidencias = recortarEvidencias(unirEvidencias(previo?.evidencias ?? [], g.evidencias));
  const def = PATRON_POR_ID.get(g.patron)!;
  const tema = temaRepresentativo(g.temas);
  const p = puntuar(evidencias, g.patron, ahora);
  const masReciente = [...evidencias].sort((a, b) => (b.fecha ?? 0) - (a.fecha ?? 0))[0];
  const titulo = def.titulo(tema);
  return {
    slug: slugDe(g.clave),
    clave: g.clave,
    origen: "emergente",
    sector: g.sector.id,
    categoria: g.sector.categoria,
    patron: g.patron,
    arquetipo: g.sector.arquetipo,
    titulo: titulo.charAt(0).toUpperCase() + titulo.slice(1),
    resumen: masReciente ? `${NOMBRE_PATRON[g.patron]} detectada en «${masReciente.titulo}» (${masReciente.fuente}).` : `${NOMBRE_PATRON[g.patron]} detectada en fuentes públicas.`,
    tema,
    mecanismo: def.mecanismo(tema),
    angulos: g.sector.ofertas.slice(0, 4),
    puntaje: p.puntaje,
    desglose: p.desglose,
    fuerza: p.fuerza,
    respaldada: p.respaldada,
    evidencias,
    nMedios: p.nMedios,
    tipos: p.tipos,
    primeraVez: previo?.primeraVez ?? ahora,
    ultimaVez: ahora,
    ultimaEvidencia: evidencias.reduce<number | null>((m, e) => (e.fecha !== null && (m === null || e.fecha > m) ? e.fecha : m), null),
    estado: "activo",
  };
}

// ───────────────────────── Oportunidades del catálogo ─────────────────────────

export function hallazgoDeSemilla(
  s: Semilla,
  sector: string,
  arquetipo: Hallazgo["arquetipo"],
  evidenciasNuevas: readonly Evidencia[],
  ahora: number,
  patron: Patron | null,
  previo?: Pick<Hallazgo, "primeraVez" | "evidencias">,
): Hallazgo {
  const evidencias = recortarEvidencias(unirEvidencias(previo?.evidencias ?? [], evidenciasNuevas));
  const p = puntuar(evidencias, patron, ahora);
  return {
    slug: s.id,
    clave: `catalogo|${s.id}`,
    origen: "catalogo",
    sector,
    categoria: s.categoria,
    patron,
    arquetipo,
    titulo: s.nombre,
    resumen: s.resumen,
    tema: s.tema[0] ?? s.nombre,
    mecanismo: s.porQue,
    angulos: [],
    puntaje: p.puntaje,
    desglose: p.desglose,
    fuerza: p.fuerza,
    respaldada: p.respaldada,
    evidencias,
    nMedios: p.nMedios,
    tipos: p.tipos,
    primeraVez: previo?.primeraVez ?? ahora,
    ultimaVez: ahora,
    ultimaEvidencia: evidencias.reduce<number | null>((m, e) => (e.fecha !== null && (m === null || e.fecha > m) ? e.fecha : m), null),
    estado: "activo",
  };
}

/** Vuelve a puntuar un hallazgo ya guardado (por ejemplo, al listarlo días después: la recencia baja sola). */
export function repuntuar(h: Hallazgo, ahora: number): Hallazgo {
  const p = puntuar(h.evidencias, h.patron, ahora);
  return { ...h, puntaje: p.puntaje, desglose: p.desglose, fuerza: p.fuerza, nMedios: p.nMedios, tipos: p.tipos, respaldada: p.respaldada };
}
