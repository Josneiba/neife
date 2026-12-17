/** Entorno de una dirección: lo que hay a 5, 10 y 15 minutos caminando, desde OpenStreetMap. */

export type CategoriaEntorno = "transporte" | "salud" | "educacion" | "comercio";
export const CATEGORIAS: { id: CategoriaEntorno; nombre: string; filtros: [string, string][] }[] = [
  { id: "transporte", nombre: "Transporte", filtros: [["highway", "bus_stop"], ["railway", "station"], ["railway", "subway_entrance"], ["railway", "tram_stop"]] },
  { id: "salud", nombre: "Salud y farmacias", filtros: [["amenity", "hospital"], ["amenity", "clinic"], ["amenity", "doctors"], ["amenity", "pharmacy"]] },
  { id: "educacion", nombre: "Colegios y educación", filtros: [["amenity", "school"], ["amenity", "kindergarten"], ["amenity", "college"], ["amenity", "university"]] },
  { id: "comercio", nombre: "Comercio", filtros: [["shop", "supermarket"], ["shop", "convenience"], ["amenity", "marketplace"], ["shop", "mall"]] },
];

/** Rodeo de calles frente a la línea recta y velocidad de una persona caminando (m por minuto). */
export const FACTOR_RODEO = 1.3;
export const METROS_POR_MINUTO = 80;
export const RADIO_M = 1000;

export type LugarEntorno = { nombre: string; categoria: CategoriaEntorno; lat: number; lon: number; distanciaM: number; minutos: number };
export type ResumenEntorno = {
  centro: { lat: number; lon: number; nombre: string };
  porCategoria: { id: CategoriaEntorno; nombre: string; a5: number; a10: number; a15: number; masCercano: LugarEntorno | null }[];
  lugares: LugarEntorno[];
};

export function distanciaMetros(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(bLat - aLat);
  const dLon = rad(bLon - aLon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
export const minutosCaminando = (m: number) => Math.round((m * FACTOR_RODEO) / METROS_POR_MINUTO);

export function consultaOverpass(lat: number, lon: number): string {
  const partes = CATEGORIAS.flatMap((c) => c.filtros.map(([k, v]) => `nwr["${k}"="${v}"](around:${RADIO_M},${lat},${lon});`));
  return `[out:json][timeout:20];(${partes.join("")});out center tags 400;`;
}

type ElementoOSM = { type?: string; id?: number; lat?: number; lon?: number; center?: { lat?: number; lon?: number }; tags?: Record<string, string> };

function categoriaDe(tags: Record<string, string>): CategoriaEntorno | null {
  for (const c of CATEGORIAS) for (const [k, v] of c.filtros) if (tags[k] === v) return c.id;
  return null;
}

/** Agrupa los elementos de Overpass por categoría y cuenta cuántos caen en cada tramo de minutos. */
export function resumirEntorno(elementos: ElementoOSM[], centro: { lat: number; lon: number; nombre: string }): ResumenEntorno {
  const vistos = new Set<string>();
  const lugares: LugarEntorno[] = [];
  for (const e of elementos) {
    const tags = e.tags ?? {};
    const categoria = categoriaDe(tags);
    const lat = e.lat ?? e.center?.lat;
    const lon = e.lon ?? e.center?.lon;
    if (!categoria || typeof lat !== "number" || typeof lon !== "number") continue;
    const clave = `${e.type}${e.id}`;
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    const d = distanciaMetros(centro.lat, centro.lon, lat, lon);
    lugares.push({ nombre: (tags.name ?? tags.operator ?? "").slice(0, 80), categoria, lat, lon, distanciaM: Math.round(d), minutos: minutosCaminando(d) });
  }
  lugares.sort((a, b) => a.distanciaM - b.distanciaM);
  return {
    centro,
    lugares: lugares.slice(0, 150),
    porCategoria: CATEGORIAS.map((c) => {
      const propios = lugares.filter((l) => l.categoria === c.id);
      return {
        id: c.id,
        nombre: c.nombre,
        a5: propios.filter((l) => l.minutos <= 5).length,
        a10: propios.filter((l) => l.minutos <= 10).length,
        a15: propios.filter((l) => l.minutos <= 15).length,
        masCercano: propios[0] ?? null,
      };
    }),
  };
}
