import { leerNumero } from "../inversion/simulador";
import { calcularEstudio } from "./escenarios";
import { SUPUESTOS_INICIALES, leerSupuestos } from "./entrada";
import { periodoDe, sumarMeses } from "./periodos";
import type { ResultadoEstudio, SenalDemanda, SupuestosEstudio } from "./tipos";

/**
 * Estimación rápida: la misma matemática del estudio completo, pero la persona describe su idea con sus palabras
 * (ver idea.ts) y decide cada número.
 *
 * Los tipos de abajo son REFERENCIAS GENÉRICAS (no son datos de mercado ni promedios medidos). Nada se aplica solo: se
 * ofrecen como sugerencia y la persona las usa, las cambia o las ignora. Lo que no decide queda a la vista como «valor
 * de partida» y el estado de la evidencia no pasa de «requiere validación» mientras la demanda sea solo un supuesto.
 */
export type PerfilNegocio = {
  id: string;
  nombre: string;
  /** Ejemplos para que la persona reconozca su caso. */
  ejemplos: string;
  rubro: string;
  /** Qué se vende en cada operación: «venta», «pedido», «servicio»… */
  unidad: string;
  unidadPlural: string;
  capital: number;
  inversion: number;
  precio: number;
  /** Costo variable como % del precio. */
  costoVariablePct: number;
  costosFijos: number;
  unidadesMes: number;
  mesesRampa: number;
};

export const PERFILES: PerfilNegocio[] = [
  { id: "cafeteria", nombre: "Café o pastelería", ejemplos: "café, panadería, pastelería", rubro: "alimentos", unidad: "venta", unidadPlural: "ventas", capital: 15_000_000, inversion: 12_000_000, precio: 4_500, costoVariablePct: 35, costosFijos: 2_200_000, unidadesMes: 1_200, mesesRampa: 6 },
  { id: "comida", nombre: "Comida preparada", ejemplos: "restaurante, food truck, delivery", rubro: "alimentos", unidad: "pedido", unidadPlural: "pedidos", capital: 11_000_000, inversion: 8_000_000, precio: 7_500, costoVariablePct: 38, costosFijos: 1_800_000, unidadesMes: 900, mesesRampa: 6 },
  { id: "tienda", nombre: "Tienda o minimarket", ejemplos: "almacén, ropa, librería", rubro: "comercio", unidad: "venta", unidadPlural: "ventas", capital: 20_000_000, inversion: 12_000_000, precio: 6_000, costoVariablePct: 72, costosFijos: 2_500_000, unidadesMes: 2_200, mesesRampa: 4 },
  { id: "online", nombre: "Venta por internet", ejemplos: "tienda online, reventa, dropshipping", rubro: "comercio electrónico", unidad: "pedido", unidadPlural: "pedidos", capital: 5_000_000, inversion: 3_000_000, precio: 25_000, costoVariablePct: 55, costosFijos: 600_000, unidadesMes: 120, mesesRampa: 6 },
  { id: "servicios", nombre: "Servicios profesionales u oficios", ejemplos: "consultoría, diseño, gasfitería, clases", rubro: "servicios", unidad: "servicio", unidadPlural: "servicios", capital: 2_500_000, inversion: 1_500_000, precio: 30_000, costoVariablePct: 15, costosFijos: 400_000, unidadesMes: 60, mesesRampa: 4 },
  { id: "belleza", nombre: "Belleza y bienestar", ejemplos: "peluquería, uñas, masajes, gimnasio pequeño", rubro: "belleza y bienestar", unidad: "atención", unidadPlural: "atenciones", capital: 8_000_000, inversion: 6_000_000, precio: 18_000, costoVariablePct: 20, costosFijos: 1_500_000, unidadesMes: 250, mesesRampa: 5 },
  { id: "produccion", nombre: "Producción o taller", ejemplos: "artesanía, carpintería, conservas, ropa propia", rubro: "producción", unidad: "producto", unidadPlural: "productos", capital: 6_000_000, inversion: 4_000_000, precio: 12_000, costoVariablePct: 45, costosFijos: 700_000, unidadesMes: 300, mesesRampa: 6 },
  { id: "otro", nombre: "Otro tipo de negocio", ejemplos: "si ninguno se parece", rubro: "", unidad: "venta", unidadPlural: "ventas", capital: 8_000_000, inversion: 5_000_000, precio: 5_000, costoVariablePct: 50, costosFijos: 1_200_000, unidadesMes: 700, mesesRampa: 6 },
];

export const perfilPorId = (id: unknown): PerfilNegocio | null => PERFILES.find((p) => p.id === id) ?? null;

export type ModeloEntrada = "" | "servicio" | "producto" | "mixto";

/** Lo que la persona ve y puede cambiar, como texto (así se puede escribir «1.500.000» sin trabas). */
export type EntradaRapida = {
  /** Referencia genérica elegida como guía de sugerencias; vacío = la persona pone solo sus propios números. */
  referencia: string;
  modelo: ModeloEntrada;
  capital: string;
  inversion: string;
  precio: string;
  costoVariablePct: string;
  costosFijos: string;
  unidadesMes: string;
  /** Sin valor de partida: es una respuesta que solo la persona puede dar. */
  senalDemanda: SenalDemanda | "";
  // Avanzados: parten con los valores de partida del motor (ver AVANZADOS_INICIALES) y se muestran como tales.
  mesesRampa: string;
  rampaInicialPct: string;
  horizonteMeses: string;
  impuestoPct: string;
  diasCobro: string;
  diasPago: string;
  advVolumen: string;
  favVolumen: string;
};

export const HORIZONTE_RAPIDO = 24;
const t = (n: number) => String(n);

/** Valores de partida del motor para lo que la pantalla no pregunta primero. Se listan siempre en el resultado. */
export const AVANZADOS_INICIALES = {
  mesesRampa: t(SUPUESTOS_INICIALES.mesesRampa),
  rampaInicialPct: t(SUPUESTOS_INICIALES.rampaInicialPct),
  horizonteMeses: t(HORIZONTE_RAPIDO),
  impuestoPct: t(SUPUESTOS_INICIALES.impuestoPct),
  diasCobro: t(SUPUESTOS_INICIALES.diasCobro),
  diasPago: t(SUPUESTOS_INICIALES.diasPago),
  advVolumen: t(SUPUESTOS_INICIALES.adverso.volumen * 100),
  favVolumen: t(SUPUESTOS_INICIALES.favorable.volumen * 100),
} as const;

export const CAMPOS_BASICOS = ["capital", "inversion", "precio", "unidadesMes", "costoVariablePct", "costosFijos"] as const;
export type CampoBasico = (typeof CAMPOS_BASICOS)[number];

export const ETIQUETA_CAMPO: Record<CampoBasico | "senalDemanda", string> = {
  capital: "el dinero que tienes",
  inversion: "lo que gastas antes de vender",
  precio: "el precio",
  unidadesMes: "las ventas por mes",
  costoVariablePct: "lo que te cuesta lo que vendes",
  costosFijos: "los gastos fijos al mes",
  senalDemanda: "qué respalda tus ventas",
};

/** Entrada sin nada decidido: los seis números y la señal de demanda vacíos; los avanzados con su valor de partida. */
export function entradaVacia(): EntradaRapida {
  return { referencia: "", modelo: "", capital: "", inversion: "", precio: "", costoVariablePct: "", costosFijos: "", unidadesMes: "", senalDemanda: "", ...AVANZADOS_INICIALES };
}

/** Lo que sugiere una referencia para un campo (nada se usa hasta que la persona lo acepta). */
export function sugerenciaDe(p: PerfilNegocio, campo: CampoBasico): number {
  return { capital: p.capital, inversion: p.inversion, precio: p.precio, unidadesMes: p.unidadesMes, costoVariablePct: p.costoVariablePct, costosFijos: p.costosFijos }[campo];
}

/** Qué campos de lo indispensable están vacíos (la pantalla los pide antes de mostrar un resultado). */
export function faltantes(e: Partial<EntradaRapida>): (CampoBasico | "senalDemanda")[] {
  const f: (CampoBasico | "senalDemanda")[] = CAMPOS_BASICOS.filter((c) => String(e[c] ?? "").trim() === "");
  if (!e.senalDemanda) f.push("senalDemanda");
  return f;
}

/** Cómo se llama lo que se vende, según lo que la persona dijo (o «venta» si no dijo nada). */
export function unidadesDe(modelo: ModeloEntrada | undefined): { uno: string; varios: string } {
  return modelo === "servicio" ? { uno: "servicio", varios: "servicios" } : { uno: "venta", varios: "ventas" };
}

export type LecturaRapida =
  | { ok: true; supuestos: SupuestosEstudio; referencia: PerfilNegocio | null }
  | { ok: false; errores: string[] };

/**
 * Convierte la entrada rápida en supuestos de estudio. Pasa por `leerSupuestos`, la misma puerta que usa el formulario
 * completo: los límites y mensajes son los mismos y un valor imposible se rechaza, no se corrige en silencio.
 * Lo que la pantalla no pregunta (factor de realismo, el resto de los escenarios, capacidad) toma el valor de partida del estudio completo.
 */
export function leerEntradaRapida(e: Partial<EntradaRapida> | Record<string, unknown>, hoy: Date = new Date()): LecturaRapida {
  const x = e as Record<string, unknown>;
  const referencia = perfilPorId(x.referencia);
  const precio = leerNumero(x.precio);
  const cvPct = leerNumero(x.costoVariablePct);
  const errores: string[] = [];
  if (cvPct !== null && (cvPct < 0 || cvPct > 300)) errores.push("El costo variable debe estar entre 0 % y 300 % del precio.");
  const costoVariableUnitario = precio !== null && cvPct !== null && cvPct >= 0 && cvPct <= 300 ? Math.round(precio * cvPct) / 100 : "";

  const base = SUPUESTOS_INICIALES;
  const av = (k: keyof typeof AVANZADOS_INICIALES) => (String(x[k] ?? "").trim() === "" ? AVANZADOS_INICIALES[k] : x[k]);
  const crudo: Record<string, unknown> = {
    tipo: x.senalDemanda === "historial" ? "existente" : "desde_cero",
    inicioPeriodo: sumarMeses(periodoDe(hoy), 1),
    horizonteMeses: av("horizonteMeses"),
    senalDemanda: x.senalDemanda ?? "",
    inversionInicial: x.inversion ?? "",
    capitalDisponible: x.capital ?? "",
    precioUnitario: x.precio ?? "",
    costoVariableUnitario,
    costosFijosMensuales: x.costosFijos ?? "",
    unidadesMesCentral: x.unidadesMes ?? "",
    capacidadUnidadesMes: "",
    mesesRampa: av("mesesRampa"),
    rampaInicialPct: av("rampaInicialPct"),
    diasCobro: av("diasCobro"),
    diasPago: av("diasPago"),
    impuestoPct: av("impuestoPct"),
    tasaDescuentoAnual: "",
    factorRealismo: t(base.factorRealismo),
    advVolumen: av("advVolumen"), advPrecio: t(base.adverso.precio * 100), advCostoVariable: t(base.adverso.costoVariable * 100), advCostosFijos: t(base.adverso.costosFijos * 100), advRetraso: t(base.adverso.retrasoMeses),
    favVolumen: av("favVolumen"), favPrecio: t(base.favorable.precio * 100), favCostoVariable: t(base.favorable.costoVariable * 100), favCostosFijos: t(base.favorable.costosFijos * 100), favRetraso: t(base.favorable.retrasoMeses),
  };
  const lectura = leerSupuestos(crudo);
  if (!lectura.ok) {
    const msgs = lectura.errores.filter((m) => !((precio === null || errores.length > 0) && /costo variable/i.test(m))).map((m) => m.replace("el costo variable por unidad", "el costo variable (% del precio)"));
    return { ok: false, errores: [...new Set([...errores, ...msgs])] };
  }
  if (errores.length) return { ok: false, errores };
  return { ok: true, supuestos: lectura.supuestos, referencia };
}

/** Calcula el estudio completo desde la entrada rápida (o devuelve los errores). Sin red ni base de datos. */
export function calcularRapido(e: Partial<EntradaRapida> | Record<string, unknown>, hoy?: Date): { ok: true; supuestos: SupuestosEstudio; referencia: PerfilNegocio | null; resultado: ResultadoEstudio } | { ok: false; errores: string[] } {
  const l = leerEntradaRapida(e, hoy);
  if (!l.ok) return l;
  return { ok: true, supuestos: l.supuestos, referencia: l.referencia, resultado: calcularEstudio(l.supuestos) };
}

/** Qué quedó como valor de partida del motor (la persona no lo cambió). Se muestra siempre junto al resultado. */
export function valoresDePartida(e: Partial<EntradaRapida>): { clave: keyof typeof AVANZADOS_INICIALES; texto: string; valor: string }[] {
  const texto: Record<keyof typeof AVANZADOS_INICIALES, string> = {
    mesesRampa: "Meses hasta vender al ritmo normal",
    rampaInicialPct: "Ventas del primer mes (% del ritmo normal)",
    horizonteMeses: "Plazo que se mira (meses)",
    impuestoPct: "Impuesto sobre la ganancia (%)",
    diasCobro: "Días que tardas en cobrar",
    diasPago: "Días que tardas en pagar a proveedores",
    advVolumen: "Ventas si sale peor (% de lo esperado)",
    favVolumen: "Ventas si sale mejor (% de lo esperado)",
  };
  return (Object.keys(AVANZADOS_INICIALES) as (keyof typeof AVANZADOS_INICIALES)[])
    .filter((k) => String(e[k] ?? "").trim() === "" || String(e[k]).trim() === AVANZADOS_INICIALES[k])
    .map((k) => ({ clave: k, texto: texto[k], valor: AVANZADOS_INICIALES[k] }));
}

/** Frase corta, en palabras simples, con lo que más le importa a quien quiere decidir rápido. */
export function frasesClave(s: SupuestosEstudio, r: ResultadoEstudio, unidad: string, unidadPlural: string): string[] {
  const c = r.escenarios.central.resumen;
  const a = r.escenarios.adverso.resumen;
  const clp = (n: number) => `$${Math.round(Math.abs(n)).toLocaleString("es-CL")}`;
  const plural = (n: number) => (n === 1 ? unidad : unidadPlural);
  const f: string[] = [];
  if (c.beUnidades === null) f.push("Con estos precios y costos no hay punto de equilibrio: cada venta deja pérdida.");
  else f.push(`Para no perder cada mes necesitas vender al menos ${Math.ceil(c.beUnidades).toLocaleString("es-CL")} ${plural(Math.ceil(c.beUnidades))}; estás suponiendo ${Math.round(s.unidadesMesCentral).toLocaleString("es-CL")}.`);
  if (c.mesesRecuperacion === null) f.push(`En el caso central no recuperas lo invertido en ${s.horizonteMeses} meses.`);
  else if (c.mesesRecuperacion > 0) f.push(`En el caso central recuperas lo invertido en unos ${c.mesesRecuperacion} meses${a.mesesRecuperacion === null ? "; en el caso adverso no lo recuperas dentro de " + s.horizonteMeses + " meses" : `; en el adverso, en ${a.mesesRecuperacion}`}.`);
  if (c.capitalRequerido > s.capitalDisponible) f.push(`Te faltan ${clp(c.capitalRequerido - s.capitalDisponible)}: el negocio necesita ${clp(c.capitalRequerido)} para aguantar hasta que se sostenga y tienes ${clp(s.capitalDisponible)}.`);
  else f.push(`Necesitas ${clp(c.capitalRequerido)} para aguantar los primeros meses; tienes ${clp(s.capitalDisponible)}.`);
  return f;
}
