import { esHorizonte } from "@/lib/bolsa/fuentes";

const redirigir = (location: string) => new Response(null, { status: 307, headers: { Location: location } });

export function GET(request: Request) {
  const incoming = new URL(request.url);
  const destino = new URLSearchParams();
  const fuente = incoming.searchParams.get("fuente");
  const simbolo = (incoming.searchParams.get("simbolo") ?? "").trim();

  if (fuente === "demo") destino.set("q", "demo");
  else if (simbolo) destino.set("q", simbolo);
  else return redirigir("/inversion/analizar");

  const horizonte = incoming.searchParams.get("horizonte");
  if (esHorizonte(horizonte)) destino.set("h", horizonte);

  const dividendo = Number((incoming.searchParams.get("div") ?? "").replace(",", "."));
  if (Number.isFinite(dividendo) && dividendo > 0) destino.set("d", String(dividendo));

  return redirigir(`/inversion/analizar?${destino.toString()}`);
}
