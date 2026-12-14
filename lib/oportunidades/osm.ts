import { permitir } from "@/lib/ratelimit";
import type { CategoriaNegocio, FiltroOSM } from "./competencia";

export type NegocioEncontrado = {
  id: string;
  nombre: string;
  categoria: string;
  direccion: string | null;
  distanciaM: number | null;
  horario: string | null;
  sitioWeb: string | null;
  osmUrl: string;
};

export type ResultadoCompetencia = {
  localidad: string;
  radioM: number;
  categorias: string[];
  total: number;
  masDe100: boolean;
  negocios: NegocioEncontrado[];
  datosActualizados: string | null;
};

export class ErrorBusquedaOSM extends Error {
  constructor(message: string, readonly status: 404 | 429 | 503) {
    super(message);
    this.name = "ErrorBusquedaOSM";
  }
}

type Geocodificacion = { lat: number; lon: number; nombre: string };
type Registro = Record<string, unknown>;

const CACHE_BUSQUEDA_MS = 10 * 60_000;
const CACHE_GEOCODIFICACION_MS = 24 * 60 * 60_000;
const MAX_CACHE = 100;
const cacheBusqueda = new Map<string, { vence: number; resultado: ResultadoCompetencia }>();
const cacheGeocodificacion = new Map<string, { vence: number; resultado: Geocodificacion }>();

const esRegistro = (valor: unknown): valor is Registro => typeof valor === "object" && valor !== null && !Array.isArray(valor);
const cadena = (valor: unknown): string | null => typeof valor === "string" && valor.trim() ? valor.trim() : null;
const numero = (valor: unknown): number | null => {
  const n = typeof valor === "number" ? valor : typeof valor === "string" ? Number(valor) : Number.NaN;
  return Number.isFinite(n) ? n : null;
};
const normalizar = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es-CL").replace(/\s+/g, " ").trim();

function desdeCache<T>(cache: Map<string, { vence: number; resultado: T }>, clave: string): T | null {
  const dato = cache.get(clave);
  if (!dato) return null;
  if (dato.vence <= Date.now()) {
    cache.delete(clave);
    return null;
  }
  return dato.resultado;
}

function guardarCache<T>(cache: Map<string, { vence: number; resultado: T }>, clave: string, resultado: T, ttl: number) {
  cache.set(clave, { vence: Date.now() + ttl, resultado });
  while (cache.size > MAX_CACHE) {
    const primera = cache.keys().next().value;
    if (primera === undefined) break;
    cache.delete(primera);
  }
}

function baseUrl(configurada: string | undefined, predeterminada: string): URL {
  const url = new URL(configurada || predeterminada);
  if (url.protocol !== "https:") throw new Error("La URL del proveedor OpenStreetMap debe usar HTTPS.");
  return url;
}

async function geocodificar(localidad: string): Promise<Geocodificacion> {
  const clave = normalizar(localidad);
  const enCache = desdeCache(cacheGeocodificacion, clave);
  if (enCache) return enCache;

  if (!(await permitir("osm-nominatim-global", 1, 1_100))) {
    throw new ErrorBusquedaOSM("El buscador de zonas está ocupado. Espera un segundo e inténtalo otra vez.", 429);
  }

  const base = baseUrl(process.env.NEIFE_OSM_NOMINATIM_URL, "https://nominatim.openstreetmap.org").toString().replace(/\/+$/, "");
  const consulta = new URL(`${base}/search`);
  consulta.searchParams.set("format", "jsonv2");
  consulta.searchParams.set("limit", "5");
  consulta.searchParams.set("addressdetails", "1");
  consulta.searchParams.set("countrycodes", "cl");
  consulta.searchParams.set("accept-language", "es");
  consulta.searchParams.set("q", `${localidad}${/\bchile\b/i.test(localidad) ? "" : ", Chile"}`);

  const respuesta = await fetch(consulta, {
    headers: {
      Accept: "application/json",
      "User-Agent": `Neife/1.0 (${process.env.SITE_URL || "https://neife.cl"})`,
    },
    redirect: "error",
    signal: AbortSignal.timeout(12_000),
    cache: "no-store",
  });
  if (respuesta.status === 429) throw new ErrorBusquedaOSM("OpenStreetMap limitó temporalmente la búsqueda. Espera unos minutos e inténtalo otra vez.", 429);
  if (!respuesta.ok) throw new ErrorBusquedaOSM("No se pudo ubicar esa zona en OpenStreetMap. Inténtalo más tarde.", 503);

  const datos: unknown = await respuesta.json();
  if (!Array.isArray(datos)) throw new ErrorBusquedaOSM("El buscador de zonas respondió con datos no válidos.", 503);
  const candidatos = datos.filter(esRegistro);
  const tiposLocales = new Set(["city", "town", "village", "municipality", "suburb", "quarter", "neighbourhood", "hamlet", "locality", "road", "residential", "pedestrian", "address"]);
  const candidato = candidatos.find((dato) => tiposLocales.has(String(dato.addresstype ?? "")));
  if (!candidato) {
    throw new ErrorBusquedaOSM("No pude ubicar esa zona como barrio o localidad de Chile. Prueba con «barrio, comuna» o «comuna, región».", 404);
  }

  const lat = numero(candidato.lat);
  const lon = numero(candidato.lon);
  const nombre = cadena(candidato.display_name);
  if (lat === null || lon === null || !nombre || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    throw new ErrorBusquedaOSM("OpenStreetMap no devolvió una ubicación válida para esa zona.", 503);
  }

  const resultado = { lat, lon, nombre };
  guardarCache(cacheGeocodificacion, clave, resultado, CACHE_GEOCODIFICACION_MS);
  return resultado;
}

function distanciaEnMetros(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const rad = (grados: number) => grados * Math.PI / 180;
  const dLat = rad(bLat - aLat);
  const dLon = rad(bLon - aLon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLon / 2) ** 2;
  return Math.round(6_371_000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)));
}

function sitioSeguro(tags: Registro): string | null {
  const sitio = cadena(tags["contact:website"]) ?? cadena(tags.website);
  if (!sitio) return null;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(sitio) ? sitio : `https://${sitio.replace(/^\/\//, "")}`);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function mapearNegocio(elemento: Registro, filtros: readonly FiltroOSM[], centro: Geocodificacion): NegocioEncontrado | null {
  const tipo = cadena(elemento.type);
  const id = numero(elemento.id);
  const tags = esRegistro(elemento.tags) ? elemento.tags : null;
  if (!tipo || !["node", "way", "relation"].includes(tipo) || id === null || !tags) return null;

  const punto = esRegistro(elemento.center) ? elemento.center : elemento;
  const lat = numero(punto.lat);
  const lon = numero(punto.lon);
  const nombre = cadena(tags.name) ?? cadena(tags.brand) ?? cadena(tags.operator) ?? "Lugar sin nombre registrado";
  const categoria = filtros.find((filtro) => tags[filtro.clave] === filtro.valor)?.etiqueta ?? "Negocio";
  const calle = cadena(tags["addr:street"]);
  const numeroCalle = cadena(tags["addr:housenumber"]);
  const comuna = cadena(tags["addr:suburb"]) ?? cadena(tags["addr:city"]);
  const direccion = [calle ? `${calle}${numeroCalle ? ` ${numeroCalle}` : ""}` : null, comuna].filter(Boolean).join(", ") || null;
  const url = `https://www.openstreetmap.org/${tipo}/${id}`;

  return {
    id: `${tipo}-${id}`,
    nombre,
    categoria,
    direccion,
    distanciaM: lat !== null && lon !== null ? distanciaEnMetros(centro.lat, centro.lon, lat, lon) : null,
    horario: cadena(tags.opening_hours),
    sitioWeb: sitioSeguro(tags),
    osmUrl: url,
  };
}

export async function buscarCompetenciaOSM(
  localidad: string,
  categorias: readonly CategoriaNegocio[],
  radioM: number,
): Promise<ResultadoCompetencia> {
  const filtros = [...new Map(categorias.flatMap((categoria) => categoria.filtros).map((filtro) => [`${filtro.clave}=${filtro.valor}`, filtro])).values()];
  if (filtros.length === 0) throw new ErrorBusquedaOSM("No encontré categorías de mapa compatibles con ese negocio.", 404);

  const claveCache = `${normalizar(localidad)}|${radioM}|${filtros.map((f) => `${f.clave}=${f.valor}`).sort().join(",")}`;
  const enCache = desdeCache(cacheBusqueda, claveCache);
  if (enCache) return enCache;

  const centro = await geocodificar(localidad);
  if (!(await permitir("osm-overpass-global", 1, 10_000))) {
    throw new ErrorBusquedaOSM("La búsqueda pública tiene un límite compartido. Espera 10 segundos e inténtalo otra vez.", 429);
  }
  const instrucciones = filtros.map((filtro) => `nwr["${filtro.clave}"="${filtro.valor}"](around:${radioM},${centro.lat},${centro.lon});`).join("\n");
  const consulta = `[out:json][timeout:20];(${instrucciones});out center tags 101;`;
  const endpoint = baseUrl(process.env.NEIFE_OSM_OVERPASS_URL, "https://overpass-api.de/api/interpreter");
  endpoint.searchParams.set("data", consulta);
  const respuesta = await fetch(endpoint, {
    headers: {
      Accept: "application/json",
      "User-Agent": `Neife/1.0 (${process.env.SITE_URL || "https://neife.cl"})`,
    },
    redirect: "error",
    signal: AbortSignal.timeout(25_000),
    cache: "no-store",
  });
  if (respuesta.status === 429) throw new ErrorBusquedaOSM("OpenStreetMap está atendiendo demasiadas consultas. Espera unos minutos e inténtalo otra vez.", 429);
  if (!respuesta.ok) throw new ErrorBusquedaOSM("El mapa de OpenStreetMap está temporalmente saturado o no disponible. Inténtalo más tarde.", 503);

  const datos: unknown = await respuesta.json();
  if (!esRegistro(datos) || !Array.isArray(datos.elements)) {
    throw new ErrorBusquedaOSM("OpenStreetMap respondió con datos no válidos.", 503);
  }

  const negocios = new Map<string, NegocioEncontrado>();
  for (const elemento of datos.elements) {
    if (!esRegistro(elemento)) continue;
    const negocio = mapearNegocio(elemento, filtros, centro);
    if (negocio) negocios.set(negocio.id, negocio);
  }
  const lista = [...negocios.values()].sort((a, b) => (a.distanciaM ?? Number.MAX_SAFE_INTEGER) - (b.distanciaM ?? Number.MAX_SAFE_INTEGER));
  const osm3s = esRegistro(datos.osm3s) ? datos.osm3s : null;
  const masDe100 = lista.length > 100;
  const resultado: ResultadoCompetencia = {
    localidad: centro.nombre,
    radioM,
    categorias: categorias.map((categoria) => categoria.nombre),
    total: Math.min(lista.length, 100),
    masDe100,
    negocios: lista.slice(0, 100),
    datosActualizados: osm3s ? cadena(osm3s.timestamp_osm_base) : null,
  };
  guardarCache(cacheBusqueda, claveCache, resultado, CACHE_BUSQUEDA_MS);
  return resultado;
}
