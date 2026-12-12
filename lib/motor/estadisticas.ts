import { z } from "zod";
import crudo from "../../data/motor/sii-2025.json";

const perfilSii = z.object({
  actividadCodigo: z.string().regex(/^\d{6}$/),
  actividadNombre: z.string().min(1).max(180),
  coincidencia: z.enum(["directa", "relacionada"]),
  empresas: z.number().int().nonnegative(),
  ventasAnualesUf: z.number().nonnegative(),
  trabajadores: z.number().int().nonnegative(),
});

export const esquemaContextoSii = z.object({
  version: z.literal(1),
  periodo: z.literal(2025),
  actualizacion: z.string().regex(/^\d{4}-\d{2}$/),
  fuente: z.object({
    nombre: z.string().min(1).max(80),
    pagina: z.url(),
    archivo: z.url(),
  }),
  perfiles: z.record(z.string(), perfilSii),
});

export type ContextoSii = z.infer<typeof esquemaContextoSii>;
export type PerfilSii = ContextoSii["perfiles"][string];

export type CargaContextoSii =
  | { ok: true; contexto: ContextoSii }
  | { ok: false; motivo: string };

let cache: CargaContextoSii | null = null;

/** Valida una sola vez el archivo oficial versionado. Si falla, la pantalla no inventa datos. */
export function cargarContextoSii(): CargaContextoSii {
  if (cache) return cache;
  const parsed = esquemaContextoSii.safeParse(crudo);
  cache = parsed.success
    ? { ok: true, contexto: parsed.data }
    : { ok: false, motivo: "El archivo de contexto estadístico del SII no cumple el formato esperado." };
  return cache;
}

export function contextoSiiDe(
  contexto: ContextoSii,
  perfilId: string,
): PerfilSii | null {
  return contexto.perfiles[perfilId] ?? null;
}
