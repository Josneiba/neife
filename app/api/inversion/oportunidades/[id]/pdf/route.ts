import { generarPlanEmprenderPdf } from "@/lib/oportunidades/plan-pdf";
import { economiaDe } from "@/lib/oportunidades/economia";
import { CAMPOS_SUSTENTO, insumoPlanDe, planEmprender } from "@/lib/oportunidades/plan";
import { resolverPlantilla } from "@/lib/descubrimiento/resolver";
import { ipActual } from "@/lib/guards";
import { permitir } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const TOPE_NOTA = 2000;

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await permitir(`plan-pdf:${await ipActual()}`, 20, 10 * 60 * 1000))) {
    return new Response("Demasiadas descargas. Intenta en unos minutos.", { status: 429 });
  }
  const id = (await ctx.params).id;
  const p = await resolverPlantilla(id);
  if (!p) return new Response("No encontrado", { status: 404 });

  const longitud = Number(req.headers.get("content-length") ?? 0);
  if (longitud > 65_536) return new Response("El seguimiento es demasiado grande.", { status: 413 });

  let cuerpo: unknown;
  try {
    cuerpo = await req.json();
  } catch {
    return new Response("Datos de seguimiento no válidos.", { status: 400 });
  }
  if (!cuerpo || typeof cuerpo !== "object") return new Response("Datos de seguimiento no válidos.", { status: 400 });
  const entrada = cuerpo as { marcas?: unknown; notas?: unknown };
  const plan = planEmprender(insumoPlanDe(p, economiaDe(p)));
  const acciones = new Set(plan.pasos.flatMap((paso) => paso.acciones.map((a) => a.id)));
  const notasValidas = new Set([...plan.pasos.flatMap((paso) => paso.notas.map((n) => n.id)), ...CAMPOS_SUSTENTO.map((c) => c.id)]);
  const marcas = Array.isArray(entrada.marcas)
    ? entrada.marcas.filter((x): x is string => typeof x === "string" && acciones.has(x))
    : [];
  const notas: Record<string, string> = {};
  if (entrada.notas && typeof entrada.notas === "object") {
    for (const [k, v] of Object.entries(entrada.notas)) {
      if (notasValidas.has(k) && typeof v === "string") notas[k] = v.slice(0, TOPE_NOTA);
    }
  }

  const fecha = new Intl.DateTimeFormat("es-CL", {
    dateStyle: "long",
    timeZone: "America/Santiago",
  }).format(new Date());
  const buffer = await generarPlanEmprenderPdf({ plan, marcas, notas, fecha });

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="plan-emprender-${id}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
