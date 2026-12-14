import type { Plantilla } from "../oportunidades/plantillas";
import { ARQUETIPOS, conQuien } from "./arquetipos";
import { SEMILLAS_A, type Semilla } from "./semillas-a";
import { SEMILLAS_B } from "./semillas-b";
import type { ArquetipoId } from "./tipos";

/**
 * Catálogo ampliado: cada semilla se convierte en una «plantilla» completa del mismo tipo que usa el resto de
 * Oportunidades (ficha, plan para emprender, PDF y estimación rápida funcionan sin cambios).
 */
export const CONDICION_BASE = [
  "alza", "falta", "escasez", "deficit", "brecha", "demanda", "crece", "aument", "nueva", "nuevo", "obligatori", "ley", "norma", "exig", "fiscaliz",
  "multa", "apoyo", "fondo", "subsidio", "lanza", "abre", "auge", "boom", "record", "sube", "crisis", "riesgo", "perdida", "cierra", "proyecta",
  "estudio", "informe", "plan", "programa", "plazo", "vigencia", "problema", "preocupa",
];

const PALABRAS_BUSQUEDA = ["alza", "falta", "escasez", "demanda", "crece", "nueva ley", "obligatorio", "déficit", "brecha", "fondo", "subsidio"];

export const escaparRegex = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const entreComillas = (s: string): string => (/\s/.test(s) ? `"${s}"` : s);

/** Consulta de Google Noticias: cualquiera de los temas, junto con cualquier palabra de necesidad. */
export function consultaDeTemas(temas: readonly string[], ventanaDias = 30): string {
  const t = temas.slice(0, 8).map(entreComillas).join(" OR ");
  return `(${t}) (${PALABRAS_BUSQUEDA.join(" OR ")}) Chile when:${ventanaDias}d`;
}

export const consultaAlternativaDe = (temas: readonly string[]): string => `(${temas.slice(0, 2).map(entreComillas).join(" OR ")}) Chile when:30d`;

export type DatosPlantilla = {
  id: string;
  categoria: string;
  arq: ArquetipoId;
  nombre: string;
  resumen: string;
  queHacer?: string;
  porQue: string;
  quien: string;
  tema: readonly string[];
  hab?: readonly string[];
  sinCapital?: boolean;
  idea?: string;
};

/** Convierte datos descriptivos + un arquetipo en una plantilla completa. Las cifras económicas salen del arquetipo. */
export function construirPlantilla(d: DatosPlantilla): Plantilla {
  const a = ARQUETIPOS[d.arq];
  const temas = [...d.tema];
  return {
    id: d.id,
    categoria: d.categoria as Plantilla["categoria"],
    nombre: d.nombre,
    resumen: d.resumen,
    queHacer: d.queHacer ?? d.resumen,
    tipo: a.tipo,
    porQue: d.porQue,
    consulta: consultaDeTemas(temas),
    consultaAlternativa: consultaAlternativaDe(temas),
    tema: temas.map(escaparRegex),
    condicion: [...CONDICION_BASE],
    modelo: { ...a.modelo },
    inversion: a.inversion.map((i) => ({ ...i })),
    habilidades: [...(d.hab ?? a.habilidades)],
    inicioSinCapital: d.sinCapital ?? a.inicioSinCapital,
    quienCompra: d.quien,
    captacion: conQuien(a.captacion, d.quien),
    permisos: [...a.permisos],
    riesgos: [...a.riesgos],
    validar: a.validar.map((v) => conQuien(v, d.quien)),
    fuentes: a.fuentes.map((f) => ({ ...f })),
    idea: d.idea ?? `Quiero ofrecer ${d.nombre.charAt(0).toLowerCase()}${d.nombre.slice(1)}: ${d.resumen.charAt(0).toLowerCase()}${d.resumen.slice(1)}`,
  };
}

export const SEMILLAS: readonly Semilla[] = [...SEMILLAS_A, ...SEMILLAS_B];

export const PLANTILLAS_AMPLIADAS: readonly Plantilla[] = SEMILLAS.map((s) => construirPlantilla(s));

const porId = new Map(PLANTILLAS_AMPLIADAS.map((p) => [p.id, p]));
const semillaPorIdMapa = new Map(SEMILLAS.map((s) => [s.id, s]));

export const plantillaAmpliadaPorId = (id: unknown): Plantilla | null => (typeof id === "string" ? porId.get(id) ?? null : null);
export const semillaPorId = (id: string): Semilla | null => semillaPorIdMapa.get(id) ?? null;
