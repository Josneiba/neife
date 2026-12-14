import { NextResponse } from "next/server";
import { clasificarNegocio } from "@/lib/oportunidades/competencia";
import { buscarCompetenciaOSM, ErrorBusquedaOSM } from "@/lib/oportunidades/osm";
import { ipActual } from "@/lib/guards";
import { permitir } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const esRegistro = (valor: unknown): valor is Record<string, unknown> => typeof valor === "object" && valor !== null && !Array.isArray(valor);

export async function POST(request: Request) {
  const longitud = Number(request.headers.get("content-length") ?? 0);
  if (longitud > 4_096) return NextResponse.json({ ok: false, error: "La consulta es demasiado larga." }, { status: 413 });

  const cuerpo: unknown = await request.json().catch(() => null);
  if (!esRegistro(cuerpo)) return NextResponse.json({ ok: false, error: "Envía una idea y una zona válidas." }, { status: 400 });
  const idea = typeof cuerpo.idea === "string" ? cuerpo.idea.trim().slice(0, 120) : "";
  const localidad = typeof cuerpo.localidad === "string" ? cuerpo.localidad.trim().slice(0, 120) : "";
  const radioM = cuerpo.radioM;
  if (!idea || !localidad || !Number.isInteger(radioM) || Number(radioM) < 300 || Number(radioM) > 5_000) {
    return NextResponse.json({ ok: false, error: "Escribe el negocio, la comuna o barrio y un radio válido." }, { status: 400 });
  }

  const categorias = clasificarNegocio(idea);
  if (categorias.length === 0) {
    return NextResponse.json({ ok: false, error: "No reconocí una categoría de OpenStreetMap con suficiente confianza. Prueba con un tipo concreto, como cafetería, ferretería, taller mecánico o peluquería." }, { status: 422 });
  }
  if (!(await permitir(`competencia-local:${await ipActual()}`, 8, 600_000))) {
    return NextResponse.json({ ok: false, error: "Alcanzaste el límite de búsquedas. Espera unos minutos e inténtalo otra vez." }, { status: 429 });
  }

  try {
    const resultado = await buscarCompetenciaOSM(localidad, categorias, Number(radioM));
    return NextResponse.json({ ok: true, resultado }, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    if (error instanceof ErrorBusquedaOSM) {
      if (error.status === 503) console.error("[competencia-local] OpenStreetMap no disponible:", error.message);
      return NextResponse.json({ ok: false, error: error.message }, { status: error.status, headers: { "cache-control": "no-store" } });
    }
    console.error("[competencia-local] No se pudo completar la búsqueda:", error);
    return NextResponse.json({ ok: false, error: "No se pudo completar la búsqueda en OpenStreetMap. Revisa la zona e inténtalo más tarde." }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
