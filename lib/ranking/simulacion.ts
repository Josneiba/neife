import type { Clase, Dcf, MetricasFundamentales, Simulacion, SupuestosRanking, Tecnico } from "./tipos";
import { escenarios, limitar, monteCarlo, percentil, probabilidad, semillaDe } from "./matematica";

/**
 * Retorno esperado a 12 meses (μ) como suma de partes que se pueden leer una por una:
 *  1. Base de mercado (CAPM): tasa libre + β × prima de riesgo. Materias primas y divisas parten de 0 (no tienen prima propia).
 *  2. Valor: una parte de la brecha entre valor intrínseco (DCF) y precio se cierra en 12 meses (solo acciones con DCF).
 *  3. Momentum: premio o castigo según el retorno de 12 meses ajustado por riesgo (acotado).
 *  4. Calidad: premio o castigo según ROIC frente a 8 % (acotado).
 * Es una estimación con supuestos explícitos (SUPUESTOS_RANKING), no una predicción.
 */
export function retornoEsperadoAnual(
  clase: Clase, t: Tecnico, dcf: Dcf | null, m: MetricasFundamentales | null, s: SupuestosRanking,
): { mu: number; sigma: number; partes: Simulacion["componentesMu"] } | null {
  const volA = t.vol, volB = t.volEwma;
  const sigma = volA !== null && volB !== null ? Math.sqrt((volA ** 2 + volB ** 2) / 2) : (volA ?? volB);
  if (sigma === null || !(sigma > 0)) return null;
  const partes: Simulacion["componentesMu"] = [];
  const rf = s.tasaLibre / 100;
  const beta = limitar(t.beta ?? 1, 0, 1.5);
  const base = clase === "materia" || clase === "divisa" ? 0 : rf + beta * (s.primaRiesgo / 100);
  partes.push({
    nombre: "Base de mercado",
    valor: base,
    nota: clase === "materia" || clase === "divisa" ? "Sin prima de riesgo propia: parte de 0 %." : `Tasa libre ${s.tasaLibre} % + β ${beta.toFixed(2)} × prima ${s.primaRiesgo} %.`,
  });
  if (dcf) {
    const v = s.cierreBrecha * limitar(dcf.upside, -0.5, 1);
    partes.push({ nombre: "Valor (DCF)", valor: v, nota: `${Math.round(s.cierreBrecha * 100)} % de la brecha de ${(dcf.upside * 100).toFixed(0)} % entre valor intrínseco y precio (acotada a −50 %…+100 %).` });
  }
  if (t.mom12_1 !== null) {
    const z = t.mom12_1 / sigma;
    const v = (s.primaMomentum / 100) * (limitar(z, -1.5, 1.5) / 1.5);
    partes.push({ nombre: "Momentum", valor: v, nota: `Retorno 12-1 de ${(t.mom12_1 * 100).toFixed(0)} % ÷ volatilidad ${(sigma * 100).toFixed(0)} % = ${z.toFixed(2)} (acotado a ±1,5), máximo ±${s.primaMomentum} %.` });
  }
  if (m?.roic != null) {
    const v = (s.primaCalidad / 100) * limitar((m.roic - 0.08) / 0.1, -1, 1);
    partes.push({ nombre: "Calidad (ROIC)", valor: v, nota: `ROIC ${(m.roic * 100).toFixed(1)} % frente a 8 %, máximo ±${s.primaCalidad} %.` });
  }
  const mu = limitar(partes.reduce((a, p) => a + p.valor, 0), -0.3, 0.6);
  return { mu, sigma, partes };
}

/** Distribución de retornos a 12 meses por Monte Carlo y todas las probabilidades derivadas. */
export function simular(
  id: string, clase: Clase, t: Tecnico, dcf: Dcf | null, m: MetricasFundamentales | null,
  retornosLogDiarios: number[], s: SupuestosRanking, diaClave: string, caminos = 10_000,
): Simulacion | null {
  const e = retornoEsperadoAnual(clase, t, dcf, m, s);
  if (!e) return null;
  // La semilla incluye el día: el resultado no «salta» al refrescar la pantalla, pero se renueva cada día.
  const mc = monteCarlo({ historicos: retornosLogDiarios.slice(-1260), mu: e.mu, sigma: e.sigma, caminos, semilla: semillaDe(`${id}|${diaClave}`) });
  if (!mc) return null;
  const R = mc.retornos;
  const benchEsperado = (s.tasaLibre + s.primaRiesgo) / 100;
  const p5 = percentil(R, 0.05);
  const cola = R.slice(0, Math.max(1, Math.floor(R.length * 0.05)));
  const lo = percentil(R, 0.01), hi = percentil(R, 0.99);
  const BINS = 20, ancho = (hi - lo) / BINS || 1;
  const cuenta = new Array<number>(BINS).fill(0);
  for (const r of R) cuenta[limitar(Math.floor((r - lo) / ancho), 0, BINS - 1)]!++;
  return {
    caminos: mc.caminos,
    mu: e.mu,
    sigma: e.sigma,
    componentesMu: e.partes,
    retornoEsperado: mc.media,
    mediana: mc.mediana,
    p5, p25: percentil(R, 0.25), p75: percentil(R, 0.75), p95: percentil(R, 0.95),
    probPositivo: probabilidad(R, (x) => x > 0),
    probDuplicar: probabilidad(R, (x) => x >= 1),
    probPerder10: probabilidad(R, (x) => x <= -0.1),
    probPerder30: probabilidad(R, (x) => x <= -0.3),
    probCaida20: probabilidad(mc.caidas, (x) => x >= 0.2),
    probCaida30: probabilidad(mc.caidas, (x) => x >= 0.3),
    probCaida50: probabilidad(mc.caidas, (x) => x >= 0.5),
    probSuperaBench: probabilidad(R, (x) => x > benchEsperado),
    var95: Math.max(0, -p5),
    cvar95: Math.max(0, -(cola.reduce((a, b) => a + b, 0) / cola.length)),
    escenarios: escenarios(R),
    histograma: { desde: lo, hasta: hi, cuenta },
  };
}
