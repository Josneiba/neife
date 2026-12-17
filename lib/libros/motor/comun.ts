import type { Accion, Alerta, Calculo, Escenario, Hallazgo, ItemPrueba, PlazoRes, Respuestas, TonoPlazo } from "../tipos";
import { NORMAS } from "../normas";
import { diasEntre, sumarDias, sumarDiasHabiles, sumarMeses } from "../fechas";

export const MARGEN_APROX = 15;

/** Acumula lo que va encontrando cada materia. */
export class Acum {
  favor: Hallazgo[] = [];
  contra: Hallazgo[] = [];
  acciones: Accion[] = [];
  plazos: PlazoRes[] = [];
  alertas: Alerta[] = [];
  pruebas: ItemPrueba[] = [];
  docs: string[] = [];
  vias: string[] = [];
  escenarios: Escenario[] = [];
  calculo: Calculo | null = null;
  normas = new Set<string>();
  resumen: string[] = [];
  emergencia = false;
  private n = 0;

  private ref(clave?: string, art?: string): string | undefined {
    if (!clave || !NORMAS[clave]) return undefined;
    this.normas.add(clave);
    return `${NORMAS[clave].nombre}${art ? `, ${art}` : ""}`;
  }
  f(texto: string, clave?: string, art?: string) { this.favor.push({ id: `f${++this.n}`, texto, norma: this.ref(clave, art) }); }
  c(texto: string, clave?: string, art?: string) { this.contra.push({ id: `c${++this.n}`, texto, norma: this.ref(clave, art) }); }
  a(texto: string, cuando: string) { this.acciones.push({ id: `a${++this.n}`, texto, cuando }); }
  al(texto: string) { this.alertas.push({ id: `l${++this.n}`, texto }); }
  doc(...ids: string[]) { for (const i of ids) if (!this.docs.includes(i)) this.docs.push(i); }
  via(...ids: string[]) { for (const i of ids) if (!this.vias.includes(i)) this.vias.push(i); }
  norma(clave: string) { if (NORMAS[clave]) this.normas.add(clave); }
}

export const fechaDe = (r: Respuestas, id: string): string | null => (typeof r[id] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r[id] as string) ? (r[id] as string) : null);
export const numDe = (r: Respuestas, id: string): number | null => (typeof r[id] === "number" && Number.isFinite(r[id] as number) ? (r[id] as number) : null);
export const sino = (r: Respuestas, id: string): boolean | null => (typeof r[id] === "boolean" ? (r[id] as boolean) : null);
export const aproxDe = (r: Respuestas, id: string): boolean => r[`${id}_aprox`] === true;
export const lista = (r: Respuestas, id: string): string[] | null => (Array.isArray(r[id]) ? (r[id] as string[]) : null);

function tono(restantes: number): TonoPlazo {
  if (restantes < 0) return "vencido";
  if (restantes <= 10) return "urgente";
  if (restantes <= 25) return "pronto";
  return "ok";
}
const dias = (n: number) => `${Math.abs(n)} día${Math.abs(n) === 1 ? "" : "s"}`;
const NOTA_APROX = ` La fecha que diste es aproximada: se usó un margen de ${MARGEN_APROX} días.`;
const NOTA_FERIADOS = " No cuenta feriados: la fecha real puede ser un poco posterior.";

type OpLimite = { id: string; titulo: string; desde: string; aprox?: boolean; habiles?: number; meses?: number; dias?: number; base: string };

/** Plazo para actuar. Si la fecha es aproximada, se corre hacia atrás para no dar falsa tranquilidad. */
export function plazoLimite(a: Acum, hoy: string, o: OpLimite): PlazoRes {
  const desde = o.aprox ? sumarDias(o.desde, -MARGEN_APROX) : o.desde;
  const fecha = o.habiles ? sumarDiasHabiles(desde, o.habiles) : o.meses ? sumarMeses(desde, o.meses) : sumarDias(desde, o.dias ?? 0);
  const restantes = diasEntre(hoy, fecha);
  const texto = restantes < 0 ? `Venció hace ${dias(restantes)}` : restantes === 0 ? "Vence hoy" : `Quedan ${dias(restantes)}`;
  const p: PlazoRes = { id: o.id, titulo: o.titulo, tipo: "limite", fecha, restantes, tono: tono(restantes), texto, base: o.base + (o.habiles ? NOTA_FERIADOS : "") + (o.aprox ? NOTA_APROX : ""), aprox: !!o.aprox };
  a.plazos.push(p);
  return p;
}

/** Prescripción: pasado el plazo, la deuda o la acción suele poder extinguirse si se alega. */
export function plazoPrescripcion(a: Acum, hoy: string, o: { id: string; titulo: string; desde: string; aprox?: boolean; anios: number; base: string }): PlazoRes {
  const desde = o.aprox ? sumarDias(o.desde, MARGEN_APROX) : o.desde;
  const fecha = sumarMeses(desde, o.anios * 12);
  const restantes = diasEntre(hoy, fecha);
  const texto = restantes < 0 ? `Según tus datos, el plazo pasó hace ${dias(restantes)}` : restantes === 0 ? "El plazo se cumple hoy" : `Faltan ${dias(restantes)} para que se cumpla`;
  const p: PlazoRes = { id: o.id, titulo: o.titulo, tipo: "prescripcion", fecha, restantes, tono: "ok", texto, base: o.base + (o.aprox ? NOTA_APROX : ""), aprox: !!o.aprox };
  a.plazos.push(p);
  return p;
}

/** Fecha informativa: desde cuándo se cumple un requisito, o una fecha indicada en un documento. */
export function plazoHito(a: Acum, hoy: string, o: { id: string; titulo: string; fecha: string; base: string; aprox?: boolean; futuroEsLimite?: boolean }): PlazoRes {
  const restantes = diasEntre(hoy, o.fecha);
  if (o.futuroEsLimite) {
    const p: PlazoRes = { id: o.id, titulo: o.titulo, tipo: "limite", fecha: o.fecha, restantes, tono: tono(restantes), texto: restantes < 0 ? `Pasó hace ${dias(restantes)}` : restantes === 0 ? "Es hoy" : `Faltan ${dias(restantes)}`, base: o.base, aprox: false };
    a.plazos.push(p);
    return p;
  }
  const texto = restantes <= 0 ? "Ya se cumple" : `Se cumple en ${dias(restantes)}`;
  const p: PlazoRes = { id: o.id, titulo: o.titulo, tipo: "hito", fecha: o.fecha, restantes, tono: "ok", texto, base: o.base + (o.aprox ? NOTA_APROX : ""), aprox: !!o.aprox };
  a.plazos.push(p);
  return p;
}

type DefPrueba = { id: string; texto: string; clave?: boolean };

/** Arma la lista de respaldos y avisa de los que faltan solo si la persona contestó esa pregunta. */
export function armarPruebas(a: Acum, r: Respuestas, items: DefPrueba[]) {
  const tengo = lista(r, "pruebas");
  for (const it of items) a.pruebas.push({ id: it.id, texto: it.texto, clave: !!it.clave, tengo: !!tengo?.includes(it.id) });
  if (tengo) {
    const faltan = items.filter((i) => i.clave && !tengo.includes(i.id));
    for (const f of faltan) a.al(`Te falta un respaldo importante: ${f.texto.toLowerCase()}.`);
    if (tengo.length === 0) a.al("Todavía no tienes respaldos a mano. Empieza hoy a reunirlos: sirven para cualquier camino que elijas.");
  }
}

export const pesos = (n: number) => "$" + Math.round(n).toLocaleString("es-CL");
export const unidad = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`;
