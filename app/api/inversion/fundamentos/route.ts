import { traerCifras } from "@/lib/fundamentos/sec";

const SIMBOLO_SEC_VALIDO = /^[A-Za-z]{1,5}([.-][A-Za-z])?$/;
const NO_CACHE = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const simbolo = new URL(request.url).searchParams.get("simbolo")?.trim() ?? "";
  if (!SIMBOLO_SEC_VALIDO.test(simbolo)) {
    return Response.json({ ok: false, error: "Escribe un símbolo de acción válido para consultar fundamentos." }, {
      status: 400,
      headers: NO_CACHE,
    });
  }

  const resultado = await traerCifras(simbolo.toUpperCase());
  return Response.json(resultado, {
    status: resultado.ok ? 200 : 503,
    headers: NO_CACHE,
  });
}
