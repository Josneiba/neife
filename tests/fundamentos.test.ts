import test, { describe } from "node:test";
import assert from "node:assert/strict";
const it = test;
const near = (a: number, b: number, d = 2) => assert.ok(Math.abs(a - b) < 0.5 * 10 ** -d, `${a} ≈ ${b}`);
const expect = (v: any) => ({
  toBe: (x: any) => assert.equal(v, x),
  toBeNull: () => assert.equal(v, null),
  toBeCloseTo: (x: number, d = 2) => near(v, x, d),
  toBeGreaterThan: (x: number) => assert.ok(v > x),
  toContain: (x: any) => assert.ok(v.includes(x)),
  not: { toMatch: (r: RegExp) => assert.ok(!r.test(v)) },
});
import { calcular, crecimientoImplicito, derivar, etiquetas, valorDcf } from "../lib/fundamentos/indicadores";
import { cifrasDesdeSec } from "../lib/fundamentos/sec";
import { sharpe, indicadoresPrecio } from "../lib/fundamentos/riesgo";
import { cifrasVacias, SUPUESTOS_INICIALES, type Cifras } from "../lib/fundamentos/tipos";

const base = (o: Partial<Cifras>): Cifras => ({ ...cifrasVacias(), ...o });
const S = SUPUESTOS_INICIALES;
const ind = (c: Cifras, id: string) => calcular(c, S).find((i) => i.id === id)!;

describe("fundamentos: ecuaciones", () => {
  it("P/E y valor de mercado", () => {
    const c = base({ precio: 100, acciones: 10, utilNeta: 50 });
    expect(derivar(c).mcap).toBe(1000);
    expect(ind(c, "pe").valor).toBeCloseTo(20);
    expect(ind(c, "pe").banda).toBe("medio");
  });
  it("PEG no usa crecimiento de ingresos como sustituto del crecimiento de ganancias", () => {
    const c = base({ precio: 100, acciones: 10, utilNeta: 50, ingresos: 120, ingresosPrev: 100 });
    expect(ind(c, "peg").valor).toBeNull();
    expect(ind(c, "peg").banda).toBe("sin_dato");
  });
  it("sin utilidades no calcula P/E", () => {
    const i = ind(base({ precio: 10, acciones: 10, utilNeta: -5 }), "pe");
    expect(i.valor).toBeNull();
    expect(i.banda).toBe("mal");
  });
  it("sin datos devuelve sin_dato", () => {
    expect(ind(base({}), "pe").banda).toBe("sin_dato");
  });
  it("DCF inverso reproduce el valor de mercado", () => {
    const r = crecimientoImplicito(100, 3000, 0.1, 0.025)!;
    expect(r.limite).toBeNull();
    expect(valorDcf(100, r.g, 0.1, 0.025)).toBeCloseTo(3000, 0);
  });
  it("DCF inverso marca los límites", () => {
    expect(crecimientoImplicito(100, 1e9, 0.1, 0.025)!.limite).toBe("mayor");
    expect(crecimientoImplicito(100, 1, 0.1, 0.025)!.limite).toBe("menor");
    expect(crecimientoImplicito(-5, 100, 0.1, 0.025)).toBeNull();
  });
  it("Sharpe de una serie constante creciente no se define y de una con ruido sí", () => {
    const v = Array.from({ length: 300 }, (_, i) => ({ t: i, o: 1, h: 1, l: 1, c: 100 * 1.001 ** i * (1 + (i % 2 ? 0.01 : -0.01)), v: 1 }));
    const x = sharpe(v as never, 4, 252)!;
    expect(x.volAnual).toBeGreaterThan(0);
    expect(indicadoresPrecio(null, 4)[0]!.banda).toBe("sin_dato");
  });
  it("gasto: invierte más de lo que genera sin crecer → mal", () => {
    const c = base({ ingresos: 100, ingresosPrev: 98, utilOperativa: 5, cfo: 10, capex: 40 });
    expect(ind(c, "gastocrec").banda).toBe("mal");
    expect(etiquetas(calcular(c, S), c, S).some((e) => /sin respaldo/.test(e.texto))).toBe(true);
  });
  it("gasto: invierte para crecer", () => {
    const c = base({ ingresos: 150, ingresosPrev: 100, utilOperativa: 20, cfo: 10, capex: 40 });
    expect(ind(c, "gastocrec").texto).toBe("inversión para crecer");
  });
  it("expectativas altas se etiquetan", () => {
    const c = base({ precio: 500, acciones: 100, utilNeta: 100, cfo: 120, capex: 20, ingresos: 1000, ingresosPrev: 950 });
    expect(etiquetas(calcular(c, S), c, S).some((e) => /Expectativas muy altas/.test(e.texto))).toBe(true);
  });
  it("no usa lenguaje de recomendación", () => {
    const c = base({ precio: 50, acciones: 100, utilNeta: 400, utilOperativa: 500, cfo: 600, capex: 100, ingresos: 3000, ingresosPrev: 2500, deuda: 300, caja: 200, patrimonio: 2000, depreciacion: 100 });
    const t = [...calcular(c, S).map((i) => i.lectura + i.referencia), ...etiquetas(calcular(c, S), c, S).map((e) => e.texto)].join(" ");
    expect(t).not.toMatch(/comprar|vender|recomend/i);
  });
});

describe("fundamentos: SEC", () => {
  const h = (end: string, val: number, extra = {}) => ({ end, val, form: "10-K", start: `${Number(end.slice(0, 4)) - 1}${end.slice(4)}`, filed: end, ...extra });
  const f = {
    entityName: "ACME",
    facts: {
      dei: { EntityCommonStockSharesOutstanding: { units: { shares: [{ end: "2025-12-31", val: 2_000_000_000, form: "10-K" }] } } },
      "us-gaap": {
        Revenues: { units: { USD: [h("2024-12-31", 8e9), h("2025-12-31", 10e9), h("2025-09-30", 3e9, { form: "10-Q", start: "2025-07-01" })] } },
        NetIncomeLoss: { units: { USD: [h("2025-12-31", 1e9)] } },
        PaymentsToAcquirePropertyPlantAndEquipment: { units: { USD: [h("2025-12-31", -5e8)] } },
        StockholdersEquity: { units: { USD: [{ end: "2025-12-31", val: 4e9, form: "10-K" }] } },
      },
    },
  };
  it("extrae cifras anuales en millones y descarta trimestres", () => {
    const r = cifrasDesdeSec(f);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.cifras.ingresos).toBe(10000);
    expect(r.cifras.ingresosPrev).toBe(8000);
    expect(r.cifras.acciones).toBe(2000);
    expect(r.cifras.capex).toBe(500);
    expect(r.cifras.patrimonio).toBe(4000);
    expect(r.faltan).toContain("cfo");
  });
  it("rechaza respuestas vacías", () => {
    expect(cifrasDesdeSec({} as never).ok).toBe(false);
    expect(cifrasDesdeSec({ facts: {} }).ok).toBe(false);
  });
});
