import { numero, pesos, porcentaje, rangoPesos, uf as fUf } from "../formato";
import { valor } from "../datos";
import type { Contexto, Entrada, Salida, Faltan, Aviso } from "../tipos";
import { bool, num } from "./comunes";

/** Cuota mensual de un crédito con tasa anual nominal (se divide en 12) y plazo en años. */
export function cuota(capital: number, tasaAnualPct: number, anios: number): number {
  const n = Math.round(anios * 12);
  if (capital <= 0 || n <= 0) return 0;
  const r = tasaAnualPct / 100 / 12;
  if (r === 0) return capital / n;
  return (capital * r) / (1 - Math.pow(1 + r, -n));
}

export type DesgloseCompra = {
  pie: number;
  credito: number;
  timbres: number;
  notaria: [number, number];
  conservador: [number, number];
  tasacion: [number, number];
  estudio: [number, number];
  gastosMin: number;
  gastosMax: number;
};

export function costoCompra(p: { precio: number; piePct: number; conCredito: boolean; plazoMeses: number; uf: number }): DesgloseCompra {
  const pie = p.conCredito ? (p.precio * p.piePct) / 100 : p.precio;
  const credito = p.conCredito ? Math.max(0, p.precio - pie) : 0;
  const tasaTimbres = Math.min(valor("timbres_tasa_mensual") * Math.max(1, p.plazoMeses), valor("timbres_tope"));
  const timbres = credito * tasaTimbres;
  const rango = (min: string, max: string): [number, number] => [valor(min) * p.uf, valor(max) * p.uf];
  const notaria = rango("notaria_uf_min", "notaria_uf_max");
  const conservador: [number, number] = [p.precio * valor("conservador_pct_min"), p.precio * valor("conservador_pct_max")];
  const tasacion: [number, number] = p.conCredito ? rango("tasacion_uf_min", "tasacion_uf_max") : [0, 0];
  const estudio = rango("estudio_titulos_uf_min", "estudio_titulos_uf_max");
  return {
    pie,
    credito,
    timbres,
    notaria,
    conservador,
    tasacion,
    estudio,
    gastosMin: timbres + notaria[0] + conservador[0] + tasacion[0] + estudio[0],
    gastosMax: timbres + notaria[1] + conservador[1] + tasacion[1] + estudio[1],
  };
}

export function calcularCostoCompra(e: Entrada, ctx: Contexto): Salida | Faltan {
  const precio = num(e, "precio");
  if (!precio || precio <= 0) return { faltan: ["precio"] };
  const conCredito = bool(e, "credito", true);
  const piePct = num(e, "pie") ?? 20;
  const plazo = num(e, "plazo") ?? 25;
  const d = costoCompra({ precio, piePct, conCredito, plazoMeses: plazo * 12, uf: ctx.uf });
  const total: [number, number] = [d.pie + d.gastosMin, d.pie + d.gastosMax];
  const avisos: Aviso[] = [
    { nivel: "atencion", texto: "Notaría, Conservador, tasación y estudio de títulos son rangos de referencia de mercado, no aranceles oficiales. Pide cotización y consulta a tu Conservador." },
  ];
  if (!conCredito) avisos.push({ nivel: "info", texto: "Sin crédito no hay impuesto de timbres ni tasación del banco; el estudio de títulos sigue siendo recomendable." });
  return {
    principal: { etiqueta: "Necesitas en caja", valor: rangoPesos(total[0], total[1]), nota: `Gastos aparte del precio: ${rangoPesos(d.gastosMin, d.gastosMax)}` },
    filas: [
      { etiqueta: conCredito ? `Pie (${numero(piePct, 0)} %)` : "Precio al contado", valor: pesos(d.pie) },
      ...(conCredito ? [{ etiqueta: "Crédito", valor: pesos(d.credito) }] : []),
      { etiqueta: "Impuesto de timbres y estampillas", valor: pesos(d.timbres), nota: conCredito ? `${porcentaje(Math.min(valor("timbres_tasa_mensual") * plazo * 12, valor("timbres_tope")), 3)} del crédito` : undefined },
      { etiqueta: "Notaría", valor: rangoPesos(...d.notaria) },
      { etiqueta: "Conservador de Bienes Raíces", valor: rangoPesos(...d.conservador) },
      ...(conCredito ? [{ etiqueta: "Tasación", valor: rangoPesos(...d.tasacion) }] : []),
      { etiqueta: "Estudio de títulos", valor: rangoPesos(...d.estudio) },
      { etiqueta: "Seguros", valor: "Van en el dividendo", nota: "Desgravamen e incendio/sismo los cobra el banco mes a mes." },
    ],
    avisos,
    como: [
      `Pie y crédito salen del precio y del porcentaje de pie (${fUf(d.pie / ctx.uf)} de pie con UF a ${pesos(ctx.uf)}).`,
      "Timbres: 0,066 % mensual del crédito por cada mes del plazo, con tope de 0,8 %.",
      "Notaría, tasación y estudio de títulos: rango en UF convertido a pesos con la UF de hoy.",
      "Conservador: rango como porcentaje del precio.",
    ],
    parametros: ["timbres_tasa_mensual", "timbres_tope", "notaria_uf_min", "notaria_uf_max", "tasacion_uf_min", "tasacion_uf_max", "estudio_titulos_uf_min", "estudio_titulos_uf_max", "conservador_pct_min", "conservador_pct_max"],
    resumen: [`Costo real de compra: necesitas en caja ${rangoPesos(total[0], total[1])} (pie ${pesos(d.pie)} más gastos ${rangoPesos(d.gastosMin, d.gastosMax)}).`],
  };
}

export function calcularAlcanza(e: Entrada, ctx: Contexto): Salida | Faltan {
  const precio = num(e, "precio");
  const tasa = num(e, "tasa");
  const plazo = num(e, "plazo");
  const falta = [!precio && "precio", tasa === null && "tasa", !plazo && "plazo"].filter(Boolean) as string[];
  if (falta.length) return { faltan: falta };
  const piePct = num(e, "pie") ?? 20;
  const pct = (num(e, "pctIngreso") ?? valor("dividendo_ingreso_max") * 100) / 100;
  const credito = precio! * (1 - piePct / 100);
  const dividendo = cuota(credito, tasa!, plazo!);
  const ingresoNecesario = pct > 0 ? dividendo / pct : 0;
  const ingreso = num(e, "ingreso");
  const renta = num(e, "renta");
  const filas = [
    { etiqueta: "Crédito", valor: pesos(credito), nota: `${fUf(credito / ctx.uf)} con la UF de hoy` },
    { etiqueta: "Pie", valor: pesos(precio! - credito) },
    { etiqueta: "Dividendo mensual estimado", valor: pesos(dividendo), destacado: true },
    { etiqueta: `Ingreso mensual necesario (dividendo = ${porcentaje(pct, 0)} del ingreso)`, valor: pesos(ingresoNecesario), destacado: true },
  ];
  const avisos: Aviso[] = [
    { nivel: "atencion", texto: "La tasa es un supuesto tuyo: usa la de tu cotización. El dividendo real sube y baja con la UF y no incluye seguros." },
  ];
  if (ingreso) {
    const alcanza = ingreso >= ingresoNecesario;
    filas.push({ etiqueta: "Tu ingreso", valor: pesos(ingreso), nota: alcanza ? "Te alcanza con este criterio" : `Te faltan ${pesos(ingresoNecesario - ingreso)} al mes` });
    avisos.push({ nivel: alcanza ? "info" : "alerta", texto: alcanza ? "Con tu ingreso, el dividendo cabe dentro del porcentaje elegido." : "Con tu ingreso, el dividendo supera el porcentaje elegido: prueba con más pie, más plazo o un precio menor." });
  }
  if (renta) {
    const dif = dividendo - renta;
    filas.push({ etiqueta: "Arriendo equivalente", valor: pesos(renta) });
    filas.push({ etiqueta: dif > 0 ? "Comprar cuesta más al mes que arrendar" : "Comprar cuesta menos al mes que arrendar", valor: pesos(Math.abs(dif)), destacado: true });
    avisos.push({ nivel: "info", texto: "Comparación mensual simple: no incluye contribuciones, mantención, plusvalía ni lo que rendiría tu pie invertido." });
  }
  return {
    principal: { etiqueta: "Dividendo mensual estimado", valor: pesos(dividendo), nota: `Ingreso necesario: ${pesos(ingresoNecesario)}`, tono: ingreso ? (ingreso >= ingresoNecesario ? "ok" : "alerta") : undefined },
    filas,
    avisos,
    como: [
      "Crédito = precio menos el pie.",
      "Dividendo con la fórmula de cuota fija: la tasa anual se divide en 12 y se aplica al plazo en meses.",
      "Ingreso necesario = dividendo ÷ porcentaje del ingreso que destinas al dividendo (los bancos suelen mirar cerca de un cuarto; cada uno define el suyo).",
    ],
    parametros: ["dividendo_ingreso_max"],
    resumen: [`¿Me alcanza?: dividendo estimado ${pesos(dividendo)}; ingreso necesario ${pesos(ingresoNecesario)}.`],
  };
}
