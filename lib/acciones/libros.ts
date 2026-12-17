"use server";

import { analizar } from "../libros/motor";
import { esLibroAsistente } from "../libros/preguntas";
import type { RespuestaAnalisis } from "../libros/tipos";
import { ipActual } from "../guards";

/**
 * Calcula la orientación a partir de las respuestas ya interpretadas (fechas, montos, sí/no y opciones).
 * NO guarda nada: no usa la base de datos, no escribe archivos y no registra el contenido.
 * Solo lleva un contador temporal en memoria para frenar abusos, que se pierde al reiniciar.
 */
const VENTANA_MS = 10 * 60 * 1000;
const MAXIMO = 40;
const contador = new Map<string, { n: number; hasta: number }>();

function permitido(clave: string): boolean {
  const ahora = Date.now();
  if (contador.size > 5000) for (const [k, v] of contador) if (v.hasta < ahora) contador.delete(k);
  const e = contador.get(clave);
  if (!e || e.hasta < ahora) {
    contador.set(clave, { n: 1, hasta: ahora + VENTANA_MS });
    return true;
  }
  e.n += 1;
  return e.n <= MAXIMO;
}

export async function analizarCaso(libro: string, respuestas: unknown): Promise<RespuestaAnalisis> {
  if (!esLibroAsistente(libro)) return { ok: false, error: "Ese libro no existe." };
  const clave = await ipActual();
  if (!permitido(clave)) return { ok: false, error: "Hiciste muchas consultas seguidas. Espera unos minutos e inténtalo de nuevo." };
  return { ok: true, resultado: analizar(libro, respuestas), origen: "servidor" };
}
