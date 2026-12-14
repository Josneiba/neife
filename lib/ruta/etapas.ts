import { plantillaAmpliadaPorId } from "../descubrimiento/catalogo";
import { plantillaPorId, type Plantilla } from "../oportunidades/plantillas";

/**
 * La ruta de un proyecto: seis etapas, de la idea a la operación. Cada etapa es una lista de tareas con enlaces oficiales.
 * Las tareas base dependen del tipo de proyecto; si el proyecto nace de una oportunidad, se suman sus pasos de validación,
 * sus permisos y sus riesgos. La persona puede marcar, anotar y agregar tareas propias. Nada se marca solo.
 */
export const ETAPAS = ["idea", "validacion", "formalizacion", "financiamiento", "primera_venta", "crecimiento"] as const;
export type Etapa = (typeof ETAPAS)[number];
export type TipoProyecto = "negocio" | "importacion" | "exportacion";

export const NOMBRE_ETAPA: Record<Etapa, { titulo: string; pregunta: string }> = {
  idea: { titulo: "Idea", pregunta: "¿Qué voy a hacer, para quién y con qué números?" },
  validacion: { titulo: "Validación", pregunta: "¿Alguien lo compraría de verdad, a este precio?" },
  formalizacion: { titulo: "Formalización", pregunta: "¿Qué papeles y permisos necesito para operar legalmente?" },
  financiamiento: { titulo: "Financiamiento", pregunta: "¿Con qué plata parto y de dónde sale?" },
  primera_venta: { titulo: "Primera venta", pregunta: "¿Cómo consigo y cobro mis primeros clientes?" },
  crecimiento: { titulo: "Crecimiento", pregunta: "¿Cómo sé si va bien y qué mejoro?" },
};

export const NOMBRE_TIPO: Record<TipoProyecto, string> = { negocio: "Negocio o servicio", importacion: "Importación", exportacion: "Exportación" };

export type TareaBase = { clave: string; etapa: Etapa; titulo: string; detalle: string; enlace?: { texto: string; url: string }; tipos?: TipoProyecto[] };

const SII = { texto: "SII · inicio de actividades", url: "https://www.sii.cl/siieduca/aprende-con-nosotros/inicio-de-actividades-y-formalizacion-de-un-negocio.html" };
const ADUANA = { texto: "Servicio Nacional de Aduanas", url: "https://www.aduana.cl" };
const CHILE_EMPRENDE = { texto: "Chile Emprende", url: "https://www.chileemprende.gob.cl/chile-emprende/inicio" };

export const TAREAS_BASE: TareaBase[] = [
  // Idea
  { clave: "idea.describir", etapa: "idea", titulo: "Escribe en dos frases qué vendes y a quién", detalle: "Si no lo puedes decir simple, todavía no está claro. Usa la estimación rápida para ordenarlo.", enlace: { texto: "Estimación rápida", url: "/inversion/motor/rapido" }, tipos: ["negocio"] },
  { clave: "idea.numeros", etapa: "idea", titulo: "Haz una primera estimación de números", detalle: "Precio, costo por unidad, costos fijos y cuánto vendes al mes. Marca como supuesto lo que no sepas.", enlace: { texto: "Estimación rápida", url: "/inversion/motor/rapido" }, tipos: ["negocio"] },
  { clave: "idea.producto", etapa: "idea", titulo: "Define el producto exacto y su código arancelario", detalle: "Describe qué es, de qué está hecho y para qué se usa. Con eso se determina la partida arancelaria, de la que dependen el arancel y los permisos.", enlace: ADUANA, tipos: ["importacion", "exportacion"] },
  { clave: "idea.costeo", etapa: "idea", titulo: "Calcula el costo real puesto en tu bodega (o tu margen de exportar)", detalle: "Incluye flete, seguro, arancel, IVA, agente de aduana y transporte interno.", enlace: { texto: "Calculadora de importación y exportación", url: "/inversion/cuenta/importacion" }, tipos: ["importacion", "exportacion"] },
  { clave: "idea.capital", etapa: "idea", titulo: "Anota cuánta plata puedes poner sin comprometer lo que necesitas para vivir", detalle: "Ese tope es tu límite de pérdida. Decídelo antes de empezar, no después.", },
  // Validación
  { clave: "val.clientes", etapa: "validacion", titulo: "Habla con al menos 5 posibles clientes", detalle: "Pregunta cómo resuelven hoy el problema y cuánto pagan. No les vendas: escucha.", },
  { clave: "val.precio", etapa: "validacion", titulo: "Pide a alguien que te diga si pagaría tu precio", detalle: "Una venta de prueba o una preventa vale más que diez opiniones.", },
  { clave: "val.competencia", etapa: "validacion", titulo: "Revisa 3 competidores: precios, servicio y qué les reclaman", detalle: "Mira reseñas y redes. Tu diferencia tiene que ser algo que el cliente note.", tipos: ["negocio"] },
  { clave: "val.proveedores", etapa: "validacion", titulo: "Pide cotizaciones a 3 proveedores en orígenes distintos", detalle: "Compara precio puesto en bodega, no solo el precio de lista. Pregunta plazos y mínimos de compra.", tipos: ["importacion"] },
  { clave: "val.comprador", etapa: "validacion", titulo: "Consigue una consulta real de un comprador en el país destino", detalle: "Antes de producir, confirma precio, volumen, requisitos de entrada y forma de pago.", enlace: { texto: "ProChile", url: "https://www.prochile.gob.cl" }, tipos: ["exportacion"] },
  { clave: "val.estudio", etapa: "validacion", titulo: "Repite el estudio con lo que aprendiste", detalle: "Cambia los supuestos por datos reales. Cada versión queda guardada y se puede comparar.", enlace: { texto: "Motor de negocios", url: "/inversion/motor" } },
  // Formalización
  { clave: "for.tributario", etapa: "formalizacion", titulo: "Decide cómo vas a operar: persona natural o empresa", detalle: "Una sociedad separa tu patrimonio del negocio. Consulta con un contador qué conviene en tu caso.", enlace: { texto: "Registro de Empresas y Sociedades", url: "https://www.registrodeempresasysociedades.cl" } },
  { clave: "for.sii", etapa: "formalizacion", titulo: "Haz el inicio de actividades en el SII", detalle: "Es gratis y en línea. Elige giro y régimen tributario con ayuda de un contador.", enlace: SII },
  { clave: "for.patente", etapa: "formalizacion", titulo: "Tramita la patente municipal en tu comuna", detalle: "Cada municipalidad tiene sus requisitos y zonificación; consulta antes de arrendar un local.", enlace: { texto: "ChileAtiende", url: "https://www.chileatiende.gob.cl" }, tipos: ["negocio"] },
  { clave: "for.dte", etapa: "formalizacion", titulo: "Activa la boleta o factura electrónica", detalle: "Sin documentos tributarios no puedes vender a empresas ni recuperar IVA.", enlace: SII },
  { clave: "for.sanitario", etapa: "formalizacion", titulo: "Revisa si tu producto o local necesita autorización sanitaria u otro permiso", detalle: "Alimentos, cosméticos, químicos, salud y otros rubros tienen autorizaciones propias. Confírmalo antes de comprar.", tipos: ["negocio", "importacion"] },
  { clave: "for.agente", etapa: "formalizacion", titulo: "Contrata un agente de aduana y confirma permisos del producto", detalle: "Pregúntale por la partida, el arancel, el acuerdo comercial aplicable y si hay autorizaciones (SAG, ISP, SEREMI de Salud u otras).", enlace: ADUANA, tipos: ["importacion"] },
  { clave: "for.origen", etapa: "formalizacion", titulo: "Revisa el acuerdo comercial y el certificado de origen del destino", detalle: "Si hay tratado, el certificado puede bajar o eliminar el arancel que paga tu comprador.", enlace: ADUANA, tipos: ["exportacion"] },
  { clave: "for.sag", etapa: "formalizacion", titulo: "Si exportas productos agrícolas, pecuarios o alimentos, consulta al SAG", detalle: "Algunos destinos exigen certificados fitosanitarios o zoosanitarios.", enlace: { texto: "SAG", url: "https://www.sag.gob.cl" }, tipos: ["exportacion"] },
  // Financiamiento
  { clave: "fin.propio", etapa: "financiamiento", titulo: "Suma tu capital propio y el de socios, si hay", detalle: "Parte por lo que no tendrías que pedir prestado.", },
  { clave: "fin.fondos", etapa: "financiamiento", titulo: "Revisa a qué fondos y subsidios calzas", detalle: "Contesta unas preguntas y mira las convocatorias que te sirven, con sus enlaces oficiales.", enlace: { texto: "Buscador de fondos", url: "/inversion/cuenta/fondos" } },
  { clave: "fin.oficial", etapa: "financiamiento", titulo: "Confirma fechas y requisitos vigentes en Chile Emprende", detalle: "Las convocatorias cambian todos los años. Verifica siempre en la fuente oficial.", enlace: CHILE_EMPRENDE },
  { clave: "fin.credito", etapa: "financiamiento", titulo: "Si pides crédito, compara el costo total (CAE) de al menos 2 opciones", detalle: "Calcula que la cuota no supere lo que el negocio genera en un mes malo.", },
  // Primera venta
  { clave: "ven.primera", etapa: "primera_venta", titulo: "Consigue tu primera venta con un cliente real", detalle: "Aunque sea pequeña: es la primera prueba de que el precio y el producto funcionan.", tipos: ["negocio"] },
  { clave: "ven.cobro", etapa: "primera_venta", titulo: "Define cómo y cuándo cobras", detalle: "Plazos largos de pago te obligan a tener más capital de trabajo. Anota los días que esperas cobrar.", },
  { clave: "ven.primer_lote", etapa: "primera_venta", titulo: "Parte con un solo lote o contenedor de prueba", detalle: "Aprende el proceso completo con poco dinero antes de escalar.", tipos: ["importacion", "exportacion"] },
  { clave: "ven.registrar", etapa: "primera_venta", titulo: "Registra ventas y gastos desde el primer día", detalle: "Sin registros no hay forma de comparar lo que pasó con lo que estimaste.", enlace: { texto: "Seguimiento mensual", url: "/inversion/cuenta/seguimiento" } },
  // Crecimiento
  { clave: "cre.comparar", etapa: "crecimiento", titulo: "Cada mes, compara lo real con lo que estimaste", detalle: "Si te equivocas siempre en el mismo sentido, corrige los supuestos del próximo estudio.", enlace: { texto: "Seguimiento mensual", url: "/inversion/cuenta/seguimiento" } },
  { clave: "cre.margen", etapa: "crecimiento", titulo: "Revisa tu margen por producto o cliente", detalle: "Crece primero con lo que más deja, no con lo que más vende.", },
  { clave: "cre.fondos", etapa: "crecimiento", titulo: "Mira los apoyos para crecer o exportar", detalle: "Hay programas pensados para negocios que ya venden.", enlace: { texto: "Buscador de fondos", url: "/inversion/cuenta/fondos" } },
  { clave: "cre.tipo_cambio", etapa: "crecimiento", titulo: "Revisa cómo te afecta el tipo de cambio y define qué harás si sube o baja", detalle: "La calculadora muestra el efecto de un dólar más caro o más barato.", enlace: { texto: "Calculadora", url: "/inversion/cuenta/importacion" }, tipos: ["importacion", "exportacion"] },
];

export type Tarea = TareaBase & { origen: "base" | "oportunidad" | "propia"; hecha: boolean; nota: string };
export type EstadoGuardado = { clave: string; etapa: Etapa; titulo: string | null; hechaEn: string | null; nota: string | null };

/** Tareas que una oportunidad suma a la ruta: sus pasos de validación, permisos y riesgos. */
export function tareasDeOportunidad(id: string | null, plantilla?: Plantilla | null): TareaBase[] {
  const p = plantilla ?? (id ? plantillaPorId(id) ?? plantillaAmpliadaPorId(id) : null);
  if (!p) return [];
  return [
    ...p.validar.map((t, i): TareaBase => ({ clave: `op.v${i}`, etapa: "validacion", titulo: t, detalle: "Paso de validación de la oportunidad que elegiste.", enlace: { texto: "Ver la oportunidad", url: `/inversion/oportunidades/${p.id}` } })),
    ...p.permisos.map((t, i): TareaBase => ({ clave: `op.p${i}`, etapa: "formalizacion", titulo: t, detalle: "Permiso o trámite que suele pedirse en este rubro. Confírmalo con la autoridad.", enlace: { texto: "Ver la oportunidad", url: `/inversion/oportunidades/${p.id}` } })),
    ...p.riesgos.map((t, i): TareaBase => ({ clave: `op.r${i}`, etapa: "idea", titulo: `Decide qué harás con este riesgo: ${t}`, detalle: "Un riesgo que ya pensaste es mucho menos peligroso.", enlace: { texto: "Ver la oportunidad", url: `/inversion/oportunidades/${p.id}` } })),
  ];
}

/** Arma la lista completa de tareas de un proyecto, ya mezclada con lo que la persona marcó o anotó. */
export function armarRuta(tipo: TipoProyecto, oportunidad: string | null, guardado: EstadoGuardado[], plantilla?: Plantilla | null): Tarea[] {
  const porClave = new Map(guardado.map((g) => [g.clave, g]));
  const base = TAREAS_BASE.filter((t) => !t.tipos || t.tipos.includes(tipo));
  const lista: Tarea[] = [...base, ...tareasDeOportunidad(oportunidad, plantilla)].map((t) => {
    const g = porClave.get(t.clave);
    return { ...t, origen: t.clave.startsWith("op.") ? "oportunidad" : "base", hecha: Boolean(g?.hechaEn), nota: g?.nota ?? "" };
  });
  for (const g of guardado) {
    if (!g.clave.startsWith("x:") || !g.titulo) continue;
    lista.push({ clave: g.clave, etapa: g.etapa, titulo: g.titulo, detalle: "", origen: "propia", hecha: Boolean(g.hechaEn), nota: g.nota ?? "" });
  }
  return lista;
}

export type ProgresoEtapa = { etapa: Etapa; total: number; hechas: number };
export function progreso(tareas: Tarea[]): { etapas: ProgresoEtapa[]; actual: Etapa; total: number; hechas: number } {
  const etapas = ETAPAS.map((e) => {
    const ts = tareas.filter((t) => t.etapa === e);
    return { etapa: e, total: ts.length, hechas: ts.filter((t) => t.hecha).length };
  });
  // Etapa actual: la primera que todavía tiene algo pendiente (la última si está todo hecho).
  const actual = etapas.find((e) => e.total > e.hechas)?.etapa ?? "crecimiento";
  return { etapas, actual, total: tareas.length, hechas: tareas.filter((t) => t.hecha).length };
}
