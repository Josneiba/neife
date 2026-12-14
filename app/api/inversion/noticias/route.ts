import { NextResponse } from "next/server";
import { esTema, panoramaEnCache, traerPanorama } from "@/lib/inversion/panorama";
import { permitir } from "@/lib/ratelimit";
import { ipActual } from "@/lib/guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Noticias y contenido web del panel de Inversión (tratados, negocios, mercados, resultados y encuentros).
 * Solo llama a una dirección fija; falla en silencio (lista vacía).
 *
 * Ahorro de recursos: el contenido es el mismo para todos, así que se guarda en memoria del servidor y el CDN puede
 * compartirlo. El límite de uso (que consulta la base de datos) solo se revisa cuando hay que ir a la fuente externa,
 * no cuando la respuesta ya está en caché.
 */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const tema = params.get("tema");
  const forzar = params.get("actualizar") === "1";
  if (!esTema(tema)) return NextResponse.json({ ok: false, error: "Tema no válido." }, { status: 400 });
  if ((forzar || !panoramaEnCache(tema)) && !(await permitir(`noticias-panel:${await ipActual()}`, 90, 600_000))) {
    return NextResponse.json({ ok: false, error: "Límite de actualizaciones alcanzado. Intenta de nuevo más tarde." }, { status: 429 });
  }
  const { noticias, actualizado } = await traerPanorama(tema, forzar);
  const cache = forzar ? "no-store" : noticias.length ? "public, max-age=120, s-maxage=600, stale-while-revalidate=1800" : "public, max-age=30, s-maxage=30";
  return NextResponse.json({ ok: true, noticias, actualizado }, { headers: { "cache-control": cache } });
}
