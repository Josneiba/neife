import { normalizar } from "../motor/idea";
import { escaparRegex } from "./catalogo";
import {
  CHILE_EN_TITULO, DOMINIOS_OFICIALES, FUENTES_CHILE, MENCION_EXTRANJERA, NOMBRES_OFICIALES, PATRONES, RUIDO, SECTORES, SENAL_INFORME, SENAL_NORMA,
  type DefPatron, type Sector,
} from "./lexico";
import type { Evidencia, Patron, TipoEvidencia } from "./tipos";

/**
 * Convierte un titular en una «necesidad candidata»: ¿sobre qué tema (ancla de sector)? ¿qué clase de necesidad delata
 * (escasez, alza, norma…)? Todo es determinista: el mismo titular da siempre el mismo resultado y cada candidata
 * conserva el titular original como evidencia, para que la persona lo lea completo antes de decidir.
 */
export type Candidata = {
  sector: Sector;
  /** Ancla que reconoció el motor (sin tildes). Es parte de la clave de agrupación. */
  ancla: string;
  /** Tema tal como aparece en el titular (con tildes, ampliado a la frase completa). */
  tema: string;
  patron: Patron;
  evidencia: Evidencia;
};

/** Normaliza conservando la longitud del texto (cada carácter se convierte en uno solo), para poder volver al original. */
export function planoAlineado(s: string): string {
  let out = "";
  for (const ch of s.normalize("NFC")) {
    const base = ch.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    out += base.length === 1 ? base : " ";
  }
  return out;
}

const STOP = new Set(["de", "del", "la", "el", "los", "las", "en", "por", "para", "con", "que", "se", "un", "una", "y", "e", "o", "a", "al", "su", "sus", "lo", "ya", "mas", "como", "sobre", "ante", "tras", "entre", "hasta", "desde", "segun", "sin"]);

const LUGAR = new Set(["chile", "region", "pais", "comuna", "comunas", "regiones", "santiago", "norte", "sur", "zona", "ciudad"]);

type AnclaCompilada = { sector: Sector; ancla: string; re: RegExp };
let compiladas: AnclaCompilada[] | null = null;

function anclasCompiladas(): AnclaCompilada[] {
  if (compiladas) return compiladas;
  const out: AnclaCompilada[] = [];
  for (const sector of SECTORES) {
    for (const ancla of sector.anclas) {
      // Prefijo de palabra: «cuidador» reconoce «cuidadores»; un ancla de varias palabras exige las demás completas.
      out.push({ sector, ancla, re: new RegExp(`(?<![a-z0-9])${escaparRegex(ancla)}[a-z]*`, "g") });
    }
  }
  // Las anclas más largas primero: «salud mental» gana a «salud».
  out.sort((a, b) => b.ancla.length - a.ancla.length);
  compiladas = out;
  return out;
}

/** Amplía el ancla a la frase del titular: el ancla más, a lo sumo, «de/en/para (el/la) palabra» a continuación. */
function ampliarTema(original: string, plano: string, inicio: number, fin: number): string {
  let hasta = fin;
  for (let i = 0; i < 2; i++) {
    const m = /^ (?:de|del|en|para|a) (?:(?:el|la|los|las) )?([a-z]{4,})/.exec(plano.slice(hasta));
    if (!m || STOP.has(m[1]!) || LUGAR.has(m[1]!)) break;
    hasta += m[0].length;
  }
  const crudo = original.slice(inicio, hasta).replace(/[\s,;:.\-–—]+$/g, "").trim();
  return crudo.length > 70 ? original.slice(inicio, fin).trim() : crudo;
}

export function patronesDe(plano: string): DefPatron[] {
  return PATRONES.filter((p) => p.reglas.some((r) => r.test(plano)));
}

export function esDeChile(titulo: string, fuente: string, host?: string, url?: string): boolean {
  let dominio = host?.toLowerCase().replace(/^www\./, "");
  if (!dominio && url) {
    try {
      dominio = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
    } catch {
      dominio = undefined;
    }
  }
  const tituloNormalizado = normalizar(titulo);
  if (CHILE_EN_TITULO.test(tituloNormalizado)) return true;
  if (MENCION_EXTRANJERA.test(tituloNormalizado)) return false;
  const dominioChileno = !!dominio && (
    dominio.endsWith(".cl")
    || DOMINIOS_OFICIALES.some((oficial) => dominio === oficial || dominio.endsWith(`.${oficial}`))
  );
  if (dominioChileno) return true;
  const fuenteNormalizada = normalizar(fuente);
  if (/\b(?:la nacion|el dia|el diario|la estrella)\b/.test(fuenteNormalizada)) return false;
  return FUENTES_CHILE.test(fuenteNormalizada);
}

/** Clasifica una evidencia: informe/norma/oficial según el titular, la fuente y la consulta que la trajo. */
export function tipoDeEvidencia(titulo: string, fuente: string, porDefecto: TipoEvidencia, host?: string): TipoEvidencia {
  const t = normalizar(titulo);
  const f = normalizar(fuente);
  if (host && DOMINIOS_OFICIALES.some((d) => host === d || host.endsWith(`.${d}`))) return SENAL_NORMA.test(t) ? "norma" : "oficial";
  if (porDefecto === "informe") return "informe";
  if (porDefecto === "oficial" || porDefecto === "norma") return porDefecto;
  if (NOMBRES_OFICIALES.test(f) && !/\b(?:critica|polemica|denuncia)\b/.test(t)) return SENAL_NORMA.test(t) ? "norma" : "oficial";
  if (SENAL_NORMA.test(t) && /\bdiario oficial\b/.test(t + " " + f)) return "norma";
  if (SENAL_INFORME.test(t) && /\b(?:estudio|informe|encuesta|catastro|radiografia|reporte)\b/.test(t)) return "informe";
  return "noticia";
}

export type EntradaTitular = {
  titulo: string;
  fuente: string;
  url: string;
  fecha: number | null;
  /** Tipo con que llegó (según la consulta que lo trajo). */
  tipo: TipoEvidencia;
  /** Si la consulta ya garantiza que es de Chile (sitios .cl, «gob»). */
  implicitoChile: boolean;
  /** Sector de la consulta, si la consulta era de un sector. */
  sector?: string;
  host?: string;
};

/**
 * Extrae las candidatas de un titular. Devuelve [] si es ruido, no es de Chile o no calza con ningún sector.
 * Un titular puede dar varias candidatas (por ejemplo, un alza de costos y una norma sobre el mismo tema).
 */
export function extraerCandidatas(e: EntradaTitular): Candidata[] {
  const titulo = e.titulo.normalize("NFC").trim();
  if (titulo.length < 25 || titulo.length > 240 || e.fecha === null) return [];
  const plano = planoAlineado(titulo);
  if (RUIDO.test(plano)) return [];
  if (!esDeChile(titulo, e.fuente, e.host, e.url)) return [];

  let patrones = patronesDe(plano);
  if (e.tipo === "informe" || /\b(?:estudio|informe|encuesta|catastro|radiografia)\b/.test(plano)) {
    if (!patrones.some((p) => p.id === "informe")) patrones = [...patrones, ...PATRONES.filter((p) => p.id === "informe")];
  }
  if (!patrones.length) return [];

  const tipo = tipoDeEvidencia(titulo, e.fuente, e.tipo, e.host);
  const evidencia: Evidencia = { url: e.url, titulo, fuente: e.fuente || "Fuente", fecha: e.fecha, tipo };

  // Anclas: una por sector (la más larga que aparezca), máximo dos sectores por titular.
  const usados = new Set<string>();
  const hallazgos: { c: AnclaCompilada; inicio: number; fin: number }[] = [];
  for (const c of anclasCompiladas()) {
    if (usados.has(c.sector.id)) continue;
    c.re.lastIndex = 0;
    const m = c.re.exec(plano);
    if (!m) continue;
    usados.add(c.sector.id);
    hallazgos.push({ c, inicio: m.index, fin: m.index + m[0].length });
    if (hallazgos.length >= 2) break;
  }
  if (!hallazgos.length) return [];

  const out: Candidata[] = [];
  for (const h of hallazgos) {
    // Si la consulta era de un sector y el titular también cae en ese sector, se prioriza ese.
    const tema = ampliarTema(titulo, plano, h.inicio, h.fin);
    if (tema.length < 4) continue;
    // Por cada ancla, el patrón dominante (el de mayor peso); los demás patrones del mismo titular se descartan para no multiplicar tarjetas.
    const patron = [...patrones].sort((a, b) => b.peso - a.peso)[0]!;
    out.push({ sector: h.c.sector, ancla: h.c.ancla, tema, patron: patron.id, evidencia });
  }
  return out;
}

export const claveCandidata = (c: Pick<Candidata, "sector" | "ancla" | "patron">): string => `${c.sector.id}|${c.ancla}|${c.patron}`;

export const slugDe = (clave: string): string => {
  let h = 5381;
  for (let i = 0; i < clave.length; i++) h = ((h << 5) + h + clave.charCodeAt(i)) >>> 0;
  const base = clave.split("|").slice(1, 3).join(" ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
  return `d-${base}-${h.toString(36)}`.replace(/-+/g, "-");
};

/** Se asegura de que el texto de cada evidencia sea seguro para mostrar y guardar. */
export function limpiarTexto(s: string, max: number): string {
  return s.replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
