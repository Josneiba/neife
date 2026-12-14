"use server";

import { redirect } from "next/navigation";
import { activarArea, esArea, NOMBRE_AREA } from "../cuenta/areas";
import { requerirUsuario, rutaSegura } from "../guards";
import { permitir } from "../ratelimit";

/** Activa un área en la cuenta de quien está ingresado (no tiene costo). Luego lo devuelve a donde iba. */
export async function activarAreaAccion(fd: FormData): Promise<void> {
  const u = await requerirUsuario("/cuenta/areas");
  const area = String(fd.get("area") ?? "");
  if (!esArea(area)) redirect("/cuenta/areas");
  if (!(await permitir(`areas:${u.id}`, 20, 600_000))) redirect("/cuenta/areas?aviso=limite");
  await activarArea(u.id, area);
  redirect(rutaSegura(String(fd.get("volver") ?? ""), NOMBRE_AREA[area].inicio));
}
