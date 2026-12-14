import test from "node:test";
import assert from "node:assert/strict";
import { leerDayTrading } from "../lib/bolsa/daytrading";
import { leerPatron, leerSenalDia } from "../lib/bolsa/senal-dia";
import { proyectar, resumirMercado, resumirValoracion, valorar, velasPorDia } from "../lib/bolsa/resumen";
import { esFuturo, parseCalendario, tonoGeneral, tonoTitular } from "../lib/bolsa/noticias";
import { leerCorto } from "../lib/bolsa/lectura";
import type { Indicador } from "../lib/fundamentos/tipos";
import type { Candle } from "../lib/bolsa/motor/types";

const DIA = 864e5;
function azar(semilla: number) { let s = semilla; return () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; }; }
/** Cierres diarios: deriva diaria + ruido. */
function diarias(n: number, deriva: number, ruido: number, semilla = 11, inicio = 100): Candle[] {
  const r = azar(semilla), out: Candle[] = [];
  let p = inicio;
  const t0 = Date.UTC(2024, 0, 1);
  for (let i = 0; i < n; i++) {
    const o = p, c = o * (1 + deriva + r() * ruido);
    out.push({ t: t0 + i * DIA, o, h: Math.max(o, c) * (1 + Math.abs(r()) * ruido * 0.3), l: Math.min(o, c) * (1 - Math.abs(r()) * ruido * 0.3), c, v: 1000 });
    p = c;
  }
  return out;
}

test("proyectar: rango ordenado, con porcentajes coherentes y cobertura histórica", () => {
  const v = diarias(900, 0.0008, 0.02);
  const p = proyectar(v, "swing", "accion", v[v.length - 1]!.c)!;
  assert.ok(p.bajo < p.base && p.base < p.alto);
  assert.equal(p.metodo, "historial");
  assert.ok(p.probSube! > 0.5, "con deriva positiva debería subir más veces de las que baja");
  assert.ok(Math.abs(p.bajoPct - (p.bajo / v[v.length - 1]!.c - 1) * 100) < 1e-9);
  assert.equal(proyectar(diarias(40, 0, 0.01), "swing", "accion", 100), null);
});

test("proyectar: con historial corto cae a volatilidad y centra en el precio", () => {
  const v = diarias(70, 0, 0.01);
  const p = proyectar(v, "swing", "accion", v[v.length - 1]!.c)!;
  assert.equal(p.metodo, "volatilidad");
  assert.equal(p.base, v[v.length - 1]!.c);
});

test("valorar: distingue posiciones extremas dentro del historial", () => {
  const sube = diarias(400, 0.003, 0.004);
  const baja = diarias(400, -0.003, 0.004);
  const alta = valorar(sube, "swing", sube[sube.length - 1]!.c, null);
  const bajaPosicion = valorar(baja, "swing", baja[baja.length - 1]!.c, null);
  assert.equal(alta.etiqueta, "alta");
  assert.equal(bajaPosicion.etiqueta, "baja");
  assert.ok(alta.puntaje! > bajaPosicion.puntaje!);
  assert.equal(alta.base, "historial");
});

test("valorar: las cifras de la empresa pesan y aparecen primero (P/E)", () => {
  const ind = (id: string, banda: Indicador["banda"], valor: number | null, texto: string): Indicador =>
    ({
      id, nombre: id === "pe" ? "P/E (precio ÷ utilidad)" : id, grupo: "valoracion", formula: "", calculo: texto,
      valor, texto, banda, lectura: "", referencia: "",
    });
  const fund = resumirValoracion([ind("pe", "mal", 45, "45×"), ind("ev", "mal", 30, "30×"), ind("fcfy", "mal", 1, "1 %")])!;
  assert.equal(fund.puntaje, 100);
  const v = diarias(400, -0.003, 0.004);
  const m = valorar(v, "largo", v[v.length - 1]!.c, fund);
  assert.equal(m.base, "historial y empresa");
  assert.ok(m.puntaje! > 50, "las métricas fundamentales pesan junto al historial");
  assert.match(m.evidencias[0]!.texto, /45×/);
  assert.equal(resumirValoracion([ind("pe", "sin_dato", null, "—")]), null);
});

test("resumirMercado: identifica zona técnica y niveles observables sin instrucción operativa", () => {
  const v = diarias(500, 0.002, 0.01, 5);
  const corto = leerCorto(v, DIA, "swing", "accion");
  const r = resumirMercado({ velas: v, horizonte: "swing", mercado: "accion", corto })!;
  assert.equal(r.tendencia.sentido, "alcista");
  assert.ok(r.titular.length > 10);
  if (r.entrada.zona) {
    assert.ok(r.entrada.zona.desde <= r.entrada.zona.hasta);
    assert.ok(r.entrada.zona.hasta <= r.precio + 1e-9);
    assert.ok(r.entrada.invalida! < r.entrada.zona.desde);
    for (const o of r.entrada.objetivos) assert.ok(o.precio > r.entrada.zona.ideal);
    assert.doesNotMatch(r.entrada.frase, /\b(comprar|vender|entra|invierte)\b/i);
  }
  assert.ok(r.movimientos.retornos.length > 0);
  assert.equal(r.movimientos.ultimas.length, 5);
});

test("resumirMercado: tendencia bajista queda descrita sin consejo de operación", () => {
  const v = diarias(500, -0.002, 0.01, 8);
  const corto = leerCorto(v, DIA, "swing", "accion");
  const r = resumirMercado({ velas: v, horizonte: "swing", mercado: "accion", corto })!;
  assert.equal(r.tendencia.sentido, "bajista");
  assert.ok(r.entrada.estado === "evitar" || r.entrada.estado === "sin_zona");
  assert.doesNotMatch(JSON.stringify([r.accion, r.entrada]), /\b(comprar|vender|compra|venta)\b/i);
});

test("resumirMercado: pocas velas → null; velasPorDia cuenta las de una sesión", () => {
  assert.equal(resumirMercado({ velas: diarias(10, 0, 0.01), horizonte: "swing", mercado: "accion" }), null);
  const TF = 900_000, out: Candle[] = [];
  for (let d = 0; d < 5; d++) for (let i = 0; i < 26; i++) out.push({ t: Date.UTC(2026, 10, 30 + d, 14, 30) + i * TF, o: 1, h: 1, l: 1, c: 1, v: 1 });
  assert.equal(velasPorDia(out), 26);
});

// ---------- Señal de day trading ----------
const TF = 300_000;
const vela = (t: number, o: number, h: number, l: number, c: number, v = 1000): Candle => ({ t, o, h, l, c, v });

test("leerPatron: reconoce martillo, estrella fugaz, envolvente alcista y doji", () => {
  const base = (n: number) => Array.from({ length: n }, (_, i) => vela(i * TF, 100 - i * 0.1, 100.2 - i * 0.1, 99.6 - i * 0.1, 99.9 - i * 0.1));
  const prev = base(6);
  const martillo = [...prev, vela(6 * TF, 99.3, 99.4, 98.2, 99.35)];
  assert.equal(leerPatron(martillo, 0.6).id, "martillo");
  const alza = Array.from({ length: 6 }, (_, i) => vela(i * TF, 100 + i * 0.1, 100.3 + i * 0.1, 99.9 + i * 0.1, 100.2 + i * 0.1));
  const fugaz = [...alza, vela(6 * TF, 100.6, 101.8, 100.55, 100.62)];
  assert.equal(leerPatron(fugaz, 0.6).id, "estrella_fugaz");
  const env = [...prev, vela(6 * TF, 99.2, 99.3, 99.0, 99.05), vela(7 * TF, 99.0, 99.9, 98.95, 99.8)];
  assert.equal(leerPatron(env, 0.6).id, "envolvente_alcista");
  const doji = [...prev, vela(6 * TF, 99.3, 99.7, 98.9, 99.31)];
  assert.equal(leerPatron(doji, 0.6).id, "doji");
});

/** 4 sesiones de 78 velas de 5 min en tendencia + una cola armada a mano. */
function sesiones(pendiente: number, cola: (ultimoCierre: number, t: number) => Candle[]) {
  const r = azar(7), out: Candle[] = [];
  let p = 100;
  const lunes = Date.UTC(2026, 10, 30, 14, 30);
  for (let d = 0; d < 4; d++) for (let i = 0; i < 78; i++) {
    const o = p, c = o + pendiente + r() * 0.12;
    out.push(vela(lunes + d * DIA + i * TF, o, Math.max(o, c) + Math.abs(r()) * 0.05, Math.min(o, c) - Math.abs(r()) * 0.05, c, 1000 * (1 + r() * 0.2)));
    p = c;
  }
  const last = out[out.length - 1]!;
  out.push(...cola(last.c, last.t + TF));
  return out;
}
const analizar = (velas: Candle[]) => {
  const ahora = velas[velas.length - 1]!.t + TF + 60_000;
  const lectura = leerDayTrading(velas, TF, "accion", ahora);
  return { lectura, senal: leerSenalDia(velas, TF, "accion", lectura) };
};

test("lectura técnica: estrella fugaz queda descrita como patrón bajista", () => {
  const v = sesiones(0.03, (c, t) => [vela(t, c, c + 1.4, c - 0.02, c + 0.01, 3000)]);
  const { senal } = analizar(v);
  assert.ok(senal);
  assert.equal(senal.patron.id, "estrella_fugaz");
  assert.equal(senal.sentido, "bajista");
  assert.ok(senal.motivos.some((m) => m.efecto === "en_contra"));
  assert.doesNotMatch(JSON.stringify(senal), /\b(comprar|vender|entrada|stop|objetivo)\b/i);
});

test("lectura técnica: clasifica escenarios mixtos sin planes, disparadores ni objetivos", () => {
  const casos = [
    sesiones(0.03, (c, t) => [vela(t, c, c + 0.5, c - 0.05, c + 0.45, 4000)]),
    sesiones(0.03, (c, t) => [vela(t, c, c + 0.02, c - 0.02, c + 0.001)]),
    sesiones(-0.03, (c, t) => [vela(t, c, c + 0.05, c - 0.6, c - 0.55, 4000)]),
    sesiones(0.01, (c, t) => [vela(t, c, c + 0.1, c - 0.9, c + 0.08, 3000)]),
  ];
  for (const v of casos) {
    const { senal } = analizar(v);
    assert.ok(senal);
    assert.ok(["alcista", "mixto", "bajista", "sin_datos"].includes(senal.sentido));
    assert.ok(senal.motivos.length >= 3);
    assert.doesNotMatch(JSON.stringify(senal), /\b(comprar|vender|entrada|stop|objetivo)\b/i);
  }
});

test("lectura técnica: clasifica impulso bajista y mantiene el doji como observación", () => {
  const baj = analizar(sesiones(-0.03, (c, t) => [vela(t, c, c + 0.02, c - 0.8, c - 0.78, 4000)])).senal!;
  assert.equal(baj.sentido, "bajista");
  const doji = analizar(sesiones(0.0, (c, t) => [vela(t, c, c + 0.2, c - 0.2, c + 0.005)])).senal!;
  assert.ok(["mixto", "alcista", "bajista"].includes(doji.sentido));
});

test("lectura técnica: mercado cerrado se muestra como dato no disponible", () => {
  const v = sesiones(0.03, (c, t) => [vela(t, c, c + 0.5, c - 0.05, c + 0.45)]);
  const lectura = leerDayTrading(v, TF, "accion", v[v.length - 1]!.t + 5 * 864e5);
  const s = leerSenalDia(v, TF, "accion", lectura)!;
  assert.equal(s.sentido, "sin_datos");
  assert.match(s.resumen, /cerrado|sin velas/i);
});

test("señal: sin lectura o con pocas velas → null", () => {
  assert.equal(leerSenalDia([], TF, "accion", null), null);
});

// ---------- Noticias ----------
test("tonoTitular / tonoGeneral: lee ambos idiomas y no se deja engañar por palabras parecidas", () => {
  assert.equal(tonoTitular("Apple supera estimaciones y las acciones suben a récord"), "positivo");
  assert.equal(tonoTitular("Tesla shares plunge after weak deliveries"), "negativo");
  assert.equal(tonoTitular("Subsidio al transporte público en debate"), "neutral");
  assert.equal(tonoGeneral([]).tono, "sin_datos");
  assert.equal(tonoGeneral([{ tono: "positivo" }, { tono: "positivo" }, { tono: "neutral" }]).tono, "positivo");
  assert.equal(tonoGeneral([{ tono: "positivo" }, { tono: "negativo" }]).tono, "mixto");
  assert.equal(tonoGeneral([{ tono: "negativo" }, { tono: "negativo" }]).tono, "negativo");
});

test("esFuturo distingue lo que viene de lo que ya pasó", () => {
  assert.ok(esFuturo("Nvidia presentará resultados la próxima semana"));
  assert.ok(esFuturo("Apple will announce new iPhone in September"));
  assert.ok(esFuturo("Earnings preview: what to expect"));
  assert.ok(!esFuturo("Nvidia presentó resultados récord"));
});

test("parseCalendario: solo fechas vigentes, ordenadas; tolera payload roto", () => {
  const ahora = Date.UTC(2026, 11, 13);
  const sec = (d: string) => Date.parse(d) / 1000;
  const payload = { quoteSummary: { result: [{ calendarEvents: {
    earnings: { earningsDate: [{ raw: sec("2027-01-28T00:00:00Z") }, { raw: sec("2027-02-01T00:00:00Z") }] },
    exDividendDate: { raw: sec("2026-12-20T00:00:00Z") }, dividendDate: { raw: sec("2026-11-01T00:00:00Z") },
  } }] } };
  const f = parseCalendario(payload, ahora);
  assert.deepEqual(f.map((x) => x.tipo), ["exdividendo", "resultados"]);
  assert.ok(f[1]!.hasta !== null);
  assert.deepEqual(parseCalendario(null, ahora), []);
  assert.deepEqual(parseCalendario({ quoteSummary: { result: [] } }, ahora), []);
});
