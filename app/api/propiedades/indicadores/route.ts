import { z } from "zod";
import { indicadoresDeRespaldo, INDICADORES_RESPALDO, type Indicadores } from "@/lib/propiedades/herramientas/datos";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const esquema = z.object({
  uf: z.object({ valor: z.number().positive(), fecha: z.string() }),
  utm: z.object({ valor: z.number().positive(), fecha: z.string() }),
  ipc: z.object({ valor: z.number() }).optional(),
});

let cache: { vence: number; datos: Indicadores } | null = null;
const SEIS_HORAS = 6 * 60 * 60 * 1000;

/** UF, UTM e IPC desde la API pública; si no responde, el respaldo versionado con su fecha. */
export async function GET() {
  if (cache && cache.vence > Date.now()) return Response.json(cache.datos);
  try {
    const r = await fetch(INDICADORES_RESPALDO.api, { signal: AbortSignal.timeout(4000), cache: "no-store", headers: { Accept: "application/json" } });
    if (!r.ok) throw new Error(String(r.status));
    const p = esquema.parse(await r.json());
    const respaldo = indicadoresDeRespaldo();
    const datos: Indicadores = {
      uf: { valor: p.uf.valor, fecha: p.uf.fecha.slice(0, 10) },
      utm: { valor: p.utm.valor, fecha: p.utm.fecha.slice(0, 10) },
      ipcMensual: p.ipc?.valor ?? respaldo.ipcMensual,
      ipc12Meses: respaldo.ipc12Meses,
      origen: "api",
    };
    cache = { vence: Date.now() + SEIS_HORAS, datos };
    return Response.json(datos);
  } catch {
    return Response.json(indicadoresDeRespaldo());
  }
}
