import test from "node:test";
import assert from "node:assert/strict";
import { CALCULOS } from "../lib/propiedades/herramientas/calculos";
import { cuota, costoCompra } from "../lib/propiedades/herramientas/calculos/compra";
import { netoVenta } from "../lib/propiedades/herramientas/calculos/venta";
import { devolucionGarantia, mesDeCruce } from "../lib/propiedades/herramientas/calculos/garantia";
import { ajustarComparable, valorPorComparables } from "../lib/propiedades/herramientas/calculos/valor";
import { repartoComision } from "../lib/propiedades/herramientas/calculos/comision";
import { proximasContribuciones, rutaCobro, SITUACIONES } from "../lib/propiedades/herramientas/calculos/plazos";
import { clausulasContrato } from "../lib/propiedades/herramientas/calculos/contrato";
import { esquemaDocumento } from "../lib/propiedades/herramientas/documento";
import { generarPdf } from "../lib/propiedades/herramientas/pdf";
import { faltan, type Contexto, type Salida } from "../lib/propiedades/herramientas/tipos";
import { leerNumero, miles, pesos, hoyChile } from "../lib/propiedades/herramientas/formato";

const ctx: Contexto = { uf: 40_000, utm: 70_000, hoy: "2026-12-15", marca: null, compartidos: { comuna: "nunoa", tipo: "", precio: null, renta: null, superficie: null } };
const ok = (r: ReturnType<(typeof CALCULOS)[string]>): Salida => {
  assert.ok(!faltan(r), "se esperaba un resultado");
  return r as Salida;
};

test("formato chileno: pesos, lectura de números y fechas", () => {
  assert.equal(pesos(1234567), "$1.234.567");
  assert.equal(pesos(-500), "−$500");
  assert.equal(leerNumero("1.234.567"), 1234567);
  assert.equal(leerNumero("12,5"), 12.5);
  assert.equal(leerNumero("1.234,5"), 1234.5);
  assert.equal(leerNumero("$ 450.000"), 450000);
  assert.equal(leerNumero(""), null);
  assert.equal(leerNumero("abc"), null);
  assert.equal(miles("1200000"), "1.200.000");
  assert.equal(hoyChile(new Date("2026-12-16T02:30:00Z")), "2026-12-15", "a las 23:30 de Santiago sigue siendo el 15");
});

test("cuota del crédito: fórmula francesa con tasa anual / 12", () => {
  const c = 96_000_000, r = 0.045 / 12, n = 300;
  const esperado = (c * r) / (1 - Math.pow(1 + r, -n));
  assert.ok(Math.abs(cuota(c, 4.5, 25) - esperado) < 0.01);
  assert.ok(Math.abs(cuota(c, 4.5, 25) - 533_599) < 2, "≈ $533.599 al mes");
  assert.equal(cuota(12_000_000, 0, 1), 1_000_000);
  assert.equal(cuota(0, 4, 20), 0);
});

test("costo de compra: timbres con tope de 0,8 %, pie y rangos ordenados", () => {
  const d = costoCompra({ precio: 100_000_000, piePct: 20, conCredito: true, plazoMeses: 300, uf: 40_000 });
  assert.equal(d.pie, 20_000_000);
  assert.equal(d.credito, 80_000_000);
  assert.equal(d.timbres, 640_000, "0,8 % de 80 millones");
  const corto = costoCompra({ precio: 100_000_000, piePct: 20, conCredito: true, plazoMeses: 6, uf: 40_000 });
  assert.ok(Math.abs(corto.timbres - 80_000_000 * 0.00066 * 6) < 1e-6);
  assert.ok(d.gastosMax > d.gastosMin);
  const contado = costoCompra({ precio: 100_000_000, piePct: 20, conCredito: false, plazoMeses: 0, uf: 40_000 });
  assert.equal(contado.timbres, 0);
  assert.equal(contado.credito, 0);
  assert.deepEqual(contado.tasacion, [0, 0]);
});

test("¿me alcanza?: ingreso necesario y comparación con arrendar", () => {
  const s = ok(CALCULOS.alcanza({ precio: 120_000_000, pie: 20, plazo: 25, tasa: 4.5, ingreso: 2_000_000, pctIngreso: 25, renta: 600_000 }, ctx));
  const div = cuota(96_000_000, 4.5, 25);
  assert.equal(s.principal.valor, pesos(div));
  assert.ok(s.filas!.some((f) => f.etiqueta.startsWith("Ingreso mensual necesario") && f.valor === pesos(div / 0.25)));
  assert.equal(s.principal.tono, "alerta", "2 millones no alcanzan para un dividendo de ~534 mil al 25 %");
  assert.ok(s.avisos!.some((a) => a.nivel === "alerta"));
  assert.ok(faltan(CALCULOS.alcanza({}, ctx)));
});

test("neto de venta: comisión con IVA, exención de 8.000 UF e impuesto sobre el exceso", () => {
  const a = netoVenta({ precio: 150_000_000, hipoteca: 40_000_000, comisionPct: 2, gastos: 500_000, costo: 80_000_000, mejoras: 5_000_000, exencionUsadaUf: 0, uf: 40_000 });
  assert.equal(a.comision, 3_000_000);
  assert.ok(Math.abs(a.comisionTotal - 3_570_000) < 1e-6);
  assert.equal(a.mayorValor, 65_000_000);
  assert.equal(a.impuesto, 0, "bajo la exención de 320 millones");
  assert.ok(Math.abs(a.netoCon - 105_930_000) < 1e-6);
  assert.equal(a.netoSin, 109_500_000);
  assert.ok(Math.abs(a.precioSinCorredor - 146_430_000) < 1e-6);
  const b = netoVenta({ precio: 500_000_000, hipoteca: 0, comisionPct: 2, gastos: 0, costo: 100_000_000, mejoras: 0, exencionUsadaUf: 0, uf: 40_000 });
  assert.equal(b.exento, 320_000_000);
  assert.equal(b.excedente, 80_000_000);
  assert.equal(b.impuesto, 8_000_000, "10 % del exceso");
  const c = netoVenta({ precio: 500_000_000, hipoteca: 0, comisionPct: 2, gastos: 0, costo: 100_000_000, mejoras: 0, exencionUsadaUf: 8000, uf: 40_000 });
  assert.equal(c.exento, 0, "exención ya usada");
  const sinCosto = netoVenta({ precio: 100_000_000, hipoteca: 0, comisionPct: 0, gastos: 0, costo: null, mejoras: 0, exencionUsadaUf: 0, uf: 40_000 });
  assert.equal(sinCosto.mayorValor, null);
  assert.equal(sinCosto.impuesto, 0);
});

test("devolución de garantía: reajuste y descuentos justificados", () => {
  const r = devolucionGarantia({ garantia: 450_000, ipcAcumuladoPct: 0, rentaImpaga: 0, cuentasImpagas: 30_000, danos: 50_000 });
  assert.equal(r.devolver, 370_000);
  const q = devolucionGarantia({ garantia: 450_000, ipcAcumuladoPct: 10, rentaImpaga: 0, cuentasImpagas: 30_000, danos: 50_000 });
  assert.equal(q.garantiaActualizada, 495_000);
  assert.equal(q.devolver, 415_000);
  const neg = devolucionGarantia({ garantia: 100_000, ipcAcumuladoPct: 0, rentaImpaga: 200_000, cuentasImpagas: 0, danos: 0 });
  assert.equal(neg.devolver, -100_000);
  const s = ok(CALCULOS.devolucion({ garantia: 450_000, cuentas: 30_000, danos: 50_000, llaves: "2026-12-01", plazoDias: 30, arrendatario: "Luis" }, ctx));
  assert.match(s.principal.nota ?? "", /31 de diciembre de 2026/);
  assert.ok(esquemaDocumento.safeParse(s.documento).success);
  assert.ok(s.citas!.includes("cc-1947"));
});

test("garantía o sin garantía: mes de cruce", () => {
  assert.equal(mesDeCruce({ garantia: 450_000, rentabilidadAnualPct: 3, costoUnico: 0, costoMensual: 2000 }), null, "un sustituto de $2.000 al mes nunca supera lo que rinde el dinero");
  assert.equal(mesDeCruce({ garantia: 450_000, rentabilidadAnualPct: 3, costoUnico: 0, costoMensual: 1000 }), 1);
  assert.equal(mesDeCruce({ garantia: 450_000, rentabilidadAnualPct: 3, costoUnico: 10_000, costoMensual: 0 }), 9);
  const s = ok(CALCULOS.garantiaOSin({ renta: 450_000, meses: 1, rentabilidad: 3, costoUnico: 10_000, costoMensual: 0, plazo: 12 }, ctx));
  assert.equal(s.principal.valor, "9");
});

test("valor por comparables: mediana por m² descartando extremos con 5 o más", () => {
  const cs = [[100e6, 55], [110e6, 60], [95e6, 50], [120e6, 62], [105e6, 58]].map(([precio, superficie]) => ({ precio, superficie }));
  const r = valorPorComparables(cs, { superficie: 60 }, { pctAntiguedad: 0, pctPiso: 0, valorEstac: 0, valorBodega: 0 })!;
  assert.equal(r.descartados, 2);
  assert.equal(r.usados.length, 3);
  assert.ok(Math.abs(r.centro - 110_000_000) < 1);
  assert.ok(r.minimo <= r.centro && r.centro <= r.maximo);
  assert.equal(valorPorComparables(cs.slice(0, 2), { superficie: 60 }, { pctAntiguedad: 0, pctPiso: 0, valorEstac: 0, valorBodega: 0 }), null, "menos de 3 comparables");
  const con3 = valorPorComparables(cs.slice(0, 3), { superficie: 60 }, { pctAntiguedad: 0, pctPiso: 0, valorEstac: 0, valorBodega: 0 })!;
  assert.equal(con3.descartados, 0);
});

test("ajustes de comparables: estacionamiento, bodega, antigüedad y piso", () => {
  const a = { pctAntiguedad: 1, pctPiso: 0.5, valorEstac: 5_000_000, valorBodega: 2_000_000 };
  const c = { precio: 100_000_000, superficie: 50, antiguedad: 10, piso: 2, estac: 0, bodega: 0 };
  const s = { superficie: 50, antiguedad: 5, piso: 4, estac: 1, bodega: 1 };
  // +5M estac, +2M bodega, +5 años más nuevo = +5 % (5M), +2 pisos = +1 % (1M)
  assert.equal(ajustarComparable(c, s, a), 113_000_000);
  assert.equal(ajustarComparable({ precio: 100, superficie: 1 }, { superficie: 1 }, a), 100, "sin datos adicionales no ajusta");
});

test("comisión compartida: reparto con IVA", () => {
  const r = repartoComision(2_000_000, [{ nombre: "A", pct: 60 }, { nombre: "B", pct: 40 }]);
  assert.equal(r[0].neto, 1_200_000);
  assert.ok(Math.abs(r[0].iva - 228_000) < 1e-6);
  assert.ok(Math.abs(r[1].total - 952_000) < 1e-6);
  const mal = ok(CALCULOS.comisionCompartida({ monto: 100_000_000, comision: 2, partes: [{ nombre: "A", pct: 60 }, { nombre: "B", pct: 30 }] }, ctx));
  assert.equal(mal.principal.tono, "alerta", "porcentajes que no suman 100");
});

test("ruta de cobro: fechas de las reconvenciones y plazo monitorio", () => {
  const l = rutaCobro({ vence: "2026-11-05", hoy: "2026-12-15", requerimiento: "2026-12-10" });
  assert.equal(l[2].fecha, "2026-12-05", "primera reconvención: período completo");
  assert.equal(l[3].fecha, "2026-12-09", "segunda: 4 días después");
  assert.equal(l[4].fecha, "2027-01-08", "30 días de plazo de seguridad");
  assert.equal(l.find((p) => p.titulo.startsWith("Plazo de 10 días"))!.fecha, "2026-12-20");
  const s = ok(CALCULOS.rutaCobro({ vence: "2026-11-05", monto: 450_000 }, ctx));
  assert.equal(s.principal.valor, "40");
  assert.equal(s.cartas!.length, 3);
  assert.match(s.cartas![1].texto, /1977/);
  assert.deepEqual(s.calendario!.map((e) => e.fecha), ["2027-01-08"], "el calendario solo trae fechas futuras");
});

test("contribuciones: cuatro cuotas en los próximos doce meses", () => {
  assert.deepEqual(proximasContribuciones("2026-12-15").map((c) => c.fecha), ["2027-04-30", "2027-06-30", "2027-09-30", "2027-11-30"]);
  assert.equal(proximasContribuciones("2026-04-01")[0].fecha, "2026-04-30");
  const s = ok(CALCULOS.calendario({ contribuciones: true, reajuste: true, inicio: "2026-03-01", cadaMeses: 6, terminoContrato: true, termino: "2027-03-01", avisoDias: 30 }, ctx));
  const f = s.linea!.map((l) => l.fecha);
  assert.ok(f.includes("2027-03-01") && f.includes("2027-01-30"), "término y último día de aviso");
  assert.deepEqual([...f].sort(), f, "ordenado por fecha");
});

test("derechos: cada situación entrega pasos y fecha cuando hay referencia", () => {
  assert.deepEqual(Object.keys(SITUACIONES).sort(), ["alza", "corte", "desalojo", "garantia"]);
  for (const k of Object.keys(SITUACIONES)) assert.ok(ok(CALCULOS.derechos({ situacion: k }, ctx)).linea!.length >= 4);
  const d = ok(CALCULOS.derechos({ situacion: "desalojo", fecha: "2026-12-10" }, ctx));
  assert.equal(d.linea!.find((p) => p.titulo.includes("demanda monitoria"))!.fecha, "2026-12-20");
});

test("contrato: cláusulas según las opciones, cada una con explicación", () => {
  const base = { arrendador: "Ana", arrendatario: "Luis", direccion: "Calle 1", renta: 450_000, moneda: "clp", diaPago: 5, reajuste: "ipc-anual", inicio: "2027-01-01", plazo: 12, garantia: 1, devolucionDias: 30, gastosComunes: true, avisoDias: 30, visitasDias: 2 };
  const a = clausulasContrato({ ...base, prohibeSubarriendo: true, mascotas: false }, ctx);
  const b = clausulasContrato({ ...base, prohibeSubarriendo: false, mascotas: true }, ctx);
  assert.equal(a.length, 15);
  assert.equal(b.length, 13);
  for (const c of a) assert.ok(c.simple.length > 10 && c.texto.length > 20, c.titulo);
  assert.match(a.find((c) => c.titulo === "Garantía")!.texto, /30 días corridos/);
  assert.match(a.find((c) => c.titulo === "Garantía")!.texto, /1 mes de renta/);
  assert.ok(faltan(CALCULOS.contrato({}, ctx)));
});

test("cada cálculo pide lo que falta cuando está vacío", () => {
  for (const [nombre, f] of Object.entries(CALCULOS)) assert.ok(faltan(f(nombre === "calendario" ? { contribuciones: false } : {}, ctx)), `${nombre} debería pedir datos`);
});

test("todo documento que arman las herramientas cumple el esquema y genera un PDF válido", async () => {
  const entradas: [string, Record<string, unknown>][] = [
    ["costoCompra", { precio: 1e8 }], ["captacion", { precio: 1.5e8, comision: 2 }], ["devolucion", { garantia: 450000 }],
    ["comisionCompartida", { monto: 1e8, comision: 2, partes: [{ nombre: "A", pct: 50 }, { nombre: "B", pct: 50 }] }],
    ["contrato", { arrendador: "A", arrendatario: "B", direccion: "C 1", renta: 1e5 }], ["cartas", { tipo: "termino", remitente: "A", destinatario: "B", direccion: "C" }],
    ["rutaCobro", { vence: "2026-11-05" }], ["derechos", { situacion: "alza" }],
    ["clausulasCorretaje", { corredor: "C", propietario: "P", comision: 2 }], ["consentimiento", { responsable: "R", postulante: "P" }],
    ["valor", { superficie: 60, comparables: [1, 2, 3].map((i) => ({ precio: String(1e8 + i * 1e6), superficie: String(50 + i) })) }],
  ];
  let n = 0;
  for (const [calc, e] of entradas) {
    const s = ok(CALCULOS[calc](e, ctx));
    if (!s.documento) continue;
    n++;
    const z = esquemaDocumento.safeParse(s.documento);
    assert.ok(z.success, `${calc}: ${z.success ? "" : z.error.message.slice(0, 200)}`);
    const pdf = await generarPdf(s.documento, { nombre: "Corredora Ñuñoa", telefono: "+56 9 1234 5678", correo: "a@b.cl" });
    assert.equal(pdf.subarray(0, 4).toString(), "%PDF", calc);
    assert.ok(pdf.length > 1500, calc);
  }
  assert.ok(n >= 9);
});
