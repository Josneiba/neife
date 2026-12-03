import { NextResponse } from "next/server";
import { esTema, traerNoticiasPanorama } from "@/lib/inversion/panorama";
import { permitir } from "@/lib/ratelimit";
import { ipActual } from "@/lib/guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Noticias del panel de Inversión (tratados comerciales y negocios). Solo llama a una dirección fija; falla en silencio (lista vacía). */
export async function GET(req: Request) {
  const tema = new URL(req.url).searchParams.get("tema");
  if (!esTema(tema)) return NextResponse.json({ ok: false, error: "Tema no válido." }, { status: 400 });
  if (!(await permitir(`noticias-panel:${await ipActual()}`, 90, 600_000))) return NextResponse.json({ ok: true, noticias: [] });
  const noticias = await traerNoticiasPanorama(tema);
  return NextResponse.json({ ok: true, noticias }, { headers: { "cache-control": "private, max-age=300" } });
}
