import { NextResponse } from "next/server";
import { analizarLote } from "@/lib/ranking/datos";
import { UNIVERSO_POR_ID } from "@/lib/ranking/universo";
import { permitir } from "@/lib/ratelimit";
import { ipActual } from "@/lib/guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_LOTE = 8;

/**
 * Analiza un lote pequeño de símbolos del universo y devuelve el análisis individual de cada uno. La pantalla pide los
 * lotes de a poco y arma el ranking al juntarlos (así cada activo aparece apenas está listo y ninguna petición es larga).
 * Solo acepta símbolos del universo conocido: no sirve para consultar direcciones ni símbolos arbitrarios.
 */
export async function GET(req: Request) {
  const crudo = new URL(req.url).searchParams.get("ids") ?? "";
  const ids = [...new Set(crudo.split(",").map((x) => x.trim()).filter(Boolean))];
  if (!ids.length || ids.length > MAX_LOTE || ids.some((id) => !UNIVERSO_POR_ID.has(id))) {
    return NextResponse.json({ ok: false, error: `Pide entre 1 y ${MAX_LOTE} símbolos del universo.` }, { status: 400 });
  }
  if (!(await permitir(`ranking:${await ipActual()}`, 240, 600_000))) {
    return NextResponse.json({ ok: false, error: "Demasiadas consultas. Espera unos minutos." }, { status: 429 });
  }
  const { crudos, fallos } = await analizarLote(ids);
  return NextResponse.json({ ok: true, crudos, fallos, t: Date.now() }, { headers: { "cache-control": "private, max-age=120" } });
}
