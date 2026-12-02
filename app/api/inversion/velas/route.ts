import { esFuente, esHorizonte, esMercado, traerVelasConRespaldo, SIMBOLO_VALIDO } from "@/lib/bolsa/fuentes";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const fuente = params.get("fuente");
  const simbolo = params.get("simbolo") ?? "";
  const horizonte = params.get("horizonte");
  const mercado = params.get("mercado");

  if (!esFuente(fuente) || !esHorizonte(horizonte) || !esMercado(mercado) || !SIMBOLO_VALIDO.test(simbolo)) {
    return Response.json({ ok: false, message: "La consulta de datos no es válida." }, {
      status: 400,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const resultado = await traerVelasConRespaldo(fuente, simbolo, horizonte, mercado);
  if (!resultado.ok) {
    const nombres = resultado.fuentesIntentadas.map((f) => f.nombre).join(" ni ");
    return Response.json({ ok: false, message: `No se pudieron obtener datos históricos de ${nombres}.` }, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }

  return Response.json({
    ok: true,
    data: {
      velas: resultado.velas,
      tfMs: resultado.tfMs,
      calidad: resultado.calidad,
      fuente: resultado.fuente.nombre,
      ahora: resultado.obtenidoEn,
      meta: resultado.meta,
      alternativa: resultado.solicitud.alternativa
        ? { fuenteSolicitada: resultado.solicitud.fuente.nombre, simboloUsado: resultado.solicitud.simboloUsado }
        : null,
    },
  }, { headers: { "Cache-Control": "no-store" } });
}
