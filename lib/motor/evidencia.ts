import { escenariosPorDefecto } from "./base";
import type { Evidencia, NombreEscenario, ProyeccionEscenario, SupuestosEstudio } from "./tipos";

/** Lo que el historial propio aporta a la evaluación (lo calcula aprendizaje.ts). */
export type HistorialParaEvidencia = {
  /** Sesgo medio de las ventas: negativo = lo real quedó por debajo de lo estimado. null si no hay base. */
  sesgoVentas: number | null;
  nVentas: number;
  /** Los resultados reales vienen de un historial suficiente (varios meses comparados). */
  conBase: boolean;
};

const clp = (n: number) => `$${Math.round(n).toLocaleString("es-CL")}`;

/**
 * Decide el estado de la evidencia con reglas fijas y visibles. Es el estado de lo que los datos respaldan, no una
 * predicción: nunca dice «éxito» ni «fracaso».
 *
 * Orden:
 *  1. Si los números no cierran ni en el escenario central → «no recomendable según los datos».
 *  2. Si no hay ninguna señal de demanda → «evidencia insuficiente».
 *  3. Si la demanda es solo un supuesto → «requiere validación» (aunque los números salgan bien).
 *  4. Con una señal propia de demanda: «consistente» solo si hasta el escenario adverso se sostiene; si no, «viable bajo condiciones».
 *  5. Si el historial muestra que se tiende a sobreestimar ventas y no se corrigió, «consistente» baja a «viable bajo condiciones».
 */
export function evaluarEvidencia(s: SupuestosEstudio, esc: Record<NombreEscenario, ProyeccionEscenario>, historial: HistorialParaEvidencia | null): Evidencia {
  const c = esc.central.resumen;
  const a = esc.adverso.resumen;
  const motivos: string[] = [];
  const condiciones: string[] = [];
  const advertencias: string[] = [];

  if (s.impuestoPct === 0) advertencias.push("El estudio no incluye impuestos (los pusiste en 0 %). Un contador puede decirte cuánto corresponde.");
  if (escenariosPorDefecto(s)) advertencias.push("Los escenarios adverso y favorable usan los valores por defecto: son supuestos, no datos de tu mercado. Ajústalos si tienes información propia.");
  if (s.diasCobro === 0 && s.diasPago === 0) advertencias.push("Supones cobrar y pagar al contado. Si vendes a crédito, el capital de trabajo necesario será mayor.");
  if (s.capacidadUnidadesMes === null) advertencias.push("No indicaste la capacidad máxima de atención: el estudio no puede avisar si asumes vender más de lo que puedes atender.");
  else if (s.unidadesMesCentral * s.factorRealismo > s.capacidadUnidadesMes * 0.85) advertencias.push("El volumen central supera el 85 % de tu capacidad. Suponer ocupación casi total es poco prudente.");
  if (s.mesesRampa === 0 || s.rampaInicialPct >= 100) advertencias.push("Supones vender el volumen completo desde el primer mes. Los negocios nuevos suelen partir más lento.");
  if (s.horizonteMeses < 12) advertencias.push("El horizonte es menor a 12 meses: no se ve la estacionalidad de un año completo.");
  if (esc.central.resumen.capitalRequerido > 0 && c.mesesRecuperacion === null) advertencias.push("En el escenario central la inversión no se recupera dentro del horizonte elegido.");

  const sesgoMalo = historial !== null && historial.conBase && historial.sesgoVentas !== null && historial.sesgoVentas <= -0.15 && s.factorRealismo >= 0.95;
  if (sesgoMalo) advertencias.push(`En tus estudios anteriores las ventas reales quedaron en promedio ${Math.round(Math.abs(historial!.sesgoVentas! * 100))} % por debajo de lo estimado, y este estudio no lo corrige. Revisa el factor de realismo.`);

  // 1. Los números no cierran.
  if (c.mcUnitario <= 0) {
    motivos.push("El costo variable por unidad es igual o mayor que el precio: cada venta suma pérdida, y vender más no lo arregla.");
    return { estado: "no_recomendable", motivos, condiciones, advertencias };
  }
  if (c.capitalRequerido > s.capitalDisponible) {
    motivos.push(`Incluso en el escenario central se necesitan ${clp(c.capitalRequerido)} y tu capital disponible es ${clp(s.capitalDisponible)}: faltan ${clp(c.capitalRequerido - s.capitalDisponible)}.`);
    return { estado: "no_recomendable", motivos, condiciones, advertencias };
  }
  if (c.mesesRecuperacion === null && c.cajaFinal < 0) {
    motivos.push(`En el escenario central la caja acumulada termina en ${clp(c.cajaFinal)} al cabo de ${s.horizonteMeses} meses: no se recupera lo invertido en ese plazo.`);
    return { estado: "no_recomendable", motivos, condiciones, advertencias };
  }

  // 2 y 3. Los números cierran, pero ¿qué respalda la demanda?
  if (s.senalDemanda === "ninguna") {
    motivos.push("No hay ninguna señal de que existan clientes dispuestos a pagar ese precio. Sin eso, los números son un ejercicio, no una evaluación.");
    condiciones.push("Consigue una señal propia de demanda: ventas de prueba, pedidos previos o clientes que paguen por adelantado.");
    return { estado: "evidencia_insuficiente", motivos, condiciones, advertencias };
  }
  if (s.senalDemanda === "supuesto") {
    motivos.push("Los números salen en el escenario central, pero el volumen de ventas es un supuesto tuyo: todavía nadie lo comprobó.");
    condiciones.push(`Valida que puedes vender al menos ${c.beUnidades?.toLocaleString("es-CL") ?? "—"} unidades al mes (tu punto de equilibrio) a ese precio, con una prueba real y corta.`);
    return { estado: "requiere_validacion", motivos, condiciones, advertencias };
  }

  // 4. Hay una señal propia de demanda.
  const adversoSostiene = a.capitalRequerido <= s.capitalDisponible && a.mesesRecuperacion !== null;
  if (adversoSostiene && !sesgoMalo) {
    motivos.push("Con una señal propia de demanda, tanto el escenario central como el adverso se sostienen con tu capital y recuperan lo invertido dentro del horizonte.");
    return { estado: "consistente", motivos, condiciones, advertencias };
  }
  if (sesgoMalo && adversoSostiene) motivos.push("Los escenarios se sostienen, pero el historial muestra que tiendes a sobreestimar ventas.");
  motivos.push("Con una señal propia de demanda, el escenario central cierra, pero el escenario adverso no se sostiene tal como está.");
  if (a.capitalRequerido > s.capitalDisponible) condiciones.push(`Reunir ${clp(a.capitalRequerido - s.capitalDisponible)} adicionales para resistir el escenario adverso (necesita ${clp(a.capitalRequerido)} en total).`);
  if (a.mesesRecuperacion === null) condiciones.push("Que las ventas no caigan al nivel del escenario adverso, o bajar costos fijos, porque ahí la inversión no se recupera en el horizonte.");
  if (c.beUnidades !== null) condiciones.push(`Vender de forma sostenida al menos ${c.beUnidades.toLocaleString("es-CL")} unidades al mes (tu punto de equilibrio en el escenario central).`);
  return { estado: "viable_condiciones", motivos, condiciones, advertencias };
}
