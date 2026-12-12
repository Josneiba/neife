import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { usuarioActual } from "../auth";
import { ipActual } from "../guards";
import { permitir } from "../ratelimit";
import { cuentaPuedeUsarMotor } from "./acceso";
import type { Dueno } from "./servicio";

/**
 * El motor funciona SIN cuenta. Quien no ingresó recibe una cookie firmada con un id aleatorio (visitante) y sus
 * negocios quedan atados a ese id. Si ingresó con una cuenta activa, los negocios quedan atados a la cuenta.
 * Sin la cookie no hay forma de reabrir lo guardado: por eso se recomienda descargar una copia (JSON).
 */
const COOKIE = "neife_visitante";
const UN_ANO = 60 * 60 * 24 * 365;

function clave(): string {
  const s = process.env.SESSION_SECRET ?? "";
  if (s.length < 32) throw new Error("SESSION_SECRET debe tener al menos 32 caracteres.");
  return s;
}
const firma = (id: string) => createHmac("sha256", clave()).update(`visitante:${id}`).digest("base64url");

export const firmarVisitante = (id: string): string => `${id}.${firma(id)}`;

/** Devuelve el id si la cookie es válida y no fue alterada; si no, null. */
export function leerVisitante(valor: string | undefined): string | null {
  if (!valor) return null;
  const i = valor.indexOf(".");
  if (i < 1) return null;
  const id = valor.slice(0, i);
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const a = Buffer.from(valor.slice(i + 1));
  const b = Buffer.from(firma(id));
  return a.length === b.length && timingSafeEqual(a, b) ? id : null;
}

/** Dueño actual para LEER (páginas): cuenta activa, o visitante con cookie válida, o null si no hay nada guardado. */
export async function duenoActual(): Promise<Dueno | null> {
  const u = await usuarioActual();
  if (u && cuentaPuedeUsarMotor(u.estado, u.emailVerificado)) return u.id;
  const v = leerVisitante((await cookies()).get(COOKIE)?.value);
  return v ? { visitante: v } : null;
}

/** Dueño para ESCRIBIR (acciones del servidor): si no hay ninguno, crea la cookie de visitante (con límite por IP). */
export async function asegurarDueno(): Promise<Dueno | null> {
  const actual = await duenoActual();
  if (actual !== null) return actual;
  if (!(await permitir(`motor-visitante:${await ipActual()}`, 10, 3_600_000))) return null;
  const id = randomUUID();
  (await cookies()).set(COOKIE, firmarVisitante(id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: UN_ANO,
  });
  return { visitante: id };
}

/** Clave para limitar acciones por dueño. */
export const claveDueno = (d: Dueno): string => (typeof d === "number" ? `u${d}` : `v${d.visitante}`);
