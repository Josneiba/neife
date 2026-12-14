import { redirect } from "next/navigation";
import { getDb } from "../db";
import { usuarioActual, type Usuario } from "../auth";

/**
 * Áreas de una cuenta. Una cuenta nace con el área desde la que se creó y puede activar las otras con un clic (no se paga).
 * Para proteger una página o acción de un área: `await requerirArea("inversion", "/ruta/de/vuelta")`.
 */
export const AREAS = ["inversion", "casos", "propiedades"] as const;
export type Area = (typeof AREAS)[number];

export const NOMBRE_AREA: Record<Area, { titulo: string; descripcion: string; inicio: string }> = {
  inversion: { titulo: "Inversión", descripcion: "Mi espacio: ruta por etapas, seguimiento mensual, calculadora de importación y exportación, y buscador de fondos.", inicio: "/inversion/cuenta" },
  casos: { titulo: "Casos legales", descripcion: "Pedir asesoría, seguir tus casos y hablar con tu abogado o asesor.", inicio: "/cuenta" },
  propiedades: { titulo: "Propiedades", descripcion: "Herramientas para arrendar, comprar o administrar una propiedad.", inicio: "/propiedades" },
};

export const esArea = (x: unknown): x is Area => typeof x === "string" && (AREAS as readonly string[]).includes(x);

export async function areasDe(usuarioId: number): Promise<Area[]> {
  const d = await getDb();
  const r = await d.execute({ sql: "SELECT area FROM cuenta_areas WHERE usuario_id = ?", args: [usuarioId] });
  return r.rows.map((f) => String(f.area)).filter(esArea);
}

export async function tieneArea(usuarioId: number, area: Area): Promise<boolean> {
  return (await areasDe(usuarioId)).includes(area);
}

export async function activarArea(usuarioId: number, area: Area, origen: "registro" | "activada" = "activada"): Promise<void> {
  const d = await getDb();
  await d.execute({ sql: "INSERT INTO cuenta_areas (usuario_id, area, origen) VALUES (?, ?, ?) ON CONFLICT DO NOTHING", args: [usuarioId, area, origen] });
}

/** Cuenta activa con el correo confirmado y con el área activada; si no, lleva a ingresar o a activarla. */
export async function requerirArea(area: Area, volverA: string): Promise<Usuario> {
  const u = await usuarioActual();
  if (!u) redirect(`/ingresar?siguiente=${encodeURIComponent(volverA)}`);
  if (u.estado !== "activo") redirect("/cuenta");
  if (!u.emailVerificado) redirect("/registro/verifica-correo");
  if (!(await tieneArea(u.id, area))) redirect(`/cuenta/areas?activar=${area}&volver=${encodeURIComponent(volverA)}`);
  return u;
}
