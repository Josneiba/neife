import { NextResponse } from "next/server";
import { traerMovimientos } from "@/lib/bolsa/movimientos";
import { permitir } from "@/lib/ratelimit";
import { ipActual } from "@/lib/guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** «Mercado ahora» para la portada y el buscador. Se cachea 60 s en el servidor y falla en silencio (lista vacía). */
export async function GET() {
  if (!(await permitir(`movimientos:${await ipActual()}`, 120, 600_000))) return NextResponse.json({ ok: true, categorias: [] });
  const categorias = await traerMovimientos();
  return NextResponse.json({ ok: true, actualizado: Date.now(), categorias }, { headers: { "cache-control": "private, max-age=60" } });
}
