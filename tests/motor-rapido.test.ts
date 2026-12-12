import test from "node:test";
import assert from "node:assert/strict";
import { analizarIdea } from "../lib/motor/idea";
import { cargarContextoSii, contextoSiiDe, esquemaContextoSii } from "../lib/motor/estadisticas";
import { AVANZADOS_INICIALES, CAMPOS_BASICOS, PERFILES, calcularRapido, entradaVacia, faltantes, frasesClave, leerEntradaRapida, sugerenciaDe, valoresDePartida, type EntradaRapida } from "../lib/motor/rapido";

const HOY = new Date(Date.UTC(2026, 11, 11));
/** Una persona que decidió todo: nada viene de referencias. */
const completa = (p: Partial<EntradaRapida> = {}): EntradaRapida => ({ ...entradaVacia(), capital: "8.000.000", inversion: "5.000.000", precio: "5.000", costoVariablePct: "40", costosFijos: "1.200.000", unidadesMes: "700", senalDemanda: "supuesto", ...p });

test("la entrada nace vacía: ningún número ni la señal de demanda vienen decididos", () => {
  const e = entradaVacia();
  for (const k of CAMPOS_BASICOS) assert.equal(e[k], "");
  assert.equal(e.senalDemanda, "");
  assert.equal(e.referencia, "");
  assert.deepEqual(faltantes(e).sort(), [...CAMPOS_BASICOS, "senalDemanda"].sort());
  assert.deepEqual(faltantes(completa()), []);
  // Sin números no hay resultado: no se inventa ninguno.
  assert.equal(leerEntradaRapida(e, HOY).ok, false);
});

test("sin ninguna referencia, con los números de la persona, el estudio calcula", () => {
  const c = calcularRapido(completa(), HOY);
  assert.ok(c.ok);
  if (c.ok) {
    assert.equal(c.referencia, null);
    assert.equal(c.supuestos.precioUnitario, 5000);
    assert.equal(c.supuestos.costoVariableUnitario, 2000);
    assert.equal(c.supuestos.inicioPeriodo, "2027-01");
    assert.ok(frasesClave(c.supuestos, c.resultado, "venta", "ventas").length >= 2);
  }
});

test("ejemplo reproducible: precio $10.000, costo $4.000, 300 ventas y $1.200.000 fijos", () => {
  const c = calcularRapido(completa({
    capital: "10.000.000",
    inversion: "3.000.000",
    precio: "10.000",
    costoVariablePct: "40",
    costosFijos: "1.200.000",
    unidadesMes: "300",
    mesesRampa: "0",
    horizonteMeses: "12",
  }), HOY);
  assert.ok(c.ok);
  if (c.ok) {
    const central = c.resultado.escenarios.central.resumen;
    assert.equal(central.mcUnitario, 6_000);
    assert.equal(central.beUnidades, 200);
    assert.equal(central.beVentas, 2_000_000);
    assert.equal(central.resultadoAcumulado, 7_200_000);
    assert.equal(central.mesesRecuperacion, 5);
    assert.equal(central.cajaFinal, 4_200_000);
    assert.equal(c.resultado.evidencia.estado, "requiere_validacion");
  }
});

test("las referencias son solo sugerencias y no cambian el resultado hasta que la persona las usa", () => {
  const sinRef = calcularRapido(completa({ referencia: "" }), HOY);
  const conRef = calcularRapido(completa({ referencia: "cafeteria" }), HOY);
  assert.ok(sinRef.ok && conRef.ok);
  if (sinRef.ok && conRef.ok) assert.deepEqual(sinRef.resultado, conRef.resultado);
  assert.ok(PERFILES.length >= 7 && new Set(PERFILES.map((p) => p.id)).size === PERFILES.length);
  assert.equal(sugerenciaDe(PERFILES[0]!, "precio"), PERFILES[0]!.precio);
});

test("el contexto SII es oficial, versionado y no se presenta como utilidad", () => {
  const carga = cargarContextoSii();
  assert.equal(carga.ok, true);
  if (!carga.ok) return;
  assert.equal(carga.contexto.periodo, 2025);
  assert.equal(carga.contexto.fuente.nombre, "Servicio de Impuestos Internos");
  assert.equal(contextoSiiDe(carga.contexto, "online")?.empresas, 18762);
  assert.equal(contextoSiiDe(carga.contexto, "online")?.ventasAnualesUf, 42182600.04);
  assert.equal(contextoSiiDe(carga.contexto, "otro"), null);

  const malo = structuredClone(carga.contexto);
  malo.perfiles.online.empresas = -1;
  assert.equal(esquemaContextoSii.safeParse(malo).success, false);
});

test("con la demanda como simple supuesto, nunca pasa de «requiere validación»", () => {
  for (const p of PERFILES) {
    const e = completa({ capital: String(p.capital), inversion: String(p.inversion), precio: String(p.precio), costoVariablePct: String(p.costoVariablePct), costosFijos: String(p.costosFijos), unidadesMes: String(p.unidadesMes) });
    const c = calcularRapido(e, HOY);
    assert.ok(c.ok, p.id);
    if (c.ok) assert.ok(["no_recomendable", "requiere_validacion"].includes(c.resultado.evidencia.estado), p.id);
  }
});

test("«ya opera» marca un negocio existente y lo avanzado cambia el cálculo", () => {
  const l = leerEntradaRapida(completa({ senalDemanda: "historial" }), HOY);
  assert.ok(l.ok);
  if (l.ok) assert.equal(l.supuestos.tipo, "existente");
  const base = calcularRapido(completa(), HOY);
  const conImpuesto = calcularRapido(completa({ impuestoPct: "19" }), HOY);
  assert.ok(base.ok && conImpuesto.ok);
  if (base.ok && conImpuesto.ok) assert.ok(conImpuesto.resultado.escenarios.central.resumen.resultadoAcumulado <= base.resultado.escenarios.central.resumen.resultadoAcumulado);
});

test("lo que la persona no cambió se lista como valor de partida; lo que cambió, no", () => {
  const todos = valoresDePartida(completa()).map((v) => v.clave).sort();
  assert.deepEqual(todos, Object.keys(AVANZADOS_INICIALES).sort());
  const sin = valoresDePartida(completa({ impuestoPct: "19", horizonteMeses: "36" })).map((v) => v.clave);
  assert.ok(!sin.includes("impuestoPct") && !sin.includes("horizonteMeses") && sin.includes("diasCobro"));
});

test("los errores usan la misma validación del estudio completo y no corrigen en silencio", () => {
  assert.equal(leerEntradaRapida(completa({ precio: "" }), HOY).ok, false);
  const absurdo = leerEntradaRapida(completa({ costoVariablePct: "900" }), HOY);
  assert.equal(absurdo.ok, false);
  if (!absurdo.ok) assert.match(absurdo.errores.join(" "), /costo variable/i);
  assert.equal(leerEntradaRapida(completa({ mesesRampa: "30", horizonteMeses: "12" }), HOY).ok, false);
  const perdida = calcularRapido(completa({ costoVariablePct: "120" }), HOY);
  assert.ok(perdida.ok);
  if (perdida.ok) {
    assert.equal(perdida.resultado.evidencia.estado, "no_recomendable");
    assert.match(frasesClave(perdida.supuestos, perdida.resultado, "venta", "ventas")[0]!, /no hay punto de equilibrio/i);
  }
});

test("idea: desglosa servicio, productos, rubro, canal y cifras que la persona escribió", () => {
  const a = analizarIdea("Quiero abrir una peluquería que presta servicio de corte de pelo y tintura, y vende productos para el cabello. Tengo 8 millones y cobraría $18.000 por corte.");
  assert.equal(a.sector, "belleza");
  assert.equal(a.modelo, "mixto");
  assert.deepEqual(a.ofreces, ["corte de pelo", "tintura"]);
  assert.equal(a.cifras.capital, 8_000_000);
  assert.equal(a.cifras.precio, 18_000);
  assert.ok(a.canales.includes("local"));

  const b = analizarIdea("Vendo velas aromáticas, jabones artesanales y cremas por Instagram, con despacho a domicilio. Ya tengo clientes hace 6 meses.");
  assert.equal(b.modelo, "producto");
  assert.deepEqual(b.ofreces, ["velas aromáticas", "jabones artesanales", "cremas"]);
  assert.ok(b.canales.includes("online") && b.canales.includes("domicilio"));
  assert.equal(b.yaOpera, true);

  const c = analizarIdea("Hacer clases de inglés online para niños; cobro 12 mil por hora y quiero 40 clases al mes");
  assert.equal(c.modelo, "servicio");
  assert.equal(c.sector, "servicios"); // «online» describe un canal: no tapa al rubro
  assert.equal(c.cifras.precio, 12_000);
  assert.equal(c.cifras.unidadesMes, 40);
});

test("idea: si no reconoce el rubro lo dice; si hay empate no elige por la persona; es determinista", () => {
  const raro = analizarIdea("Pienso en algo con drones para agricultura");
  assert.equal(raro.sector, null);
  assert.equal(raro.confianza, "ninguna");
  assert.equal(analizarIdea("hola").vacio, true);
  const empate = analizarIdea("Quiero un negocio de tortas y de limpieza de oficinas");
  assert.equal(empate.sector, null);
  assert.ok(empate.sectores.length >= 2);
  const t = "Vendo ropa usada y también por Instagram";
  assert.deepEqual(analizarIdea(t), analizarIdea(t));
  // Ningún montón de texto desborda el análisis.
  assert.ok(analizarIdea("vendo ".repeat(5000)).ofreces.length <= 8);
});
