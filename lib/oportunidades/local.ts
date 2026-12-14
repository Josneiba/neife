import type { InfoLocal } from "./plantillas";

/**
 * Verificador de saturación local: ¿conviene abrir OTRO negocio de este tipo en tu zona, y con qué ángulo?
 *
 * Neife no tiene un mapa de comercios ni cobra por datos de terceros, así que el conteo lo haces tú en 20 o 30 minutos con
 * un buscador de mapas. A partir de lo que cuentes, el verificador aplica reglas prácticas y deterministas (sin IA):
 *  - cuántos competidores hay en el radio (poca, media o mucha oferta, según el rubro);
 *  - cuántos tienen reseñas flojas o reclamos repetidos (hueco de calidad);
 *  - cuántos no cubren el horario que tú cubrirías (hueco de horario);
 *  - cuántos ya ofrecen exactamente tu ángulo (hueco de ángulo).
 * Los umbrales por rubro son reglas prácticas, no estadísticas: sirven para decidir qué mirar y qué probar. No predicen
 * si un negocio funcionará; solo evitan abrir un local igual a los que ya hay sin darse cuenta.
 */
export type RubroLocal = { id: string; nombre: string; info: InfoLocal; /** Oportunidad de Neife asociada, si existe. */ plantillaId?: string };

const COMUNES: Pick<InfoLocal, "huecos" | "senalesDeHueco"> = {
  huecos: [
    "Un horario que nadie cubre (tarde, noche, domingo).",
    "Un público que nadie atiende bien (personas mayores, niños, oficinas, migrantes).",
    "Un servicio complementario que hoy falta (reserva, domicilio, garantía, precios publicados).",
    "Hacer bien lo que más reclaman en las reseñas de los que ya existen.",
  ],
  senalesDeHueco: [
    "Reseñas de 1 a 3 estrellas que repiten el mismo reclamo.",
    "Locales que cierran temprano o no abren el fin de semana.",
    "Nadie publica precios, reserva ni forma de contacto clara.",
  ],
};

export const RUBROS_LOCALES: RubroLocal[] = [
  { id: "peluqueria-barberia", nombre: "Peluquería o barbería", plantillaId: "local-barrio-nicho", info: {
    buscarEn: "peluquería barbería", radioM: 800, pocos: 3, muchos: 8,
    huecos: ["Atención a domicilio para personas mayores o con movilidad reducida.", "Especialidad en cabello rizado o afro, si nadie cercano la ofrece.", "Horario nocturno, de domingo o sin reserva.", "Peluquería infantil.", "Reserva online y precios publicados."],
    senalesDeHueco: ["Reseñas que dicen «no tenían hora» o «no sabían cortar mi tipo de cabello».", "Todos cierran temprano o no abren domingo.", "Nadie publica precios ni reserva por internet."],
    advertencia: "Una peluquería o barbería genérica en una zona con muchas es el error más común: compite solo por precio.",
  } },
  { id: "unas-estetica", nombre: "Uñas, estética y belleza", info: {
    buscarEn: "uñas manicure estética", radioM: 800, pocos: 3, muchos: 8,
    huecos: ["Atención a domicilio o a empresas (eventos, novias).", "Horario de tarde o fin de semana.", "Una técnica o servicio que nadie cercano ofrece.", "Precios claros y reserva online."],
    senalesDeHueco: ["Reseñas que reclaman demoras, mala higiene o cobros distintos a lo avisado.", "Cierran temprano.", "No publican precios."],
    advertencia: "Los servicios de estética pueden tener exigencias sanitarias: consulta en la SEREMI de Salud antes de arrendar.",
  } },
  { id: "minimarket", nombre: "Minimarket o almacén", info: {
    buscarEn: "minimarket almacén", radioM: 500, pocos: 3, muchos: 7,
    huecos: ["Horario extendido o 24 horas, si los demás cierran temprano.", "Productos que los cercanos no tienen (sin gluten, de otros países, a granel).", "Despacho a domicilio en el edificio o condominio.", "Pago con tarjeta y precios visibles, si los cercanos solo aceptan efectivo."],
    senalesDeHueco: ["Reseñas que dicen «siempre falta algo» o «muy caro».", "Cierran temprano.", "Nadie recibe tarjeta."],
    advertencia: "Un minimarket genérico compite con almacenes y supermercados por precio y horario: sin una ventaja clara, evítalo.",
  } },
  { id: "botilleria", nombre: "Botillería", info: {
    buscarEn: "botillería", radioM: 500, pocos: 2, muchos: 5,
    huecos: ["Horario extendido y despacho nocturno.", "Productos especializados (cerveza artesanal, vinos de pequeños productores).", "Entrega a domicilio con pago con tarjeta."],
    senalesDeHueco: ["Reseñas que dicen «cerrado» o «sin stock».", "Nadie hace despacho."],
    advertencia: "La patente de alcoholes puede estar limitada en tu comuna: consulta primero en la municipalidad si hay patentes disponibles.",
  } },
  { id: "panaderia-pasteleria", nombre: "Panadería o pastelería", info: {
    buscarEn: "panadería pastelería", radioM: 600, pocos: 2, muchos: 5,
    huecos: ["Pan especial (masa madre, integral, sin gluten), si nadie cercano lo hace.", "Pastelería por encargo con entrega.", "Venta a cafés, colegios y oficinas.", "Horario temprano o fin de semana."],
    senalesDeHueco: ["Reseñas que dicen «siempre se acaba» o «pan del día anterior».", "Abren tarde.", "No toman encargos."],
    advertencia: "La elaboración de alimentos requiere autorización sanitaria: consulta en la SEREMI de Salud antes de invertir.",
  } },
  { id: "cafeteria", nombre: "Cafetería", info: {
    buscarEn: "cafetería café", radioM: 500, pocos: 3, muchos: 8,
    huecos: ["Un público específico (estudiantes, personas que teletrabajan) con enchufes, internet y silencio.", "Horario muy temprano o de tarde-noche.", "Productos que nadie ofrece (café de especialidad, opciones sin gluten).", "Venta para llevar en oficinas cercanas."],
    senalesDeHueco: ["Reseñas que reclaman «sin enchufes», «ruido» o «lento».", "Cierran temprano.", "Pocas opciones de comida salada o saludable."],
    advertencia: "La elaboración y venta de alimentos requiere autorización sanitaria: consulta en la SEREMI de Salud.",
  } },
  { id: "comida-delivery", nombre: "Comida (restaurante, cocina para delivery)", info: {
    buscarEn: "restaurante comida delivery", radioM: 1500, pocos: 5, muchos: 15,
    huecos: ["Cocina de una región o país sin oferta cercana.", "Menú del día para oficinas con entrega.", "Opciones saludables, vegetarianas o veganas.", "Viandas semanales para hogares."],
    senalesDeHueco: ["Reseñas que reclaman «demora» o «llegó frío».", "Pocas opciones para dietas específicas.", "Cierran temprano."],
    advertencia: "Las comisiones de las aplicaciones de reparto reducen mucho el margen: calcula con ellas antes de decidir.",
  } },
  { id: "gimnasio-entrenamiento", nombre: "Gimnasio o centro de entrenamiento", info: {
    buscarEn: "gimnasio box de entrenamiento", radioM: 1500, pocos: 2, muchos: 5,
    huecos: ["Entrenamiento para mayores de 50 años o personas con lesiones.", "Grupos pequeños con entrenador.", "Horario de madrugada o de tarde-noche.", "Mujeres con niños (cuidado infantil mientras entrenan)."],
    senalesDeHueco: ["Reseñas que dicen «muy lleno» o «sin atención del instructor».", "Horarios limitados.", "Sin planes flexibles."],
  } },
  { id: "lavanderia", nombre: "Lavandería (autoservicio o con retiro)", info: {
    buscarEn: "lavandería", radioM: 800, pocos: 1, muchos: 3,
    huecos: ["Retiro y entrega para oficinas y edificios sin lavadora.", "Servicio exprés en el día.", "Lavado de ropa de cama, edredones o ropa de trabajo (hoteles, clínicas, restaurantes)."],
    senalesDeHueco: ["Reseñas que reclaman demoras o prendas dañadas.", "No hacen retiro y entrega.", "Cierran temprano."],
    advertencia: "Una lavandería necesita agua, desagüe y suministro eléctrico adecuado: revisa el local y los costos antes de arrendar.",
  } },
  { id: "ferreteria", nombre: "Ferretería", info: {
    buscarEn: "ferretería", radioM: 1000, pocos: 2, muchos: 5,
    huecos: ["Atención a maestros con despacho y crédito.", "Horario de fin de semana.", "Productos especializados (riego, calefacción, electricidad)."],
    senalesDeHueco: ["Reseñas que dicen «siempre falta» o «muy caro».", "Cierran temprano o el sábado en la tarde."],
    advertencia: "Una ferretería necesita mucho capital en inventario y compite con grandes tiendas.",
  } },
  { id: "veterinaria-mascotas", nombre: "Veterinaria o tienda de mascotas", info: {
    buscarEn: "veterinaria tienda de mascotas", radioM: 1500, pocos: 2, muchos: 5,
    huecos: ["Urgencias nocturnas o de fin de semana.", "Peluquería canina a domicilio.", "Alimentos y productos especializados.", "Convenios con condominios y edificios."],
    senalesDeHueco: ["Reseñas que dicen «cerrado» en fin de semana o «muy caro».", "Nadie hace atención a domicilio."],
    advertencia: "La atención clínica de animales requiere un médico veterinario; una tienda de mascotas puede partir sin él.",
  } },
  { id: "papeleria-fotocopias", nombre: "Papelería, fotocopias e impresión", info: {
    buscarEn: "papelería fotocopias", radioM: 500, pocos: 2, muchos: 4,
    huecos: ["Cercanía a colegios, universidades u oficinas sin servicio.", "Impresión en el día y desde el celular.", "Servicios complementarios (encuadernación, trámites en línea asistidos)."],
    senalesDeHueco: ["Reseñas que reclaman filas o «sin papel».", "Horarios cortos."],
  } },
  { id: "taller-mecanico", nombre: "Taller mecánico automotriz", info: {
    buscarEn: "taller mecánico", radioM: 2000, pocos: 3, muchos: 8,
    huecos: ["Especialidad por marca o en autos híbridos y eléctricos.", "Presupuesto escrito y fotos del trabajo.", "Retiro y entrega del vehículo.", "Atención en horario de tarde o sábado."],
    senalesDeHueco: ["Reseñas que dicen «cobró más de lo acordado» o «no cumplió el plazo».", "No entregan presupuesto escrito."],
    advertencia: "Un taller necesita herramientas, local con permisos y manejo de residuos peligrosos (aceites y baterías): considera el cumplimiento antes de invertir.",
  } },
  { id: "reparacion-celulares", nombre: "Reparación de celulares y notebooks", plantillaId: "reparacion-celulares-notebooks", info: {
    buscarEn: "reparación de celulares", radioM: 1500, pocos: 2, muchos: 6,
    huecos: ["Reparación en el día con garantía escrita.", "Notebooks y tablets.", "Atención a oficinas.", "Equipos mojados o con falla de placa."],
    senalesDeHueco: ["Reseñas que repiten «demoró», «sin garantía» o «repuesto de mala calidad».", "Locales que cierran temprano.", "Nadie publica precios."],
  } },
  { id: "arreglos-ropa", nombre: "Arreglos de ropa y calzado", plantillaId: "arreglos-ropa-calzado", info: {
    buscarEn: "arreglos de ropa costurera", radioM: 1000, pocos: 2, muchos: 5,
    huecos: ["Entrega exprés en 24 horas.", "Reparación de calzado.", "Alianza con colegios, lavanderías y tiendas.", "Retiro y entrega a oficinas."],
    senalesDeHueco: ["Reseñas que dicen «demoró semanas».", "No atienden en la tarde ni el sábado."],
  } },
  { id: "otro", nombre: "Otro rubro (reglas generales)", info: {
    buscarEn: "el nombre de tu negocio + tu comuna", radioM: 1000, pocos: 3, muchos: 8, ...COMUNES,
    advertencia: "Para un rubro que no está en la lista se usan reglas generales: cuenta lo que ves y razona con tus propios datos.",
  } },
];

export const rubroLocalPorId = (id: string | null | undefined): RubroLocal | null => RUBROS_LOCALES.find((r) => r.id === id) ?? null;

export type EntradaBrecha = {
  /** Cuántos negocios iguales o parecidos hay dentro del radio. */
  competidores: number;
  /** De esos, cuántos tienen reseñas flojas (menos de 4 estrellas) o reclamos repetidos. */
  malEvaluados: number;
  /** De esos, cuántos NO cubren el horario o el servicio que tú cubrirías (cierran temprano, no abren el fin de semana, no hacen domicilio). */
  sinTuHorario: number;
  /** De esos, cuántos ya ofrecen exactamente tu ángulo diferenciador. */
  ofrecenTuAngulo: number;
  /** ¿Ya tienes definido un ángulo concreto (un público, horario o servicio distinto)? */
  tieneAngulo: boolean;
};

export type VeredictoLocal = "sin-datos" | "sin-competencia" | "abierto" | "hueco" | "competido" | "saturado";
export type ResultadoBrecha = {
  veredicto: VeredictoLocal;
  tono: "bueno" | "medio" | "malo" | "neutro";
  titulo: string;
  explicacion: string;
  motivos: string[];
  siguientePaso: string;
};

const entero = (n: unknown): number | null => (typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1000 ? Math.floor(n) : null);
const pct = (a: number, b: number) => `${Math.round((a / b) * 100)} %`;

/** Reglas prácticas: ver la nota de este archivo. Sin datos válidos no se concluye nada. */
export function evaluarBrechaLocal(info: Pick<InfoLocal, "pocos" | "muchos" | "radioM">, e: EntradaBrecha): ResultadoBrecha {
  const n = entero(e.competidores);
  const malos = entero(e.malEvaluados);
  const horario = entero(e.sinTuHorario);
  const angulo = entero(e.ofrecenTuAngulo);
  if (n === null || malos === null || horario === null || angulo === null || malos > n || horario > n || angulo > n) {
    return {
      veredicto: "sin-datos", tono: "neutro", titulo: "Completa el conteo",
      explicacion: "Escribe cuántos negocios cuentas y cuántos cumplen cada condición. Cada cifra parcial no puede superar el total de negocios contados.",
      motivos: [], siguientePaso: "Cuenta los negocios en el mapa dentro del radio sugerido y lee sus reseñas.",
    };
  }
  if (n === 0) {
    return {
      veredicto: "sin-competencia", tono: "neutro", titulo: "Nadie lo ofrece cerca: puede ser un hueco o falta de demanda",
      explicacion: "Que no haya competencia puede significar una oportunidad, pero también que la gente de la zona no paga por esto.",
      motivos: [`No encontraste negocios parecidos en ${info.radioM} m.`],
      siguientePaso: "Antes de seguir, habla con al menos 10 vecinos y mira si en un barrio parecido sí existe: sin competencia no hay prueba de que alguien lo necesite.",
    };
  }
  const pMalos = malos / n;
  const pHorario = horario / n;
  const huecoCalidad = pMalos >= 0.4;
  const huecoHorario = pHorario >= 0.5;
  const anguloLibre = e.tieneAngulo && angulo === 0;
  const motivos: string[] = [`Hay ${n} ${n === 1 ? "competidor" : "competidores"} en ${info.radioM} m (con la regla práctica de este rubro, pocos es menos de ${info.pocos} y muchos desde ${info.muchos}).`];
  if (malos > 0) motivos.push(`${malos} de ${n} (${pct(malos, n)}) tienen reseñas flojas o reclamos repetidos${huecoCalidad ? ": hay un hueco de calidad" : ""}.`);
  if (horario > 0) motivos.push(`${horario} de ${n} (${pct(horario, n)}) no cubren el horario o servicio que tú cubrirías${huecoHorario ? ": hay un hueco de horario o servicio" : ""}.`);
  if (e.tieneAngulo) motivos.push(angulo === 0 ? "Ninguno de los que contaste ofrece tu ángulo." : `${angulo} de ${n} ya ofrecen tu ángulo.`);
  else motivos.push("Todavía no definiste un ángulo concreto que te diferencie.");

  const muchos = n >= info.muchos;
  const pocos = n < info.pocos;
  const hayHueco = anguloLibre || huecoCalidad || huecoHorario;

  if (pocos) {
    return {
      veredicto: "abierto", tono: "bueno", titulo: "Hay poca oferta cerca: hay espacio, pero hay que comprobar la demanda",
      explicacion: "Con pocos competidores el mercado no parece saturado. Eso no prueba que haya clientes: lo prueban las conversaciones con clientes y comprobar que puedes cumplir lo que necesitan.",
      motivos,
      siguientePaso: "Pasa al plan de emprender y comprueba con personas reales si pagarían, cuánto y cada cuánto.",
    };
  }
  if (muchos && !hayHueco) {
    return {
      veredicto: "saturado", tono: "malo", titulo: "Zona saturada: no abras un negocio igual a los que ya hay",
      explicacion: "Hay mucha oferta, casi nadie tiene reclamos ni deja horarios sin cubrir y ninguno de tus ángulos parece libre. Entrar así significa competir solo por precio.",
      motivos,
      siguientePaso: "Busca un ángulo distinto (público, horario o servicio) y vuelve a contar, prueba otra zona o elige otro rubro. Este es el momento más barato para cambiar de idea.",
    };
  }
  if (hayHueco && !muchos) {
    return {
      veredicto: "hueco", tono: "bueno", titulo: "Hay competencia, pero también un hueco que puedes cubrir",
      explicacion: "Existe oferta, pero se ve un espacio real: " + [anguloLibre ? "nadie ofrece tu ángulo" : "", huecoCalidad ? "los que existen tienen reclamos repetidos" : "", huecoHorario ? "varios no cubren el horario o servicio que tú cubrirías" : ""].filter(Boolean).join("; ") + ".",
      motivos,
      siguientePaso: "Prueba ese hueco con clientes antes de arrendar o comprar: pregunta si les haría falta y cuánto pagarían.",
    };
  }
  if (hayHueco && muchos) {
    return {
      veredicto: "competido", tono: "medio", titulo: "Mucha oferta, con un posible hueco: entra solo si puedes ser claramente distinto",
      explicacion: "Hay muchos competidores, aunque aparece un espacio. Puede ser una oportunidad o la razón por la que nadie lo hace: comprueba que existan clientes dispuestos a pagar por ese ángulo.",
      motivos,
      siguientePaso: "Haz 10 conversaciones sobre ese ángulo y comprueba que puedes cumplirlo con una muestra antes de comprometer un local.",
    };
  }
  return {
    veredicto: "competido", tono: "medio", titulo: "Mercado competido sin un hueco claro",
    explicacion: "Hay una oferta intermedia y no se ve un reclamo, horario ni ángulo que quede sin cubrir. Entrar igual a los demás te obliga a competir por precio.",
    motivos,
    siguientePaso: "Define un ángulo concreto (público, horario o servicio) y vuelve a contar quién lo ofrece; si no encuentras uno, elige otro rubro o zona.",
  };
}
