import { esFuente, esMercado, traerVelasDia, SIMBOLO_VALIDO } from "@/lib/bolsa/fuentes";
import { permitir } from "@/lib/ratelimit";
import { ipActual } from "@/lib/guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Velas de 5 minutos para el motor de day trading. Se consulta cada ~15 s mientras la pestaña está abierta: límite propio y sin caché. */
export async function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  const fuente = p.get("fuente"), simbolo = p.get("simbolo") ?? "", mercado = p.get("mercado");
  if (!esFuente(fuente) || !esMercado(mercado) || !SIMBOLO_VALIDO.test(simbolo)) {
    return Response.json({ ok: false, message: "La consulta no es válida." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
  if (!(await permitir(`daytrading:${await ipActual()}`, 600, 600_000))) {
    return Response.json({ ok: false, message: "Demasiadas consultas seguidas. Espera un momento." }, { status: 429, headers: { "Cache-Control": "no-store" } });
  }
  const r = await traerVelasDia(fuente, simbolo, mercado);
  if (!r.ok) return Response.json({ ok: false, message: r.error }, { status: 503, headers: { "Cache-Control": "no-store" } });
  return Response.json({ ok: true, data: { velas: r.velas, tfMs: r.tfMs, fuente: r.fuente.nombre, ahora: r.obtenidoEn, meta: r.meta } }, { headers: { "Cache-Control": "no-store" } });
}
