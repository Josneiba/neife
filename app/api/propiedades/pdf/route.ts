import { esquemaPeticionPdf } from "@/lib/propiedades/herramientas/documento";
import { generarPdf } from "@/lib/propiedades/herramientas/pdf";
import { ipActual } from "@/lib/guards";
import { permitir } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Arma el PDF en memoria con lo que envía el navegador. No guarda nada. */
export async function POST(req: Request) {
  if (!(await permitir(`prop-pdf:${await ipActual()}`, 30, 10 * 60 * 1000))) {
    return new Response("Demasiadas descargas. Intenta en unos minutos.", { status: 429 });
  }
  if (Number(req.headers.get("content-length") ?? 0) > 400_000) return new Response("El documento es demasiado grande.", { status: 413 });
  let cuerpo: unknown;
  try {
    cuerpo = await req.json();
  } catch {
    return new Response("Solicitud inválida.", { status: 400 });
  }
  const r = esquemaPeticionPdf.safeParse(cuerpo);
  if (!r.success) return new Response("El documento no tiene el formato esperado.", { status: 400 });
  if (JSON.stringify(r.data.documento).length > 150_000) return new Response("El documento es demasiado largo.", { status: 413 });
  const pdf = await generarPdf(r.data.documento, r.data.marca ?? null);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${r.data.documento.archivo}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
