import { extractText, getDocumentProxy } from "unpdf";
import { ipActual } from "@/lib/guards";
import { permitir } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Respaldo para el revisor de contrato: lee un PDF en memoria y devuelve el texto. No guarda el archivo. */
export async function POST(req: Request) {
  if (!(await permitir(`prop-leerpdf:${await ipActual()}`, 10, 10 * 60 * 1000))) {
    return Response.json({ error: "Demasiadas lecturas. Intenta en unos minutos." }, { status: 429 });
  }
  if (Number(req.headers.get("content-length") ?? 0) > 4_500_000) return Response.json({ error: "El PDF pesa más de 4 MB." }, { status: 413 });
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.length === 0 || bytes.length > 4_500_000) return Response.json({ error: "Archivo no válido." }, { status: 400 });
  if (String.fromCharCode(...bytes.slice(0, 4)) !== "%PDF") return Response.json({ error: "El archivo no es un PDF." }, { status: 400 });
  try {
    const pdf = await getDocumentProxy(bytes);
    const { text } = await extractText(pdf, { mergePages: true });
    return Response.json({ texto: String(text).slice(0, 200_000) });
  } catch {
    return Response.json({ error: "No se pudo leer el PDF. Pega el texto a mano." }, { status: 422 });
  }
}
