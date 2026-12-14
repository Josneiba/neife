import { NextResponse, type NextRequest } from "next/server";
import { cronAutorizado } from "@/lib/cron";
import { crearAlmacenPg } from "@/lib/descubrimiento/almacen-pg";
import { ejecutarCorrida } from "@/lib/descubrimiento/motor";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Corrida programada del motor de descubrimiento: busca nuevas oportunidades, recalcula puntajes que envejecieron y
 * archiva las que llevan 120 días sin evidencia. Protegida con CRON_SECRET (igual que las demás tareas programadas).
 * Parámetro opcional ?n=24 para cambiar cuántas búsquedas hace (máximo 40).
 */
export async function GET(req: NextRequest) {
  if (!cronAutorizado(req)) return NextResponse.json({ error: "no autorizado" }, { status: 401 });
  const n = Math.min(40, Math.max(1, Number(req.nextUrl.searchParams.get("n")) || 24));
  const r = await ejecutarCorrida({ almacen: crearAlmacenPg(), origen: "cron", maxConsultas: n, maxMs: 48_000, concurrencia: 5 });
  return NextResponse.json({
    omitida: r.omitida, motivo: r.motivo ?? null, consultas: r.consultas, fallidas: r.consultasFallidas, leidas: r.evidenciasLeidas,
    nuevas: r.nuevos, actualizadas: r.actualizados, fuentesCaidas: r.fuentesCaidas,
  });
}
