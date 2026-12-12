import type { Noticia } from "../bolsa/empresa";
import { normalizar } from "../motor/idea";
import type { Plantilla } from "./plantillas";

/**
 * Detección de la señal: ¿hay noticias recientes que apunten a la necesidad que cubre cada oportunidad?
 * Es determinista y sin IA: el titular (sin tildes) debe cumplir una regla de `tema` Y una de `condicion`.
 * Lo observado son las noticias; la regla solo las encuentra. Una señal no garantiza demanda: es un punto de partida.
 */
export type FuerzaSenal = "alta" | "media" | "baja" | "ninguna";
export type Senal = {
  fuerza: FuerzaSenal;
  /** Suma de pesos de las noticias coincidentes (más nuevas y de más medios pesan más). */
  puntaje: number;
  noticias: Noticia[];
  nMedios: number;
  /** Fecha de la noticia coincidente más reciente (ms) o null. */
  ultima: number | null;
};

export const VENTANA_DIAS = 45;
const VIDA_MEDIA_DIAS = 14;
const MAX_EVIDENCIA = 6;
const DIA = 86_400_000;
const CHILE_EN_TITULO = /(?:\bchile\b|\bchileno?s?\b|\bchilena?s?\b|\bsantiago\b|\bkast\b|\bboric\b|\bquiroz\b|\bcodelco\b|\bcorfo\b|\bsercotec\b|\bfosis\b|\bindap\b|\bsag\b|\bsii\b|\b(?:arica|tarapaca|antofagasta|atacama|coquimbo|valparaiso|ohiggins|maule|nuble|biobio|araucania|los rios|los lagos|aysen|magallanes)\b)/;
const FUENTES_CHILE = /(?:\b(?:emol|latercera|la tercera|cooperativa|radio cooperativa|biobio|bio bio|t13|24 horas|el mostrador|diario financiero|chilevision|cnn chile|publimetro|adn radio|meganoticias|canal 13|el mercurio|el desconcierto|el dinamo|the clinic|ladera sur|pais circular|sabes|el nortero|portal metropolitano|agenda logistica|supermercado al dia|araucania noticias|radio temuco|diario usach|es hoy|ovejero|el siglo|la izquierda diario chile|reporteagricola|redagricola|diario emprende|duplos|gob|gobierno|ministerio|subsecretaria|municipalidad|seremi|corfo|sercotec|fosis|indap|aduana|cochilco|codelco|sag|sii|anid|chile|chileno|chilena|cl)\b)/i;

const compiladas = new WeakMap<Plantilla, { tema: RegExp; condicion: RegExp }>();
const juntar = (xs: string[]) => new RegExp(`(?:^|[^a-z0-9])(?:${xs.join("|")})`);

export function titularCoincide(p: Plantilla, titulo: string): boolean {
  let c = compiladas.get(p);
  if (!c) {
    c = { tema: juntar(p.tema), condicion: juntar(p.condicion) };
    compiladas.set(p, c);
  }
  const n = normalizar(titulo);
  return c.tema.test(n) && c.condicion.test(n);
}

export const fuerzaDe = (puntaje: number): FuerzaSenal => (puntaje >= 2.5 ? "alta" : puntaje >= 1.2 ? "media" : puntaje > 0 ? "baja" : "ninguna");

export function evaluarSenal(p: Plantilla, noticias: readonly Noticia[], ahora: number): Senal {
  const vistos = new Set<string>();
  const porMedio = new Map<string, number>();
  let puntaje = 0;
  const coincidentes: Noticia[] = [];
  const ordenadas = [...noticias].sort((a, b) => (b.fecha ?? 0) - (a.fecha ?? 0));
  for (const n of ordenadas) {
    if (!CHILE_EN_TITULO.test(normalizar(n.titulo)) && !FUENTES_CHILE.test(normalizar(n.fuente))) continue;
    const clave = normalizar(n.titulo).slice(0, 60);
    if (vistos.has(clave)) continue;
    const edad = n.fecha === null ? 30 : (ahora - n.fecha) / DIA;
    if (edad > VENTANA_DIAS || edad < -1) continue;
    if (!titularCoincide(p, n.titulo)) continue;
    vistos.add(clave);
    const previas = porMedio.get(n.fuente) ?? 0;
    porMedio.set(n.fuente, previas + 1);
    puntaje += Math.pow(0.5, Math.max(0, edad) / VIDA_MEDIA_DIAS) * (previas === 0 ? 1 : 0.4);
    coincidentes.push(n);
  }
  const redondeado = Math.round(puntaje * 100) / 100;
  return {
    fuerza: fuerzaDe(redondeado),
    puntaje: redondeado,
    noticias: coincidentes.slice(0, MAX_EVIDENCIA),
    nMedios: porMedio.size,
    ultima: coincidentes.reduce<number | null>((m, n) => (n.fecha !== null && (m === null || n.fecha > m) ? n.fecha : m), null),
  };
}

export const NOMBRE_FUERZA: Record<FuerzaSenal, string> = { alta: "Señal fuerte", media: "Señal moderada", baja: "Señal débil", ninguna: "Sin señal reciente" };
