import type { Candle } from "./motor/types";
import type { Mercado } from "./tipos";
import { ema, rsi } from "./indicadores";
import { swings, type LecturaDia } from "./daytrading";

/**
 * Lectura técnica descriptiva a partir de la última vela CERRADA de 5 minutos.
 * Combina tres cosas: qué dice la vela (martillo, envolvente, impulso, estrella fugaz…), en qué contexto aparece
 * (VWAP, medias, estructura, volumen, RSI, qué tan estirado está el precio) y cómo están las condiciones del día.
 * Cada factor queda visible. Los puntajes son reglas heurísticas, no probabilidades ni predicciones.
 */
export type SentidoSenalDia = "alcista" | "mixto" | "bajista" | "sin_datos";
export type PatronVela = { id: string; nombre: string; sesgo: "alcista" | "bajista" | "neutral"; fuerza: 1 | 2 | 3; lectura: string };
export type Motivo = { texto: string; efecto: "a_favor" | "en_contra" | "neutral" };
export type SenalDia = {
  sentido: SentidoSenalDia; titulo: string; resumen: string; puntaje: number; concordancia: "alta" | "media" | "baja";
  patron: PatronVela; motivos: Motivo[];
  /** Hora de cierre de la vela analizada. */
  cierreVela: number;
  /** Cambia cuando cambia la lectura o llega una vela nueva. */
  clave: string;
};

const n2 = (x: number, d = 2) => x.toLocaleString("es-CL", { minimumFractionDigits: d, maximumFractionDigits: d });
const ultimo = (a: Array<number | null>): number | null => { for (let i = a.length - 1; i >= 0; i--) if (a[i] !== null) return a[i]!; return null; };

/** Reconoce la figura de la última vela cerrada en su contexto inmediato. */
export function leerPatron(velas: Candle[], atr: number): PatronVela {
  const n = velas.length;
  const c = velas[n - 1]!, p = velas[n - 2]!;
  const body = Math.abs(c.c - c.o), bodyP = Math.abs(p.c - p.o);
  const rng = Math.max(c.h - c.l, 1e-12);
  const arriba = c.h - Math.max(c.o, c.c), abajo = Math.min(c.o, c.c) - c.l;
  const alc = c.c > c.o, baj = c.c < c.o;
  const caida = (n >= 5 && c.c < velas[n - 5]!.c) || (p.c < p.o && velas[n - 3]!.c < velas[n - 3]!.o);
  const subida = (n >= 5 && c.c > velas[n - 5]!.c) || (p.c > p.o && velas[n - 3]!.c > velas[n - 3]!.o);

  if (alc && p.c < p.o && c.o <= p.c && c.c >= p.o && body > bodyP)
    return { id: "envolvente_alcista", nombre: "Envolvente alcista", sesgo: "alcista", fuerza: 3, lectura: "la presión alcista cubrió el rango de la vela anterior" };
  if (baj && p.c > p.o && c.o >= p.c && c.c <= p.o && body > bodyP)
    return { id: "envolvente_bajista", nombre: "Envolvente bajista", sesgo: "bajista", fuerza: 3, lectura: "la presión bajista cubrió el rango de la vela anterior" };
  if (abajo >= 2 * body && arriba <= Math.max(body, 0.25 * rng) && (c.c - c.l) / rng >= 0.6 && rng >= 0.5 * atr)
    return caida
      ? { id: "martillo", nombre: "Martillo", sesgo: "alcista", fuerza: 3, lectura: "el precio cayó y luego recuperó parte del rango" }
      : { id: "rechazo_inferior", nombre: "Rechazo inferior", sesgo: "alcista", fuerza: 1, lectura: "intentaron bajarlo y no pudieron, aunque no venía de una caída" };
  if (arriba >= 2 * body && abajo <= Math.max(body, 0.25 * rng) && (c.h - c.c) / rng >= 0.6 && rng >= 0.5 * atr)
    return subida
      ? { id: "estrella_fugaz", nombre: "Estrella fugaz", sesgo: "bajista", fuerza: 3, lectura: "el precio subió y luego cedió parte del rango" }
      : { id: "rechazo_superior", nombre: "Rechazo superior", sesgo: "bajista", fuerza: 1, lectura: "intentaron subirlo y no pudieron, aunque no venía de un alza" };
  if (alc && body >= 0.6 * rng && body >= 0.8 * atr && c.h - c.c <= 0.2 * rng)
    return { id: "impulso_alcista", nombre: "Impulso alcista", sesgo: "alcista", fuerza: 2, lectura: "vela amplia que cerró cerca de su máximo" };
  if (baj && body >= 0.6 * rng && body >= 0.8 * atr && c.c - c.l <= 0.2 * rng)
    return { id: "impulso_bajista", nombre: "Impulso bajista", sesgo: "bajista", fuerza: 2, lectura: "vela amplia que cerró cerca de su mínimo" };
  if (body <= 0.12 * rng) return { id: "doji", nombre: "Doji", sesgo: "neutral", fuerza: 1, lectura: "apertura y cierre quedaron próximos: hubo poca definición" };
  if (rng < 0.4 * atr) return { id: "pequena", nombre: "Vela pequeña", sesgo: "neutral", fuerza: 1, lectura: "casi no se movió: falta decisión" };
  return alc
    ? { id: "alcista_normal", nombre: "Vela alcista normal", sesgo: "alcista", fuerza: 1, lectura: "cerró arriba, sin una figura especial" }
    : { id: "bajista_normal", nombre: "Vela bajista normal", sesgo: "bajista", fuerza: 1, lectura: "cerró abajo, sin una figura especial" };
}

export function leerSenalDia(velas: Candle[], tfMs: number, _mercado: Mercado, lectura: LecturaDia | null): SenalDia | null {
  if (!lectura || velas.length < 40) return null;
  const n = velas.length;
  const c = velas[n - 1]!, p = velas[n - 2]!;
  const atr = lectura.atr > 0 ? lectura.atr : Math.max(...velas.slice(-14).map((v) => v.h - v.l));
  const precio = lectura.precio;
  const cierres = velas.map((v) => v.c);
  const e9 = ultimo(ema(cierres, 9)), e21 = ultimo(ema(cierres, 21));
  const R = ultimo(rsi(cierres));
  const conVolumen = velas.slice(-30).some((v) => v.v > 0);
  const base = velas.slice(-21, -1).reduce((s, v) => s + v.v, 0) / 20;
  const volRel = conVolumen && base > 0 ? c.v / base : null;
  const vwap = lectura.niveles.vwap;
  const ext = vwap !== null && atr > 0 ? (precio - vwap) / atr : 0;
  const patron = leerPatron(velas, atr);

  let puntos = 0;
  const motivos: Motivo[] = [];
  const suma = (v: number, texto: string) => { puntos += v; motivos.push({ texto, efecto: v > 0 ? "a_favor" : v < 0 ? "en_contra" : "neutral" }); };

  // 1. La vela
  const pv = patron.sesgo === "alcista" ? (patron.fuerza === 3 ? 3 : patron.fuerza === 2 ? 2 : 0.5) : patron.sesgo === "bajista" ? -(patron.fuerza === 3 ? 4 : patron.fuerza === 2 ? 3 : 0.5) : 0;
  suma(pv, `Última vela: ${patron.nombre}. ${patron.lectura.replace(/^./, (x) => x.toUpperCase())}.`);

  // 2. Racha
  const r3 = velas.slice(-3);
  if (r3.every((v) => v.c > v.o) && r3[2]!.c > r3[1]!.c && r3[1]!.c > r3[0]!.c) suma(1, "Tres velas alcistas seguidas, cada una cierra más arriba.");
  else if (r3.every((v) => v.c < v.o) && r3[2]!.c < r3[1]!.c && r3[1]!.c < r3[0]!.c) suma(-1, "Tres velas bajistas seguidas, cada una cierra más abajo.");

  // 3. Contexto: VWAP, medias y estructura
  if (vwap !== null) suma(precio >= vwap ? 1 : -1, precio >= vwap ? "El precio está sobre el VWAP: el promedio del día queda por debajo." : "El precio está bajo el VWAP: el promedio del día queda por encima.");
  if (e9 !== null && e21 !== null) {
    if (e9 > e21 && precio > e21) suma(1, "Las medias cortas apuntan hacia arriba (9 sobre 21).");
    else if (e9 < e21 && precio < e21) suma(-1, "Las medias cortas apuntan hacia abajo (9 bajo 21).");
    else suma(0, "Las medias cortas están cruzadas: sin tendencia limpia.");
  }
  const sw = swings(velas);
  const a2 = sw.altos.slice(-2), b2 = sw.bajos.slice(-2);
  if (a2.length === 2 && b2.length === 2) {
    if (a2[1]! > a2[0]! && b2[1]! > b2[0]!) suma(1, "Máximos y mínimos cada vez más altos.");
    else if (a2[1]! < a2[0]! && b2[1]! < b2[0]!) suma(-1, "Máximos y mínimos cada vez más bajos.");
  }

  // 4. Volumen
  if (volRel !== null) {
    if (volRel >= 1.3 && patron.sesgo !== "neutral") suma(patron.sesgo === "alcista" ? 1 : -1, `Volumen ${n2(volRel, 1)}× el promedio: ${patron.sesgo === "alcista" ? "hay dinero detrás de la subida" : "hay dinero detrás de la caída"}.`);
    else if (volRel < 0.6) suma(puntos > 0 ? -1 : 0, `Volumen bajo (${n2(volRel, 1)}× el promedio): el movimiento tiene poco respaldo.`);
  }

  // 5. Qué tan estirado está
  if (R !== null) {
    if (R >= 78) suma(-2, `RSI ${n2(R, 0)}: muy sobrecomprado, hay riesgo de devolución.`);
    else if (R >= 70) suma(-1, `RSI ${n2(R, 0)}: sobrecomprado.`);
    else if (R <= 25 && patron.sesgo === "alcista") suma(1, `RSI ${n2(R, 0)}: lectura baja junto a un patrón alcista; no anticipa por sí sola un rebote.`);
  }
  if (ext >= 2.2) suma(-2, `El precio está ${n2(ext, 1)} ATR sobre el VWAP: la distancia respecto del promedio es amplia.`);
  else if (ext >= 1.5) suma(-1, `El precio ya se alejó ${n2(ext, 1)} ATR del VWAP.`);

  // 6. Rebote en un nivel
  if (patron.sesgo === "alcista" && patron.fuerza >= 2) {
    const niveles = [lectura.niveles.minDia, lectura.niveles.minPrevio, vwap].filter((x): x is number => x !== null);
    const cerca = niveles.find((x) => c.l <= x + 0.3 * atr && c.l >= x - 0.7 * atr);
    if (cerca !== undefined) suma(1, "La vela tuvo un mínimo próximo a un nivel observado.");
  }

  // 7. Cómo está el día
  const costos = lectura.revisiones.find((r) => r.id === "costos");
  if (lectura.condicion === "dificiles") suma(-2, "Las condiciones del día son difíciles (ver revisiones).");
  else if (lectura.condicion === "favorables") suma(1, "Las condiciones del día son favorables.");
  if (costos?.estado === "alerta") suma(-2, "Los costos se comen demasiado del movimiento típico.");

  // Decisión
  const cerrado = lectura.condicion === "cerrado" || lectura.condicion === "sin_datos";
  const bloqueo = (patron.sesgo === "bajista" && patron.fuerza >= 2) || ext >= 2.2 || (R !== null && R >= 78);
  const impulsoAlcista = (patron.sesgo === "alcista" && patron.fuerza >= 2) || (r3.every((v) => v.c > v.o) && (volRel ?? 1) >= 1);
  let sentido: SentidoSenalDia;
  if (cerrado) sentido = "sin_datos";
  else if (!bloqueo && impulsoAlcista && puntos >= 3.5) sentido = "alcista";
  else if (bloqueo || puntos <= -1.5) sentido = "bajista";
  else sentido = "mixto";
  const concordancia: SenalDia["concordancia"] = Math.abs(puntos) >= 6 ? "alta" : Math.abs(puntos) >= 3 ? "media" : "baja";

  const ordenados = motivos.filter((m) => m.efecto !== "neutral");
  const mejores = (e: Motivo["efecto"]) => ordenados.filter((m) => m.efecto === e).slice(0, 2).map((m) => m.texto);
  const resumen = cerrado ? "Mercado cerrado o sin velas recientes; no hay una lectura actual."
    : sentido === "alcista" ? `${patron.nombre} y contexto técnico mayormente alcista. ${mejores("a_favor").slice(1).join(" ")}`.trim()
    : sentido === "bajista" ? `${patron.nombre} y contexto técnico mayormente bajista. ${mejores("en_contra").join(" ")}`.trim()
    : `${patron.nombre}: ${patron.lectura}. Los indicadores disponibles muestran señales mixtas.`;
  const titulo = sentido === "alcista" ? "Lectura técnica alcista" : sentido === "bajista" ? "Lectura técnica bajista" : sentido === "sin_datos" ? "Sin lectura actual" : "Lectura técnica mixta";
  return { sentido, titulo, resumen, puntaje: Math.round(puntos * 10) / 10, concordancia, patron, motivos, cierreVela: c.t + tfMs, clave: `${sentido}|${c.t}` };
}
