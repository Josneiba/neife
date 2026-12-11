/**
 * Ideas y leyes para hacer negocios. Es contenido general y educativo (no depende de una fuente en vivo): orienta qué
 * mirar, no recomienda nada. Hay más de las que caben en pantalla y se muestran de a pocas, rotando solas
 * (cada pocas horas) o cuando la persona pide «otras». Las leyes se citan por número para buscarlas en LeyChile.
 *
 * Archivo sin dependencias de servidor: lo usa el componente del navegador sin sumar peso.
 */
export type Idea = { id: string; titulo: string; texto: string; etiqueta?: string };

export const IDEAS: Idea[] = [
  { id: "validar", etiqueta: "Ventas", titulo: "Valida antes de gastar", texto: "Antes de arrendar o producir, vende a 5 personas reales. Si nadie paga, el problema es la oferta, no el capital." },
  { id: "caja", etiqueta: "Finanzas", titulo: "Mira la caja, no solo las ventas", texto: "Un negocio rentable puede quedarse sin plata si cobra tarde. Calcula cuántos días pasan entre pagar y cobrar." },
  { id: "separar", etiqueta: "Finanzas", titulo: "Separa tu plata de la del negocio", texto: "Una cuenta propia para el negocio ordena tus números y facilita impuestos, créditos y socios." },
  { id: "formalizar", etiqueta: "Legal", titulo: "Formalizar también protege", texto: "Con inicio de actividades puedes emitir documentos, postular a fondos y contratar con empresas que lo exigen." },
  { id: "red", etiqueta: "Apoyos", titulo: "Pregunta por apoyos públicos", texto: "Corfo, Sercotec y los centros de negocios ofrecen asesoría, cofinanciamiento y capacitaciones. Revisa requisitos y plazos en sus sitios." },
  { id: "recompra", etiqueta: "Ventas", titulo: "Véndele de nuevo a quien ya te compró", texto: "Suele costar menos que conseguir un cliente nuevo. Pregúntales qué más necesitan y qué los haría volver." },
  { id: "margen", etiqueta: "Finanzas", titulo: "Conoce tu margen por producto", texto: "Precio menos costo directo. Si no sabes cuánto te queda por unidad, crecer puede salirte más caro que quedarte igual." },
  { id: "enfoque", etiqueta: "Estrategia", titulo: "Una cosa bien hecha primero", texto: "Parte con un producto y un tipo de cliente concretos. Ampliar después es más barato que corregir una oferta difusa." },
  { id: "estado", etiqueta: "Ventas", titulo: "Mira si el Estado puede ser tu cliente", texto: "En Mercado Público (ChileCompra) los organismos públicos compran bienes y servicios. Revisa cómo inscribirte y qué piden." },
  { id: "exportar", etiqueta: "Mercados", titulo: "Exporta de a poco", texto: "Prueba con un producto y un país. ProChile publica información de mercados y ofrece apoyo a quienes recién parten." },
  { id: "colchon", etiqueta: "Finanzas", titulo: "Arma un colchón para los meses malos", texto: "Apunta a juntar varios meses de gastos fijos del negocio. Te permite negociar sin urgencia y sobrevivir a una mala temporada." },
  { id: "tres-numeros", etiqueta: "Gestión", titulo: "Mide tres números cada semana", texto: "Ventas, caja disponible y clientes nuevos. Con eso ves si vas bien o si algo se está torciendo antes de que sea tarde." },
  { id: "anticipo", etiqueta: "Finanzas", titulo: "Cobra un anticipo cuando se pueda", texto: "En servicios y pedidos a medida, un anticipo financia los materiales y filtra a quienes no están decididos a comprar." },
  { id: "no-compra", etiqueta: "Ventas", titulo: "Pregúntale al que no compró", texto: "Una llamada corta a quien cotizó y no siguió te dice más sobre precio, confianza o competencia que mil visitas a tu página." },
  { id: "digitalizar", etiqueta: "Gestión", titulo: "Automatiza lo repetitivo", texto: "Boletas y facturas electrónicas, agenda, cobros y recordatorios por sistema te devuelven horas para vender y atender." },
  { id: "alianzas", etiqueta: "Estrategia", titulo: "Aliarse antes de crecer solo", texto: "Negocios complementarios (que venden a tu mismo cliente, pero otra cosa) pueden recomendarse entre sí sin costo de publicidad." },
  { id: "contador", etiqueta: "Legal", titulo: "Habla con un contador antes del problema", texto: "Elegir bien el régimen tributario y llevar los registros al día evita multas y te muestra cuánto realmente ganas." },
];

export const LEYES: Idea[] = [
  { id: "empresa-un-dia", titulo: "Ley 20.659 · Empresa en un día", texto: "Permite constituir, modificar y disolver sociedades por internet, de forma simplificada y con firma electrónica." },
  { id: "pago-30", titulo: "Ley 21.131 · Pago a 30 días", texto: "Fija el plazo de pago entre empresas en 30 días desde la recepción de la factura, con reglas para pactar excepciones." },
  { id: "pyme", titulo: "Ley 20.416 · Estatuto de las empresas de menor tamaño", texto: "Define qué es una micro, pequeña y mediana empresa y reúne reglas especiales para ellas." },
  { id: "pro-pyme", titulo: "Ley 21.210 · Modernización tributaria", texto: "Creó regímenes tributarios simplificados para pymes. Conviene revisar con un contador cuál te acomoda." },
  { id: "inversion-ext", titulo: "Ley 20.848 · Marco de inversión extranjera", texto: "Regula cómo entra capital extranjero a Chile y qué derechos y obligaciones tiene quien lo invierte." },
  { id: "consumidor", titulo: "Ley 19.496 · Protección de los derechos del consumidor", texto: "Fija deberes de quien vende al público: información, publicidad, garantías y reclamos. Aplica a casi todo negocio con clientes finales." },
  { id: "factura", titulo: "Ley 19.983 · Mérito ejecutivo de la factura", texto: "Regula la transferencia de facturas y les da mérito ejecutivo en ciertas condiciones, lo que ayuda a cobrar y a financiarse." },
  { id: "datos", titulo: "Ley 21.719 · Protección de datos personales", texto: "Nuevo marco sobre cómo un negocio puede recopilar y usar datos de clientes. Revisa qué exige y desde cuándo aplica a tu caso." },
];

/** Generador pseudoaleatorio con semilla (mulberry32): misma semilla, mismo orden. */
function aleatorio(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Baraja una copia del arreglo, de forma repetible para una misma semilla. */
export function barajar<T>(items: readonly T[], semilla: number): T[] {
  const r = aleatorio(semilla);
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/**
 * Elige `n` elementos distintos. Dentro de un mismo `periodo` el orden es fijo, y cada `paso` (clic en «otras»)
 * avanza a los siguientes: no se repiten hasta recorrer todo el conjunto. Con otro `periodo` el orden cambia.
 */
export function ventana<T>(items: readonly T[], n: number, periodo: number, paso: number): T[] {
  if (!items.length || n <= 0) return [];
  const cuantos = Math.min(n, items.length);
  const orden = barajar(items, periodo);
  const inicio = (Math.max(0, paso) * cuantos) % orden.length;
  return Array.from({ length: cuantos }, (_, k) => orden[(inicio + k) % orden.length]!);
}

/** Número que cambia cada `horas` horas: sirve de semilla para que las ideas roten solas. */
export const periodoActual = (ahora: number = Date.now(), horas = 6): number => Math.floor(ahora / (horas * 3_600_000));
