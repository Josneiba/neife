import { cifrasVacias, type Cifras } from "./tipos";

/** Cifras FICTICIAS (millones de US$) para ver cómo funciona la página sin conexión. */
export function cifrasDemo(): Cifras {
  return { ...cifrasVacias(), precio: 185, acciones: 900, ingresos: 24000, ingresosPrev: 19500, utilBruta: 14400, utilOperativa: 4300, utilNeta: 3500, depreciacion: 1100, cfo: 4600, capex: 5200, id: 2600, caja: 3000, deuda: 5500, patrimonio: 16000, intereses: 260, dividendoAccion: 0 };
}
