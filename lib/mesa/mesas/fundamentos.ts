import { derivar } from "../../fundamentos/indicadores";
import type { Cifras, Indicador, Supuestos } from "../../fundamentos/tipos";
import { correrMesa, hallazgo } from "../motor";
import type { Hallazgo, InformeAnalista, Mesa, MiradaRiesgo, Veredicto } from "../tipos";

/**
 * Mesa de fundamentos: lee las cifras de una empresa (utilidades, caja, inversión, deuda, precio) y dice qué indican las
 * ecuaciones clásicas. Eje: «señal favorable» frente a «señal de cautela». Describe y mide; nunca dice qué hacer.
 */
export const AVISO_FUNDAMENTOS =
  "Lectura educativa calculada con ecuaciones sobre cifras anuales pasadas, sin inteligencia artificial. No es una recomendación de inversión ni una predicción: las cifras pueden estar incompletas o desactualizadas y los umbrales cambian por sector. Neife no administra ni recomienda inversiones.";

export type ContextoFundamentos = {
  empresa: string; simbolo?: string; cifras: Cifras; supuestos: Supuestos; indicadores: Indicador[];
  fuente: string; cierre: string | null; manual?: boolean; demo?: boolean;
};

const num = (x: number, d = 2) => x.toLocaleString("es-CL", { maximumFractionDigits: d });
const PESO: Record<string, 1 | 2 | 3> = { pe: 2, peg: 2, ps: 1, pb: 1, ev: 2, fcfy: 2, ey: 1, graham: 1, dcf: 3, mo: 1, mn: 1, mb: 1, roe: 1, roic: 2, crec: 2, cg: 2, r40: 1, gastocrec: 3, gasto: 2, de: 2, dneta: 2, cobertura: 1, payout: 1, sharpe1: 1, sharpe3: 2 };
const LADO = { bien: "favor", mal: "contra", medio: "neutral", info: "neutral", sin_dato: "neutral" } as const;

function informe(agente: string, rol: string, grupo: string, inds: Indicador[]): InformeAnalista {
  const hs: Hallazgo[] = [];
  const limites: string[] = [];
  for (const i of inds) {
    if (i.banda === "sin_dato" || i.valor === null && i.banda === "info") { if (i.banda === "sin_dato" && PESO[i.id] && PESO[i.id]! >= 2) limites.push(`${i.nombre}: ${i.lectura.replace("No se puede calcular: ", "")}`); continue; }
    if (i.banda === "info" && i.valor === null) continue;
    hs.push(hallazgo({ id: `fun-${i.id}`, tema: grupo, lado: LADO[i.banda], peso: PESO[i.id] ?? 1, texto: `${i.nombre}: ${i.texto}. ${i.lectura}`, evidencia: [{ clave: i.id, valor: i.valor ?? i.texto }, ...(i.calculo ? [{ clave: "calculo", valor: i.calculo }] : [])] }));
  }
  const bien = inds.filter((i) => i.banda === "bien").length, mal = inds.filter((i) => i.banda === "mal").length, n = inds.filter((i) => i.banda !== "sin_dato").length;
  return { agente, rol, resumen: n === 0 ? "Sin cifras para este análisis." : `${bien} señales favorables, ${mal} de cautela de ${n} indicadores.`, hallazgos: hs, limites: limites.slice(0, 2) };
}

const ver = (ok: number, medio: number, valor: number): Veredicto => (valor >= ok ? "pasa" : valor >= medio ? "con_ajustes" : "no_pasa");
function puntaje(inds: Indicador[]): { p: number; n: number } {
  const u = inds.filter((i) => i.banda !== "sin_dato" && i.banda !== "info");
  return { p: u.reduce((t, i) => t + (i.banda === "bien" ? 1 : i.banda === "medio" ? 0.5 : 0), 0), n: u.length };
}

export function mesaFundamentos(c: ContextoFundamentos): Mesa {
  const por = (g: string) => c.indicadores.filter((i) => i.grupo === g);
  const informes: InformeAnalista[] = [
    informe("Analista de valoración", "Mide cuánto cuesta lo que la empresa gana", "valoracion", por("valoracion")),
    informe("Analista de expectativas", "Calcula cuánto crecimiento ya descuenta el precio", "expectativas", por("expectativas")),
    informe("Analista de calidad", "Mira márgenes, retornos y si las utilidades se vuelven caja", "calidad", por("calidad")),
    informe("Analista de gasto", "Compara lo que invierte con lo que genera y con cuánto crece", "gasto", por("gasto")),
    informe("Analista de solidez", "Revisa la deuda y si puede pagar los intereses", "solidez", por("solidez")),
  ];
  const sp = por("precio");
  if (sp.some((i) => i.banda !== "sin_dato")) informes.push(informe("Analista de riesgo del precio", "Mide cuánto rindió el precio por cada unidad de riesgo", "precio", sp));
  const lim: string[] = [];
  if (c.manual) lim.push("Las cifras fueron escritas a mano: la mesa no puede verificarlas.");
  if (c.demo) lim.push("Son cifras ficticias de demostración.");
  const faltan = CAMPOS_CLAVE.filter((k) => c.cifras[k] === null);
  if (faltan.length) lim.push(`Faltan cifras importantes: ${faltan.join(", ")}.`);
  informes.push({ agente: "Analista de datos", rol: "Revisa de dónde vienen las cifras y si están completas", resumen: lim.length ? "Hay reservas sobre las cifras." : "Cifras completas.", hallazgos: [hallazgo({ id: "fun-datos", tema: "datos", lado: "neutral", peso: 1, texto: `Cifras de ${c.fuente}${c.cierre ? `, año fiscal cerrado el ${c.cierre}` : ""}. Son anuales: no incluyen los trimestres más recientes.`, evidencia: [{ clave: "indicadores_calculados", valor: c.indicadores.filter((i) => i.banda !== "sin_dato").length }] })], limites: lim });

  return correrMesa({
    contexto: `${c.empresa} · ${c.fuente}`,
    informes,
    miradas: (b): MiradaRiesgo[] => {
      const v = puntaje([...por("valoracion"), ...por("expectativas")]);
      const q = puntaje([...por("calidad"), ...por("solidez")]);
      const g = puntaje(por("gasto"));
      const fr = (x: { p: number; n: number }) => (x.n ? x.p / x.n : 0);
      const mk = (agente: string, lente: string, umbral: string, x: { p: number; n: number }, si: string, medio: string, no: string): MiradaRiesgo => {
        const vv: Veredicto = x.n < 2 ? "no_pasa" : ver(0.65, 0.4, fr(x));
        return { agente, lente, umbral, veredicto: vv, razon: x.n < 2 ? "Hay muy pocos indicadores calculables." : vv === "pasa" ? si : vv === "con_ajustes" ? medio : no, ajuste: vv === "con_ajustes" ? "Contrasta con empresas del mismo sector antes de sacar conclusiones." : undefined };
      };
      void b;
      return [
        mk("Mirada de valor", "¿El precio es razonable frente a lo que la empresa gana y crece?", "Al menos 65 % de los indicadores de precio y expectativas en rango favorable", v, "El precio se ve razonable frente a las utilidades, la caja y el crecimiento.", "El precio está en un rango medio o con señales mezcladas.", "El precio se ve exigente frente a lo que la empresa gana o crece."),
        mk("Mirada de calidad", "¿El negocio es rentable y está sano financieramente?", "Al menos 65 % de los indicadores de calidad y solidez en rango favorable", q, "Márgenes, retornos y deuda se ven sólidos.", "El negocio tiene fortalezas y puntos débiles.", "Hay señales débiles de rentabilidad o de deuda."),
        mk("Mirada de gasto", "¿Lo que gasta e invierte se respalda con caja o crecimiento?", "Al menos 65 % de los indicadores de gasto en rango favorable", g, "La inversión se respalda con la caja que genera.", "La inversión se respalda solo en parte.", "Invierte más de lo que genera sin un crecimiento que lo respalde."),
      ];
    },
    sintetizar: ({ balance, riesgo }) => {
      const d = derivar(c.cifras);
      const titulo = balance.inclinacion === "favor" ? "Las cifras se inclinan hacia una lectura favorable" : balance.inclinacion === "contra" ? "Las cifras piden cautela" : "Lectura mixta de las cifras";
      const pasan = riesgo.filter((m) => m.veredicto === "pasa").length;
      const lectura = `${balance.favor > balance.contra ? "Pesan más las señales favorables" : balance.favor < balance.contra ? "Pesan más las señales de cautela" : "Las señales favorables y de cautela pesan igual"} (${balance.favor} frente a ${balance.contra}) y ${pasan} de 3 miradas se sostienen. Es una descripción de las cifras entregadas, no una predicción.`;
      const cambiaria: string[] = [];
      const s = c.supuestos;
      if (c.cifras.precio !== null && d.eps !== null && d.eps > 0) cambiaria.push(`Con estas utilidades, un P/E de 15 equivaldría a un precio de US$ ${num(15 * d.eps)} y uno de 25 a US$ ${num(25 * d.eps)} (hoy: US$ ${num(c.cifras.precio)}).`);
      if (c.cifras.precio !== null && d.fcf !== null && d.fcf > 0 && c.cifras.acciones) cambiaria.push(`Con un rendimiento de caja libre de 5 %, el valor de mercado sería US$ ${num(d.fcf / 0.05, 0)} M (US$ ${num(d.fcf / 0.05 / c.cifras.acciones)} por acción).`);
      cambiaria.push(`Cambiar el retorno exigido (hoy ${num(s.retornoExigido, 1)} %) o el crecimiento terminal (${num(s.crecimientoTerminal, 1)} %) mueve el crecimiento que descuenta el precio.`);
      return {
        titulo, lectura,
        siguientes: ["Compara estos indicadores con empresas del mismo sector: los umbrales cambian entre industrias.", "Lee el último informe trimestral y el comentario de la gerencia en la fuente oficial (SEC o la empresa).", "Las cifras son anuales: revisa si hubo hechos importantes después del cierre."],
        cambiaria: cambiaria.slice(0, 3),
        enlaces: [...(c.simbolo ? [{ texto: "Ver el gráfico del precio", href: `/inversion/analizar?q=${encodeURIComponent(c.simbolo)}&h=largo` }] : []), { texto: "Medir una meta con datos históricos", href: "/inversion/simulador" }],
      };
    },
    aviso: AVISO_FUNDAMENTOS,
  });
}

const CAMPOS_CLAVE = ["precio", "acciones", "ingresos", "utilNeta", "cfo", "capex"] as const;
