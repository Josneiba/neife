import { NextResponse, after } from "next/server";
import { crearAlmacenPg } from "@/lib/descubrimiento/almacen-pg";
import { ejecutarCorrida } from "@/lib/descubrimiento/motor";
import { estadoPublico, filtroDeParametros, listarPublico, resumir } from "@/lib/descubrimiento/servicio";
import { hallazgoConEvidenciaChilena, oportunidadDesdeHallazgo } from "@/lib/oportunidades/fuentes";
import { ipActual } from "@/lib/guards";
import { permitir } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const VIEJO_MS = 3 * 3_600_000;

function certificadoNoConfiable(error: unknown): boolean {
  let actual = error;
  while (actual && typeof actual === "object") {
    if ("code" in actual && actual.code === "SELF_SIGNED_CERT_IN_CHAIN") return true;
    actual = "cause" in actual ? actual.cause : undefined;
  }
  return false;
}

/**
 * Lista las oportunidades descubiertas (paginadas). Si la última búsqueda tiene más de 3 horas, programa una corrida
 * pequeña en segundo plano para que el catálogo siga creciendo aunque no haya tareas programadas.
 */
export async function GET(req: Request) {
  const almacen = crearAlmacenPg();
  try {
    const f = filtroDeParametros(new URL(req.url).searchParams);
    const [lista, estado] = await Promise.all([listarPublico(almacen, f), estadoPublico(almacen)]);
    if (f.desde === 0 && !estado.enCurso && (estado.ultimaCorrida === null || Date.now() - estado.ultimaCorrida > VIEJO_MS)) {
      after(async () => {
        try {
          if (await permitir("descubrimiento:fondo", 1, 20 * 60_000)) {
            await ejecutarCorrida({ almacen, origen: "usuario", maxConsultas: 16, maxMs: 50_000 });
          }
        } catch (error) {
          console.error("[descubrimiento] Falló la búsqueda en segundo plano.", error);
        }
      });
    }
    return NextResponse.json({ ok: true, ...lista, estado }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    console.error("[descubrimiento] No se pudieron leer las oportunidades.", error);
    const mensaje = certificadoNoConfiable(error)
      ? "La base rechazó su certificado TLS. Descarga el certificado raíz en Supabase > Database Settings > SSL Configuration y configura DB_TLS_CA_FILE; no desactives la validación TLS."
      : "No pude leer las oportunidades ahora.";
    return NextResponse.json({ ok: false, error: mensaje }, { status: 503 });
  }
}

/** «Buscar nuevas ahora»: corre una búsqueda corta y devuelve lo que encontró. Limitado por IP y por enfriamiento global. */
export async function POST(req: Request) {
  const origen = req.headers.get("origin");
  if (origen) {
    try {
      if (new URL(origen).host !== req.headers.get("host")) {
        return NextResponse.json({ ok: false, error: "Origen no permitido." }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ ok: false, error: "Origen no permitido." }, { status: 403 });
    }
  }
  if (!(await permitir(`descubrimiento:${await ipActual()}`, 6, 10 * 60_000))) {
    return NextResponse.json({ ok: false, limitado: true, error: "Hiciste muchas búsquedas seguidas. Prueba en unos minutos." }, { status: 429 });
  }
  const almacen = crearAlmacenPg();
  try {
    const r = await ejecutarCorrida({ almacen, origen: "usuario", maxConsultas: 16, maxMs: 50_000 });
    const nuevos = [];
    const oportunidadesNuevas = [];
    const hallazgosNuevos = await Promise.all(r.slugsNuevos.slice(0, 30).map((slug) => almacen.obtener(slug)));
    for (const h of hallazgosNuevos) {
      if (h) {
        const ahora = Date.now();
        nuevos.push(resumir(h, ahora));
        const chileno = hallazgoConEvidenciaChilena(h, ahora);
        if (chileno) oportunidadesNuevas.push(oportunidadDesdeHallazgo(chileno, ahora));
      }
    }
    return NextResponse.json({
      ok: true,
      omitida: r.omitida,
      motivo: r.motivo ?? null,
      consultas: r.consultas,
      nuevas: r.nuevos,
      actualizadas: r.actualizados,
      fuentesCaidas: r.fuentesCaidas.length,
      nuevos,
      oportunidadesNuevas,
    }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    console.error("[descubrimiento] No se pudieron buscar oportunidades.", error);
    return NextResponse.json({ ok: false, error: "No pude buscar ahora. Prueba de nuevo en unos minutos." }, { status: 503 });
  }
}
