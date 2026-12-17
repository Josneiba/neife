import { numero, pesos, rangoPesos } from "../formato";
import type { Aviso, Contexto, Entrada, Faltan, Fila, Salida } from "../tipos";
import { filas, mediana, num, txt } from "./comunes";
import { nombreComuna } from "../datos";

export type Comparable = { precio: number; superficie: number; antiguedad?: number; piso?: number; estac?: number; bodega?: number };
export type Ajustes = { pctAntiguedad: number; pctPiso: number; valorEstac: number; valorBodega: number };
export type Sujeto = { superficie: number; antiguedad?: number; piso?: number; estac?: number; bodega?: number };

export type ResultadoValor = {
  usados: { precioAjustado: number; valorM2: number }[];
  valorM2Mediana: number;
  centro: number;
  minimo: number;
  maximo: number;
  descartados: number;
};

export function ajustarComparable(c: Comparable, s: Sujeto, a: Ajustes): number {
  let p = c.precio;
  p += ((s.estac ?? 0) - (c.estac ?? 0)) * a.valorEstac;
  p += ((s.bodega ?? 0) - (c.bodega ?? 0)) * a.valorBodega;
  if (s.antiguedad !== undefined && c.antiguedad !== undefined) p += c.precio * (a.pctAntiguedad / 100) * (c.antiguedad - s.antiguedad);
  if (s.piso !== undefined && c.piso !== undefined) p += c.precio * (a.pctPiso / 100) * (s.piso - c.piso);
  return p;
}

/** Valor por m² con la mediana, descartando el más bajo y el más alto cuando hay 5 o más comparables. */
export function valorPorComparables(cs: Comparable[], s: Sujeto, a: Ajustes): ResultadoValor | null {
  const validos = cs.filter((c) => c.precio > 0 && c.superficie > 0);
  if (validos.length < 3 || s.superficie <= 0) return null;
  const todos = validos.map((c) => {
    const precioAjustado = ajustarComparable(c, s, a);
    return { precioAjustado, valorM2: precioAjustado / c.superficie };
  });
  const ordenados = [...todos].sort((x, y) => x.valorM2 - y.valorM2);
  const usados = ordenados.length >= 5 ? ordenados.slice(1, -1) : ordenados;
  const m2 = mediana(usados.map((u) => u.valorM2));
  return {
    usados,
    valorM2Mediana: m2,
    centro: m2 * s.superficie,
    minimo: usados[0].valorM2 * s.superficie,
    maximo: usados[usados.length - 1].valorM2 * s.superficie,
    descartados: todos.length - usados.length,
  };
}

function leerComparables(e: Entrada, detallado: boolean): Comparable[] {
  return filas(e, "comparables").map((f) => {
    const g = (k: string) => num(f as Entrada, k);
    return {
      precio: g("precio") ?? 0,
      superficie: g("superficie") ?? 0,
      ...(detallado ? { antiguedad: g("antiguedad") ?? undefined, piso: g("piso") ?? undefined, estac: g("estac") ?? 0, bodega: g("bodega") ?? 0 } : {}),
    };
  });
}

export function calcularValor(e: Entrada, ctx: Contexto): Salida | Faltan {
  const modoArriendo = txt(e, "objetivo") === "arriendo";
  const detallado = txt(e, "modo") === "detallado";
  const superficie = num(e, "superficie");
  const cs = leerComparables(e, detallado);
  const validos = cs.filter((c) => c.precio > 0 && c.superficie > 0).length;
  if (!superficie || validos < 3) return { faltan: [!superficie ? "superficie" : "", validos < 3 ? "comparables" : ""].filter(Boolean) };
  const sujeto: Sujeto = detallado
    ? { superficie, antiguedad: num(e, "antiguedad") ?? undefined, piso: num(e, "piso") ?? undefined, estac: num(e, "estac") ?? 0, bodega: bool(e) }
    : { superficie };
  const ajustes: Ajustes = { pctAntiguedad: num(e, "pctAntiguedad") ?? 0, pctPiso: num(e, "pctPiso") ?? 0, valorEstac: num(e, "valorEstac") ?? 0, valorBodega: num(e, "valorBodega") ?? 0 };
  const r = valorPorComparables(cs, sujeto, ajustes);
  if (!r) return { faltan: ["comparables"] };
  const unidad = modoArriendo ? "renta mensual" : "valor";
  const avisos: Aviso[] = [
    { nivel: "atencion", texto: "Es un rango que tú armas con los comparables que ingresaste, no una tasación. Úsalo para conversar un precio, no como cifra oficial." },
  ];
  if (validos < 5) avisos.push({ nivel: "info", texto: "Con menos de 5 comparables no se descartan extremos: el resultado es más sensible a un dato raro." });
  if (r.descartados) avisos.push({ nivel: "info", texto: "Se descartó el comparable más barato y el más caro por m²." });
  const avaluo = num(e, "avaluo");
  const valorProp = num(e, "valorPropiedad");
  const filasR: Fila[] = [
    { etiqueta: `${modoArriendo ? "Renta" : "Valor"} por m² (mediana)`, valor: pesos(r.valorM2Mediana) },
    { etiqueta: `${modoArriendo ? "Renta mínima" : "Mínimo aceptable"}`, valor: pesos(r.minimo) },
    { etiqueta: `${modoArriendo ? "Renta de salida" : "Precio de salida"}`, valor: pesos(r.maximo) },
    { etiqueta: "Comparables usados", valor: `${r.usados.length} de ${validos}` },
  ];
  if (!modoArriendo && avaluo) filasR.push({ etiqueta: "Valor central frente al avalúo fiscal", valor: `${numero(r.centro / avaluo, 2)} veces`, nota: "Avalúo del certificado de contribuciones" });
  if (modoArriendo && valorProp) filasR.push({ etiqueta: "Renta anual ÷ valor de la propiedad", valor: `${numero(((r.centro * 12) / valorProp) * 100, 2)} %`, nota: "Solo informativo: compáralo con lo que tú esperas" });
  const comuna = nombreComuna(ctx.compartidos.comuna);
  return {
    principal: { etiqueta: `${modoArriendo ? "Renta sugerida" : "Valor central"}${comuna ? ` en ${comuna}` : ""}`, valor: pesos(r.centro), nota: `Rango ${rangoPesos(r.minimo, r.maximo)}` },
    filas: filasR,
    avisos,
    como: [
      "1. Reúne de 3 a 8 comparables del mismo barrio, con precio, superficie y estado.",
      "2. Si usas el modo detallado, cada comparable se ajusta por antigüedad, piso, estacionamiento y bodega con los ajustes que tú defines.",
      `3. Se calcula el ${unidad} por m² de cada uno y se toma la mediana, descartando los extremos cuando hay 5 o más.`,
      "4. Contrasta con el avalúo fiscal del certificado de contribuciones y, si hay crédito, con la tasación del banco.",
      `5. Fija un rango: ${modoArriendo ? "renta de salida y mínima" : "precio de salida y mínimo aceptable"}.`,
    ],
    documento: {
      titulo: modoArriendo ? "Informe de renta con comparables" : "Informe de valor con comparables",
      subtitulo: [txt(e, "propiedad"), comuna].filter(Boolean).join(" · ") || undefined,
      archivo: modoArriendo ? "informe-renta" : "informe-valor",
      bloques: [
        { t: "cifra", etiqueta: modoArriendo ? "Renta sugerida" : "Valor central", valor: pesos(r.centro), nota: `Rango ${rangoPesos(r.minimo, r.maximo)}` },
        { t: "tabla", filas: filasR.map((f) => [f.etiqueta, f.valor] as [string, string]) },
        { t: "h", texto: "Comparables considerados" },
        { t: "tabla", filas: r.usados.map((u, i) => [`Comparable ${i + 1}`, `${pesos(u.precioAjustado)} ajustado · ${pesos(u.valorM2)} por m²`] as [string, string]) },
        { t: "aviso", texto: "Rango construido con comparables ingresados por quien elabora el informe. No es una tasación ni reemplaza la del banco." },
      ],
    },
    resumen: [`${modoArriendo ? "Renta sugerida" : "Valor central"}: ${pesos(r.centro)} (rango ${rangoPesos(r.minimo, r.maximo)}).`],
  };
}

function bool(e: Entrada): number {
  return e["bodega"] === true ? 1 : 0;
}
