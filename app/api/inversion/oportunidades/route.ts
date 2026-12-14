import { NextResponse } from "next/server";
import { hayEnCache, panoramaOportunidadesUnificado } from "@/lib/oportunidades/fuentes";
import { ipActual } from "@/lib/guards";
import { permitir } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Oportunidades de negocio en Chile con su señal actual (noticias recientes). El contenido es el mismo para todos:
 * se comparte una sola consulta a la fuente cada 30 minutos y el límite de uso solo se revisa cuando hay que salir a buscar.
 */
export async function GET() {
  if (!hayEnCache() && !(await permitir(`oportunidades:${await ipActual()}`, 30, 600_000))) {
    return NextResponse.json({ ok: true, oportunidades: [], actualizado: null, consultadas: 0, conDatos: 0, limitado: true });
  }
  const p = await panoramaOportunidadesUnificado();
  const cache = p.conDatos ? "public, max-age=120, s-maxage=900, stale-while-revalidate=3600" : "public, max-age=20, s-maxage=20";
  return NextResponse.json({ ok: true, ...p }, { headers: { "cache-control": cache } });
}
