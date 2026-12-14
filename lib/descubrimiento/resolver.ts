import { plantillaPorId, type Plantilla } from "../oportunidades/plantillas";
import { ARQUETIPOS, conQuien } from "./arquetipos";
import { construirPlantilla, consultaAlternativaDe, entreComillas, escaparRegex, plantillaAmpliadaPorId, CONDICION_BASE } from "./catalogo";
import { PATRON_POR_ID, SECTOR_POR_ID, PATRONES } from "./lexico";
import type { Almacen } from "./almacen";
import type { Hallazgo } from "./tipos";

/** Convierte un hallazgo emergente en una plantilla completa (misma forma que el resto de Oportunidades). */
export function plantillaDeHallazgo(h: Hallazgo): Plantilla {
  const sector = SECTOR_POR_ID.get(h.sector);
  const a = ARQUETIPOS[h.arquetipo];
  const ancla = h.clave.split("|")[1] ?? h.tema;
  const temas = [ancla];
  const quien = "Personas y empresas afectadas por esta necesidad, y quienes hoy la atienden de forma insuficiente";
  const p = construirPlantilla({
    id: h.slug,
    categoria: h.categoria,
    arq: h.arquetipo,
    nombre: h.titulo,
    resumen: h.resumen,
    queHacer: sector ? `Posibles ángulos para explorar: ${sector.ofertas.slice(0, 3).join("; ")}.` : a.nombre,
    porQue: `${h.mecanismo} (Hipótesis detectada automáticamente a partir de fuentes públicas; valídala con personas reales.)`,
    quien,
    tema: temas,
    idea: `Quiero evaluar un negocio relacionado con ${h.tema}: ${sector?.ofertas[0]?.toLowerCase() ?? a.nombre.toLowerCase()}.`,
  });
  const def = h.patron ? PATRON_POR_ID.get(h.patron) : undefined;
  const palabras = (def ?? PATRONES[0]!).busqueda;
  return {
    ...p,
    consulta: `(${entreComillas(ancla)}) (${palabras.map(entreComillas).join(" OR ")}) Chile when:30d`,
    consultaAlternativa: consultaAlternativaDe(temas),
    tema: [escaparRegex(ancla)],
    condicion: [...CONDICION_BASE],
    captacion: conQuien(a.captacion, "personas y empresas afectadas"),
  };
}

let almacenGlobal: Almacen | null = null;
export const fijarAlmacen = (a: Almacen | null): void => { almacenGlobal = a; };

/**
 * Resuelve cualquier id de oportunidad: las 30 originales, las del catálogo ampliado y las descubiertas («d-…»).
 * Las descubiertas se leen de la base de datos; si no existe, devuelve null.
 */
export async function resolverPlantilla(id: unknown, almacen?: Almacen): Promise<Plantilla | null> {
  const fija = plantillaPorId(id) ?? plantillaAmpliadaPorId(id);
  if (fija) return fija;
  if (typeof id !== "string" || !/^d-[a-z0-9-]{3,90}$/.test(id)) return null;
  const a = almacen ?? almacenGlobal ?? (await import("./almacen-pg")).crearAlmacenPg();
  const h = await a.obtener(id);
  return h ? plantillaDeHallazgo(h) : null;
}
