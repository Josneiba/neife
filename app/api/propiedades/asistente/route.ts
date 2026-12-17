import { z } from "zod";
import { buscarArticulos, listarNormas } from "@/lib/normas";
import { ipActual } from "@/lib/guards";
import { permitir } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const esquema = z.object({ pregunta: z.string().trim().min(8).max(400) });

/** No genera respuestas con IA: busca en la biblioteca de leyes y devuelve los artículos con su fuente. */
export async function POST(req: Request) {
  if (!(await permitir(`prop-asistente:${await ipActual()}`, 30, 10 * 60 * 1000))) {
    return Response.json({ error: "Demasiadas consultas. Intenta en unos minutos." }, { status: 429 });
  }
  const r = esquema.safeParse(await req.json().catch(() => null));
  if (!r.success) return Response.json({ error: "Escribe tu pregunta con un poco más de detalle." }, { status: 400 });
  try {
    const [resultados, normas] = await Promise.all([buscarArticulos(r.data.pregunta, { materia: "arriendo", limite: 6 }), listarNormas()]);
    const tiene18101 = normas.some((n) => /18\.101/.test(n.nombre));
    return Response.json({
      articulos: resultados.map((a) => ({ id: a.id, norma: a.norma, numero: a.numero, texto: a.texto.slice(0, 900), fuente: a.fuente, version: a.version })),
      tiene18101,
    });
  } catch {
    return Response.json({ error: "La biblioteca de leyes no está disponible en este momento." }, { status: 503 });
  }
}
