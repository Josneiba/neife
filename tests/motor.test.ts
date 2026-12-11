import test from "node:test";
import assert from "node:assert/strict";
import { ESCENARIO_CENTRAL } from "../lib/motor/base";
import { calcularEstudio, prediccionesDe, sensibilidad } from "../lib/motor/escenarios";
import { SUPUESTOS_INICIALES, aCamposFormulario, leerSupuestos } from "../lib/motor/entrada";
import { factorRampa, proyectar, rezagar } from "../lib/motor/finanzas";
import { comparar, historialParaEvidencia, lecturaDelHistorial, resumir, sugerirFactor } from "../lib/motor/aprendizaje";
import { diagnosticar } from "../lib/motor/diagnostico";
import { leerCsvResultados } from "../lib/motor/importacion";
import { diferenciaMeses, inicioPeriodoMs, leerPeriodo, rangoPeriodos, sumarMeses } from "../lib/motor/periodos";
import type { Prediccion, Real, SupuestosEstudio } from "../lib/motor/tipos";

const S = (o: Partial<SupuestosEstudio> = {}): SupuestosEstudio => ({ ...SUPUESTOS_INICIALES, ...o });

test("períodos: sumar, restar y leer fechas escritas a la chilena", () => {
  assert.equal(sumarMeses("2026-11", 3), "2027-02");
  assert.equal(sumarMeses("2027-01", -1), "2026-12");
  assert.equal(diferenciaMeses("2026-10", "2027-02"), 4);
  assert.deepEqual(rangoPeriodos("2026-12", 3), ["2026-12", "2027-01", "2027-02"]);
  assert.equal(leerPeriodo("03/2026"), "2026-03");
  assert.equal(leerPeriodo("2026-3"), "2026-03");
  assert.equal(leerPeriodo("15-03-2026"), "2026-03"); // día-mes-año
  assert.equal(leerPeriodo("2026-03-15"), "2026-03");
  assert.equal(leerPeriodo("13/2026"), null);
  assert.equal(leerPeriodo("hola"), null);
});

test("punto de equilibrio y márgenes con números a mano", () => {
  // precio 5.000, costo variable 2.000 → margen 3.000 (60 %). Fijos 1.200.000 → 400 unidades y 2.000.000 en ventas.
  const r = proyectar(S({ precioUnitario: 5000, costoVariableUnitario: 2000, costosFijosMensuales: 1_200_000 }), ESCENARIO_CENTRAL).resumen;
  assert.equal(r.mcUnitario, 3000);
  assert.equal(r.mcPct, 0.6);
  assert.equal(r.beUnidades, 400);
  assert.equal(r.beVentas, 2_000_000);
});

test("sin margen no hay punto de equilibrio (no se inventa un número)", () => {
  const r = proyectar(S({ precioUnitario: 1000, costoVariableUnitario: 1000 }), ESCENARIO_CENTRAL).resumen;
  assert.equal(r.beUnidades, null);
  assert.equal(r.beVentas, null);
});

test("rampa lineal y retraso de ventas", () => {
  assert.equal(factorRampa(-1, 6, 30), 0);
  assert.equal(factorRampa(0, 6, 30), 0.3);
  assert.ok(Math.abs(factorRampa(3, 6, 30) - 0.65) < 1e-9);
  assert.equal(factorRampa(6, 6, 30), 1);
  assert.equal(factorRampa(20, 6, 30), 1);
  assert.equal(factorRampa(0, 0, 30), 1);
  const f = proyectar(S({ mesesRampa: 0 }), { ...ESCENARIO_CENTRAL, retrasoMeses: 2 }).filas;
  assert.deepEqual([f[0]!.unidades, f[1]!.unidades, f[2]!.unidades], [0, 0, 700]);
  assert.equal(f[0]!.costosFijos, 1_200_000); // los fijos corren aunque no haya ventas
});

test("rezago de cobros: 30 días = un mes, 15 días reparte a medias", () => {
  assert.deepEqual(rezagar([100, 200, 300], 0), [100, 200, 300]);
  assert.deepEqual(rezagar([100, 200, 300], 30), [0, 100, 200]);
  assert.deepEqual(rezagar([100, 200, 300], 15), [50, 150, 250]);
});

test("flujo de caja: capital requerido, recuperación y VPN", () => {
  // Sin rampa, sin crédito, sin impuestos: 1.000 u × (5.000−2.500) − 1.000.000 = 1.500.000 por mes. Inversión 3.000.000.
  const s = S({ unidadesMesCentral: 1000, costoVariableUnitario: 2500, costosFijosMensuales: 1_000_000, inversionInicial: 3_000_000, mesesRampa: 0, horizonteMeses: 6, tasaDescuentoAnual: null });
  const r = proyectar(s, ESCENARIO_CENTRAL);
  assert.deepEqual(r.filas.map((f) => f.cajaAcum), [-1_500_000, 0, 1_500_000, 3_000_000, 4_500_000, 6_000_000]);
  assert.equal(r.resumen.capitalRequerido, 3_000_000);
  assert.equal(r.resumen.mesesRecuperacion, 2);
  assert.equal(r.resumen.resultadoAcumulado, 9_000_000);
  assert.equal(r.resumen.vpn, null);
  const conTasa = proyectar({ ...s, tasaDescuentoAnual: 0 }, ESCENARIO_CENTRAL).resumen;
  assert.equal(conTasa.vpn, 6_000_000); // tasa 0: VPN = flujo total − inversión
});

test("sin ventas suficientes la inversión no se recupera y se dice", () => {
  const r = proyectar(S({ unidadesMesCentral: 100, horizonteMeses: 12 }), ESCENARIO_CENTRAL).resumen;
  assert.equal(r.mesesRecuperacion, null);
  assert.ok(r.capitalRequerido > 0);
});

test("los impuestos solo gravan meses con resultado positivo", () => {
  const f = proyectar(S({ impuestoPct: 25, mesesRampa: 0, unidadesMesCentral: 1000, costoVariableUnitario: 2500, costosFijosMensuales: 1_000_000 }), ESCENARIO_CENTRAL).filas;
  assert.equal(f[0]!.impuesto, 375_000); // 25 % de 1.500.000
  const perdida = proyectar(S({ impuestoPct: 25, unidadesMesCentral: 10 }), ESCENARIO_CENTRAL).filas;
  assert.ok(perdida.every((x) => x.impuesto === 0));
});

test("la capacidad limita el volumen y se advierte si se supone ocupación casi total", () => {
  const r = proyectar(S({ capacidadUnidadesMes: 500, unidadesMesCentral: 700, mesesRampa: 0 }), ESCENARIO_CENTRAL);
  assert.equal(r.resumen.unidadesMesEstable, 500);
  const e = calcularEstudio(S({ capacidadUnidadesMes: 750, unidadesMesCentral: 700 }));
  assert.ok(e.evidencia.advertencias.some((a) => a.includes("85 %")));
});

test("la sensibilidad se ordena por efecto y no toca el escenario central", () => {
  const s = S();
  const antes = JSON.stringify(proyectar(s, ESCENARIO_CENTRAL));
  const sens = sensibilidad(s);
  assert.equal(JSON.stringify(proyectar(s, ESCENARIO_CENTRAL)), antes);
  assert.equal(sens.length, 6);
  const pesos = sens.map((x) => Math.abs(x.deltaResultado));
  assert.ok(sens[0]!.deltaResultado < 0);
  assert.ok(pesos[0]! >= pesos.at(-1)!);
});

test("estado de evidencia: costos mayores que el precio → no recomendable", () => {
  const e = calcularEstudio(S({ costoVariableUnitario: 6000, senalDemanda: "historial" })).evidencia;
  assert.equal(e.estado, "no_recomendable");
});

test("estado de evidencia: capital insuficiente incluso en el escenario central → no recomendable", () => {
  const e = calcularEstudio(S({ capitalDisponible: 100_000, senalDemanda: "historial" })).evidencia;
  assert.equal(e.estado, "no_recomendable");
  assert.match(e.motivos[0]!, /faltan/);
});

test("estado de evidencia: números buenos pero sin señal de demanda → insuficiente / requiere validación, nunca «consistente»", () => {
  const bueno = { unidadesMesCentral: 1500, capitalDisponible: 20_000_000 };
  assert.equal(calcularEstudio(S({ ...bueno, senalDemanda: "ninguna" })).evidencia.estado, "evidencia_insuficiente");
  const r = calcularEstudio(S({ ...bueno, senalDemanda: "supuesto" })).evidencia;
  assert.equal(r.estado, "requiere_validacion");
  assert.ok(r.condiciones.length > 0);
});

test("estado de evidencia: con señal propia y adverso que se sostiene → consistente; si el adverso falla → viable bajo condiciones", () => {
  const fuerte = S({ unidadesMesCentral: 2000, capitalDisponible: 30_000_000, senalDemanda: "prueba_propia", horizonteMeses: 36 });
  assert.equal(calcularEstudio(fuerte).evidencia.estado, "consistente");
  const justo = S({ unidadesMesCentral: 1000, capitalDisponible: 9_000_000, senalDemanda: "prueba_propia", horizonteMeses: 36, costosFijosMensuales: 1_800_000 });
  const e = calcularEstudio(justo).evidencia;
  assert.equal(e.estado, "viable_condiciones");
  assert.ok(e.condiciones.length > 0);
});

test("las advertencias avisan de impuestos en 0 y escenarios por defecto", () => {
  const w = calcularEstudio(S()).evidencia.advertencias.join(" ");
  assert.match(w, /impuestos/);
  assert.match(w, /por defecto/);
});

test("el estudio es reproducible: mismos supuestos, mismo resultado", () => {
  const a = JSON.stringify(calcularEstudio(S({ senalDemanda: "prueba_propia" })));
  const b = JSON.stringify(calcularEstudio(S({ senalDemanda: "prueba_propia" })));
  assert.equal(a, b);
});

/* ---------- Aprendizaje ---------- */

const pred = (periodo: string, central: number, creado: string, v = 1, metrica: Prediccion["metrica"] = "ventas", bajo = central * 0.6, alto = central * 1.2): Prediccion => ({
  estudioVersion: v, creadoMs: Date.parse(creado), metrica, periodo, bajo, central, alto,
});
const real = (periodo: string, valor: number, metrica: Real["metrica"] = "ventas"): Real => ({ periodo, metrica, valor });

test("aprendizaje: solo cuentan estimaciones hechas antes del mes", () => {
  const p = [pred("2027-03", 1000, "2027-01-10T00:00:00Z"), pred("2027-04", 1000, "2027-04-20T00:00:00Z")]; // la 2.ª se hizo con el mes ya empezado
  const { comparaciones, descartadas } = comparar(p, [real("2027-03", 900), real("2027-04", 900)]);
  assert.equal(comparaciones.length, 1);
  assert.equal(comparaciones[0]!.periodo, "2027-03");
  assert.equal(descartadas, 1);
});

test("aprendizaje: si dos estudios estiman el mismo mes, vale el más reciente hecho antes del mes", () => {
  const p = [pred("2027-03", 1000, "2027-01-01T00:00:00Z", 1), pred("2027-03", 800, "2027-02-01T00:00:00Z", 2), pred("2027-03", 500, "2027-03-05T00:00:00Z", 3)];
  const { comparaciones } = comparar(p, [real("2027-03", 700)]);
  assert.equal(comparaciones.length, 1);
  assert.equal(comparaciones[0]!.estudioVersion, 2);
  assert.equal(comparaciones[0]!.error, -100);
});

test("aprendizaje: error medio, sesgo, cobertura y mediana con números a mano", () => {
  const creado = "2027-01-01T00:00:00Z";
  const p = ["2027-02", "2027-03", "2027-04", "2027-05"].map((m) => pred(m, 1000, creado));
  const r = [real("2027-02", 800), real("2027-03", 900), real("2027-04", 500), real("2027-05", 1300)];
  const res = resumir(comparar(p, r).comparaciones)[0]!;
  assert.equal(res.n, 4);
  assert.equal(res.mae, 275); // (200+100+500+300)/4
  assert.ok(Math.abs(res.sesgoPct! - -0.125) < 1e-9); // (-0.2-0.1-0.5+0.3)/4
  assert.equal(res.cobertura, 0.5); // 500 queda bajo el rango 600–1200 y 1300 sobre él
  assert.ok(Math.abs(res.razonMediana! - 0.85) < 1e-9); // mediana de 0.8, 0.9, 0.5, 1.3
  assert.equal(res.nivel, "preliminar");
  assert.ok(Math.abs(res.rmse - Math.sqrt((40000 + 10000 + 250000 + 90000) / 4)) < 1e-9);
});

test("aprendizaje: MAPE no se calcula si algún valor real es cero", () => {
  const p = [pred("2027-02", 1000, "2027-01-01T00:00:00Z"), pred("2027-03", 1000, "2027-01-01T00:00:00Z")];
  const res = resumir(comparar(p, [real("2027-02", 0), real("2027-03", 900)]).comparaciones)[0]!;
  assert.equal(res.mape, null);
});

test("aprendizaje: con menos de 3 meses no hay sugerencia ni conclusión", () => {
  const p = [pred("2027-02", 1000, "2027-01-01T00:00:00Z"), pred("2027-03", 1000, "2027-01-01T00:00:00Z")];
  const res = resumir(comparar(p, [real("2027-02", 500), real("2027-03", 500)]).comparaciones);
  assert.equal(res[0]!.nivel, "insuficiente");
  assert.equal(sugerirFactor(res), null);
  assert.match(lecturaDelHistorial(res)[0]!, /ninguna conclusión/);
  assert.equal(historialParaEvidencia(res).conBase, false);
});

test("aprendizaje: el factor de realismo sugerido sale de la mediana propia y se acota", () => {
  const creado = "2027-01-01T00:00:00Z";
  const meses = ["2027-02", "2027-03", "2027-04"];
  const p = meses.map((m) => pred(m, 1000, creado, 1, "unidades"));
  const f = sugerirFactor(resumir(comparar(p, [real("2027-02", 700, "unidades"), real("2027-03", 600, "unidades"), real("2027-04", 650, "unidades")]).comparaciones))!;
  assert.equal(f.factor, 0.65);
  assert.equal(f.base, "unidades");
  const extremo = sugerirFactor(resumir(comparar(p, meses.map((m) => real(m, 50, "unidades"))).comparaciones))!;
  assert.equal(extremo.factor, 0.3);
});

test("aprendizaje: el sesgo porcentual no se calcula para el resultado (puede estar cerca de cero)", () => {
  const creado = "2027-01-01T00:00:00Z";
  const p = ["2027-02", "2027-03", "2027-04"].map((m) => pred(m, 100, creado, 1, "resultado"));
  const reales: Real[] = ["2027-02", "2027-03", "2027-04"].flatMap((m) => [real(m, 3000), real(m, 1000, "costos_variables"), real(m, 1000, "costos_fijos")]);
  const r = resumir(comparar(p, reales).comparaciones)[0]!;
  assert.equal(r.metrica, "resultado");
  assert.equal(r.sesgoPct, null);
  assert.equal(r.mae, 900);
});

test("aprendizaje: el resultado real se deriva de ventas − costos solo si están los tres datos", () => {
  const creado = "2027-01-01T00:00:00Z";
  const p = [pred("2027-02", 500, creado, 1, "resultado"), pred("2027-03", 500, creado, 1, "resultado")];
  const reales: Real[] = [real("2027-02", 3000), real("2027-02", 1000, "costos_variables"), real("2027-02", 1200, "costos_fijos"), real("2027-03", 3000)];
  const c = comparar(p, reales).comparaciones;
  assert.equal(c.length, 1);
  assert.equal(c[0]!.real, 800);
});

test("el historial de sobreestimación baja «consistente» a «viable bajo condiciones» hasta que se corrige el factor", () => {
  const fuerte = S({ unidadesMesCentral: 2000, capitalDisponible: 30_000_000, senalDemanda: "prueba_propia", horizonteMeses: 36 });
  const optimista = { sesgoVentas: -0.3, nVentas: 6, conBase: true };
  assert.equal(calcularEstudio(fuerte, optimista).evidencia.estado, "viable_condiciones");
  assert.equal(calcularEstudio({ ...fuerte, factorRealismo: 0.7 }, optimista).evidencia.estado, "consistente");
});

test("las predicciones guardan rango bajo–alto para todos los meses y métricas", () => {
  const e = calcularEstudio(S({ horizonteMeses: 12 }));
  const p = prediccionesDe(e);
  assert.equal(p.length, 12 * 5);
  assert.ok(p.every((x) => x.bajo <= x.central + 1e-9 && x.central <= x.alto + 1e-9));
  assert.ok(p.every((x) => x.bajo <= x.alto));
  assert.ok(p.some((x) => x.metrica === "resultado"));
});

/* ---------- Entrada y CSV ---------- */

test("entrada: acepta formatos chilenos, rechaza lo imposible sin corregir en silencio", () => {
  const campos = { ...aCamposFormulario(SUPUESTOS_INICIALES), precioUnitario: "5.000", inversionInicial: "5.000.000" };
  const ok = leerSupuestos(campos);
  assert.ok(ok.ok);
  if (ok.ok) {
    assert.equal(ok.supuestos.precioUnitario, 5000);
    assert.equal(ok.supuestos.inversionInicial, 5_000_000);
  }
  const mal = leerSupuestos({ ...campos, precioUnitario: "-3", unidadesMesCentral: "abc", inicioPeriodo: "xx" });
  assert.equal(mal.ok, false);
  if (!mal.ok) assert.ok(mal.errores.length >= 3);
  const cruzado = leerSupuestos({ ...campos, advVolumen: "150", favVolumen: "120" });
  assert.equal(cruzado.ok, false);
});

test("entrada: ida y vuelta formulario ↔ supuestos", () => {
  const l = leerSupuestos(aCamposFormulario(SUPUESTOS_INICIALES));
  assert.ok(l.ok);
  if (l.ok) assert.deepEqual(l.supuestos, SUPUESTOS_INICIALES);
});

test("csv: lee títulos con alias, separador ;, números chilenos y celdas vacías como dato faltante", () => {
  const r = leerCsvResultados("Mes;Ingresos;Costo variable;Gastos fijos;Unidades\n01/2027;1.500.000;600.000;400.000;300\n2027-02;1.200.000;;400.000;");
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.registros.length, 2);
    assert.deepEqual(r.registros[0], { periodo: "2027-01", ventas: 1_500_000, costos_variables: 600_000, costos_fijos: 400_000, unidades: 300 });
    assert.equal(r.registros[1]!.costos_variables, undefined); // vacío ≠ 0
  }
});

test("csv: todo o nada, con la línea de cada error", () => {
  const r = leerCsvResultados("periodo,ventas\n2027-01,100\n2027-01,200\nfoo,300\n2027-03,-5\n2027-04,abc");
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.equal(r.errores.length, 4);
    assert.match(r.errores.join(" "), /Línea 3.*repetido/);
    assert.match(r.errores.join(" "), /Línea 4.*foo/);
  }
  assert.equal(leerCsvResultados("solo una linea").ok, false);
  assert.equal(leerCsvResultados("periodo,algo\n2027-01,1").ok, false);
});

/* ---------- Diagnóstico ---------- */

const serie = (inicio: string, filas: [number, number, number][]): Real[] =>
  filas.flatMap(([v, cv, cf], i) => {
    const p = sumarMeses(inicio, i);
    return [real(p, v), real(p, cv, "costos_variables"), real(p, cf, "costos_fijos")];
  });

test("diagnóstico: con menos de 3 meses no concluye nada", () => {
  const d = diagnosticar(serie("2027-01", [[1000, 400, 300], [1000, 400, 300]]));
  assert.equal(d.suficiencia, "insuficiente");
  assert.equal(d.hipotesis.length, 0);
});

test("diagnóstico: margen que cae tres meses seguidos genera una hipótesis con las seis partes", () => {
  const d = diagnosticar(serie("2027-01", [[1000, 400, 300], [1000, 420, 300], [1000, 450, 300], [1000, 500, 300], [1000, 540, 300], [1000, 580, 300]]));
  const h = d.hipotesis.find((x) => x.id === "margen-cae")!;
  assert.ok(h);
  for (const k of ["senal", "explicacion", "accion", "impacto", "riesgo", "prueba"] as const) assert.ok(h[k].length > 10, k);
  assert.match(h.senal, /50 %.*42 %/); // últimos 3 meses: 50 %, 46 %, 42 %
  assert.equal(d.suficiencia, "adecuada");
});

test("diagnóstico: punto de equilibrio, margen de seguridad y tendencia de ventas", () => {
  const d = diagnosticar(serie("2027-01", [[2000, 800, 600], [2000, 800, 600], [2000, 800, 600], [1500, 600, 600], [1500, 600, 600], [1500, 600, 600]]));
  assert.equal(d.promedio3!.ventas, 1500);
  assert.equal(d.beVentas, 1000); // fijos 600 / margen 0,6
  assert.ok(Math.abs(d.margenSeguridad! - 1 / 3) < 1e-9);
  assert.ok(Math.abs(d.tendenciaVentas! - -0.25) < 1e-9);
  assert.ok(d.hipotesis.some((h) => h.id === "ventas-caen"));
});

test("diagnóstico: detecta meses faltantes y por debajo del equilibrio", () => {
  const filas = serie("2027-01", [[1000, 500, 800], [1000, 500, 800], [1000, 500, 800]]).filter((r) => r.periodo !== "2027-02");
  const d = diagnosticar([...filas, ...serie("2027-04", [[900, 450, 800], [900, 450, 800]])]);
  assert.deepEqual(d.faltantes, ["2027-02"]);
  assert.ok(d.margenSeguridad! < 0);
  assert.ok(d.hipotesis.some((h) => h.id === "cerca-equilibrio"));
  assert.ok(d.hipotesis.some((h) => h.id === "perdidas"));
});

test("inicioPeriodoMs coincide con el 1.º del mes en UTC", () => {
  assert.equal(inicioPeriodoMs("2027-03"), Date.UTC(2027, 2, 1));
});
