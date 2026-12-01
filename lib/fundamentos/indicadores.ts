import type { Banda, Cifras, Etiqueta, Grupo, Indicador, Supuestos } from "./tipos";

/**
 * Indicadores clásicos de análisis fundamental, calculados con ecuaciones a la vista. Cada uno dice qué indica el número
 * (no qué hacer). Los umbrales son referencias generales: cambian por sector, por eso cada indicador los muestra.
 */
const fmt = (x: number, d = 2) => x.toLocaleString("es-CL", { maximumFractionDigits: d });
const pct = (x: number, d = 1) => `${fmt(x, d)} %`;
const mm = (x: number) => `${fmt(x, Math.abs(x) >= 100 ? 0 : 1)} M`;

export type Derivados = {
  mcap: number | null; ev: number | null; eps: number | null; bvps: number | null; fcf: number | null; ebitda: number | null; ebit: number | null;
  crecIng: number | null; gasto: number | null; capital: number | null; deudaNeta: number | null;
};

export function derivar(c: Cifras): Derivados {
  const mcap = c.precio !== null && c.acciones !== null && c.acciones > 0 ? c.precio * c.acciones : null;
  const ev = mcap !== null && c.deuda !== null && c.caja !== null ? mcap + c.deuda - c.caja : null;
  const eps = c.utilNeta !== null && c.acciones !== null && c.acciones > 0 ? c.utilNeta / c.acciones : null;
  const bvps = c.patrimonio !== null && c.acciones !== null && c.acciones > 0 ? c.patrimonio / c.acciones : null;
  const fcf = c.cfo !== null && c.capex !== null ? c.cfo - c.capex : null;
  const ebit = c.utilOperativa;
  const ebitda = ebit !== null && c.depreciacion !== null ? ebit + c.depreciacion : null;
  const crecIng = c.ingresos !== null && c.ingresosPrev !== null && c.ingresosPrev > 0 ? (c.ingresos / c.ingresosPrev - 1) * 100 : null;
  const gasto = c.capex !== null ? c.capex + (c.id ?? 0) : null;
  const capital = c.patrimonio !== null && c.deuda !== null && c.caja !== null ? c.patrimonio + c.deuda - c.caja : null;
  const deudaNeta = c.deuda !== null && c.caja !== null ? c.deuda - c.caja : null;
  return { mcap, ev, eps, bvps, fcf, ebitda, ebit, crecIng, gasto, capital, deudaNeta };
}

// ---------- Modelo de flujo descontado (se usa «al revés») ----------

/** Valor presente de un flujo que crece a `g` durante `n` años y luego a `gt` para siempre. Todo en tasas decimales. */
export function valorDcf(fcf: number, g: number, r: number, gt: number, n = 10): number {
  let v = 0;
  let f = fcf;
  for (let t = 1; t <= n; t++) {
    f *= 1 + g;
    v += f / (1 + r) ** t;
  }
  return v + (f * (1 + gt)) / (r - gt) / (1 + r) ** n;
}

/** ¿Qué crecimiento anual del flujo durante 10 años justifica el precio de hoy? Búsqueda por bisección. */
export function crecimientoImplicito(fcf: number, mcap: number, r: number, gt: number, n = 10): { g: number; limite: "menor" | "mayor" | null } | null {
  if (!(fcf > 0) || !(mcap > 0) || !(r > gt)) return null;
  const lo0 = -0.3, hi0 = 0.8;
  if (valorDcf(fcf, lo0, r, gt, n) > mcap) return { g: lo0, limite: "menor" };
  if (valorDcf(fcf, hi0, r, gt, n) < mcap) return { g: hi0, limite: "mayor" };
  let lo = lo0, hi = hi0;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (valorDcf(fcf, mid, r, gt, n) < mcap) lo = mid; else hi = mid;
  }
  return { g: (lo + hi) / 2, limite: null };
}

// ---------- Indicadores ----------

type Hecho = { id: string; grupo: Grupo; nombre: string; formula: string; referencia: string };
const sinDato = (h: Hecho, falta: string): Indicador => ({ ...h, calculo: null, valor: null, texto: "sin dato", banda: "sin_dato", lectura: `No se puede calcular: faltan o no hay ${falta}.` });
const hecho = (h: Hecho, calculo: string, valor: number, texto: string, banda: Banda, lectura: string): Indicador => ({ ...h, calculo, valor, texto, banda, lectura });
/** Menor es mejor (valoración, deuda). */
const menor = (v: number, bien: number, mal: number): Banda => (v < bien ? "bien" : v <= mal ? "medio" : "mal");
/** Mayor es mejor (márgenes, retornos). */
const mayor = (v: number, mal: number, bien: number): Banda => (v > bien ? "bien" : v >= mal ? "medio" : "mal");

export function calcular(c: Cifras, s: Supuestos): Indicador[] {
  const d = derivar(c);
  const out: Indicador[] = [];
  const r = s.retornoExigido / 100, gt = s.crecimientoTerminal / 100;

  // ----- Valoración: ¿cuánto cuesta lo que gana la empresa? -----
  const pe: Hecho = { id: "pe", grupo: "valoracion", nombre: "P/E (precio sobre utilidad)", formula: "P/E = precio ÷ utilidad por acción", referencia: "Referencia general: menos de 15 baja, 15 a 25 media, más de 25 alta. Cambia por sector." };
  if (c.precio === null || d.eps === null) out.push(sinDato(pe, "el precio, las acciones o la utilidad neta"));
  else if (d.eps <= 0) out.push({ ...pe, calculo: `utilidad por acción = ${fmt(d.eps)}`, valor: null, texto: "no aplica", banda: "mal", lectura: "La empresa no tuvo utilidades en el último año: el P/E no se puede usar y el precio se apoya en lo que se espera a futuro." });
  else {
    const v = c.precio / d.eps;
    out.push(hecho(pe, `${fmt(c.precio)} ÷ ${fmt(d.eps)}`, v, `${fmt(v, 1)}×`, menor(v, 15, 25), v < 15 ? "El precio equivale a pocas veces la utilidad anual: valoración baja frente al mercado en general." : v <= 25 ? "Valoración en un rango medio: ni barata ni exigente." : `El precio equivale a ${fmt(v, 0)} años de utilidad: valoración exigente; el mercado espera mucho crecimiento.`));
  }

  const peg: Hecho = { id: "peg", grupo: "valoracion", nombre: "PEG (P/E ajustado por crecimiento)", formula: "PEG = P/E ÷ crecimiento anual (%)", referencia: "Menos de 1 baja, 1 a 2 media, más de 2 alta." };
  const crec = s.crecimientoEsperado;
  if (c.precio === null || d.eps === null || d.eps <= 0) out.push(sinDato(peg, "utilidades positivas"));
  else if (crec === null || crec <= 0) out.push(sinDato(peg, "un crecimiento esperado positivo de las ganancias (escríbelo en «crecimiento esperado»)"));
  else {
    const v = c.precio / d.eps / crec;
    out.push(hecho(peg, `${fmt(c.precio / d.eps, 1)} ÷ ${fmt(crec, 1)}`, v, fmt(v), menor(v, 1, 2), `Con tu supuesto de crecimiento de ganancias de ${pct(crec)} al año, el P/E ${v < 1 ? "queda bajo lo que ese crecimiento justificaría" : v <= 2 ? "queda en línea con ese crecimiento" : "queda muy por encima de lo que ese crecimiento justificaría"}.`));
  }

  const ps: Hecho = { id: "ps", grupo: "valoracion", nombre: "P/S (valor de mercado sobre ingresos)", formula: "P/S = valor de mercado ÷ ingresos", referencia: "Menos de 2 baja, 2 a 8 media, más de 8 alta. Muy dependiente del margen." };
  if (d.mcap === null || c.ingresos === null || c.ingresos <= 0) out.push(sinDato(ps, "el valor de mercado o los ingresos"));
  else {
    const v = d.mcap / c.ingresos;
    out.push(hecho(ps, `${mm(d.mcap)} ÷ ${mm(c.ingresos)}`, v, `${fmt(v, 1)}×`, menor(v, 2, 8), `El mercado valora la empresa en ${fmt(v, 1)} veces sus ventas anuales.`));
  }

  const pb: Hecho = { id: "pb", grupo: "valoracion", nombre: "P/B (precio sobre valor libro)", formula: "P/B = valor de mercado ÷ patrimonio", referencia: "Menos de 1,5 baja, 1,5 a 4 media, más de 4 alta." };
  if (d.mcap === null || c.patrimonio === null) out.push(sinDato(pb, "el patrimonio"));
  else if (c.patrimonio <= 0) out.push({ ...pb, calculo: `patrimonio = ${mm(c.patrimonio)}`, valor: null, texto: "no aplica", banda: "info", lectura: "El patrimonio es cero o negativo (a veces por recompras de acciones): el P/B no es comparable." });
  else {
    const v = d.mcap / c.patrimonio;
    out.push(hecho(pb, `${mm(d.mcap)} ÷ ${mm(c.patrimonio)}`, v, `${fmt(v, 1)}×`, menor(v, 1.5, 4), `El mercado paga ${fmt(v, 1)} veces lo que dicen los libros.`));
  }

  const ee: Hecho = { id: "ev", grupo: "valoracion", nombre: "EV/EBITDA", formula: "EV/EBITDA = (valor de mercado + deuda − caja) ÷ (utilidad operativa + depreciación)", referencia: "Menos de 10 baja, 10 a 18 media, más de 18 alta." };
  if (d.ev === null || d.ebitda === null) out.push(sinDato(ee, "la deuda, la caja, la utilidad operativa y la depreciación"));
  else if (d.ebitda <= 0) out.push({ ...ee, calculo: `EBITDA = ${mm(d.ebitda)}`, valor: null, texto: "no aplica", banda: "mal", lectura: "El EBITDA es negativo: el múltiplo no se puede usar." });
  else {
    const v = d.ev / d.ebitda;
    out.push(hecho(ee, `${mm(d.ev)} ÷ ${mm(d.ebitda)}`, v, `${fmt(v, 1)}×`, menor(v, 10, 18), `Quedarse con toda la empresa (con su deuda y descontando la caja) costaría ${fmt(v, 1)} veces su EBITDA anual.`));
  }

  const fy: Hecho = { id: "fcfy", grupo: "valoracion", nombre: "Rendimiento del flujo de caja libre", formula: "FCF yield = (flujo operativo − inversión en activos) ÷ valor de mercado", referencia: "Más de 5 % alto, 2 a 5 % medio, menos de 2 % bajo." };
  if (d.fcf === null || d.mcap === null) out.push(sinDato(fy, "el flujo operativo, la inversión en activos o el valor de mercado"));
  else {
    const v = (d.fcf / d.mcap) * 100;
    out.push(hecho(fy, `(${mm(c.cfo!)} − ${mm(c.capex!)}) ÷ ${mm(d.mcap)}`, v, pct(v), mayor(v, 2, 5), d.fcf <= 0 ? "La empresa no generó caja libre en el último año: gastó más de lo que le entró." : `Por cada 100 US$ de valor de mercado, la empresa generó ${fmt(v, 1)} US$ de caja libre al año.`));
  }

  const ey: Hecho = { id: "ey", grupo: "valoracion", nombre: "Utilidad frente a un bono", formula: "Utilidad por acción ÷ precio, comparada con la tasa libre de riesgo", referencia: "Si la utilidad rinde menos que la tasa libre, el precio ya descuenta crecimiento." };
  if (c.precio === null || d.eps === null || d.eps <= 0) out.push(sinDato(ey, "utilidades positivas y el precio"));
  else {
    const v = (d.eps / c.precio) * 100;
    out.push(hecho(ey, `${fmt(d.eps)} ÷ ${fmt(c.precio)} frente a ${pct(s.tasaLibre)}`, v, pct(v), v >= s.tasaLibre ? "bien" : v >= s.tasaLibre / 2 ? "medio" : "mal", `Las utilidades rinden ${pct(v)} del precio; un bono sin riesgo rinde ${pct(s.tasaLibre)} (tu supuesto).`));
  }

  const gr: Hecho = { id: "graham", grupo: "valoracion", nombre: "Número de Graham", formula: "√(22,5 × utilidad por acción × valor libro por acción)", referencia: "Valor «de referencia» clásico para empresas estables; no sirve para empresas de crecimiento." };
  if (c.precio === null || d.eps === null || d.bvps === null || d.eps <= 0 || d.bvps <= 0) out.push(sinDato(gr, "utilidad y patrimonio positivos"));
  else {
    const v = Math.sqrt(22.5 * d.eps * d.bvps);
    out.push(hecho(gr, `√(22,5 × ${fmt(d.eps)} × ${fmt(d.bvps)})`, v, `US$ ${fmt(v)}`, c.precio <= v ? "bien" : c.precio <= v * 1.5 ? "medio" : "mal", `El valor de referencia es US$ ${fmt(v)} y el precio es US$ ${fmt(c.precio)} (${pct((c.precio / v - 1) * 100, 0)} ${c.precio <= v ? "bajo o igual" : "sobre"} ese valor).`));
  }

  // ----- Expectativas: ¿cuánto crecimiento ya está en el precio? -----
  const dc: Hecho = { id: "dcf", grupo: "expectativas", nombre: "Crecimiento que descuenta el precio", formula: "g tal que el valor presente de 10 años de flujo que crece a g (y luego a la tasa terminal) iguala al valor de mercado", referencia: "Se compara con lo que la empresa ha crecido: si el precio exige mucho más, las expectativas son altas." };
  const base = d.fcf !== null && d.fcf > 0 ? d.fcf : c.utilNeta !== null && c.utilNeta > 0 ? c.utilNeta : null;
  const baseTxt = d.fcf !== null && d.fcf > 0 ? "caja libre" : "utilidad neta";
  if (d.mcap === null || base === null) out.push(sinDato(dc, "un flujo de caja libre o una utilidad positivos y el valor de mercado"));
  else if (!(r > gt)) out.push(sinDato(dc, "un retorno exigido mayor que el crecimiento terminal"));
  else {
    const ci = crecimientoImplicito(base, d.mcap, r, gt)!;
    const g = ci.g * 100;
    const ref = d.crecIng !== null ? Math.max(d.crecIng, 5) : null;
    const alto = g > 15 && (ref === null || g > 1.5 * ref);
    const banda: Banda = g <= 8 ? "bien" : alto || g > 20 ? "mal" : g <= 15 ? "medio" : "medio";
    const lim = ci.limite === "menor" ? "menos de " : ci.limite === "mayor" ? "más de " : "";
    out.push(hecho(dc, `${baseTxt} ${mm(base)}, retorno exigido ${pct(s.retornoExigido)}, crecimiento terminal ${pct(s.crecimientoTerminal)}`, g, `${lim}${pct(g)} al año`, banda, `Para justificar el precio actual, la ${baseTxt} tendría que ${g < 0 ? "variar" : "crecer"} ${lim}${pct(g)} al año durante 10 años${d.crecIng !== null ? `; los ingresos crecieron ${pct(d.crecIng)} el último año` : ""}. ${alto ? "Es mucho más de lo que la empresa ha mostrado: expectativas altas." : g <= 8 ? "Es una exigencia moderada." : "Es una exigencia considerable, pero no extrema."}`));
  }

  // ----- Calidad: ¿qué tan bien gana dinero? -----
  const mo: Hecho = { id: "mo", grupo: "calidad", nombre: "Margen operativo", formula: "Utilidad operativa ÷ ingresos", referencia: "Más de 20 % alto, 8 a 20 % medio, menos de 8 % bajo. Muy distinto por sector." };
  if (c.utilOperativa === null || c.ingresos === null || c.ingresos <= 0) out.push(sinDato(mo, "la utilidad operativa y los ingresos"));
  else { const v = (c.utilOperativa / c.ingresos) * 100; out.push(hecho(mo, `${mm(c.utilOperativa)} ÷ ${mm(c.ingresos)}`, v, pct(v), mayor(v, 8, 20), `De cada 100 US$ que vende, ${fmt(v, 1)} quedan como utilidad operativa.`)); }

  const mn: Hecho = { id: "mn", grupo: "calidad", nombre: "Margen neto", formula: "Utilidad neta ÷ ingresos", referencia: "Más de 15 % alto, 5 a 15 % medio, menos de 5 % bajo." };
  if (c.utilNeta === null || c.ingresos === null || c.ingresos <= 0) out.push(sinDato(mn, "la utilidad neta y los ingresos"));
  else { const v = (c.utilNeta / c.ingresos) * 100; out.push(hecho(mn, `${mm(c.utilNeta)} ÷ ${mm(c.ingresos)}`, v, pct(v), mayor(v, 5, 15), `De cada 100 US$ que vende, ${fmt(v, 1)} quedan como utilidad final.`)); }

  const mb: Hecho = { id: "mb", grupo: "calidad", nombre: "Margen bruto", formula: "Utilidad bruta ÷ ingresos", referencia: "Más de 50 % alto, 25 a 50 % medio, menos de 25 % bajo." };
  if (c.utilBruta === null || c.ingresos === null || c.ingresos <= 0) out.push(sinDato(mb, "la utilidad bruta (opcional)"));
  else { const v = (c.utilBruta / c.ingresos) * 100; out.push(hecho(mb, `${mm(c.utilBruta)} ÷ ${mm(c.ingresos)}`, v, pct(v), mayor(v, 25, 50), `Después del costo directo de lo que vende, quedan ${fmt(v, 1)} de cada 100 US$.`)); }

  const roe: Hecho = { id: "roe", grupo: "calidad", nombre: "ROE (retorno sobre patrimonio)", formula: "Utilidad neta ÷ patrimonio", referencia: "Más de 15 % alto, 8 a 15 % medio, menos de 8 % bajo." };
  if (c.utilNeta === null || c.patrimonio === null) out.push(sinDato(roe, "la utilidad neta y el patrimonio"));
  else if (c.patrimonio <= 0) out.push({ ...roe, calculo: `patrimonio = ${mm(c.patrimonio)}`, valor: null, texto: "no aplica", banda: "info", lectura: "El patrimonio es cero o negativo: el ROE no es comparable." });
  else { const v = (c.utilNeta / c.patrimonio) * 100; out.push(hecho(roe, `${mm(c.utilNeta)} ÷ ${mm(c.patrimonio)}`, v, pct(v), mayor(v, 8, 15), `Por cada 100 US$ de patrimonio, la empresa ganó ${fmt(v, 1)} US$ en el año.`)); }

  const roic: Hecho = { id: "roic", grupo: "calidad", nombre: "ROIC (retorno sobre el capital invertido)", formula: "Utilidad operativa × (1 − impuesto) ÷ (patrimonio + deuda − caja)", referencia: "Más de 12 % alto, 7 a 12 % medio, menos de 7 % bajo." };
  if (c.utilOperativa === null || d.capital === null) out.push(sinDato(roic, "la utilidad operativa, el patrimonio, la deuda y la caja"));
  else if (d.capital <= 0) out.push({ ...roic, calculo: `capital invertido = ${mm(d.capital)}`, valor: null, texto: "no aplica", banda: "info", lectura: "El capital invertido neto es cero o negativo: el ROIC no es comparable." });
  else { const v = ((c.utilOperativa * (1 - s.impuesto / 100)) / d.capital) * 100; out.push(hecho(roic, `${mm(c.utilOperativa)} × ${fmt(1 - s.impuesto / 100, 2)} ÷ ${mm(d.capital)}`, v, pct(v), mayor(v, 7, 12), `Cada 100 US$ puestos en el negocio rinden ${fmt(v, 1)} US$ después de impuestos.`)); }

  const cr: Hecho = { id: "crec", grupo: "calidad", nombre: "Crecimiento de ingresos", formula: "Ingresos ÷ ingresos del año anterior − 1", referencia: "Más de 15 % alto, 5 a 15 % medio, menos de 5 % bajo." };
  if (d.crecIng === null) out.push(sinDato(cr, "los ingresos de este año y del anterior"));
  else out.push(hecho(cr, `${mm(c.ingresos!)} ÷ ${mm(c.ingresosPrev!)} − 1`, d.crecIng, pct(d.crecIng), mayor(d.crecIng, 5, 15), `Los ingresos ${d.crecIng >= 0 ? "crecieron" : "cayeron"} ${pct(Math.abs(d.crecIng))} frente al año anterior.`));

  const cg: Hecho = { id: "cg", grupo: "calidad", nombre: "Calidad de las ganancias", formula: "Flujo de caja operativo ÷ utilidad neta", referencia: "1 o más indica que la utilidad se convierte en caja; menos de 0,7 es una señal de alerta." };
  if (c.cfo === null || c.utilNeta === null) out.push(sinDato(cg, "el flujo operativo y la utilidad neta"));
  else if (c.utilNeta <= 0) out.push({ ...cg, calculo: `utilidad neta = ${mm(c.utilNeta)}`, valor: null, texto: "no aplica", banda: "info", lectura: "Sin utilidad positiva no se puede medir cuánto se convierte en caja." });
  else { const v = c.cfo / c.utilNeta; out.push(hecho(cg, `${mm(c.cfo)} ÷ ${mm(c.utilNeta)}`, v, `${fmt(v)}×`, mayor(v, 0.7, 1), v >= 1 ? "La utilidad contable se respalda con caja." : "La caja que entra es menor que la utilidad contable: conviene mirar por qué.")); }

  const r40: Hecho = { id: "r40", grupo: "calidad", nombre: "Regla del 40", formula: "Crecimiento de ingresos (%) + margen de caja libre (%)", referencia: "40 o más indica un equilibrio sano entre crecer y generar caja (se usa en empresas de crecimiento)." };
  if (d.crecIng === null || d.fcf === null || c.ingresos === null || c.ingresos <= 0) out.push(sinDato(r40, "el crecimiento de ingresos y la caja libre"));
  else { const mf = (d.fcf / c.ingresos) * 100; const v = d.crecIng + mf; out.push(hecho(r40, `${fmt(d.crecIng, 1)} + ${fmt(mf, 1)}`, v, fmt(v, 0), mayor(v, 20, 40), `Crecimiento de ${pct(d.crecIng)} y margen de caja libre de ${pct(mf)} suman ${fmt(v, 0)}.`)); }

  // ----- Gasto e inversión: ¿lo que invierte se respalda? -----
  const gi: Hecho = { id: "gasto", grupo: "gasto", nombre: "Inversión frente a la caja que genera", formula: "(Inversión en activos + I+D) ÷ flujo de caja operativo", referencia: "Hasta 0,5 se autofinancia holgado; hasta 1 se autofinancia; más de 1 invierte más de lo que genera." };
  if (d.gasto === null || c.cfo === null) out.push(sinDato(gi, "la inversión en activos y el flujo operativo"));
  else if (c.cfo <= 0) out.push({ ...gi, calculo: `flujo operativo = ${mm(c.cfo)}`, valor: null, texto: "caja negativa", banda: "mal", lectura: "La operación no genera caja: todo lo que invierte se financia con deuda, capital nuevo o reservas." });
  else {
    const v = d.gasto / c.cfo;
    out.push(hecho(gi, `(${mm(c.capex!)}${c.id !== null ? ` + ${mm(c.id)}` : ""}) ÷ ${mm(c.cfo)}`, v, `${fmt(v)}×`, menor(v, 0.5, 1), v <= 1 ? "Lo que invierte lo cubre con la caja que genera." : "Invierte más de lo que genera su operación: depende de financiamiento externo."));
  }

  const gc: Hecho = { id: "gastocrec", grupo: "gasto", nombre: "¿Ese gasto se respalda con crecimiento?", formula: "Inversión total frente a caja + crecimiento de ingresos y margen", referencia: "Invertir más de lo que se genera puede ser razonable si los ingresos crecen con fuerza y el negocio es rentable." };
  if (d.gasto === null || c.cfo === null || d.crecIng === null) out.push(sinDato(gc, "la inversión, el flujo operativo y el crecimiento de ingresos"));
  else {
    const excede = c.cfo <= 0 || d.gasto > c.cfo;
    const rentable = (c.utilOperativa ?? 0) > 0 || (c.utilBruta !== null && c.ingresos !== null && c.ingresos > 0 && c.utilBruta / c.ingresos > 0.4);
    const calc = `inversión ${mm(d.gasto)} vs. caja ${mm(c.cfo)}; ingresos ${d.crecIng >= 0 ? "+" : ""}${fmt(d.crecIng, 1)} %`;
    if (!excede) out.push(hecho(gc, calc, 1, "se autofinancia", "bien", "No hay tensión: lo que invierte cabe dentro de la caja que genera."));
    else if (d.crecIng >= 15 && rentable) out.push(hecho(gc, calc, 2, "inversión para crecer", "medio", `Invierte más de lo que genera, pero los ingresos crecen ${pct(d.crecIng)} y el negocio tiene margen: es el patrón de una inversión para el futuro. Depende de que ese crecimiento continúe.`));
    else if (d.crecIng < 10) out.push(hecho(gc, calc, 3, "gasto sin respaldo", "mal", `Invierte más de lo que genera y los ingresos crecen solo ${pct(d.crecIng)}: el gasto no se ve respaldado por crecimiento.`));
    else out.push(hecho(gc, calc, 4, "gasto con dudas", "medio", `Invierte más de lo que genera y los ingresos crecen ${pct(d.crecIng)}: el respaldo es parcial.`));
  }

  const ci: Hecho = { id: "capexing", grupo: "gasto", nombre: "Intensidad de inversión", formula: "Inversión en activos ÷ ingresos", referencia: "Menos de 5 % liviana, 5 a 15 % media, más de 15 % pesada (infraestructura, industria)." };
  if (c.capex === null || c.ingresos === null || c.ingresos <= 0) out.push(sinDato(ci, "la inversión en activos y los ingresos"));
  else { const v = (c.capex / c.ingresos) * 100; out.push(hecho(ci, `${mm(c.capex)} ÷ ${mm(c.ingresos)}`, v, pct(v), "info", `De cada 100 US$ que vende, ${fmt(v, 1)} se van a nuevos activos.`)); }

  const id: Hecho = { id: "idsobre", grupo: "gasto", nombre: "Intensidad de I+D", formula: "Investigación y desarrollo ÷ ingresos", referencia: "Dato informativo: varía mucho entre tecnología, salud e industria." };
  if (c.id === null || c.ingresos === null || c.ingresos <= 0) out.push(sinDato(id, "I+D (opcional)"));
  else { const v = (c.id / c.ingresos) * 100; out.push(hecho(id, `${mm(c.id)} ÷ ${mm(c.ingresos)}`, v, pct(v), "info", `Destina ${fmt(v, 1)} de cada 100 US$ vendidos a investigar y desarrollar.`)); }

  const dv: Hecho = { id: "payout", grupo: "gasto", nombre: "Dividendos frente a utilidad", formula: "Dividendo por acción × acciones ÷ utilidad neta", referencia: "Menos de 60 % sostenible, 60 a 100 % ajustado, más de 100 % paga más de lo que gana." };
  if (c.dividendoAccion === null || c.acciones === null || c.utilNeta === null) out.push(sinDato(dv, "el dividendo anual por acción (opcional)"));
  else if (c.dividendoAccion === 0) out.push({ ...dv, calculo: "dividendo = 0", valor: 0, texto: "sin dividendo", banda: "info", lectura: "No reparte dividendos: reinvierte o acumula sus ganancias." });
  else if (c.utilNeta <= 0) out.push({ ...dv, calculo: `utilidad neta = ${mm(c.utilNeta)}`, valor: null, texto: "no aplica", banda: "mal", lectura: "Reparte dividendos sin tener utilidades: se pagan con caja acumulada o deuda." });
  else { const v = ((c.dividendoAccion * c.acciones) / c.utilNeta) * 100; out.push(hecho(dv, `${fmt(c.dividendoAccion)} × ${fmt(c.acciones)} ÷ ${mm(c.utilNeta)}`, v, pct(v, 0), menor(v, 60, 100), `Reparte ${fmt(v, 0)} % de su utilidad${c.precio ? `; el dividendo rinde ${pct((c.dividendoAccion / c.precio) * 100, 2)} del precio` : ""}.`)); }

  // ----- Solidez: ¿resiste una mala racha? -----
  const de: Hecho = { id: "de", grupo: "solidez", nombre: "Deuda sobre patrimonio", formula: "Deuda total ÷ patrimonio", referencia: "Menos de 0,5 baja, 0,5 a 1,5 media, más de 1,5 alta." };
  if (c.deuda === null || c.patrimonio === null) out.push(sinDato(de, "la deuda y el patrimonio"));
  else if (c.patrimonio <= 0) out.push({ ...de, calculo: `patrimonio = ${mm(c.patrimonio)}`, valor: null, texto: "no aplica", banda: "mal", lectura: "El patrimonio es cero o negativo: la deuda no se puede comparar con él." });
  else { const v = c.deuda / c.patrimonio; out.push(hecho(de, `${mm(c.deuda)} ÷ ${mm(c.patrimonio)}`, v, `${fmt(v)}×`, menor(v, 0.5, 1.5), `La deuda equivale a ${fmt(v)} veces el patrimonio.`)); }

  const dn: Hecho = { id: "dneta", grupo: "solidez", nombre: "Deuda neta sobre EBITDA", formula: "(Deuda − caja) ÷ (utilidad operativa + depreciación)", referencia: "Menos de 2 baja, 2 a 4 media, más de 4 alta: años de EBITDA que tomaría pagar la deuda neta." };
  if (d.deudaNeta === null || d.ebitda === null) out.push(sinDato(dn, "la deuda, la caja y el EBITDA"));
  else if (d.deudaNeta <= 0) out.push(hecho(dn, `${mm(c.deuda!)} − ${mm(c.caja!)}`, d.deudaNeta, "caja neta", "bien", "La caja supera a la deuda: la empresa no tiene deuda neta."));
  else if (d.ebitda <= 0) out.push({ ...dn, calculo: `EBITDA = ${mm(d.ebitda)}`, valor: null, texto: "no aplica", banda: "mal", lectura: "Hay deuda neta y el EBITDA es negativo: no hay con qué pagarla desde la operación." });
  else { const v = d.deudaNeta / d.ebitda; out.push(hecho(dn, `${mm(d.deudaNeta)} ÷ ${mm(d.ebitda)}`, v, `${fmt(v, 1)} años`, menor(v, 2, 4), `Pagar la deuda neta tomaría ${fmt(v, 1)} años de EBITDA.`)); }

  const co: Hecho = { id: "cobertura", grupo: "solidez", nombre: "Cobertura de intereses", formula: "Utilidad operativa ÷ intereses pagados", referencia: "Más de 8 holgada, 3 a 8 media, menos de 3 ajustada." };
  if (c.utilOperativa === null || c.intereses === null) out.push(sinDato(co, "los intereses pagados (opcional)"));
  else if (c.intereses <= 0) out.push(hecho(co, "intereses = 0", 99, "sin intereses", "bien", "No paga intereses relevantes."));
  else { const v = c.utilOperativa / c.intereses; out.push(hecho(co, `${mm(c.utilOperativa)} ÷ ${mm(c.intereses)}`, v, `${fmt(v, 1)}×`, mayor(v, 3, 8), `La utilidad operativa cubre ${fmt(v, 1)} veces los intereses.`)); }

  return out;
}

export const GRUPOS: { id: Grupo; titulo: string; pregunta: string }[] = [
  { id: "valoracion", titulo: "Valoración", pregunta: "¿Cuánto cuesta lo que gana la empresa?" },
  { id: "expectativas", titulo: "Expectativas", pregunta: "¿Cuánto crecimiento ya está en el precio?" },
  { id: "calidad", titulo: "Calidad del negocio", pregunta: "¿Qué tan bien gana dinero?" },
  { id: "gasto", titulo: "Gasto e inversión", pregunta: "¿Lo que invierte se respalda?" },
  { id: "solidez", titulo: "Solidez financiera", pregunta: "¿Resiste una mala racha?" },
  { id: "precio", titulo: "Riesgo del precio", pregunta: "¿Cuánto rindió por cada unidad de riesgo?" },
];

/** Etiquetas cortas que resumen lo que dicen los indicadores (sin decir qué hacer). */
export function etiquetas(inds: Indicador[], c: Cifras, s: Supuestos): Etiqueta[] {
  const d = derivar(c);
  const get = (id: string) => inds.find((i) => i.id === id);
  const val = (id: string) => get(id)?.valor ?? null;
  const out: Etiqueta[] = [];
  const vals = ["pe", "ps", "pb", "ev", "fcfy", "ey", "graham"].map(get).filter((i): i is Indicador => !!i && i.banda !== "sin_dato" && i.banda !== "info");
  const malV = vals.filter((i) => i.banda === "mal").length;
  const bienV = vals.filter((i) => i.banda === "bien").length;
  const dcf = get("dcf");
  const pe = val("pe"), peg = val("peg"), g = val("dcf");
  const altas = (g !== null && g > 15 && (d.crecIng === null || g > 1.5 * Math.max(d.crecIng, 5))) || (pe !== null && pe > 40 && peg !== null && peg > 2);
  if (altas) out.push({ texto: "Expectativas muy altas: el precio descuenta mucho crecimiento", tono: "mal" });
  else if (vals.length >= 3 && bienV >= 3 && malV <= 1) out.push({ texto: "Precio atractivo según estos indicadores", tono: "bien" });
  else if (vals.length >= 3 && malV >= Math.ceil(vals.length / 2)) out.push({ texto: "Precio exigente según estos indicadores", tono: "mal" });
  else if (vals.length >= 3) out.push({ texto: "Precio en un rango medio", tono: "medio" });
  if (dcf && dcf.banda === "bien" && !altas) out.push({ texto: "El precio pide un crecimiento moderado", tono: "bien" });

  const gc = get("gastocrec");
  if (gc?.valor === 3) out.push({ texto: "Gasta más de lo que genera, sin respaldo en ventas", tono: "mal" });
  if (gc?.valor === 2) out.push({ texto: "Invierte para crecer: gasta más de lo que genera", tono: "medio" });
  if (gc?.valor === 1) out.push({ texto: "Se autofinancia", tono: "bien" });
  if (c.utilNeta !== null && c.utilNeta <= 0) out.push({ texto: "No tiene utilidades", tono: "mal" });
  const roic = val("roic"), mo = val("mo"), roe = val("roe");
  if ((roic !== null && roic > 12) || (mo !== null && mo > 20 && roe !== null && roe > 15)) out.push({ texto: "Negocio muy rentable", tono: "bien" });
  const de = val("de"), dn = val("dneta"), co = val("cobertura");
  if ((de !== null && de > 1.5) || (dn !== null && dn > 4) || (co !== null && co < 3)) out.push({ texto: "Deuda exigente", tono: "mal" });
  if (!out.length) out.push({ texto: "Faltan cifras para resumir", tono: "info" });
  void s;
  return out;
}
