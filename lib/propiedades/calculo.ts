import { diasEntre } from "../crm/fechas";

/** Funciones puras de Propiedades (sin base de datos): se prueban en tests/propiedades.test.ts. */

export type RolProp = "propietario" | "arrendatario" | "corredor";
export const ROLES_PROP: { clave: RolProp; nombre: string; frase: string }[] = [
  { clave: "propietario", nombre: "Propietario", frase: "Tengo propiedades en arriendo" },
  { clave: "arrendatario", nombre: "Arrendatario", frase: "Arriendo una propiedad" },
  { clave: "corredor", nombre: "Corredor", frase: "Administro propiedades de otros" },
];
export function esRolProp(x: unknown): x is RolProp {
  return x === "propietario" || x === "arrendatario" || x === "corredor";
}

export type EstadoPago = "pendiente" | "informado" | "pagado";
export type EstadoPagoVista = EstadoPago | "atrasado";

/** «2026-11» de una fecha ISO. */
export const periodoDe = (f: string) => f.slice(0, 7);

export function sumarMes(periodo: string, n = 1): string {
  const [a, m] = periodo.split("-").map(Number);
  const t = a * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
}

/** Fecha de vencimiento de un período: su día de pago (1–28, existe en todos los meses). */
export const venceDe = (periodo: string, diaPago: number) => `${periodo}-${String(diaPago).padStart(2, "0")}`;

/**
 * Períodos que deben existir ya para un arriendo: desde el mes más tardío entre el inicio del contrato
 * y el mes en que se registró (así no aparecen «atrasos» de antes de usar Neife) hasta el mes actual o el fin del contrato.
 */
export function periodosAGenerar(inicio: string, registrado: string, termino: string, hoy: string): string[] {
  const desde = periodoDe(inicio) > periodoDe(registrado) ? periodoDe(inicio) : periodoDe(registrado);
  const hasta = periodoDe(termino) < periodoDe(hoy) ? periodoDe(termino) : periodoDe(hoy);
  const salida: string[] = [];
  for (let p = desde, i = 0; p <= hasta && i < 72; p = sumarMes(p), i++) salida.push(p);
  return salida;
}

/** «Atrasado» no se guarda: se deduce de que venció y todavía no está pagado. */
export function estadoVisible(estado: EstadoPago, vence: string, hoy: string): EstadoPagoVista {
  if (estado === "pagado") return "pagado";
  if (vence < hoy) return "atrasado";
  return estado;
}

export function comision(monto: number, pct: number): number {
  return Math.round((monto * pct) / 100);
}

export function diasParaTermino(termino: string, hoy: string): number {
  return diasEntre(hoy, termino);
}

export const porVencer = (termino: string, hoy: string, dias = 60) => {
  const d = diasParaTermino(termino, hoy);
  return d >= 0 && d <= dias;
};

export function clp(n: number): string {
  return new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(n);
}

export const TIPOS_PROPIEDAD = ["departamento", "casa", "oficina", "local", "bodega", "estacionamiento", "otro"] as const;
export type TipoPropiedad = (typeof TIPOS_PROPIEDAD)[number];
export const NOMBRE_TIPO: Record<TipoPropiedad, string> = {
  departamento: "Departamento",
  casa: "Casa",
  oficina: "Oficina",
  local: "Local comercial",
  bodega: "Bodega",
  estacionamiento: "Estacionamiento",
  otro: "Otro",
};

export type EstadoMant = "abierta" | "en_curso" | "resuelta";
export const NOMBRE_MANT: Record<EstadoMant, string> = { abierta: "Abierta", en_curso: "En curso", resuelta: "Resuelta" };
export const NOMBRE_PAGO: Record<EstadoPagoVista, string> = {
  pendiente: "Pendiente",
  informado: "Por confirmar",
  pagado: "Pagado",
  atrasado: "Atrasado",
};
