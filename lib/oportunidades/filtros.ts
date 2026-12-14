import type { ResumenOportunidad } from "./fuentes";
import type { FuerzaSenal } from "./senales";
import { normalizar } from "../motor/idea";

export type FiltrosOportunidades = {
  categoria: string;
  presupuestoMax: number | null;
  sinCapital: boolean;
  habilidad: string;
  fuerza: FuerzaSenal | "";
  /** «local»: negocios de local o de zona. Vacío: todos. */
  tipo?: "" | "local";
};

const PALABRAS_COMUNES = new Set(["de", "del", "la", "el", "los", "las", "un", "una", "y", "en", "por", "para", "con", "a", "al", "que", "negocio", "negocios", "servicio", "servicios", "empresa", "empresas", "pyme", "pymes", "chile"]);

export function mismoTemaDeNegocio(a: string, b: string): boolean {
  const tokens = (texto: string) => new Set(normalizar(texto).split(/[^a-z0-9]+/).filter((t) => t.length > 2 && !PALABRAS_COMUNES.has(t)));
  const izquierda = tokens(a);
  const derecha = tokens(b);
  if (!izquierda.size || !derecha.size) return false;
  const comunes = [...izquierda].filter((t) => derecha.has(t)).length;
  return comunes >= Math.min(izquierda.size, derecha.size);
}

export function filtrarOportunidades(
  oportunidades: readonly ResumenOportunidad[],
  filtros: FiltrosOportunidades,
): ResumenOportunidad[] {
  return oportunidades.filter((o) =>
    (!filtros.categoria || o.categoria === filtros.categoria)
    && (filtros.presupuestoMax === null || o.inversionTipica <= filtros.presupuestoMax)
    && (!filtros.sinCapital || o.inicioSinCapital)
    && (!filtros.habilidad || o.habilidades.includes(filtros.habilidad))
    && (!filtros.fuerza || o.fuerza === filtros.fuerza)
    && (!filtros.tipo || o.local),
  );
}
