import { NextResponse } from "next/server";
import { traerPanoramaMercado } from "@/lib/bolsa/panorama-mercado";
import { permitir } from "@/lib/ratelimit";
import { ipActual } from "@/lib/guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await permitir(`panorama-mercado:${await ipActual()}`, 120, 600_000))) {
    return NextResponse.json({ ok: false, error: "Se alcanzó el límite de consultas. Inténtalo más tarde." }, { status: 429 });
  }
  const indices = await traerPanoramaMercado();
  return NextResponse.json(
    { ok: true, actualizado: Date.now(), indices },
    { headers: { "cache-control": "private, max-age=30" } },
  );
}
