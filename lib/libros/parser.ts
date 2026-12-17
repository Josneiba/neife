/**
 * Intérprete de respuestas escritas con libertad («ayer», «650 mil», «sí, pero no firmé»).
 * No es inteligencia artificial: son reglas simples y predecibles, y corre en el dispositivo de la persona.
 */
import type { Interpretacion, Opcion, Pregunta, Respuestas, Valor } from "./tipos";
import { esFechaReal, fechaLegible, diasEntre, pesosCL, sumarDias, sumarMeses } from "./fechas";

export function normalizar(t: string): string {
  return t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[¿?¡!"“”«»()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const UNIDADES: Record<string, number> = {
  cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
  once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19,
  veinte: 20, veintiun: 21, veintiuno: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26,
  veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70,
  ochenta: 80, noventa: 90, cien: 100, ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500,
  seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900,
};

/** «seiscientos cincuenta mil» → 650000. Devuelve null si no son solo palabras de número. */
export function palabrasANumero(texto: string): number | null {
  const toks = normalizar(texto).split(" ").filter((t) => t && t !== "y");
  if (!toks.length) return null;
  let total = 0;
  let actual = 0;
  let visto = false;
  let escala = 0;
  for (const t of toks) {
    if (t === "medio" && escala) { total += escala / 2; escala = 0; visto = true; continue; }
    if (t === "mil") escala = 1000;
    else if (t === "millon" || t === "millones") escala = 1_000_000;
    else escala = 0;
    if (t === "mil") { total += (actual || 1) * 1000; actual = 0; visto = true; }
    else if (t === "millon" || t === "millones") { total += (actual || 1) * 1_000_000; actual = 0; visto = true; }
    else if (t in UNIDADES) { actual += UNIDADES[t]; visto = true; }
    else return null;
  }
  return visto ? total + actual : null;
}

const NO_SE = /\b(no se|nose|ni idea|no recuerdo|no estoy segur[oa]|quizas|tal vez|no tengo idea|no lo se|no sabria|desconozco)\b/;
const OMITIR = /^(no se|nose|ni idea|prefiero no|paso|saltar|omitir|no quiero|no sabria)\b/;

export function esNoSe(t: string): boolean {
  return NO_SE.test(normalizar(t));
}

/* ---------- Sí / No ---------- */
export function interpretarSiNo(t: string): Interpretacion {
  const n = normalizar(t);
  if (!n) return { ok: false, ayuda: "Escribe sí, no o no sé." };
  if (NO_SE.test(n)) return { ok: true, valor: null, eco: "No sé" };
  if (/^(si|sip|sii|sipo|claro|correcto|asi es|afirmativo|por supuesto|obvio|ok|yes|exacto|efectivamente)\b/.test(n)) return { ok: true, valor: true, eco: "Sí" };
  if (/^(no|nop|nope|nunca|jamas|negativo|para nada|tampoco|ninguno|ninguna|nada)\b/.test(n)) return { ok: true, valor: false, eco: "No" };
  const yes = /\b(si|claro|correcto|exacto)\b/.test(n);
  const no = /\b(no|nunca|jamas|tampoco|sin)\b/.test(n);
  if (yes && !no) return { ok: true, valor: true, eco: "Sí" };
  if (no && !yes) return { ok: true, valor: false, eco: "No" };
  return { ok: false, ayuda: "No logré entender si es sí o no. Toca una opción o escribe «sí», «no» o «no sé»." };
}

/** Una clave que empieza con «=» exige que el texto sea exactamente eso; las cortas buscan palabra completa. */
function coincide(n: string, clave: string): boolean {
  if (clave.startsWith("=")) return n === normalizar(clave.slice(1));
  const c = normalizar(clave);
  if (c.length <= 3) return new RegExp(`(^|\\s)${c}(\\s|$)`).test(n);
  return n.includes(c);
}

/* ---------- Opción única ---------- */
export function interpretarOpcion(opciones: Opcion[], t: string): Interpretacion {
  const n = normalizar(t);
  if (!n) return { ok: false, ayuda: "Escribe tu respuesta o toca una opción." };
  if (/^\d{1,2}$/.test(n)) {
    const i = Number(n) - 1;
    if (opciones[i]) return { ok: true, valor: opciones[i].id, eco: opciones[i].texto };
  }
  const exacta = opciones.find((o) => normalizar(o.texto) === n || o.id === n);
  if (exacta) return { ok: true, valor: exacta.id, eco: exacta.texto };
  const puntaje = opciones.map((o) => ({ o, p: o.claves.reduce((s, c) => s + (coincide(n, c) ? 1 : 0), 0) }));
  const max = Math.max(...puntaje.map((x) => x.p));
  if (max > 0) {
    const mejores = puntaje.filter((x) => x.p === max);
    if (mejores.length === 1) return { ok: true, valor: mejores[0].o.id, eco: mejores[0].o.texto };
    return { ok: false, ayuda: `Puede ser «${mejores[0].o.texto}» o «${mejores[1].o.texto}». Toca la opción que corresponde.` };
  }
  return { ok: false, ayuda: "No logré ubicar eso en las opciones. Toca una de ellas o cuéntalo con otras palabras." };
}

/* ---------- Varias opciones ---------- */
export function interpretarMulti(opciones: Opcion[], t: string): Interpretacion {
  const n = normalizar(t);
  if (!n) return { ok: false, ayuda: "Marca lo que tengas o escribe «ninguno»." };
  const ninguno = opciones.find((o) => o.id === "ninguno");
  if (/^(ninguno|ninguna|nada|no tengo|no tengo nada|nada de eso)\b/.test(n)) return { ok: true, valor: [], eco: "Ninguno por ahora" };
  const ids = new Set<string>();
  const nums = n.match(/\b\d{1,2}\b/g);
  if (nums && /^[\d\s,y]+$/.test(n)) nums.forEach((x) => { const o = opciones[Number(x) - 1]; if (o) ids.add(o.id); });
  for (const o of opciones) if (o.id !== "ninguno" && o.claves.some((c) => coincide(n, c))) ids.add(o.id);
  if (!ids.size) {
    if (ninguno && ninguno.claves.some((c) => coincide(n, c))) return { ok: true, valor: [], eco: "Ninguno por ahora" };
    return { ok: false, ayuda: "No reconocí esos respaldos. Toca los que tengas o escribe «ninguno»." };
  }
  const lista = opciones.filter((o) => ids.has(o.id));
  return { ok: true, valor: lista.map((o) => o.id), eco: lista.map((o) => o.texto).join(", ") };
}

/* ---------- Números ---------- */
export function interpretarNumero(t: string, max = 600): Interpretacion {
  const n = normalizar(t);
  if (!n) return { ok: false, ayuda: "Escribe un número, por ejemplo 12." };
  if (NO_SE.test(n)) return { ok: true, valor: null, eco: "No sé" };
  if (/^(ninguno|ninguna|nada|cero)\b/.test(n)) return { ok: true, valor: 0, eco: "0" };
  const dig = n.match(/\d+(?:[.,]\d+)?/);
  let v: number | null = null;
  if (dig) v = Math.round(Number(dig[0].replace(",", ".")));
  else v = palabrasANumero(n.replace(/\b(dias?|meses|mes|hijos?|hijas?)\b/g, "").trim());
  if (v === null || !Number.isFinite(v)) return { ok: false, ayuda: "Escribe solo el número, por ejemplo 12." };
  if (v < 0 || v > max) return { ok: false, ayuda: `Escribe un número entre 0 y ${max}.` };
  return { ok: true, valor: v, eco: String(v) };
}

/* ---------- Montos en pesos ---------- */
export function interpretarMonto(t: string): Interpretacion {
  const original = normalizar(t);
  if (!original) return { ok: false, ayuda: "Escribe un monto en pesos, por ejemplo 650.000 o 650 mil." };
  if (NO_SE.test(original)) return { ok: true, valor: null, eco: "No sé" };
  let n = original.replace(/\$|clp|pesos?|aprox\w*|unos|como|mas o menos|alrededor de|de sueldo|al mes|mensuales?/g, " ").replace(/\s+/g, " ").trim();
  let v: number | null = null;

  const mill = n.match(/^(\d+(?:[.,]\d+)?)\s*(millon(?:es)?)(?:\s+y\s+medio)?$/);
  if (mill) {
    v = Number(mill[1].replace(",", ".")) * 1_000_000;
    if (/y medio/.test(n)) v += 500_000;
  } else if (/^medio millon$/.test(n)) v = 500_000;
  else if (/^(\d+(?:[.,]\d+)?)\s*(mil|k|luka|lukas|lucas|luca)$/.test(n)) {
    const m = n.match(/^(\d+(?:[.,]\d+)?)/)!;
    v = Number(m[1].replace(",", ".")) * 1000;
  } else if (/^\d{1,3}([.,\s]\d{3})+$/.test(n)) v = Number(n.replace(/[.,\s]/g, ""));
  else if (/^\d+$/.test(n)) v = Number(n);
  else {
    const pal = palabrasANumero(n);
    if (pal !== null) v = pal;
    else if (/^\d+(?:[.,]\d+)?$/.test(n)) return { ok: false, ayuda: "¿Es en pesos? Escribe, por ejemplo, 650.000 o 650 mil." };
  }
  if (v === null || !Number.isFinite(v)) return { ok: false, ayuda: "No entendí el monto. Prueba con 650.000, 650 mil o 1,2 millones." };
  v = Math.round(v);
  if (v < 1000) return { ok: false, ayuda: "Ese monto parece muy bajo. ¿Es en pesos? Prueba con 650.000 o 650 mil." };
  if (v > 5_000_000_000) return { ok: false, ayuda: "Ese monto parece demasiado alto. Revísalo y escríbelo en pesos." };
  return { ok: true, valor: v, eco: pesosCL(v) };
}

/* ---------- Fechas ---------- */
const MES_NUM: Record<string, number> = {
  enero: 1, ene: 1, febrero: 2, feb: 2, marzo: 3, mar: 3, abril: 4, abr: 4, mayo: 5, may: 5, junio: 6, jun: 6, julio: 7, jul: 7,
  agosto: 8, ago: 8, septiembre: 9, setiembre: 9, sep: 9, sept: 9, set: 9, octubre: 10, oct: 10, noviembre: 11, nov: 11, diciembre: 12, dic: 12,
};
const MES_RE = Object.keys(MES_NUM).sort((a, b) => b.length - a.length).join("|");

function cant(s: string): number | null {
  if (/^\d+$/.test(s)) return Number(s);
  return palabrasANumero(s);
}

type Opts = { hoy: string; futuro?: boolean };

export function interpretarFecha(t: string, { hoy, futuro }: Opts): Interpretacion {
  const n = normalizar(t);
  if (!n) return { ok: false, ayuda: "Escribe la fecha, por ejemplo 15-11-2026, «15 de noviembre» o «hace 2 semanas»." };
  if (NO_SE.test(n) && !/\d/.test(n)) return { ok: true, valor: null, eco: "No sé" };

  let fecha: string | null = null;
  let aprox = false;

  if (/^(hoy|hoy dia)$/.test(n)) fecha = hoy;
  else if (/^ayer$/.test(n)) fecha = sumarDias(hoy, -1);
  else if (/^(anteayer|antes de ayer|antier)$/.test(n)) fecha = sumarDias(hoy, -2);
  else if (/^manana$/.test(n)) fecha = sumarDias(hoy, 1);

  if (!fecha) {
    const hace = n.match(/^hace\s+(.+?)\s+(dias?|semanas?|meses|mes|anos?)$/) ?? n.match(/^(?:fue\s+)?hace\s+(medio)\s+(ano)$/);
    if (hace) {
      let k = hace[1] === "medio" ? 0.5 : cant(hace[1]);
      if (k !== null) {
        const u = hace[2];
        if (u.startsWith("dia")) fecha = sumarDias(hoy, -k);
        else if (u.startsWith("semana")) fecha = sumarDias(hoy, -7 * k);
        else if (u.startsWith("mes")) { fecha = sumarMeses(hoy, -Math.round(k)); aprox = true; }
        else { fecha = sumarMeses(hoy, -Math.round(k * 12)); aprox = true; }
        if (u.startsWith("dia") || u.startsWith("semana")) aprox = false;
      }
    }
  }

  if (!fecha) {
    const iso = n.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    const dmy = n.match(/^(?:el\s+)?(\d{1,2})[\/\-. ](\d{1,2})(?:[\/\-. ](\d{2,4}))?$/);
    const texto = n.match(new RegExp(`^(?:el\\s+)?(\\d{1,2})\\s*(?:de\\s+)?(${MES_RE})\\.?(?:\\s*(?:de|del)?\\s*(\\d{2,4}))?$`));
    const mesAnio = n.match(new RegExp(`^(?:en\\s+)?(?:a\\s+)?(?:mediados\\s+de\\s+|fines\\s+de\\s+|principios\\s+de\\s+)?(${MES_RE})\\.?(?:\\s*(?:de|del)?\\s*(\\d{2,4}))?$`));
    let d: number, m: number, a: number | null = null;
    if (iso) { a = Number(iso[1]); m = Number(iso[2]); d = Number(iso[3]); fecha = mk(a, m, d); }
    else if (dmy) {
      d = Number(dmy[1]); m = Number(dmy[2]);
      if (dmy[3]) a = anio(dmy[3]);
      fecha = mk(a ?? inferirAnio(hoy, m, d, futuro), m, d);
    } else if (texto) {
      d = Number(texto[1]); m = MES_NUM[texto[2]];
      if (texto[3]) a = anio(texto[3]);
      fecha = mk(a ?? inferirAnio(hoy, m, d, futuro), m, d);
    } else if (mesAnio) {
      m = MES_NUM[mesAnio[1]];
      a = mesAnio[2] ? anio(mesAnio[2]) : inferirAnio(hoy, m, 15, futuro);
      fecha = mk(a, m, 15);
      aprox = true;
    }
  }

  if (!fecha) return { ok: false, ayuda: "No entendí la fecha. Prueba con 15-11-2026, «15 de noviembre» o «hace 2 semanas». Si no recuerdas el día, escribe solo el mes: «noviembre»." };
  if (!esFechaReal(fecha)) return { ok: false, ayuda: "Esa fecha no existe en el calendario. Revisa el día y el mes." };
  if (fecha < "1980-01-01") return { ok: false, ayuda: "Esa fecha es muy antigua. Revisa el año." };
  if (!futuro && diasEntre(hoy, fecha) > 0) return { ok: false, ayuda: "Esa fecha está en el futuro. Escribe la fecha en que ocurrió." };
  if (futuro && diasEntre(hoy, fecha) > 365 * 5) return { ok: false, ayuda: "Esa fecha está muy lejos. Revísala." };
  return { ok: true, valor: fecha, eco: fechaLegible(fecha) + (aprox ? " (aprox.)" : ""), aprox };
}

function anio(s: string): number {
  const x = Number(s);
  return s.length <= 2 ? 2000 + x : x;
}
function mk(a: number, m: number, d: number): string | null {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
/** Sin año: el más reciente que no quede en el futuro (o el próximo, si se aceptan fechas futuras). */
function inferirAnio(hoy: string, m: number, d: number, futuro?: boolean): number {
  const ay = Number(hoy.slice(0, 4));
  const c = mk(ay, m, d);
  if (!c) return ay;
  if (futuro) return c >= hoy ? ay : ay + 1;
  return c > hoy ? ay - 1 : ay;
}

/* ---------- Entrada general ---------- */
export function opcionesDe(p: Pregunta, r: Respuestas): Opcion[] {
  if (p.tipo === "si_no") return [];
  return typeof p.opciones === "function" ? p.opciones(r) : (p.opciones ?? []);
}

export function interpretar(p: Pregunta, texto: string, r: Respuestas, hoy: string): Interpretacion {
  switch (p.tipo) {
    case "si_no": return interpretarSiNo(texto);
    case "opcion": return interpretarOpcion(opcionesDe(p, r), texto);
    case "multi": return interpretarMulti(opcionesDe(p, r), texto);
    case "fecha": return interpretarFecha(texto, { hoy, futuro: p.futuro });
    case "monto": return interpretarMonto(texto);
    case "numero": return interpretarNumero(texto);
  }
}

/** Texto para mostrar una respuesta ya guardada. */
export function describirValor(p: Pregunta, v: Valor, r: Respuestas): string {
  if (v === null) return "No sé";
  if (p.tipo === "si_no") return v ? "Sí" : "No";
  if (p.tipo === "fecha") return fechaLegible(String(v)) + (r[`${p.id}_aprox`] ? " (aprox.)" : "");
  if (p.tipo === "monto") return pesosCL(Number(v));
  if (p.tipo === "numero") return String(v);
  const ops = opcionesDe(p, r);
  if (p.tipo === "multi") {
    const ids = Array.isArray(v) ? v : [];
    return ids.length ? ids.map((i) => ops.find((o) => o.id === i)?.texto ?? i).join(", ") : "Ninguno por ahora";
  }
  return ops.find((o) => o.id === v)?.texto ?? String(v);
}

export { OMITIR };
