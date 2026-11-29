import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requerirUsuario } from "../guards";
import type { Usuario } from "../auth";
import { esRolProp, type RolProp } from "./calculo";
import { cuentaPuedeUsarPropiedades } from "./acceso";
import { rolesDe } from "./servicio";

export const COOKIE_ROL = "prop_rol";

/** Quién es y con qué rol está usando Propiedades. Sin roles todavía → pantalla para elegir. */
export async function contextoProp(opciones: { permitirSinRol?: boolean } = {}): Promise<{ u: Usuario; roles: RolProp[]; rol: RolProp }> {
  const u = await requerirUsuario("/propiedades/panel");
  if (u.rol === "admin") redirect("/admin");
  if (!cuentaPuedeUsarPropiedades(u.estado, u.emailVerificado)) redirect("/cuenta");
  const roles = await rolesDe(u.id);
  if (roles.length === 0) {
    if (opciones.permitirSinRol) return { u, roles, rol: "propietario" };
    redirect("/propiedades/panel/rol");
  }
  const guardado = (await cookies()).get(COOKIE_ROL)?.value;
  const rol = esRolProp(guardado) && roles.includes(guardado) ? guardado : roles[0];
  return { u, roles, rol };
}
