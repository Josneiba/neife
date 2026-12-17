import type { FuncionCalculo } from "../tipos";
import { calcularAlcanza, calcularCostoCompra } from "./compra";
import { calcularCaptacion, calcularNetoVenta } from "./venta";
import { calcularDevolucion, calcularGarantiaOSin } from "./garantia";
import { calcularValor } from "./valor";
import { calcularComisionCompartida } from "./comision";
import { calcularContrato } from "./contrato";
import { calcularCartas } from "./cartas";
import { calcularCalendario, calcularDerechos, calcularRutaCobro } from "./plazos";
import { calcularClausulasCorretaje } from "./corretaje";
import { calcularConsentimiento } from "./consentimiento";

/** Cada herramienta con formulario nombra aquí su cálculo (así las definiciones se mantienen como datos). */
export const CALCULOS: Record<string, FuncionCalculo> = {
  costoCompra: calcularCostoCompra,
  alcanza: calcularAlcanza,
  netoVenta: calcularNetoVenta,
  captacion: calcularCaptacion,
  devolucion: calcularDevolucion,
  garantiaOSin: calcularGarantiaOSin,
  valor: calcularValor,
  comisionCompartida: calcularComisionCompartida,
  contrato: calcularContrato,
  cartas: calcularCartas,
  rutaCobro: calcularRutaCobro,
  derechos: calcularDerechos,
  calendario: calcularCalendario,
  clausulasCorretaje: calcularClausulasCorretaje,
  consentimiento: calcularConsentimiento,
};
