import { FONDOS, type EtapaFondo, type Fondo, type TipoProyecto } from "./catalogo";

export type Perfil = {
  etapa: EtapaFondo;
  formalizado: boolean;
  cesante: boolean;
  mujer: boolean;
  tipo: TipoProyecto;
};

export type Encaje = { fondo: Fondo; nivel: "calza" | "casi"; razones: string[]; faltan: string[]; cierre: string | null };

export const NOMBRE_ETAPA: Record<EtapaFondo, string> = {
  idea: "Solo tengo la idea",
  validando: "Estoy probando si se vende",
  operando: "Ya vendo, quiero afianzarme",
  escalando: "Ya funciona y quiero crecer",
};
export const NOMBRE_TIPO: Record<TipoProyecto, string> = {
  tradicional: "Negocio o servicio tradicional",
  innovador: "Innovador o de base tecnológica",
  agro: "Agrícola o rural",
  exportador: "Quiero exportar",
};

const ETAPAS = Object.keys(NOMBRE_ETAPA) as EtapaFondo[];
const TIPOS = Object.keys(NOMBRE_TIPO) as TipoProyecto[];

/** Lee el perfil desde parámetros de URL. Si falta la etapa, devuelve null (no se supone nada por la persona). */
export function leerPerfil(sp: Record<string, string | string[] | undefined>): Perfil | null {
  const uno = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : sp[k]);
  const etapa = ETAPAS.find((e) => e === uno("etapa"));
  const tipo = TIPOS.find((t) => t === uno("tipo"));
  if (!etapa || !tipo) return null;
  return { etapa, tipo, formalizado: uno("formalizado") === "si", cesante: uno("cesante") === "si", mujer: uno("mujer") === "si" };
}

/** Un cierre solo se muestra si es una fecha válida que no pasó. */
export function cierreVigente(f: Fondo, hoy: Date): string | null {
  if (!f.proximoCierre || !/^\d{4}-\d{2}-\d{2}$/.test(f.proximoCierre)) return null;
  const t = Date.parse(`${f.proximoCierre}T23:59:59-03:00`);
  return Number.isFinite(t) && t >= hoy.getTime() ? f.proximoCierre : null;
}

/**
 * Cruza el perfil con el catálogo, con reglas fijas. «calza» = cumple todo lo que se pregunta; «casi» = falta una sola cosa que
 * la persona puede cambiar (formalizarse, o pasar a otra etapa). Lo demás no se muestra. Nada se garantiza: es una guía.
 */
export function buscarFondos(p: Perfil, hoy = new Date()): Encaje[] {
  const salida: Encaje[] = [];
  for (const f of FONDOS) {
    const faltan: string[] = [];
    const razones: string[] = [];
    let duro = false;

    if (f.etapas.includes(p.etapa)) razones.push(`Es para la etapa «${NOMBRE_ETAPA[p.etapa].toLowerCase()}».`);
    else duro = true;

    if (f.tipos) {
      if (f.tipos.includes(p.tipo)) razones.push(`Apunta a proyectos del tipo «${NOMBRE_TIPO[p.tipo].toLowerCase()}».`);
      else duro = true;
    }
    if (f.soloMujeres && !p.mujer) duro = true;
    else if (f.soloMujeres) razones.push("Está pensado para negocios de mujeres.");
    if (f.soloCesantes && !p.cesante) duro = true;
    else if (f.soloCesantes) razones.push("Está pensado para personas sin empleo.");

    if (f.formalizado === true && !p.formalizado) faltan.push("Tener inicio de actividades en el SII.");
    if (f.formalizado === false && p.formalizado) duro = true;
    if (f.formalizado === false && !p.formalizado) razones.push("Pide no tener aún inicio de actividades: calza contigo.");

    if (duro) continue;
    salida.push({ fondo: f, nivel: faltan.length ? "casi" : "calza", razones, faltan, cierre: cierreVigente(f, hoy) });
  }
  // Primero lo que calza; el buscador oficial siempre queda al final como respaldo.
  const peso = (e: Encaje) => (e.fondo.id === "chile-emprende" ? 2 : e.nivel === "calza" ? 0 : 1);
  return salida.sort((a, b) => peso(a) - peso(b));
}
