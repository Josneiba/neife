/**
 * Lectura rápida de titulares y fechas próximas. Todo se calcula sobre texto ya descargado; la red vive en empresa.ts.
 * El tono de un titular es una estimación por palabras clave (sirve para ver hacia dónde apunta el conjunto de noticias,
 * no para juzgar una noticia en particular).
 */
export type TonoNoticia = "positivo" | "negativo" | "neutral";

const plano = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const tokens = (s: string) => plano(s).split(/[^a-z0-9]+/).filter(Boolean);

const POSITIVAS = new Set(`sube suben subio subieron alza alzas record rally dispara disparan ganancia ganancias gana ganan crece crecen crecimiento supera superan mejora mejoran
impulsa impulsan rebota rebotan recupera recuperan avanza avanzan aprueba aprueban utilidades beneficios optimismo upgrade upgrades beats beat surges surge soars soar jumps jump
rises gains gain rallies climbs climb outperform bullish strong boosts boost raises profit profits expands wins`.split(/\s+/));
const NEGATIVAS = new Set(`cae caen cayo cayeron baja bajan desplome desploma desplomo derrumbe pierde pierden perdida perdidas recorte recortes despidos despide investigacion demanda
demandas multa multas fraude quiebra advierte advertencia rebaja rebajan crisis caida caidas retrocede preocupa preocupacion temor temores sanciona sancion downgrade downgrades falls
fall drops drop plunges plunge slumps slump misses miss lawsuit probe cuts layoffs warning warns weak loss losses sinks tumbles crash selloff bearish bankruptcy fraud recall delays`.split(/\s+/));

export function tonoTitular(titulo: string): TonoNoticia {
  let s = 0;
  for (const t of tokens(titulo)) { if (POSITIVAS.has(t)) s++; else if (NEGATIVAS.has(t)) s--; }
  return s > 0 ? "positivo" : s < 0 ? "negativo" : "neutral";
}

const FUTURO = /\b(proxim[oa]s?|se espera|esperan?|previa|anunciara|presentara|publicara|reportara|lanzara|lanzamiento|calendario|junta de accionistas|decidira|votara|upcoming|expected to|will (report|announce|release|launch|unveil|host)|to (report|announce|release|unveil)|set to|ahead of|preview|next (week|month|quarter)|scheduled|earnings date|fecha de)\b/;
/** ¿El titular habla de algo que todavía va a pasar? */
export const esFuturo = (titulo: string): boolean => FUTURO.test(plano(titulo));

export type TonoGeneral = { positivas: number; negativas: number; neutras: number; tono: "positivo" | "mixto" | "negativo" | "sin_datos"; texto: string };
export function tonoGeneral(noticias: Array<{ tono?: TonoNoticia }>): TonoGeneral {
  const positivas = noticias.filter((x) => x.tono === "positivo").length;
  const negativas = noticias.filter((x) => x.tono === "negativo").length;
  const neutras = noticias.length - positivas - negativas;
  if (!noticias.length) return { positivas, negativas, neutras, tono: "sin_datos", texto: "Sin noticias recientes." };
  const dif = positivas - negativas;
  const tono: TonoGeneral["tono"] = dif >= 2 || (dif >= 1 && negativas === 0) ? "positivo" : dif <= -2 || (dif <= -1 && positivas === 0) ? "negativo" : "mixto";
  const texto = tono === "positivo" ? "Las noticias recientes son más bien positivas." : tono === "negativo" ? "Las noticias recientes son más bien negativas." : "Las noticias recientes están mezcladas.";
  return { positivas, negativas, neutras, tono, texto };
}

// ---------- Fechas próximas (calendario de Yahoo Finance) ----------

export type FechaEvento = { tipo: "resultados" | "exdividendo" | "dividendo"; fecha: number; hasta: number | null; texto: string };
const ETQ: Record<FechaEvento["tipo"], string> = { resultados: "Presenta resultados", exdividendo: "Fecha ex-dividendo", dividendo: "Pago de dividendo" };
const registro = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const rawMs = (x: unknown): number | null => (registro(x) && typeof x.raw === "number" && Number.isFinite(x.raw) && x.raw > 0 ? x.raw * 1000 : null);

/** Lee `quoteSummary?modules=calendarEvents` y deja solo las fechas que aún no pasaron (con un día de gracia). */
export function parseCalendario(payload: unknown, ahora: number): FechaEvento[] {
  if (!registro(payload) || !registro(payload.quoteSummary) || !Array.isArray(payload.quoteSummary.result)) return [];
  const ev = (payload.quoteSummary.result[0] as { calendarEvents?: unknown } | undefined)?.calendarEvents;
  if (!registro(ev)) return [];
  const out: FechaEvento[] = [];
  const vigente = (t: number) => t >= ahora - 864e5;
  const fechas = registro(ev.earnings) && Array.isArray(ev.earnings.earningsDate) ? ev.earnings.earningsDate.map(rawMs).filter((x): x is number => x !== null) : [];
  if (fechas.length && vigente(fechas[0]!)) out.push({ tipo: "resultados", fecha: fechas[0]!, hasta: fechas.length > 1 && fechas[1]! > fechas[0]! ? fechas[1]! : null, texto: ETQ.resultados });
  const ex = rawMs(ev.exDividendDate), pago = rawMs(ev.dividendDate);
  if (ex !== null && vigente(ex)) out.push({ tipo: "exdividendo", fecha: ex, hasta: null, texto: ETQ.exdividendo });
  if (pago !== null && vigente(pago)) out.push({ tipo: "dividendo", fecha: pago, hasta: null, texto: ETQ.dividendo });
  return out.sort((a, b) => a.fecha - b.fecha);
}
