import type { Escenario, SupuestosEstudio } from "./tipos";

export const ESCENARIO_CENTRAL: Escenario = { volumen: 1, precio: 1, costoVariable: 1, costosFijos: 1, retrasoMeses: 0 };

/** Valores de partida de los escenarios. Son SUPUESTOS por defecto: el estudio avisa si no se ajustan. */
export const ESCENARIO_ADVERSO_BASE: Escenario = { volumen: 0.6, precio: 0.95, costoVariable: 1.1, costosFijos: 1.1, retrasoMeses: 2 };
export const ESCENARIO_FAVORABLE_BASE: Escenario = { volumen: 1.2, precio: 1, costoVariable: 1, costosFijos: 1, retrasoMeses: 0 };

const igual = (a: Escenario, b: Escenario) => (Object.keys(a) as (keyof Escenario)[]).every((k) => a[k] === b[k]);
export const escenariosPorDefecto = (s: SupuestosEstudio): boolean => igual(s.adverso, ESCENARIO_ADVERSO_BASE) && igual(s.favorable, ESCENARIO_FAVORABLE_BASE);
