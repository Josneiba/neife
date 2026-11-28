import test from "node:test";
import assert from "node:assert/strict";
import { cargarSnapshot } from "../lib/inversion/datos";
import { esquemaSnapshot, NIVELES } from "../lib/inversion/tipos";
import {
  LIMITES,
  curvaEn,
  diasDeAntiguedad,
  evaluar,
  leerNumero,
  normalizarEntrada,
  probabilidadMeta,
} from "../lib/inversion/simulador";

const carga = cargarSnapshot();
assert.ok(carga.ok, "el snapshot incluido debe cumplir el contrato");
const snap = carga.snapshot;

test("el snapshot incluido cumple el contrato y sus curvas son crecientes", () => {
  for (const e of snap.estilos) {
    for (const h of Object.values(e.horizontes)) {
      for (const c of [h.hist, h.prud]) {
        assert.equal(c.length, NIVELES.length);
        for (let i = 1; i < c.length; i++) assert.ok(c[i] >= c[i - 1]);
      }
    }
  }
});

test("un snapshot dañado se rechaza en vez de usarse", () => {
  const malo = JSON.parse(JSON.stringify(snap));
  malo.estilos[0].horizontes["12"].hist[3] = -0.9; // rompe el orden creciente
  assert.equal(esquemaSnapshot.safeParse(malo).success, false);
  const sinVersion = { ...JSON.parse(JSON.stringify(snap)), version: 2 };
  assert.equal(esquemaSnapshot.safeParse(sinVersion).success, false);
  const inf = JSON.parse(JSON.stringify(snap));
  inf.estilos[0].cagr = Infinity;
  assert.equal(esquemaSnapshot.safeParse(inf).success, false);
  const idRaro = JSON.parse(JSON.stringify(snap));
  idRaro.estilos[0].id = "<script>";
  assert.equal(esquemaSnapshot.safeParse(idRaro).success, false);
  const fechaImposible = JSON.parse(JSON.stringify(snap));
  fechaImposible.datos_hasta = "2026-02-30";
  assert.equal(esquemaSnapshot.safeParse(fechaImposible).success, false);
});

test("leerNumero entiende formato chileno y rechaza basura", () => {
  assert.equal(leerNumero("10.000"), 10000);
  assert.equal(leerNumero("10000"), 10000);
  assert.equal(leerNumero("12,5"), 12.5);
  assert.equal(leerNumero("1.250.000,50"), 1250000.5);
  assert.equal(leerNumero("12.5"), 12.5);
  assert.equal(leerNumero(" 30 "), 30);
  for (const x of ["", "abc", "1e9", "NaN", "Infinity", "-", "1,2,3", "9".repeat(30), null, undefined, {}, [], NaN, Infinity]) {
    assert.equal(leerNumero(x), null, String(x));
  }
});

test("normalizarEntrada acota todo y nunca lanza", () => {
  const a = normalizarEntrada({ capital: "-5", metaPct: "99999", meses: "1", perdidaMaxPct: "0", caidaMaxPct: "500" });
  assert.equal(a.capital, LIMITES.capital.min);
  assert.equal(a.metaPct, LIMITES.metaPct.max);
  assert.equal(a.meses, LIMITES.meses.min);
  assert.equal(a.perdidaMaxPct, LIMITES.perdidaMaxPct.min);
  assert.equal(a.caidaMaxPct, LIMITES.caidaMaxPct.max);
  const b = normalizarEntrada({ capital: "hola", meses: undefined, metaPct: "__proto__" });
  assert.deepEqual(b, normalizarEntrada({}));
  assert.equal(normalizarEntrada({ meses: 12.6 }).meses, 13);
});

test("probabilidadMeta: extremos acotados y valor central coherente", () => {
  const e = snap.estilos.find((x) => x.id === "solo_sp500")!;
  const c = curvaEn(e, 12, "hist")!;
  const med = c[NIVELES.indexOf(0.5)];
  const p = probabilidadMeta(c, med);
  assert.equal(p.cota, "exacta");
  assert.ok(Math.abs(p.valor - 0.5) < 0.02);
  const alto = probabilidadMeta(c, 50);
  assert.deepEqual(alto, { valor: 0.01, cota: "menor" });
  const bajo = probabilidadMeta(c, -0.99);
  assert.deepEqual(bajo, { valor: 0.99, cota: "mayor" });
  // monotonía: más meta, nunca más probabilidad
  let previa = 1;
  for (let m = -0.5; m <= 2; m += 0.05) {
    const v = probabilidadMeta(c, m).valor;
    assert.ok(v <= previa + 1e-12, `m=${m}`);
    previa = v;
  }
});

test("curvaEn: exacta en la grilla, interpolada entre plazos y sin extrapolar", () => {
  const e = snap.estilos.find((x) => x.id === "60_40")!;
  assert.deepEqual(curvaEn(e, 12, "hist"), e.horizontes["12"].hist);
  const entre = curvaEn(e, 15, "hist")!;
  const a = e.horizontes["12"].hist;
  const b = e.horizontes["18"].hist;
  entre.forEach((v, i) => assert.ok(v >= Math.min(a[i], b[i]) - 1e-9 && v <= Math.max(a[i], b[i]) + 1e-9));
  for (let i = 1; i < entre.length; i++) assert.ok(entre[i] >= entre[i - 1]);
  assert.equal(curvaEn(e, 2, "hist"), null);
  assert.equal(curvaEn(e, 61, "hist"), null);
});

test("evaluar: meta modesta es realista; meta enorme es improbable; nunca promete", () => {
  const facil = evaluar(snap, { capital: 10000, metaPct: 3, meses: 24, perdidaMaxPct: 40, caidaMaxPct: 60 });
  assert.ok(facil.mejor);
  assert.ok(["realista", "posible"].includes(facil.veredicto));
  const loca = evaluar(snap, { capital: 10000, metaPct: 400, meses: 3, perdidaMaxPct: 90, caidaMaxPct: 95 });
  assert.ok(["improbable", "dificil", "ninguno"].includes(loca.veredicto));
  for (const r of [...facil.resultados, ...loca.resultados]) {
    for (const p of [r.hist, r.prud]) assert.ok(p.valor >= 0.01 && p.valor <= 0.99);
  }
});

test("evaluar: los estilos con sesgo de selección nunca se recomiendan", () => {
  const ev = evaluar(snap, { metaPct: 30 });
  assert.ok(ev.excluidos.some((e) => e.id === "acciones_momentum"));
  assert.ok(!ev.resultados.some((r) => r.estilo.sesgo));
});

test("evaluar: respeta los límites de riesgo del usuario", () => {
  const ev = evaluar(snap, { metaPct: 30, meses: 12, perdidaMaxPct: 5, caidaMaxPct: 5 });
  for (const r of ev.resultados) if (r.cumple) assert.ok(r.estilo.caida_max <= 0.05 && r.malCaso >= -0.05);
  const noCumple = ev.resultados.filter((r) => !r.cumple);
  noCumple.forEach((r) => assert.ok(r.motivos.length > 0));
  if (!ev.mejor) {
    assert.equal(ev.veredicto, "ninguno");
    assert.ok(ev.masCercano);
  }
});

test("evaluar: orden determinista y entrada hostil no rompe nada", () => {
  const a = evaluar(snap, { metaPct: 20, meses: 18 });
  const b = evaluar(snap, { metaPct: 20, meses: 18 });
  assert.deepEqual(a.resultados.map((r) => r.estilo.id), b.resultados.map((r) => r.estilo.id));
  const raro = evaluar(snap, { capital: "<img src=x onerror=alert(1)>", metaPct: {}, meses: [], perdidaMaxPct: NaN, caidaMaxPct: -1 });
  assert.equal(raro.entrada.capital, 10000);
  assert.ok(Number.isFinite(raro.anualNecesario));
});

test("anualNecesario compone bien y diasDeAntiguedad es robusto", () => {
  const ev = evaluar(snap, { metaPct: 100, meses: 24 });
  assert.ok(Math.abs(ev.anualNecesario - (Math.SQRT2 - 1)) < 1e-9);
  assert.equal(diasDeAntiguedad("2026-11-19", new Date("2026-11-29T12:00:00Z")), 10);
  assert.equal(diasDeAntiguedad("2030-01-01", new Date("2026-11-29T00:00:00Z")), 0);
  assert.equal(diasDeAntiguedad("no-es-fecha", new Date()), Number.POSITIVE_INFINITY);
});
