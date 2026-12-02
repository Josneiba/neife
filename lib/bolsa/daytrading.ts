import type { Candle } from "./motor/types";
import type { Mercado } from "./tipos";
import { COMISION, DESLIZAMIENTO_BPS } from "./lectura";

/**
 * Motor de day trading: mira las velas de 5 minutos del día y responde una sola pregunta: ¿cómo están las condiciones
 * AHORA para operar dentro del día? No predice ni da señales de compra o venta: describe ocho cosas medibles
 * (movimiento, volumen, dirección frente al VWAP, estructura, sesión, noticias, costos y niveles cercanos), las
 * resume en «favorables / mixtas / difíciles» y, si hay un sesgo claro, calcula un escenario de ejemplo para medir
 * cuánto se arriesga. Función pura: sin red, sin hora oculta (el reloj entra como parámetro) y sin datos inventados;
 * lo que no se puede medir (por ejemplo el calendario económico) se marca «no evaluado».
 */
export type EstadoRevision = "ok" | "atencion" | "alerta" | "no_evaluado";
export type Revision = { id: string; titulo: string; estado: EstadoRevision; detalle: string; valor: string };
export type CondicionDia = "favorables" | "mixtas" | "dificiles" | "cerrado" | "sin_datos";
export type Escenario = {
  lado: "alcista" | "bajista"; entrada: number; invalida: number; objetivo: number; riesgoPct: number; riesgoAtr: number;
  costoPctDelRiesgo: number; nota: string;
};
export type LecturaDia = {
  condicion: CondicionDia; titulo: string; resumen: string; puntaje: number; maximo: number;
  riesgo: "bajo" | "medio" | "alto";
  revisiones: Revision[];
  escenario: Escenario | null;
  niveles: { vwap: number | null; aperturaDia: number | null; maxPrevio: number | null; minPrevio: number | null; maxDia: number; minDia: number };
  sesion: { nombre: string; detalle: string };
  vivo: { enVivo: boolean; edadMin: number };
  ultimas: Array<{ t: number; c: number; dir: "sube" | "baja" | "igual" }>;
  atr: number; atrPct: number; precio: number;
};

const n2 = (x: number, d = 2) => x.toLocaleString("es-CL", { minimumFractionDigits: d, maximumFractionDigits: d });
const decs = (p: number) => (p < 1 ? 5 : p < 10 ? 4 : 2);
const prec = (x: number) => n2(x, decs(x));
const dia = (t: number) => Math.floor(t / 864e5);

export function atrSerie(v: Candle[], n = 14): Array<number | null> {
  const out: Array<number | null> = new Array(v.length).fill(null);
  let suma = 0;
  const tr = (i: number) => Math.max(v[i]!.h - v[i]!.l, i ? Math.abs(v[i]!.h - v[i - 1]!.c) : 0, i ? Math.abs(v[i]!.l - v[i - 1]!.c) : 0);
  for (let i = 0; i < v.length; i++) {
    if (i < n) { suma += tr(i); if (i === n - 1) out[i] = suma / n; continue; }
    out[i] = ((out[i - 1] as number) * (n - 1) + tr(i)) / n;
  }
  return out;
}

const mediana = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)]! : 0; };

/** Máximos y mínimos locales (fractales de 2 velas a cada lado), de los últimos `ventana` bares. */
export function swings(v: Candle[], ventana = 48): { altos: number[]; bajos: number[]; iAltos: number[]; iBajos: number[] } {
  const ini = Math.max(2, v.length - ventana);
  const altos: number[] = [], bajos: number[] = [], iAltos: number[] = [], iBajos: number[] = [];
  for (let i = ini; i < v.length - 2; i++) {
    const h = v[i]!.h, l = v[i]!.l;
    if (h > v[i - 1]!.h && h > v[i - 2]!.h && h >= v[i + 1]!.h && h > v[i + 2]!.h) { altos.push(h); iAltos.push(i); }
    if (l < v[i - 1]!.l && l < v[i - 2]!.l && l <= v[i + 1]!.l && l < v[i + 2]!.l) { bajos.push(l); iBajos.push(i); }
  }
  return { altos, bajos, iAltos, iBajos };
}

/** Sesión del momento (hora UTC). Es una referencia general, no el horario exacto de cada bolsa. */
export function sesionDe(t: number, mercado: Mercado): { nombre: string; calidad: "alta" | "media" | "baja"; detalle: string } {
  const d = new Date(t);
  const h = d.getUTCHours() + d.getUTCMinutes() / 60;
  const finde = d.getUTCDay() === 0 || d.getUTCDay() === 6;
  if (mercado === "cripto") {
    if (h >= 13 && h < 21) return { nombre: "Horario de Nueva York", calidad: "alta", detalle: "Cripto opera 24 h; en este tramo suele haber más volumen." };
    if (h >= 7 && h < 13) return { nombre: "Horario de Londres", calidad: "media", detalle: "Cripto opera 24 h; volumen intermedio." };
    return { nombre: "Horas de poco volumen", calidad: "baja", detalle: "Cripto opera 24 h; en la madrugada de Chile suele haber menos movimiento." };
  }
  if (finde) return { nombre: "Fin de semana", calidad: "baja", detalle: "Los mercados tradicionales están cerrados." };
  if (mercado === "divisa" || mercado === "materia") {
    if (h >= 13 && h < 16) return { nombre: "Cruce Londres–Nueva York", calidad: "alta", detalle: "Es el tramo con más liquidez del día." };
    if (h >= 7 && h < 13) return { nombre: "Sesión de Londres", calidad: "media", detalle: "Liquidez alta, previa a la apertura de Nueva York." };
    if (h >= 16 && h < 21) return { nombre: "Sesión de Nueva York", calidad: "media", detalle: "Liquidez que decrece hacia el cierre." };
    return { nombre: "Sesión asiática", calidad: "baja", detalle: "Menos liquidez; los movimientos suelen ser más lentos." };
  }
  if (h >= 14.5 && h < 19.5) return { nombre: "Sesión central de EE. UU.", calidad: "alta", detalle: "Tramo del día con más volumen." };
  if (h >= 13.5 && h < 14.5) return { nombre: "Apertura de EE. UU.", calidad: "media", detalle: "La primera hora es la más brusca: los precios se ajustan." };
  if (h >= 19.5 && h < 21) return { nombre: "Cierre de EE. UU.", calidad: "media", detalle: "Última hora: puede haber movimientos fuertes por cierres de posiciones." };
  return { nombre: "Fuera de la sesión principal", calidad: "baja", detalle: "Operación previa o posterior al horario regular, con poca liquidez." };
}

export const COSTO_BASE = (m: Mercado) => COMISION[m] * 2 + (DESLIZAMIENTO_BPS * 2) / 1e4;

/** Cuánto se pierde si el precio llega a la invalidación y qué tamaño de posición lo respeta. */
export function tamanoPosicion(capital: number, riesgoPct: number, entrada: number, invalida: number) {
  if (![capital, riesgoPct, entrada, invalida].every(Number.isFinite)) return null;
  const dist = Math.abs(entrada - invalida);
  if (!(capital > 0) || !(riesgoPct > 0) || !(dist > 0) || !Number.isFinite(dist) || !(entrada > 0)) return null;
  const perdidaMax = capital * (riesgoPct / 100);
  const unidades = perdidaMax / dist;
  const valor = unidades * entrada;
  if (![perdidaMax, unidades, valor].every(Number.isFinite)) return null;
  return { perdidaMax, unidades, valor, apalancamiento: valor / capital };
}

export function leerDayTrading(velas: Candle[], tfMs: number, mercado: Mercado, ahora: number, precioVivo?: number | null, precioVivoT?: number | null): LecturaDia | null {
  const n = velas.length;
  if (n < 40) return null;
  const u = velas[n - 1]!;
  const edadPrecioVivo = precioVivoT === null || precioVivoT === undefined ? Infinity : ahora - precioVivoT;
  const precio = precioVivo && Number.isFinite(precioVivo) && precioVivo > 0 && edadPrecioVivo >= -60_000 && edadPrecioVivo <= 10 * 60_000 ? precioVivo : u.c;
  const edadMin = Math.max(0, (ahora - (u.t + tfMs)) / 6e4);
  const enVivo = mercado === "cripto" ? edadMin < 3 * (tfMs / 6e4) : edadMin < 2.5 * (tfMs / 6e4);
  const hoy = dia(u.t);
  const delDia = velas.filter((v) => dia(v.t) === hoy);
  const previo = velas.filter((v) => dia(v.t) < hoy);
  const diaPrevio = previo.length ? previo.filter((v) => dia(v.t) === dia(previo[previo.length - 1]!.t)) : [];
  const maxDia = Math.max(...delDia.map((v) => v.h)), minDia = Math.min(...delDia.map((v) => v.l));
  const maxPrevio = diaPrevio.length ? Math.max(...diaPrevio.map((v) => v.h)) : null;
  const minPrevio = diaPrevio.length ? Math.min(...diaPrevio.map((v) => v.l)) : null;
  const aperturaDia = delDia[0]?.o ?? null;

  const atrs = atrSerie(velas);
  const atr = (atrs[n - 1] ?? 0) as number;
  const atrTipico = mediana(atrs.slice(Math.max(0, n - 200), n - 1).filter((x): x is number => x !== null));
  const ratioAtr = atrTipico > 0 ? atr / atrTipico : 1;
  const atrPct = precio > 0 ? (atr / precio) * 100 : 0;

  const rev: Revision[] = [];

  // 1. Movimiento
  rev.push(
    ratioAtr < 0.75 ? { id: "movimiento", titulo: "Movimiento", estado: "atencion", detalle: "Se mueve poco: los costos pesan más y cuesta que el precio llegue lejos.", valor: `${n2(ratioAtr, 1)}×` }
    : ratioAtr > 2 ? { id: "movimiento", titulo: "Movimiento", estado: "alerta", detalle: "Se mueve mucho más de lo normal: las invalidaciones se alcanzan con facilidad.", valor: `${n2(ratioAtr, 1)}×` }
    : { id: "movimiento", titulo: "Movimiento", estado: "ok", detalle: `Rango por vela de ${n2(atrPct, 2)} % del precio, dentro de lo habitual.`, valor: `${n2(ratioAtr, 1)}×` });

  // 2. Volumen
  const conVolumen = velas.slice(-72).some((v) => v.v > 0);
  if (!conVolumen) rev.push({ id: "volumen", titulo: "Volumen", estado: "no_evaluado", detalle: "Este mercado no entrega volumen (por ejemplo, divisas): no se puede medir.", valor: "—" });
  else {
    const reciente = velas.slice(-12).reduce((s, v) => s + v.v, 0) / 12;
    const base = velas.slice(-72, -12).reduce((s, v) => s + v.v, 0) / 60;
    const r = base > 0 ? reciente / base : 1;
    rev.push(r >= 1 ? { id: "volumen", titulo: "Volumen", estado: "ok", detalle: "La última hora tiene más volumen que el promedio reciente.", valor: `${n2(r, 1)}×` }
      : r >= 0.6 ? { id: "volumen", titulo: "Volumen", estado: "atencion", detalle: "Volumen algo bajo el promedio reciente.", valor: `${n2(r, 1)}×` }
      : { id: "volumen", titulo: "Volumen", estado: "alerta", detalle: "Muy poco volumen: los movimientos pueden ser poco confiables.", valor: `${n2(r, 1)}×` });
  }

  // 3. Dirección frente al VWAP
  const sumVol = delDia.reduce((s, v) => s + v.v, 0);
  const vwap = delDia.length >= 6
    ? sumVol > 0 ? delDia.reduce((s, v) => s + ((v.h + v.l + v.c) / 3) * v.v, 0) / sumVol : delDia.reduce((s, v) => s + (v.h + v.l + v.c) / 3, 0) / delDia.length
    : null;
  let lado: "alcista" | "bajista" | null = null;
  if (vwap === null) rev.push({ id: "direccion", titulo: "Dirección", estado: "no_evaluado", detalle: "Hay pocas velas del día para calcular el precio medio (VWAP).", valor: "—" });
  else {
    const ult = velas.slice(-24);
    let cruces = 0;
    for (let i = 1; i < ult.length; i++) if ((ult[i]!.c >= vwap) !== (ult[i - 1]!.c >= vwap)) cruces++;
    const sobre = precio >= vwap;
    if (cruces >= 4) rev.push({ id: "direccion", titulo: "Dirección", estado: "atencion", detalle: `El precio cruza el VWAP seguido (${cruces} veces en 2 h): mercado lateral, sin dirección clara.`, valor: "Lateral" });
    else { lado = sobre ? "alcista" : "bajista"; rev.push({ id: "direccion", titulo: "Dirección", estado: "ok", detalle: `El precio se mantiene ${sobre ? "sobre" : "bajo"} el VWAP (${prec(vwap)}): sesgo ${lado}.`, valor: sobre ? "Sobre VWAP" : "Bajo VWAP" }); }
  }

  // 4. Estructura
  const sw = swings(velas);
  const a2 = sw.altos.slice(-2), b2 = sw.bajos.slice(-2);
  let estructura: "alcista" | "bajista" | "mixta" | null = null;
  if (a2.length === 2 && b2.length === 2) estructura = a2[1]! > a2[0]! && b2[1]! > b2[0]! ? "alcista" : a2[1]! < a2[0]! && b2[1]! < b2[0]! ? "bajista" : "mixta";
  rev.push(
    estructura === null ? { id: "estructura", titulo: "Estructura", estado: "no_evaluado", detalle: "Aún no hay suficientes máximos y mínimos para medirla.", valor: "—" }
    : estructura === "mixta" ? { id: "estructura", titulo: "Estructura", estado: "atencion", detalle: "Los máximos y mínimos no avanzan juntos: sin tendencia ordenada.", valor: "Mixta" }
    : { id: "estructura", titulo: "Estructura", estado: lado && lado !== estructura ? "atencion" : "ok", detalle: lado && lado !== estructura ? `La estructura es ${estructura}, pero el precio está del lado contrario del VWAP.` : `Máximos y mínimos ${estructura === "alcista" ? "más altos" : "más bajos"} en las últimas velas.`, valor: estructura === "alcista" ? "↑" : "↓" });
  if (lado && estructura && estructura !== "mixta" && lado !== estructura) lado = null;

  // 5. Sesión
  const ses = sesionDe(u.t, mercado);
  rev.push({ id: "sesion", titulo: "Sesión", estado: !enVivo ? "alerta" : ses.calidad === "alta" ? "ok" : ses.calidad === "media" ? "atencion" : "alerta", detalle: !enVivo ? `Sin velas nuevas desde hace ${n2(edadMin, 0)} min: el mercado parece cerrado.` : ses.detalle, valor: !enVivo ? "Cerrado" : ses.nombre });

  // 6. Noticias: Neife no lee el calendario económico.
  rev.push({ id: "noticias", titulo: "Noticias", estado: "no_evaluado", detalle: "Neife no lee el calendario económico. Antes de operar, revisa si hay datos o anuncios en las próximas horas.", valor: "Revisar" });

  // 7. Costos
  const costo = COSTO_BASE(mercado);
  const costoVsAtr = atrPct > 0 ? (costo * 100) / atrPct : 1;
  rev.push(costoVsAtr < 0.15 ? { id: "costos", titulo: "Costos", estado: "ok", detalle: `Costo estimado ${n2(costo * 100, 2)} % ida y vuelta, pequeño frente al movimiento de una vela.`, valor: `${n2(costo * 100, 2)} %` }
    : costoVsAtr < 0.35 ? { id: "costos", titulo: "Costos", estado: "atencion", detalle: `Costo estimado ${n2(costo * 100, 2)} % ida y vuelta: se come una parte relevante del movimiento típico.`, valor: `${n2(costo * 100, 2)} %` }
    : { id: "costos", titulo: "Costos", estado: "alerta", detalle: `Costo estimado ${n2(costo * 100, 2)} % ida y vuelta: demasiado alto frente a lo que se mueve el precio.`, valor: `${n2(costo * 100, 2)} %` });

  // 8. Niveles cercanos
  const niv = [maxPrevio, minPrevio, aperturaDia, vwap].filter((x): x is number => x !== null);
  const cercanos = [
    { nombre: "máximo del día previo", p: maxPrevio }, { nombre: "mínimo del día previo", p: minPrevio }, { nombre: "apertura del día", p: aperturaDia },
  ].filter((x): x is { nombre: string; p: number } => x.p !== null).map((x) => ({ ...x, d: Math.abs(precio - x.p) / (atr || 1) })).sort((a, b) => a.d - b.d);
  const mas = cercanos[0];
  rev.push(!niv.length || !mas ? { id: "niveles", titulo: "Niveles cercanos", estado: "no_evaluado", detalle: "Hay pocos días de historial para marcar niveles.", valor: "—" }
    : mas.d < 0.6 ? { id: "niveles", titulo: "Niveles cercanos", estado: "atencion", detalle: `El precio está a ${n2(mas.d, 1)} ATR del ${mas.nombre} (${prec(mas.p)}): zona donde suele haber reacciones.`, valor: "Cerca" }
    : { id: "niveles", titulo: "Niveles cercanos", estado: "ok", detalle: `El nivel más cercano es el ${mas.nombre} (${prec(mas.p)}), a ${n2(mas.d, 1)} ATR.`, valor: "Despejado" });

  // Puntaje y condición
  const evaluadas = rev.filter((r) => r.estado !== "no_evaluado");
  const puntaje = evaluadas.reduce((s, r) => s + (r.estado === "ok" ? 1 : r.estado === "atencion" ? 0.5 : 0), 0);
  const maximo = evaluadas.length;
  const ratio = maximo ? puntaje / maximo : 0;
  const alertas = rev.filter((r) => r.estado === "alerta").length;
  let condicion: CondicionDia = !maximo ? "sin_datos" : !enVivo ? "cerrado" : ratio >= 0.72 && alertas === 0 ? "favorables" : ratio >= 0.45 ? "mixtas" : "dificiles";
  const TITULO: Record<CondicionDia, string> = { favorables: "Condiciones favorables", mixtas: "Condiciones mixtas", dificiles: "Condiciones difíciles", cerrado: "Mercado cerrado", sin_datos: "Sin datos suficientes" };
  const peor = rev.filter((r) => r.estado === "alerta" || r.estado === "atencion").slice(0, 2).map((r) => r.titulo.toLowerCase());
  const resumen = condicion === "favorables" ? "Hay movimiento, dirección y costos razonables. Aun así, cualquier operación puede salir mal: define cuánto estás dispuesto a perder antes."
    : condicion === "mixtas" ? `Algunas condiciones están bien y otras no${peor.length ? ` (${peor.join(" y ")})` : ""}. Los movimientos sin dirección clara suelen terminar en pérdidas por costos.`
    : condicion === "dificiles" ? `Hay varias señales de dificultad${peor.length ? ` (${peor.join(" y ")})` : ""}. En condiciones así, lo habitual es que los costos y las invalidaciones se lleven el resultado.`
    : condicion === "cerrado" ? "No llegan velas nuevas. Cuando el mercado abra, vuelve a analizar el estado actual." : "No hay suficientes velas para evaluar.";
  const riesgo: LecturaDia["riesgo"] = alertas >= 2 || ratioAtr > 2 ? "alto" : alertas === 1 || rev.filter((r) => r.estado === "atencion").length >= 3 ? "medio" : "bajo";

  // Escenario de ejemplo (solo si hay sesgo claro y mercado en marcha)
  let escenario: Escenario | null = null;
  if (lado && enVivo && atr > 0) {
    const alc = lado === "alcista";
    const sw1 = alc ? sw.bajos[sw.bajos.length - 1] : sw.altos[sw.altos.length - 1];
    let dist = sw1 !== undefined ? Math.abs(precio - sw1) : atr;
    dist = Math.min(Math.max(dist, 0.8 * atr), 2 * atr);
    const invalida = alc ? precio - dist : precio + dist;
    const objetivo = alc ? precio + 2 * dist : precio - 2 * dist;
    const costoR = (costo * precio) / dist;
    escenario = {
      lado, entrada: precio, invalida, objetivo, riesgoPct: (dist / precio) * 100, riesgoAtr: dist / atr, costoPctDelRiesgo: costoR * 100,
      nota: `Es un ejemplo para medir cuánto se arriesga, no una señal. Con objetivo en 2 R y ${n2(costoR * 100, 0)} % del riesgo en costos, el resultado neto de acertar sería cerca de ${n2((2 - costoR) / (1 + costoR), 1)} R.`,
    };
  }

  const ultimas = velas.slice(-6).map((v) => ({ t: v.t, c: v.c, dir: (v.c > v.o ? "sube" : v.c < v.o ? "baja" : "igual") as "sube" | "baja" | "igual" }));
  return {
    condicion, titulo: TITULO[condicion], resumen, puntaje, maximo, riesgo, revisiones: rev, escenario,
    niveles: { vwap, aperturaDia, maxPrevio, minPrevio, maxDia, minDia },
    sesion: { nombre: ses.nombre, detalle: ses.detalle }, vivo: { enVivo, edadMin }, ultimas, atr, atrPct, precio,
  };
}
