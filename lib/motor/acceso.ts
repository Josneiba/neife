import { redirect } from "next/navigation";
import { requerirUsuario } from "../guards";
import type { Usuario } from "../auth";

/** Quién puede usar el motor: cualquier cuenta activa con el correo verificado (los datos quedan atados a la cuenta). */
export const cuentaPuedeUsarMotor = (estado: string, correoVerificado: boolean): boolean => estado === "activo" && correoVerificado;

export async function requerirUsuarioMotor(volverA: string): Promise<Usuario> {
  const u = await requerirUsuario(volverA);
  if (!u.emailVerificado) redirect("/registro/verifica-correo");
  if (!cuentaPuedeUsarMotor(u.estado, u.emailVerificado)) redirect("/cuenta");
  return u;
}
