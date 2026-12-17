/**
 * Normas citadas por los libros. Los enlaces apuntan a LeyChile (Biblioteca del Congreso Nacional).
 * Las leyes se enlazan por su número (idLey) y los códigos por su número de norma (idNorma).
 */
import type { Cita } from "./tipos";

const ley = (n: string) => `https://www.bcn.cl/leychile/navegar?idLey=${n}`;
const norma = (id: string) => `https://www.bcn.cl/leychile/navegar?idNorma=${id}`;

export const NORMAS: Record<string, Cita> = {
  ct: { clave: "ct", nombre: "Código del Trabajo", detalle: "Despido, indemnizaciones, finiquito, tutela y plazos laborales.", url: norma("207436") },
  karin: { clave: "karin", nombre: "Ley 21.643 (Ley Karin)", detalle: "Prevención y sanción del acoso laboral, sexual y la violencia en el trabajo.", url: ley("21643") },
  l18101: { clave: "l18101", nombre: "Ley 18.101", detalle: "Arrendamiento de predios urbanos.", url: ley("18101") },
  l21461: { clave: "l21461", nombre: "Ley 21.461", detalle: "«Devuélveme mi casa»: modifica los juicios de arriendo y de restitución.", url: ley("21461") },
  l19496: { clave: "l19496", nombre: "Ley 19.496", detalle: "Protección de los derechos de los consumidores.", url: norma("61438") },
  l19968: { clave: "l19968", nombre: "Ley 19.968", detalle: "Tribunales de Familia y mediación familiar.", url: norma("229557") },
  l19947: { clave: "l19947", nombre: "Ley 19.947", detalle: "Matrimonio civil y divorcio.", url: norma("225128") },
  l20066: { clave: "l20066", nombre: "Ley 20.066", detalle: "Violencia intrafamiliar.", url: norma("242648") },
  l14908: { clave: "l14908", nombre: "Ley 14.908", detalle: "Abandono de familia y pago de pensiones alimenticias.", url: ley("14908") },
  l21389: { clave: "l21389", nombre: "Ley 21.389", detalle: "Registro Nacional de Deudores de Pensiones de Alimentos y otras medidas de pago.", url: ley("21389") },
  cc: { clave: "cc", nombre: "Código Civil", detalle: "Prescripción de deudas y obligaciones en general.", url: norma("172986") },
  l20720: { clave: "l20720", nombre: "Ley 20.720", detalle: "Reorganización y liquidación de personas y empresas (insolvencia).", url: norma("1145840") },
  l20009: { clave: "l20009", nombre: "Ley 20.009", detalle: "Limita la responsabilidad de los usuarios por fraudes con tarjetas y medios de pago.", url: norma("236736") },
  cpc: { clave: "cpc", nombre: "Código de Procedimiento Civil", detalle: "Bienes inembargables y procedimientos civiles.", url: norma("22740") },
  cpp: { clave: "cpp", nombre: "Código Procesal Penal", detalle: "Derechos de quien es detenido o investigado.", url: norma("176595") },
};

export function cita(clave: string): Cita | undefined {
  return NORMAS[clave];
}

/** Citas únicas, en el orden en que aparecen en el texto de los hallazgos («Código del Trabajo, art. 168»). */
export function fuentesDe(claves: Iterable<string>): Cita[] {
  const vistas = new Set<string>();
  const salida: Cita[] = [];
  for (const c of claves) {
    if (vistas.has(c) || !NORMAS[c]) continue;
    vistas.add(c);
    salida.push(NORMAS[c]);
  }
  return salida;
}
