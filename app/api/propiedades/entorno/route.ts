import { z } from "zod";
import { consultaOverpass, resumirEntorno } from "@/lib/propiedades/herramientas/entorno";
import { ipActual } from "@/lib/guards";
import { permitir } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const esquema = z.object({ direccion: z.string().trim().min(5).max(160) });
const UA = () => `Neife/1.0 (${process.env.SITE_URL || "https://neife.cl"})`;

function base(configurada: string | undefined, predeterminada: string): URL {
  const u = new URL(configurada || predeterminada);
  if (u.protocol !== "https:") throw new Error("HTTPS obligatorio");
  return u;
}

/** Geocodifica con Nominatim y consulta Overpass desde el servidor (el navegador no habla con OpenStreetMap). */
export async function POST(req: Request) {
  if (!(await permitir(`prop-entorno:${await ipActual()}`, 12, 10 * 60 * 1000))) {
    return Response.json({ error: "Demasiadas consultas. Intenta en unos minutos." }, { status: 429 });
  }
  const r = esquema.safeParse(await req.json().catch(() => null));
  if (!r.success) return Response.json({ error: "Escribe una dirección con calle y comuna." }, { status: 400 });
  if (!(await permitir("osm-nominatim-global", 1, 1_100))) return Response.json({ error: "El buscador está ocupado. Espera un segundo." }, { status: 429 });
  try {
    const geo = new URL(`${base(process.env.NEIFE_OSM_NOMINATIM_URL, "https://nominatim.openstreetmap.org").toString().replace(/\/+$/, "")}/search`);
    geo.searchParams.set("format", "jsonv2");
    geo.searchParams.set("limit", "1");
    geo.searchParams.set("countrycodes", "cl");
    geo.searchParams.set("accept-language", "es");
    geo.searchParams.set("q", /\bchile\b/i.test(r.data.direccion) ? r.data.direccion : `${r.data.direccion}, Chile`);
    const g = await fetch(geo, { headers: { Accept: "application/json", "User-Agent": UA() }, redirect: "error", signal: AbortSignal.timeout(12_000), cache: "no-store" });
    if (!g.ok) return Response.json({ error: "No se pudo ubicar la dirección. Inténtalo más tarde." }, { status: 503 });
    const datos: unknown = await g.json();
    const primero = Array.isArray(datos) ? (datos[0] as { lat?: string; lon?: string; display_name?: string } | undefined) : undefined;
    const lat = Number(primero?.lat);
    const lon = Number(primero?.lon);
    if (!primero || !Number.isFinite(lat) || !Number.isFinite(lon)) return Response.json({ error: "No encontré esa dirección. Prueba con «calle número, comuna»." }, { status: 404 });

    if (!(await permitir("osm-overpass-global", 1, 10_000))) return Response.json({ error: "Hay un límite compartido. Espera 10 segundos e inténtalo otra vez." }, { status: 429 });
    const ov = base(process.env.NEIFE_OSM_OVERPASS_URL, "https://overpass-api.de/api/interpreter");
    ov.searchParams.set("data", consultaOverpass(lat, lon));
    const o = await fetch(ov, { headers: { Accept: "application/json", "User-Agent": UA() }, redirect: "error", signal: AbortSignal.timeout(25_000), cache: "no-store" });
    if (!o.ok) return Response.json({ error: "El mapa de OpenStreetMap está saturado. Inténtalo más tarde." }, { status: 503 });
    const cuerpo = (await o.json()) as { elements?: unknown[] };
    const resumen = resumirEntorno((cuerpo.elements ?? []) as never[], { lat, lon, nombre: String(primero.display_name ?? r.data.direccion).slice(0, 200) });
    return Response.json(resumen);
  } catch {
    return Response.json({ error: "No se pudo consultar el mapa. Inténtalo más tarde." }, { status: 503 });
  }
}
