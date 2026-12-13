import type { ResumenOportunidad } from "./fuentes";
import type { FuerzaSenal } from "./senales";

export type FiltrosOportunidades = {
  categoria: string;
  presupuestoMax: number | null;
  sinCapital: boolean;
  habilidad: string;
  fuerza: FuerzaSenal | "";
};

export function filtrarOportunidades(
  oportunidades: readonly ResumenOportunidad[],
  filtros: FiltrosOportunidades,
): ResumenOportunidad[] {
  return oportunidades.filter((o) =>
    (!filtros.categoria || o.categoria === filtros.categoria)
    && (filtros.presupuestoMax === null || o.inversionTipica <= filtros.presupuestoMax)
    && (!filtros.sinCapital || o.inicioSinCapital)
    && (!filtros.habilidad || o.habilidades.includes(filtros.habilidad))
    && (!filtros.fuerza || o.fuerza === filtros.fuerza),
  );
}
