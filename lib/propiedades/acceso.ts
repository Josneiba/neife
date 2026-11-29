import type { Estado } from "../auth";

export function cuentaPuedeUsarPropiedades(estado: Estado, emailVerificado: boolean): boolean {
  return estado === "activo" && emailVerificado;
}
