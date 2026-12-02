import type { LecturaCorto, LecturaLargo } from "../../bolsa/lectura";
import { MUESTRA_MINIMA } from "../../bolsa/lectura";
import type { Calidad, Horizonte, Mercado } from "../../bolsa/tipos";
import { correrMesa, hallazgo, pct } from "../motor";
import type { Hallazgo, InformeAnalista, Mesa, MiradaRiesgo, Veredicto } from "../tipos";

/**
 * Mesa de mercado: mira acciones, ETF, cripto y divisas desde varios roles y dice qué muestran los DATOS de precio.
 * Eje de la mesa: «señal favorable» (la evidencia sostiene una lectura alcista) frente a «señal de cautela».
 * Nunca dice qué hacer: describe, mide con el historial y explica qué cambiaría la lectura.
 */
export type ContextoBolsa = {
  activo: string; mercado: Mercado; fuente: string; horizonte: Horizonte;
  corto?: LecturaCorto; largo?: LecturaLargo;
  calidad: Calidad; edadHoras: number; tfMs: number; datosDemo?: boolean;
};

export const AVISO_BOLSA =
  "Lectura educativa generada por reglas sobre velas pasadas, sin inteligencia artificial de pago. No es una recomendación de inversión ni una predicción: el pasado no garantiza resultados y Neife no administra ni recomienda inversiones.";

const VOL: Record<Mercado, [number, number]> = { cripto: [70, 120], accion: [30, 50], etf: [20, 35], divisa: [10, 20], materia: [35, 60], indice: [20, 35] };
const fecha = (t: number) => new Date(t).toISOString().slice(0, 10);
const num = (x: number, d = 2) => x.toLocaleString("es-CL", { maximumFractionDigits: d });
const nombreSesgo = (s: string) => (s === "bull" ? "alcista" : s === "bear" ? "bajista" : "lateral");

function analistaDatos(c: ContextoBolsa, anios?: number): InformeAnalista {
  const hs: Hallazgo[] = [];
  const limites: string[] = [];
  const q = c.calidad;
  if (q.huecos > 0) limites.push(`Faltan ${q.velasFaltantes} velas en ${q.huecos} tramos del historial (los huecos no se rellenan).`);
  if (q.invalidas > 0) limites.push(`Se descartaron ${q.invalidas} velas con datos inválidos.`);
  const umbral = c.mercado === "cripto" ? (3 * c.tfMs) / 36e5 : Math.max((3 * c.tfMs) / 36e5, 96);
  if (c.edadHoras > umbral) limites.push(`El último dato tiene ${Math.round(c.edadHoras)} horas: puede no ser actual (mercado cerrado o proveedor atrasado).`);
  if (anios !== undefined && anios < 3) limites.push(`Solo hay ${num(anios, 1)} años de historia: se vieron pocos ciclos de mercado.`);
  if (c.datosDemo) limites.push("Son datos de demostración.");
  hs.push(hallazgo({ id: "datos-fuente", tema: "datos", lado: "neutral", peso: 1, texto: `Datos de ${c.fuente}, velas cerradas; edad del último dato ${num(c.edadHoras, 1)} h.`, evidencia: [{ clave: "edad_horas", valor: Math.round(c.edadHoras * 10) / 10 }, { clave: "huecos", valor: q.huecos }] }));
  return { agente: "Analista de datos", rol: "Revisa de dónde vienen las velas y si están completas", resumen: limites.length ? "Hay reservas sobre los datos." : "Datos completos y recientes.", hallazgos: hs, limites };
}

// ---------- Corto plazo ----------

function informesCorto(c: ContextoBolsa, l: LecturaCorto): InformeAnalista[] {
  const out: InformeAnalista[] = [];

  // Estructura
  const hs: Hallazgo[] = [];
  const lim: string[] = [];
  const { sesgoSuperior: a, sesgoMedio: m, sesgoLocal: lo } = l;
  const todos = [a, m, lo];
  if (todos.every((x) => x === "bull")) hs.push(hallazgo({ id: "est-alineada-alcista", tema: "estructura", lado: "favor", peso: 3, texto: "Los tres marcos de tiempo muestran máximos y mínimos crecientes (estructura alcista).", evidencia: [{ clave: "sesgo_superior", valor: nombreSesgo(a) }, { clave: "sesgo_local", valor: nombreSesgo(lo) }] }));
  else if (todos.every((x) => x === "bear")) hs.push(hallazgo({ id: "est-alineada-bajista", tema: "estructura", lado: "contra", peso: 3, texto: "Los tres marcos de tiempo muestran máximos y mínimos decrecientes (estructura bajista).", evidencia: [{ clave: "sesgo_superior", valor: nombreSesgo(a) }, { clave: "sesgo_local", valor: nombreSesgo(lo) }] }));
  else {
    hs.push(hallazgo({ id: "est-mixta", tema: "estructura", lado: "neutral", peso: 2, texto: `Los marcos no coinciden: el superior es ${nombreSesgo(a)}, el medio ${nombreSesgo(m)} y el local ${nombreSesgo(lo)}.`, evidencia: [{ clave: "sesgo_superior", valor: nombreSesgo(a) }, { clave: "sesgo_medio", valor: nombreSesgo(m) }, { clave: "sesgo_local", valor: nombreSesgo(lo) }] }));
    lim.push("Los marcos de tiempo no coinciden.");
  }
  const ev = l.eventos[l.eventos.length - 1];
  if (ev && ev.hace <= 12)
    hs.push(hallazgo({ id: "est-evento", tema: "ruptura", lado: ev.direccion === "alcista" ? "favor" : "contra", peso: 2, texto: `Hace ${ev.hace} velas el precio rompió ${ev.direccion === "alcista" ? "hacia arriba" : "hacia abajo"} el nivel ${num(ev.nivel, 4)} (${ev.tipo}).`, evidencia: [{ clave: "nivel", valor: ev.nivel }, { clave: "velas_atras", valor: ev.hace }] }));
  out.push({ agente: "Analista de estructura", rol: "Mide si máximos y mínimos suben o bajan en tres marcos de tiempo", resumen: `Superior ${nombreSesgo(a)}, medio ${nombreSesgo(m)}, local ${nombreSesgo(lo)}.`, hallazgos: hs, limites: lim });

  // Liquidez y zonas
  const hz: Hallazgo[] = [];
  const b = l.barridos[l.barridos.length - 1];
  if (b && b.hace <= 10)
    hz.push(hallazgo({ id: "liq-barrido", tema: "barrido", lado: b.direccion === "alcista" ? "favor" : "contra", peso: 1, texto: `Hace ${b.hace} velas el precio perforó un nivel (${b.origen}, ${num(b.nivel, 4)}) y volvió a cerrar del otro lado${b.direccion === "alcista" ? ", rechazando la caída" : ", rechazando la subida"}.`, evidencia: [{ clave: "nivel", valor: b.nivel }, { clave: "velas_atras", valor: b.hace }] }));
  const z = l.zonas[0];
  if (z)
    hz.push(hallazgo({ id: "liq-zona", tema: "zonas", lado: z.direccion === "alcista" && (z.arriba + z.abajo) / 2 < l.ultima.c ? "favor" : z.direccion === "bajista" && (z.arriba + z.abajo) / 2 > l.ultima.c ? "contra" : "neutral", peso: 1, texto: `Hay una zona ${z.direccion} (${z.tipo}) vigente entre ${num(z.abajo, 4)} y ${num(z.arriba, 4)}, a ${num(z.distanciaAtr, 1)} ATR del precio.`, evidencia: [{ clave: "abajo", valor: z.abajo }, { clave: "arriba", valor: z.arriba }] }));
  out.push({ agente: "Analista de liquidez y zonas", rol: "Busca barridos de máximos/mínimos y huecos de precio sin cubrir", resumen: hz.length ? `${hz.length} señal(es) cerca del precio.` : "Nada relevante cerca del precio.", hallazgos: hz, limites: [] });

  // Escenario
  const e = l.escenario;
  const he: Hallazgo[] = [];
  if (e.estado === "confirmado" && e.direccion)
    he.push(hallazgo({ id: "esc-confirmado", tema: "escenario", lado: e.direccion === "alcista" ? "favor" : "contra", peso: 3, texto: `Se cumplen todas las condiciones obligatorias de un escenario ${e.direccion} (disparador: ${e.disparador}). Si el precio perdiera ${num(e.invalidacion ?? 0, 4)}, el escenario quedaría invalidado.`, evidencia: [{ clave: "zona_de_interes", valor: e.zonaInteres ?? 0 }, { clave: "invalidacion", valor: e.invalidacion ?? 0 }, { clave: "referencias", valor: e.referencias.length }] }));
  else if (e.estado === "en_formacion") {
    const falta = e.condiciones.filter((x) => x.obligatoria && !x.cumplida).map((x) => x.nombre);
    he.push(hallazgo({ id: "esc-formacion", tema: "escenario", lado: "neutral", peso: 1, texto: `Hay un escenario ${e.direccion} en formación (${e.disparador}), pero aún falta: ${falta.join(", ") || "confirmación"}.`, evidencia: [{ clave: "condiciones_faltantes", valor: falta.length }] }));
  } else he.push(hallazgo({ id: "esc-ninguno", tema: "escenario", lado: "neutral", peso: 1, texto: "Hoy ningún escenario cumple todas las condiciones: lo habitual es que no haya escenario claro.", evidencia: [{ clave: "escenarios", valor: 0 }] }));
  out.push({ agente: "Analista del escenario", rol: "Revisa si se cumplen, vela cerrada por vela cerrada, todas las condiciones de un escenario", resumen: e.estado === "confirmado" ? `Escenario ${e.direccion} confirmado.` : e.estado === "en_formacion" ? "Escenario en formación." : "Sin escenario.", hallazgos: he, limites: [] });

  // Respaldo
  const r = l.respaldo;
  const hr: Hallazgo[] = [];
  const lr: string[] = [];
  if (r.casos === 0) lr.push("Con este historial las reglas no produjeron ningún caso para comparar.");
  else {
    const peso = r.muestraSuficiente ? 3 : 1;
    hr.push(hallazgo({ id: "resp-expectativa", tema: "respaldo", lado: r.expectativaR > 0 ? "favor" : "contra", peso, texto: `Con las mismas reglas, en este historial hubo ${r.casos} casos; ${num(r.tasaGanados, 1)} % terminaron con ganancia neta y el resultado medio fue ${num(r.expectativaR)} R por caso, ya con comisiones y deslizamiento.`, evidencia: [{ clave: "casos", valor: r.casos }, { clave: "expectativa_R", valor: r.expectativaR }, { clave: "tasa_ganados_pct", valor: r.tasaGanados }] }));
    if (!r.muestraSuficiente) lr.push(`Muestra pequeña: ${r.casos} casos (se piden al menos ${MUESTRA_MINIMA} para no confundirse con el azar).`);
    if (r.fuera && r.fuera.casos >= 5)
      hr.push(hallazgo({ id: "resp-fuera", tema: "consistencia", lado: Math.sign(r.fuera.expectativaR) === Math.sign(r.expectativaR) && r.fuera.expectativaR > 0 ? "favor" : "contra", peso: 2, texto: `En el último 30 % del historial (datos que no sirvieron para ajustar nada) hubo ${r.fuera.casos} casos con ${num(r.fuera.expectativaR)} R de resultado medio.`, evidencia: [{ clave: "casos_fuera", valor: r.fuera.casos }, { clave: "expectativa_R_fuera", valor: r.fuera.expectativaR }] }));
    else lr.push("El último tramo del historial tuvo muy pocos casos para comprobar si el resultado se repite.");
    hr.push(hallazgo({ id: "resp-caida", tema: "riesgo", lado: r.caidaMaxPct > 25 ? "contra" : "neutral", peso: 1, texto: `La peor racha de pérdidas de esas reglas en el historial fue de ${num(r.caidaMaxPct, 1)} % del capital.`, evidencia: [{ clave: "caida_max_pct", valor: r.caidaMaxPct }] }));
  }
  out.push({ agente: "Analista de respaldo histórico", rol: "Repite las mismas reglas en el pasado para ver qué habría pasado", resumen: r.casos ? `${r.casos} casos, ${num(r.expectativaR)} R por caso.` : "Sin casos.", hallazgos: hr, limites: lr });

  // Volatilidad + datos
  const hv: Hallazgo[] = [];
  if (l.atrRelativo >= 1.5) hv.push(hallazgo({ id: "vol-alta", tema: "volatilidad", lado: "contra", peso: 1, texto: `El rango medio de las velas (ATR) está ${num(l.atrRelativo, 1)} veces sobre su valor habitual: los movimientos son más amplios que lo normal para este activo.`, evidencia: [{ clave: "atr_relativo", valor: Math.round(l.atrRelativo * 100) / 100 }, { clave: "atr_pct", valor: Math.round(l.atrPct * 100) / 100 }] }));
  else hv.push(hallazgo({ id: "vol-normal", tema: "volatilidad", lado: "neutral", peso: 1, texto: `Cada vela se mueve en promedio ${num(l.atrPct, 2)} % (ATR), ${num(l.atrRelativo, 1)} veces su valor habitual.`, evidencia: [{ clave: "atr_pct", valor: Math.round(l.atrPct * 100) / 100 }] }));
  const datos = analistaDatos(c);
  datos.hallazgos.push(...hv);
  out.push(datos);
  return out;
}

// ---------- Largo plazo ----------

function informesLargo(c: ContextoBolsa, l: LecturaLargo): InformeAnalista[] {
  const out: InformeAnalista[] = [];

  const ht: Hallazgo[] = [];
  const lt: string[] = [];
  if (l.sma200 === null) lt.push("Hay menos de 200 días de historia: no se puede calcular la media de 200 días.");
  else {
    const sobre = (l.vsSma200Pct ?? 0) > 0;
    ht.push(hallazgo({ id: "tend-sma200", tema: "tendencia", lado: sobre ? "favor" : "contra", peso: 3, texto: `El precio está ${num(Math.abs(l.vsSma200Pct ?? 0), 1)} % ${sobre ? "sobre" : "bajo"} su media de 200 días (${num(l.sma200)}).`, evidencia: [{ clave: "sma200", valor: l.sma200 }, { clave: "vs_sma200_pct", valor: l.vsSma200Pct ?? 0 }] }));
    if (l.sma50Sobre200 !== null)
      ht.push(hallazgo({ id: "tend-cruce", tema: "medias", lado: l.sma50Sobre200 ? "favor" : "contra", peso: 1, texto: `La media de 50 días está ${l.sma50Sobre200 ? "sobre" : "bajo"} la de 200${l.cruce ? ` (cruce ${l.cruce.tipo} hace ${l.cruce.hace} días)` : ""}.`, evidencia: [{ clave: "sma50", valor: l.sma50 ?? 0 }, { clave: "sma200", valor: l.sma200 }] }));
  }
  if (l.semanal)
    ht.push(hallazgo({ id: "tend-semanal", tema: "estructura", lado: l.semanal.sesgo === "bull" ? "favor" : l.semanal.sesgo === "bear" ? "contra" : "neutral", peso: 2, texto: `En velas semanales la estructura es ${nombreSesgo(l.semanal.sesgo)}${l.semanal.ultimoEvento ? ` (última ruptura ${l.semanal.ultimoEvento.direccion} en ${num(l.semanal.ultimoEvento.nivel, 4)})` : ""}.`, evidencia: [{ clave: "sesgo_semanal", valor: nombreSesgo(l.semanal.sesgo) }] }));
  out.push({ agente: "Analista de tendencia", rol: "Mira medias móviles y estructura semanal", resumen: l.vsSma200Pct === null ? "Sin media de 200 días." : `${num(l.vsSma200Pct, 1)} % respecto a la media de 200 días.`, hallazgos: ht, limites: lt });

  const hh: Hallazgo[] = [];
  const lh: string[] = [];
  if (l.ret.m12 !== null) hh.push(hallazgo({ id: "hist-12m", tema: "retorno", lado: l.ret.m12 > 0 ? "favor" : "contra", peso: 2, texto: `En los últimos 12 meses el precio varió ${num(l.ret.m12, 1)} % (sin contar dividendos).`, evidencia: [{ clave: "retorno_12m_pct", valor: l.ret.m12 }] }));
  if (l.ventanas12m) {
    const v = l.ventanas12m;
    hh.push(hallazgo({ id: "hist-ventanas", tema: "historia", lado: v.positivasFrac >= 0.65 ? "favor" : v.positivasFrac <= 0.5 ? "contra" : "neutral", peso: 1, texto: `En el historial cargado, ${pct(v.positivasFrac)} de las ventanas de 12 meses terminaron con ganancia de precio; la peor fue ${num(v.peorPct, 1)} % y la mejor ${num(v.mejorPct, 1)} %. Las ventanas se solapan, así que no son casos independientes.`, evidencia: [{ clave: "ventanas", valor: v.n }, { clave: "peor_pct", valor: v.peorPct }, { clave: "mejor_pct", valor: v.mejorPct }] }));
  } else lh.push("No hay suficiente historia para medir ventanas de 12 meses.");
  out.push({ agente: "Analista de historia", rol: "Cuenta qué pasó en ventanas de 12 meses del pasado", resumen: l.ret.m12 === null ? "Sin retorno a 12 meses." : `${num(l.ret.m12, 1)} % en 12 meses.`, hallazgos: hh, limites: lh });

  const [vMed, vAlta] = VOL[c.mercado];
  const hr: Hallazgo[] = [];
  const nombreMercado = c.mercado === "cripto" ? "una cripto" : c.mercado === "etf" ? "un ETF" : c.mercado === "divisa" ? "un par de divisas" : "una acción";
  if (l.volAnualPct !== null) hr.push(hallazgo({ id: "riesgo-vol", tema: "volatilidad", lado: l.volAnualPct >= vAlta ? "contra" : l.volAnualPct <= vMed ? "favor" : "neutral", peso: 2, texto: `La volatilidad anualizada fue ${num(l.volAnualPct, 1)} %: ${l.volAnualPct >= vAlta ? "muy alta" : l.volAnualPct <= vMed ? "moderada" : "alta"} para ${nombreMercado}.`, evidencia: [{ clave: "vol_anual_pct", valor: l.volAnualPct }] }));
  hr.push(hallazgo({ id: "riesgo-caida-max", tema: "caidas", lado: l.caidaMaxPct >= 50 ? "contra" : "neutral", peso: l.caidaMaxPct >= 50 ? 2 : 1, texto: `La mayor caída de pico a valle en el historial fue de ${num(l.caidaMaxPct, 1)} %.`, evidencia: [{ clave: "caida_max_pct", valor: l.caidaMaxPct }] }));
  hr.push(hallazgo({ id: "riesgo-caida-actual", tema: "caidas", lado: l.caidaActualPct >= 20 ? "contra" : l.caidaActualPct <= 5 ? "favor" : "neutral", peso: 1, texto: `Hoy el precio está ${num(l.caidaActualPct, 1)} % bajo su máximo del período cargado.`, evidencia: [{ clave: "caida_actual_pct", valor: l.caidaActualPct }] }));
  out.push({ agente: "Analista de riesgo", rol: "Mide cuánto se movió y cuánto cayó", resumen: `Caída máxima ${num(l.caidaMaxPct, 1)} %.`, hallazgos: hr, limites: [] });

  const hd: Hallazgo[] = [];
  const ld: string[] = [];
  if (l.dividendo) hd.push(hallazgo({ id: "div-rend", tema: "dividendo", lado: "favor", peso: 1, texto: `El dividendo anual que ingresaste (${num(l.dividendo.porAccion)} por unidad) equivale a ${num(l.dividendo.rendimientoPct, 2)} % del precio actual. Es un dato tuyo, no verificado por Neife, y los dividendos pueden cambiar o suspenderse.`, evidencia: [{ clave: "dividendo_anual", valor: l.dividendo.porAccion }, { clave: "rendimiento_pct", valor: l.dividendo.rendimientoPct }] }));
  else if (c.mercado === "accion" || c.mercado === "etf") ld.push("No se incluyó dividendo: ninguna fuente gratuita integrada lo entrega (puedes ingresarlo tú).");
  out.push({ agente: "Analista de dividendos", rol: "Calcula el rendimiento por dividendo con el dato que tú ingresas", resumen: l.dividendo ? `${num(l.dividendo.rendimientoPct, 2)} % anual.` : "Sin dato de dividendo.", hallazgos: hd, limites: ld });

  out.push(analistaDatos(c, l.anios));
  return out;
}

// ---------- Miradas de riesgo ----------

const ver = (ok: number, medio: number, valor: number): Veredicto => (valor >= ok ? "pasa" : valor >= medio ? "con_ajustes" : "no_pasa");

function miradas(c: ContextoBolsa, informes: InformeAnalista[], neto: number): MiradaRiesgo[] {
  const limites = informes.reduce((t, i) => t + i.limites.length, 0);
  const l = c.corto, g = c.largo;
  const out: MiradaRiesgo[] = [];

  // Prudente: exige respaldo, pocas reservas y un balance claro.
  let respaldoOk = true;
  if (l) respaldoOk = l.respaldo.muestraSuficiente && l.respaldo.expectativaR > 0;
  if (g) respaldoOk = g.anios >= 5;
  const vP: Veredicto = neto >= 0.4 && limites <= 1 && respaldoOk ? "pasa" : neto >= 0.2 && respaldoOk ? "con_ajustes" : "no_pasa";
  out.push({
    agente: "Mirada prudente", lente: "¿La lectura favorable tiene respaldo suficiente?", umbral: "Balance claro, a lo más una reserva y respaldo histórico suficiente", veredicto: vP,
    razon: vP === "pasa" ? "La evidencia favorable pesa claramente y el respaldo histórico alcanza." : !respaldoOk ? (l ? `El respaldo histórico es insuficiente (${l.respaldo.casos} casos o resultado no positivo).` : "Hay menos de 5 años de historia.") : neto < 0.2 ? "Los datos no se inclinan con claridad hacia una lectura favorable." : "Hay demasiadas reservas sobre los datos.",
    ajuste: vP === "con_ajustes" ? "Contrasta con otra fuente de precios y con un período más largo antes de sacar conclusiones." : undefined,
  });

  // Tendencia
  let tOk = 0, tTot = 2;
  if (l) { tOk = Number(l.sesgoSuperior === "bull") + Number(l.sesgoLocal === "bull"); }
  if (g) { tOk = Number((g.vsSma200Pct ?? -1) > 0) + Number(g.semanal?.sesgo === "bull"); }
  out.push({
    agente: "Mirada de tendencia", lente: "¿La tendencia apunta en la misma dirección en los marcos que se miran?", umbral: "Marcos alineados al alza", veredicto: tOk === tTot ? "pasa" : tOk === 1 ? "con_ajustes" : "no_pasa",
    razon: tOk === tTot ? "Los marcos miran al alza." : tOk === 1 ? "Solo uno de los dos marcos mira al alza." : "Ningún marco mira al alza.",
    ajuste: tOk === 1 ? "Espera a ver si el marco rezagado se alinea; mientras tanto la lectura es parcial." : undefined,
  });

  // Volatilidad
  let vV: Veredicto, razonV: string;
  if (l) {
    const e = l.escenario;
    const dist = e.estado === "confirmado" && e.zonaInteres && e.invalidacion ? Math.abs(e.zonaInteres - e.invalidacion) / l.atr : null;
    vV = l.atrRelativo < 1.5 && (dist === null || dist <= 3) ? "pasa" : l.atrRelativo < 2.5 ? "con_ajustes" : "no_pasa";
    razonV = `El rango de las velas es ${num(l.atrRelativo, 1)}× lo habitual${dist !== null ? ` y el nivel de invalidación queda a ${num(dist, 1)} ATR` : ""}.`;
  } else {
    const [m, a] = VOL[c.mercado];
    const v = g!.volAnualPct ?? Infinity;
    vV = v <= m && g!.caidaActualPct <= 15 ? "pasa" : v <= a ? "con_ajustes" : "no_pasa";
    razonV = `Volatilidad anual ${Number.isFinite(v) ? num(v, 1) + " %" : "sin dato"} y ${num(g!.caidaActualPct, 1)} % bajo su máximo.`;
  }
  out.push({ agente: "Mirada de volatilidad", lente: "¿Los movimientos son tolerables frente a lo habitual del activo?", umbral: c.mercado === "cripto" ? "Umbrales propios de cripto" : c.mercado === "divisa" ? "Referencias orientativas para pares de divisas" : "Umbrales propios de renta variable", veredicto: vV, razon: razonV, ajuste: vV === "con_ajustes" ? "Los movimientos grandes son frecuentes: las lecturas pueden cambiar rápido." : undefined });
  return out;
}

// ---------- Mesa ----------

export function mesaBolsa(c: ContextoBolsa): Mesa {
  const informes = c.corto ? informesCorto(c, c.corto) : informesLargo(c, c.largo!);
  const etiqueta = c.horizonte === "intradia" ? "día a día (velas de 15 min)" : c.horizonte === "swing" ? "días a semanas (velas diarias)" : "largo plazo (años)";
  const mesa = correrMesa({
    contexto: `${c.activo} · ${etiqueta} · fuente: ${c.fuente}`,
    informes,
    miradas: (b) => miradas(c, informes, b.neto),
    sintetizar: ({ balance, riesgo }) => {
      const l = c.corto, g = c.largo;
      const titulo = balance.inclinacion === "favor" ? "Los datos se inclinan hacia una lectura favorable" : balance.inclinacion === "contra" ? "Los datos piden cautela" : "Lectura mixta de los datos";
      const pasan = riesgo.filter((m) => m.veredicto === "pasa").length;
      const lectura = `${balance.favor > balance.contra ? "Pesan más las señales favorables" : balance.favor < balance.contra ? "Pesan más las señales de cautela" : "Las señales favorables y de cautela pesan igual"} (${balance.favor} frente a ${balance.contra}), y ${pasan} de 3 miradas de riesgo sostienen una lectura favorable. Es una descripción de lo que muestran las velas hasta ${fecha(l ? l.ultima.t : g!.hasta)}, no una predicción.`;
      const siguientes: string[] = [];
      const cambiaria: string[] = [];
      if (l) {
        const e = l.escenario;
        if (e.estado === "confirmado" && e.invalidacion) siguientes.push(`El escenario ${e.direccion} se invalida si el precio llega a ${num(e.invalidacion, 4)}; los niveles de referencia superiores o inferiores son: ${e.referencias.map((x) => num(x.precio, 4)).join(", ") || "ninguno"}.`);
        siguientes.push(`Las lecturas se actualizan solo cuando cierra una vela nueva; vuelve a mirar al cierre de la próxima.`);
        const px = l.ultima.c;
        if (l.maxSwing !== null && l.maxSwing > px) cambiaria.push(`Un cierre sobre ${num(l.maxSwing, 4)} (último máximo relevante, ${num((l.maxSwing / px - 1) * 100, 1)} % sobre el precio) reforzaría la lectura alcista local.`);
        if (l.minSwing !== null && l.minSwing < px) cambiaria.push(`Un cierre bajo ${num(l.minSwing, 4)} (último mínimo relevante, ${num((1 - l.minSwing / px) * 100, 1)} % bajo el precio) pasaría la lectura local a bajista.`);
      }
      if (g) {
        if (g.sma200 !== null) cambiaria.push(`Un cierre bajo la media de 200 días (${num(g.sma200)}, a ${num(Math.abs(g.vsSma200Pct ?? 0), 1)} % ${(g.vsSma200Pct ?? 0) > 0 ? "por debajo" : "por encima"} del precio) cambiaría la lectura de tendencia.`);
        cambiaria.push(`Superar el máximo de 52 semanas (${num(g.max52)}) o caer bajo su mínimo (${num(g.min52)}) cambiaría la lectura de rango anual.`);
        siguientes.push("Para largo plazo importan más los años que los días: compara con el índice general y con un horizonte propio antes de sacar conclusiones.");
        if (c.mercado !== "cripto") siguientes.push("Revisa dividendos, comisiones, tipo de cambio e impuestos del instrumento en la fuente oficial del emisor.");
      }
      siguientes.push("Compara los precios con otra fuente: este análisis solo usa velas de un proveedor gratuito.");
      return {
        titulo, lectura, siguientes, cambiaria,
        enlaces: [
          { texto: "Medir una meta con datos históricos", href: "/inversion/simulador" },
          ...(c.mercado !== "cripto" ? [{ texto: "Tratados e impuestos al invertir afuera", href: "/inversion/tratados?op=invertir_afuera" }] : []),
        ],
      };
    },
    aviso: AVISO_BOLSA,
  });
  // Con datos de demostración la lectura nunca puede ser clara: no refleja ningún mercado real.
  if (c.datosDemo) {
    mesa.sintesis.claridad = "baja";
    mesa.sintesis.claridadMotivo = "Los datos son de demostración: esta lectura solo muestra cómo funciona la mesa.";
  }
  return mesa;
}
