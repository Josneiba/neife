import { ESCENARIO_CENTRAL } from "./base";
import { evaluarEvidencia, type HistorialParaEvidencia } from "./evidencia";
import { proyectar } from "./finanzas";
import type { Escenario, MetricaPrediccion, NombreEscenario, Prediccion, ProyeccionEscenario, ResultadoEstudio, Sensibilidad, SupuestosEstudio } from "./tipos";
import { VERSION_ALGORITMO } from "./tipos";

/**
 * Sensibilidad de un factor a la vez sobre el escenario central: cuánto cambia el resultado acumulado y el capital
 * necesario si ese factor empeora. Ordenada de mayor a menor efecto: lo de arriba es lo que más pesa en la conclusión.
 */
export function sensibilidad(s: SupuestosEstudio): Sensibilidad[] {
  const base = proyectar(s, ESCENARIO_CENTRAL).resumen;
  const casos: { id: string; texto: string; s: SupuestosEstudio; e: Escenario }[] = [
    { id: "volumen", texto: "Ventas 20 % menores", s, e: { ...ESCENARIO_CENTRAL, volumen: 0.8 } },
    { id: "precio", texto: "Precio 5 % menor", s, e: { ...ESCENARIO_CENTRAL, precio: 0.95 } },
    { id: "costo-variable", texto: "Costo variable 10 % mayor (por ejemplo, un proveedor sube precios)", s, e: { ...ESCENARIO_CENTRAL, costoVariable: 1.1 } },
    { id: "costos-fijos", texto: "Costos fijos 15 % mayores (por ejemplo, un arriendo más caro)", s, e: { ...ESCENARIO_CENTRAL, costosFijos: 1.15 } },
    { id: "retraso", texto: "Apertura 2 meses más tarde", s, e: { ...ESCENARIO_CENTRAL, retrasoMeses: 2 } },
    { id: "cobro", texto: "Clientes pagan 30 días más tarde", s: { ...s, diasCobro: s.diasCobro + 30 }, e: ESCENARIO_CENTRAL },
  ];
  return casos
    .map((c) => {
      const r = proyectar(c.s, c.e).resumen;
      return { id: c.id, texto: c.texto, deltaResultado: r.resultadoAcumulado - base.resultadoAcumulado, deltaCapital: r.capitalRequerido - base.capitalRequerido, mesesRecuperacion: r.mesesRecuperacion };
    })
    .sort((a, b) => Math.abs(b.deltaResultado) + Math.abs(b.deltaCapital) * 0.001 - (Math.abs(a.deltaResultado) + Math.abs(a.deltaCapital) * 0.001));
}

/** Corre el estudio completo: tres escenarios, sensibilidad y estado de la evidencia. Sin red, sin base de datos. */
export function calcularEstudio(s: SupuestosEstudio, historial: HistorialParaEvidencia | null = null): ResultadoEstudio {
  const escenarios: Record<NombreEscenario, ProyeccionEscenario> = {
    adverso: proyectar(s, s.adverso),
    central: proyectar(s, ESCENARIO_CENTRAL),
    favorable: proyectar(s, s.favorable),
  };
  return { algoritmo: VERSION_ALGORITMO, escenarios, sensibilidad: sensibilidad(s), evidencia: evaluarEvidencia(s, escenarios, historial) };
}

/**
 * Lo que el estudio «apuesta» para cada mes, para compararlo después con lo que pase de verdad. El rango va de lo más bajo
 * a lo más alto entre los tres escenarios: es un rango de escenarios, no un intervalo de confianza.
 */
export function prediccionesDe(r: ResultadoEstudio): Omit<Prediccion, "estudioVersion" | "creadoMs">[] {
  const { adverso, central, favorable } = r.escenarios;
  const campo: Record<MetricaPrediccion, (f: ProyeccionEscenario["filas"][number]) => number> = {
    ventas: (f) => f.ingresos,
    costos_variables: (f) => f.costosVariables,
    costos_fijos: (f) => f.costosFijos,
    unidades: (f) => f.unidades,
    resultado: (f) => f.resultado,
  };
  const out: Omit<Prediccion, "estudioVersion" | "creadoMs">[] = [];
  for (const [metrica, leer] of Object.entries(campo) as [MetricaPrediccion, (typeof campo)[MetricaPrediccion]][]) {
    central.filas.forEach((f, i) => {
      const v = [leer(adverso.filas[i]!), leer(f), leer(favorable.filas[i]!)];
      out.push({ metrica, periodo: f.periodo, bajo: Math.min(...v), central: leer(f), alto: Math.max(...v) });
    });
  }
  return out;
}
