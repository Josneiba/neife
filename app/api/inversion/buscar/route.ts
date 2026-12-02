import { NextResponse } from "next/server";
import { sugerencias, sugerenciasLocales } from "@/lib/bolsa/busqueda";
import { permitir } from "@/lib/ratelimit";
import { ipActual } from "@/lib/guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Sugerencias para el buscador: catálogo propio + Yahoo Finance. Si Yahoo o el límite fallan, quedan las del catálogo. */
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 60);
  if (q.length < 2 || /^https?:\/\//i.test(q)) return NextResponse.json({ ok: true, sugerencias: [] });
  if (!(await permitir(`buscar:${await ipActual()}`, 240, 600_000))) return NextResponse.json({ ok: true, sugerencias: sugerenciasLocales(q, 8) });
  return NextResponse.json({ ok: true, sugerencias: await sugerencias(q) }, { headers: { "cache-control": "private, max-age=120" } });
}
