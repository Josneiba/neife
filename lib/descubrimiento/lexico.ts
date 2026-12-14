import type { ArquetipoId, Patron } from "./tipos";

/**
 * Léxico del motor: QUÉ sectores reconoce, QUÉ señales de necesidad busca y QUÉ ruido descarta.
 *
 * Es el único archivo que hay que editar para que el motor «entienda» más temas: agregar una frase a `anclas`
 * (sin tildes, en minúsculas) hace que las noticias que la nombren puedan convertirse en oportunidades.
 * Cada ancla se compara por prefijo de palabra: «cuidador» también reconoce «cuidadores».
 */

export type Sector = {
  id: string;
  /** Se muestra tal cual en el filtro «Rubro». */
  categoria: string;
  nombre: string;
  arquetipo: ArquetipoId;
  /** Frases (sin tildes) que anclan una noticia a este sector. */
  anclas: string[];
  /** Formas concretas de convertir la necesidad en negocio. */
  ofertas: string[];
};

export const SECTORES: Sector[] = [
  {
    id: "salud-cuidado", categoria: "Salud y cuidado", nombre: "Salud y cuidado", arquetipo: "servicio-personas",
    anclas: ["adultos mayores", "adulto mayor", "personas mayores", "cuidadores", "cuidado de personas", "dependencia severa", "listas de espera", "lista de espera", "salud mental", "depresion", "kinesiolog", "rehabilitacion", "telemedicina", "medicamentos", "farmacias", "enfermeras", "enfermeros", "consultorios", "cesfam", "alzheimer", "demencia", "discapacidad", "diabetes", "hipertension", "salud dental", "dentistas", "oftalmolog", "isapres", "licencias medicas", "atencion primaria", "hogares de ancianos", "eleam", "envejecimiento", "longevidad", "urgencias hospitalarias"],
    ofertas: ["Cuidado y acompañamiento a domicilio con personal capacitado", "Telemonitoreo y tecnología de apoyo para personas mayores o pacientes crónicos", "Atención especializada (kinesiología, enfermería, salud mental) a domicilio o en línea", "Capacitación y certificación de cuidadores"],
  },
  {
    id: "educacion-talento", categoria: "Educación y talento", nombre: "Educación y talento", arquetipo: "servicio-personas",
    anclas: ["capacitacion", "formacion tecnica", "brecha de habilidades", "desercion escolar", "reforzamiento", "colegios", "universidades", "institutos profesionales", "jardines infantiles", "sala cuna", "educacion parvularia", "empleabilidad", "mano de obra calificada", "tecnicos", "escasez de profesionales", "profesores", "docentes", "ingles", "idiomas", "educacion superior", "educacion tecnico profesional", "ausentismo escolar", "competencias digitales", "reskilling", "matriculas"],
    ofertas: ["Cursos cortos y certificaciones en oficios y habilidades con demanda", "Reforzamiento y tutorías (presencial u online)", "Formación a medida para empresas y pymes", "Servicio de empleabilidad y reclutamiento especializado"],
  },
  {
    id: "familia-infancia", categoria: "Educación y talento", nombre: "Familia e infancia", arquetipo: "servicio-personas",
    anclas: ["cuidado infantil", "crianza", "natalidad", "baja natalidad", "madres trabajadoras", "extraescolar", "vacaciones de invierno", "vacaciones de verano", "adolescentes", "salud mental infantil", "jornada escolar completa", "ninos y ninas"],
    ofertas: ["Talleres extraescolares y de vacaciones", "Cuidado infantil flexible (sala cuna, jardín, niñera certificada)", "Productos y servicios para familias con poco tiempo"],
  },
  {
    id: "tecnologia-ia", categoria: "Tecnología", nombre: "Tecnología e inteligencia artificial", arquetipo: "servicio-digital",
    anclas: ["inteligencia artificial", "automatizacion", "chatbots", "software", "computacion en la nube", "transformacion digital", "digitalizacion", "analitica de datos", "fibra optica", "desarrollo de software", "talento tecnologico", "centros de datos", "data center", "internet de las cosas", "teletrabajo", "trabajo remoto", "firma electronica", "pagos digitales", "billeteras digitales", "fintech", "aplicaciones moviles"],
    ofertas: ["Automatización y asistentes de IA para tareas repetitivas de pymes", "Implementación y soporte de herramientas digitales a medida", "Capacitación práctica en IA y herramientas digitales", "Integraciones (pagos, facturación, inventario) para pequeños negocios"],
  },
  {
    id: "ciberseguridad-datos", categoria: "Tecnología", nombre: "Ciberseguridad y datos personales", arquetipo: "servicio-digital",
    anclas: ["ciberseguridad", "ciberataques", "ciberataque", "hackeo", "ransomware", "phishing", "fraude digital", "fraudes electronicos", "estafas digitales", "proteccion de datos", "datos personales", "privacidad", "filtracion de datos", "suplantacion de identidad", "robo de cuentas", "clonacion de tarjetas", "agencia de proteccion de datos", "csirt"],
    ofertas: ["Diagnóstico y plan de cumplimiento (datos personales / ciberseguridad) para pymes", "Capacitación anti-phishing y respaldo/continuidad para equipos", "Servicios gestionados de seguridad TI de bajo costo"],
  },
  {
    id: "comercio-electronico", categoria: "Comercio y consumo", nombre: "Comercio electrónico y pymes", arquetipo: "servicio-digital",
    anclas: ["comercio electronico", "e-commerce", "ecommerce", "tienda online", "compras online", "compras por internet", "cyber day", "cybermonday", "black friday", "marketplace", "delivery", "despacho a domicilio", "ventas del comercio", "consumo de los hogares", "almacenes de barrio", "ferias libres", "comercio ambulante", "comercio informal", "boleta electronica", "pagos con tarjeta", "micro y pequenas empresas", "mipymes"],
    ofertas: ["Venta online y logística para pymes", "Gestión de marketplaces y catálogos", "Cobro, inventario y atención para comercios pequeños"],
  },
  {
    id: "logistica", categoria: "Comercio exterior y logística", nombre: "Logística y transporte de carga", arquetipo: "logistica-transporte",
    anclas: ["logistica", "transporte de carga", "camioneros", "camiones", "flete", "ultima milla", "bodegas", "almacenamiento", "centros de distribucion", "puertos", "congestion portuaria", "cadena de suministro", "courier", "paqueteria", "contenedores", "ferrocarril", "carga aerea", "cabotaje"],
    ofertas: ["Reparto de última milla para comercios locales", "Bodegaje y fulfillment para pymes", "Consolidación de carga y fletes a pequeña escala"],
  },
  {
    id: "comercio-exterior", categoria: "Comercio exterior y logística", nombre: "Comercio exterior", arquetipo: "comercio-exterior",
    anclas: ["aranceles", "arancel", "importaciones", "exportaciones", "aduana", "aduanas", "tratado de libre comercio", "acuerdo comercial", "guerra comercial", "antidumping", "salvaguardia", "tipo de cambio", "dolar", "exportadores", "importadores", "comercio internacional", "prochile"],
    ofertas: ["Agencia de compras y abastecimiento para pymes importadoras", "Consultoría para exportar productos de nicho", "Sustituir importaciones con producción local", "Gestión de trámites aduaneros y logística de importación"],
  },
  {
    id: "agro", categoria: "Agro y agua", nombre: "Agro y alimentos primarios", arquetipo: "agro-produccion",
    anclas: ["agricultura", "agricultores", "agricultor", "fruta", "fruticola", "cerezas", "paltas", "uvas", "arandanos", "manzanas", "cosecha", "temporeros", "riego", "heladas", "fertilizantes", "urea", "plagas", "vitivinicola", "vinicola", "ganaderia", "ganaderos", "lecheros", "apicultura", "miel", "hortalizas", "invernaderos", "semillas", "mano de obra agricola", "precios agricolas", "pequenos agricultores", "indap", "odepa", "campesinos", "agroindustria", "aceite de oliva", "nueces", "avellanas", "trigo", "papas"],
    ofertas: ["Insumos, riego y servicios para pequeños y medianos productores", "Valor agregado y procesamiento (deshidratado, conservas, congelado)", "Servicios de cosecha, packing y comercialización directa", "Tecnología agrícola accesible (drones, sensores, monitoreo)"],
  },
  {
    id: "pesca", categoria: "Agro y agua", nombre: "Pesca y acuicultura", arquetipo: "agro-produccion",
    anclas: ["salmon", "salmonicultura", "acuicultura", "pesca artesanal", "pescadores", "caletas", "mariscos", "algas", "choritos", "cuota de pesca", "centros de cultivo", "mitilicultura", "merluza", "jibia", "erizos"],
    ofertas: ["Procesamiento y venta directa de productos del mar", "Servicios de apoyo y mantención a centros de cultivo y embarcaciones", "Trazabilidad y comercialización para caletas"],
  },
  {
    id: "agua", categoria: "Agro y agua", nombre: "Agua y sequía", arquetipo: "servicio-oficio",
    anclas: ["escasez hidrica", "sequia", "megasequia", "desalinizacion", "agua potable rural", "camiones aljibe", "pozos", "derechos de agua", "tratamiento de aguas", "aguas grises", "reutilizacion de agua", "racionamiento", "cortes de agua", "tarifas de agua", "embalses", "aguas lluvia"],
    ofertas: ["Sistemas de reutilización y ahorro de agua para hogares y comunidades", "Instalación y mantención de pozos, estanques y riego eficiente", "Distribución de agua y servicios para sectores rurales"],
  },
  {
    id: "energia", categoria: "Energía y sostenibilidad", nombre: "Energía", arquetipo: "servicio-oficio",
    anclas: ["tarifas electricas", "cuentas de la luz", "cuenta de la luz", "precio de la luz", "paneles solares", "energia solar", "fotovoltaic", "net billing", "autoconsumo", "energia eolica", "baterias", "almacenamiento de energia", "hidrogeno verde", "electromovilidad", "autos electricos", "vehiculos electricos", "cargadores", "puntos de carga", "eficiencia energetica", "calefaccion", "lena", "pellet", "gas licuado", "parafina", "combustibles", "bencina", "cortes de luz", "apagones", "medidores inteligentes", "subsidio electrico"],
    ofertas: ["Instalación de energía solar y sistemas de ahorro para hogares y pymes", "Calefacción eficiente y aislación para bajar las cuentas", "Infraestructura de carga y servicios para vehículos eléctricos", "Respaldo energético (baterías, generadores) para comercios y hogares"],
  },
  {
    id: "residuos", categoria: "Energía y sostenibilidad", nombre: "Residuos y economía circular", arquetipo: "produccion-local",
    anclas: ["reciclaje", "residuos", "basura", "responsabilidad extendida del productor", "ley rep", "envases y embalajes", "plasticos", "plastico de un solo uso", "vertederos", "rellenos sanitarios", "compostaje", "economia circular", "neumaticos", "residuos electronicos", "textiles usados", "ropa usada", "microbasurales", "aceite usado", "residuos organicos", "retiro de residuos"],
    ofertas: ["Recolección y valorización de residuos específicos (aceite, orgánicos, electrónicos, neumáticos)", "Asesoría y gestión de cumplimiento REP para productores", "Productos hechos con material reciclado", "Reparación, reacondicionamiento y reventa de artículos usados"],
  },
  {
    id: "construccion-vivienda", categoria: "Construcción y vivienda", nombre: "Construcción y vivienda", arquetipo: "servicio-oficio",
    anclas: ["vivienda", "viviendas", "deficit habitacional", "constructoras", "arriendos", "arriendo de viviendas", "subsidio habitacional", "subsidio de arriendo", "campamentos", "reconstruccion", "aislacion termica", "reacondicionamiento termico", "permisos de edificacion", "materiales de construccion", "cemento", "contratistas", "ampliaciones", "casas prefabricadas", "casas modulares", "autoconstruccion", "remodelacion", "condominios", "copropiedad", "gastos comunes", "viviendas sociales", "mejoramiento de viviendas", "tasaciones", "corretaje", "creditos hipotecarios", "dividendos"],
    ofertas: ["Remodelación, ampliación y reacondicionamiento de viviendas", "Administración y mantención para condominios y comunidades", "Vivienda modular o prefabricada para segmentos específicos", "Gestión de arriendos y regularización de propiedades"],
  },
  {
    id: "hogar-servicios", categoria: "Hogar y servicios locales", nombre: "Hogar y servicios locales", arquetipo: "servicio-oficio",
    anclas: ["gasfiter", "electricista", "reparaciones del hogar", "mudanzas", "servicio de limpieza", "aseo industrial", "jardineria", "cerrajeria", "trabajadoras de casa particular", "casa particular", "plagas urbanas", "ratones", "control de plagas", "termitas", "lavanderia", "reparacion de electrodomesticos", "servicio tecnico"],
    ofertas: ["Mantención del hogar por suscripción", "Limpieza y mantención para condominios y oficinas", "Plataforma de oficios verificados en una comuna"],
  },
  {
    id: "mascotas", categoria: "Mascotas y bienestar animal", nombre: "Mascotas", arquetipo: "servicio-personas",
    anclas: ["mascotas", "perros", "gatos", "veterinaria", "veterinarios", "tenencia responsable", "microchip", "alimento para mascotas", "perros abandonados", "adopcion de mascotas", "hoteles para mascotas", "vacunacion de mascotas", "esterilizacion", "animales de compania"],
    ofertas: ["Servicios a domicilio para mascotas (paseo, guardería, veterinaria móvil)", "Alimentos y productos naturales para mascotas", "Registro, microchip y servicios de cumplimiento para dueños"],
  },
  {
    id: "turismo", categoria: "Turismo y gastronomía", nombre: "Turismo y gastronomía", arquetipo: "servicio-personas",
    anclas: ["turismo", "turistas", "hoteles", "hospedaje", "alojamiento", "restaurantes", "gastronomia", "cafeterias", "camping", "ecoturismo", "enoturismo", "cruceros", "aerolineas", "arriendo temporal", "airbnb", "feriados largos", "temporada de verano", "ruta turistica", "parques nacionales", "turismo rural", "agroturismo", "turismo aventura", "guias turisticos", "sernatur"],
    ofertas: ["Experiencias y rutas locales para turistas", "Alojamiento pequeño o gestión de arriendos temporales", "Servicios de apoyo (traslados, guías, alimentación) a destinos en crecimiento", "Productos y souvenirs locales con identidad"],
  },
  {
    id: "alimentos", categoria: "Alimentación y bebidas", nombre: "Alimentos y bebidas", arquetipo: "produccion-local",
    anclas: ["alimentacion saludable", "comida saludable", "ultraprocesados", "sellos de advertencia", "etiquetado de alimentos", "veganos", "vegetarianos", "sin gluten", "celiacos", "panaderia", "pasteleria", "cerveza artesanal", "cafe de especialidad", "helados", "comida congelada", "snacks", "cocinas fantasma", "food truck", "comida preparada", "alimentos funcionales", "precio del pan", "canasta basica", "precio de los alimentos", "inflacion de alimentos"],
    ofertas: ["Alimentos preparados o congelados para hogares con poco tiempo", "Productos saludables y para dietas específicas", "Producción artesanal con canal directo (ferias, suscripción, empresas)"],
  },
  {
    id: "moda", categoria: "Comercio y consumo", nombre: "Moda y textil", arquetipo: "produccion-local",
    anclas: ["industria textil", "textil", "calzado", "fast fashion", "vestuario", "uniformes", "ropa de segunda mano", "ropa deportiva", "ropa de trabajo", "tiendas de ropa", "lana", "alpaca", "cuero"],
    ofertas: ["Confección en pequeñas series y personalización", "Ropa de trabajo y uniformes para pymes", "Reventa y reparación de ropa (economía circular)"],
  },
  {
    id: "transporte", categoria: "Transporte y movilidad", nombre: "Transporte y movilidad", arquetipo: "servicio-oficio",
    anclas: ["transporte publico", "buses", "taxis", "colectivos", "aplicaciones de transporte", "bicicletas", "scooters", "estacionamientos", "permisos de circulacion", "revision tecnica", "peajes", "autos usados", "flotas", "talleres mecanicos", "repuestos automotrices", "congestion vehicular", "ciclovias", "evasion en el transporte"],
    ofertas: ["Movilidad alternativa (bicicletas, scooters, traslados especializados)", "Mantención y gestión para flotas pequeñas", "Talleres especializados (eléctricos/híbridos) y repuestos"],
  },
  {
    id: "finanzas", categoria: "Financiamiento", nombre: "Financiamiento y finanzas", arquetipo: "servicio-profesional",
    anclas: ["creditos pyme", "financiamiento", "fondos concursables", "capital semilla", "factoring", "morosidad", "endeudamiento", "pensiones", "seguros", "tarjetas de credito", "tasas de interes", "cooperativas de ahorro", "inclusion financiera", "educacion financiera", "pago a proveedores", "facturas impagas", "quiebras", "renegociacion"],
    ofertas: ["Asesoría para postular a fondos y créditos", "Cobranza, flujo de caja y gestión financiera para pymes", "Educación financiera y renegociación para personas"],
  },
  {
    id: "regulacion", categoria: "Regulación y empresas", nombre: "Regulación y cumplimiento", arquetipo: "servicio-profesional",
    anclas: ["ley karin", "acoso laboral", "ley de datos personales", "ley marco de ciberseguridad", "ley de inclusion laboral", "responsabilidad penal de las empresas", "delitos economicos", "modelo de prevencion", "compliance", "fiscalizacion", "fiscalizaciones", "superintendencia", "sernac", "direccion del trabajo", "inspeccion del trabajo", "seremi de salud", "resolucion sanitaria", "patentes comerciales", "permisos municipales", "boleta de honorarios", "operacion renta", "facturacion electronica", "cumplimiento tributario", "ley de etiquetado", "normativa", "certificacion", "iso 9001", "iso 14001", "iso 45001", "prevencion de riesgos", "mutualidades"],
    ofertas: ["Implementación práctica de normativa (protocolos, capacitación, documentación)", "Gestoría de permisos, patentes y trámites", "Auditorías y certificaciones para pymes que venden a grandes empresas"],
  },
  {
    id: "trabajo", categoria: "Educación y talento", nombre: "Trabajo y empleo", arquetipo: "servicio-profesional",
    anclas: ["jornada laboral", "40 horas", "semana laboral", "salario minimo", "sueldo minimo", "cotizaciones", "desempleo", "informalidad laboral", "rotacion laboral", "ausentismo", "despidos", "negociacion colectiva", "trabajo a honorarios", "trabajadores independientes", "plataformas de reparto", "contratacion de personal"],
    ofertas: ["Remuneraciones, contratos y RR.HH. externalizados para pymes", "Reclutamiento y selección especializada", "Apoyo a trabajadores independientes (contabilidad, previsión, seguros)", "Capacitación de jefaturas y bienestar laboral"],
  },
  {
    id: "mineria", categoria: "Minería e industria", nombre: "Minería e industria", arquetipo: "servicio-profesional",
    anclas: ["mineria", "cobre", "litio", "minera", "relaves", "proveedores mineros", "faenas", "maquinaria pesada", "mantencion industrial", "insumos criticos", "explosivos", "codelco", "cochilco", "pirquineros", "pequena mineria", "enami", "tierras raras", "electromineria", "proveedores de la mineria"],
    ofertas: ["Servicios y repuestos para proveedores de la minería", "Certificación y cumplimiento para ser proveedor de grandes empresas", "Mantención predictiva, reparación y fabricación local de piezas", "Servicios a la pequeña minería"],
  },
  {
    id: "seguridad", categoria: "Seguridad y emergencias", nombre: "Seguridad y emergencias", arquetipo: "servicio-oficio",
    anclas: ["robos", "portonazos", "robo de cables", "alarmas", "camaras de seguridad", "vigilancia", "seguridad privada", "seguridad en comercios", "incendios", "incendios forestales", "emergencias", "terremoto", "tsunami", "inundaciones", "temporal", "catastrofe", "extintores", "kits de emergencia", "primeros auxilios", "evacuacion", "seguros contra incendios"],
    ofertas: ["Instalación y monitoreo de alarmas y cámaras para comercios y hogares", "Planes de emergencia, capacitación y kits para comunidades y empresas", "Prevención de incendios (cortafuegos, limpieza de terrenos) para parcelas"],
  },
  {
    id: "cultura", categoria: "Cultura y entretenimiento", nombre: "Cultura y entretenimiento", arquetipo: "servicio-profesional",
    anclas: ["conciertos", "festivales", "produccion de eventos", "matrimonios", "videojuegos", "streaming", "teatro", "artesania", "editorial", "libros", "podcast", "creadores de contenido", "influencers", "e-sports", "espectaculos", "ferias de diseno", "fotografia", "audiovisual", "industria creativa"],
    ofertas: ["Producción de eventos y experiencias", "Contenido audiovisual para marcas y pymes", "Productos de diseño y artesanía local"],
  },
  {
    id: "bienestar", categoria: "Bienestar y deporte", nombre: "Bienestar y deporte", arquetipo: "servicio-personas",
    anclas: ["gimnasios", "running", "ciclismo", "yoga", "pilates", "bienestar", "nutricion", "sedentarismo", "vida saludable", "estres", "sueno", "spa", "peluqueria", "estetica", "cosmetica", "barberia", "masajes", "suplementos", "salud preventiva", "mindfulness", "maraton", "obesidad"],
    ofertas: ["Estudios y servicios boutique de bienestar con membresía", "Programas de salud y bienestar para empresas", "Coaching y nutrición online"],
  },
  {
    id: "forestal", categoria: "Producción y manufactura", nombre: "Forestal y madera", arquetipo: "produccion-local",
    anclas: ["forestal", "madera", "celulosa", "pino", "eucalipto", "aserraderos", "construccion en madera", "biomasa", "pequenos propietarios forestales"],
    ofertas: ["Productos de madera y construcción en madera", "Biomasa y leña certificada", "Servicios forestales a pequeños propietarios"],
  },
  {
    id: "manufactura", categoria: "Producción y manufactura", nombre: "Manufactura y producción local", arquetipo: "produccion-local",
    anclas: ["fabricacion", "manufactura", "sustitucion de importaciones", "produccion nacional", "packaging", "impresion 3d", "metalmecanica", "soldadura", "carpinteria", "muebles", "imprentas", "industria nacional", "hecho en chile", "productos chilenos", "insumos industriales", "envases"],
    ofertas: ["Fabricación local de piezas, muebles o envases para clientes pyme", "Producción bajo demanda (impresión 3D, corte, personalización)", "Sustituir importaciones con producción chilena en un nicho"],
  },
];

export const SECTOR_POR_ID: ReadonlyMap<string, Sector> = new Map(SECTORES.map((s) => [s.id, s]));

// ───────────────────────── Patrones de necesidad ─────────────────────────

export type DefPatron = {
  id: Patron;
  /** Cuánto pesa en el puntaje (0–10): una norma o una escasez dicen más que una moda. */
  peso: number;
  /** Palabras de búsqueda que se combinan con los sectores para armar consultas. */
  busqueda: string[];
  /** Reglas (sobre el titular sin tildes y en minúsculas): basta que cumpla una. */
  reglas: RegExp[];
  titulo: (tema: string) => string;
  mecanismo: (tema: string) => string;
};

const ART = "(?:el |la |los |las |un |una |de |del )?";

export const PATRONES: DefPatron[] = [
  {
    id: "escasez", peso: 9,
    busqueda: ["escasez", "falta de", "déficit", "faltan", "brecha", "listas de espera", "desabastecimiento"],
    reglas: [
      /\b(?:escasez|falta|faltan|carencia|deficit|brecha|insuficiencia|desabastecimiento|quiebre de stock|escasea|escasean|sin oferta)\b/,
      /\blistas? de espera\b/,
      /\bno (?:alcanza|alcanzan|hay|dan abasto)\b/,
    ],
    titulo: (t) => `Cubrir la falta de ${t}`,
    mecanismo: (t) => `Hay evidencia de que ${t} escasea o no alcanza. Cuando la oferta no cubre la demanda, quien logra entregar de forma confiable (a tiempo, con calidad y precio claro) captura clientes que hoy esperan o se quedan sin solución.`,
  },
  {
    id: "alza", peso: 7,
    busqueda: ["alza", "sube", "aumento de precio", "encarece", "más caro", "reajuste"],
    reglas: [
      /\b(?:alza|alzas|encarecimiento|reajuste|disparo)\b/,
      /\b(?:sube|suben|subio|subieron|se encarece|se encarecen|se dispara|se disparan|mas caro|mas caros|mas cara|mas caras)\b/,
      new RegExp(`\\baument(?:o|an|a|ara|aran)\\b ${ART}(?:precios?|costos?|tarifas?|valor)`),
    ],
    titulo: (t) => `Alternativas y ahorro frente al alza de ${t}`,
    mecanismo: (t) => `El costo asociado a ${t} sube. Quienes lo pagan buscan ahorrar, sustituir o optimizar: se abre espacio para quien ofrezca una alternativa más barata, más eficiente o con financiamiento.`,
  },
  {
    id: "norma", peso: 9,
    busqueda: ["nueva ley", "entra en vigencia", "obligatorio", "fiscalización", "multas", "normativa"],
    reglas: [
      /\b(?:nueva ley|nueva normativa|nueva norma|nuevo reglamento|entra(?:ra|n)? en vigencia|entro en vigencia|entran en vigencia|vigencia de la ley|obligatori[oa]s?|exigira|exigiran|exigencias?|fiscalizacion(?:es)?|fiscalizara|multas?|sanciones|plazo para cumplir|publica ley|promulga)\b/,
      /\bley (?:n[°º.]? ?)?\d{1,2}\.\d{3}\b/,
    ],
    titulo: (t) => `Ayudar a cumplir: ${t}`,
    mecanismo: (t) => `Hay una norma, exigencia o fiscalización ligada a ${t}. Las empresas y personas obligadas deben cumplir dentro de un plazo y muchas no tienen el conocimiento ni el tiempo: ahí se paga por implementación, capacitación y acompañamiento.`,
  },
  {
    id: "demanda", peso: 6,
    busqueda: ["crece la demanda", "auge", "boom", "cada vez más", "aumenta el consumo", "récord"],
    reglas: [
      /\b(?:crece|crecen|crecio|crecimiento|aumenta|aumentan|aumento) (?:la |el |los |las )?(?:demanda|consumo|uso|interes|ventas?|adopcion|contratacion)\b/,
      /\b(?:auge|boom|masificacion|popularidad|record(?: historico)?)\b/,
      /\bcada vez mas\b/,
      /\bdemanda (?:creciente|record|al alza)\b/,
    ],
    titulo: (t) => `Servicios para la demanda creciente de ${t}`,
    mecanismo: (t) => `Crece el interés o el consumo ligado a ${t}. Una demanda en alza suele superar a los proveedores establecidos y deja nichos: servicios complementarios, atención local, especialización o entrega más rápida.`,
  },
  {
    id: "riesgo", peso: 6,
    busqueda: ["pérdidas", "robos", "fraude", "ciberataques", "incendios", "daños", "plagas"],
    reglas: [
      /\b(?:perdidas|danos|robos?|fraudes?|estafas?|ciberataques?|ataques informaticos|filtraciones?|plagas?|incendios?|inundaciones|heladas?|contaminacion|accidentes laborales|siniestros?)\b/,
    ],
    titulo: (t) => `Prevención y protección frente a ${t}`,
    mecanismo: (t) => `Se reportan pérdidas o riesgos vinculados a ${t}. Quien se ve expuesto paga por prevenir, proteger o recuperarse (seguridad, seguros, mantención, respaldo).`,
  },
  {
    id: "apoyo", peso: 5,
    busqueda: ["fondo", "subsidio", "convocatoria", "postulaciones", "concurso", "programa"],
    reglas: [
      /\b(?:convocatoria|concurso|fondo|fondos|subsidio|subsidios|bono|postulaciones?|programa de apoyo|linea de financiamiento|cofinanci\w+|abre postulaciones|licitacion)\b/,
    ],
    titulo: (t) => `Proveer o acompañar lo que financia el Estado: ${t}`,
    mecanismo: (t) => `Hay fondos, subsidios o programas públicos vinculados a ${t}. Eso baja el costo de adopción para los clientes y crea demanda por quienes ayudan a postular, implementar o proveer lo que se financia.`,
  },
  {
    id: "vacio", peso: 5,
    busqueda: ["cierra", "deja de operar", "sale del mercado", "se retira", "quiebra"],
    reglas: [
      /\b(?:cierra|cierran|cerrara|cierre de|dejara de operar|deja de operar|sale del mercado|se retira|retira|quiebra|quiebran|cese de operaciones|liquidacion)\b/,
    ],
    titulo: (t) => `Reemplazar la oferta que se retira: ${t}`,
    mecanismo: (t) => `Se reporta un cierre o retiro relacionado con ${t}. Cuando un proveedor sale, sus clientes quedan sin servicio y buscan reemplazo; sirve si el cliente ya existe y solo cambia de proveedor.`,
  },
  {
    id: "informe", peso: 8,
    busqueda: ["informe", "estudio", "encuesta", "análisis de mercado", "proyecta", "catastro"],
    reglas: [
      /\b(?:estudio|informe|encuesta|reporte|catastro|radiografia|proyeccion(?:es)?|proyecta|revela|advierte)\b/,
    ],
    titulo: (t) => `Cerrar la brecha detectada en ${t}`,
    mecanismo: (t) => `Un estudio o informe señala una brecha o tendencia en ${t}. Es evidencia más sólida que una noticia aislada, pero hay que comprobar que ocurra en tu zona y segmento antes de apostar.`,
  },
  {
    id: "tendencia", peso: 4,
    busqueda: ["se masifica", "llega a Chile", "nueva tecnología", "cambio de hábitos"],
    reglas: [
      /\b(?:se masifica|llega a chile|nueva tecnologia|cambio de habitos|nuevos habitos|nueva forma de|adopcion de|se instala|cambia la forma)\b/,
    ],
    titulo: (t) => `Aprovechar el cambio en ${t}`,
    mecanismo: (t) => `Se observa un cambio de hábitos o tecnología en ${t}. Los cambios abren espacio a quienes enseñan, instalan o adaptan la novedad para clientes que todavía no saben cómo adoptarla.`,
  },
];

export const PATRON_POR_ID: ReadonlyMap<Patron, DefPatron> = new Map(PATRONES.map((p) => [p.id, p]));

export const NOMBRE_PATRON: Record<Patron, string> = {
  escasez: "Escasez o déficit",
  alza: "Alza de costos",
  norma: "Norma o fiscalización",
  demanda: "Demanda creciente",
  riesgo: "Riesgo o pérdidas",
  apoyo: "Fondos y apoyo público",
  vacio: "Oferta que se retira",
  informe: "Informe o estudio",
  tendencia: "Cambio de hábitos",
};

// ───────────────────────── Ruido y tipo de evidencia ─────────────────────────

/** Titulares que NO describen una necesidad de negocio: crimen violento, deportes, política electoral, farándula. */
export const RUIDO = /\b(?:asesinat\w*|homicid\w*|femicid\w*|violacion|abuso sexual|abusos sexuales|narcotrafic\w*|balacera\w*|secuestr\w*|apunal\w*|detenid[oa]s?|detienen|detuvieron|detencion|prision preventiva|formalizad[oa]s?|condenad[oa]s?|fallecid[oa]s?|muere|murio|mueren|mortal|atropell\w*|futbol|seleccion chilena|campeonato|copa libertadores|horoscopo|farandula|reality|candidat[oa]s?|primarias|plebiscito|elecciones|pronostico|alerta amarilla|alerta roja)\b/;

/** Palabras que delatan que un titular es un informe, estudio o análisis. */
export const SENAL_INFORME = /\b(?:estudio|informe|encuesta|reporte|catastro|radiografia|proyeccion(?:es)?|proyecta|analisis de mercado|cifras|indice de)\b/;

/** Palabras que delatan una norma (sin ser noticia de opinión). */
export const SENAL_NORMA = /\b(?:diario oficial|ley n|nueva ley|decreto|reglamento|resolucion exenta|entra en vigencia|entro en vigencia)\b/;

export const CHILE_EN_TITULO = /(?:\bchile\b|\bchileno?s?\b|\bchilena?s?\b|\bsantiago de chile\b|\bcorfo\b|\bsercotec\b|\bfosis\b|\bindap\b|\bsag\b|\bsii\b|\bsence\b|\bsernac\b|\bodepa\b|\bcochilco\b|\bcodelco\b|\b(?:arica|tarapaca|antofagasta|atacama|coquimbo|valparaiso|ohiggins|maule|nuble|biobio|araucania|los rios|los lagos|aysen|magallanes|concepcion|temuco|valdivia|puerto montt|rancagua|talca|iquique|la serena|punta arenas|osorno|chillan|curico|copiapo|calama)\b)/;
export const MENCION_EXTRANJERA = /\b(?:cuba|espana|mexico|colombia|peru|argentina|bolivia|venezuela|brasil|ecuador|uruguay|paraguay|china|estados unidos|eeuu|usa|canada|francia|alemania|reino unido|italia|portugal|rusia|ucrania|india|japon|corea del sur|australia)\b/;

export const FUENTES_CHILE = /(?:\b(?:emol|la tercera|cooperativa|biobio|bio bio|biobiochile|t13|24 horas|el mostrador|diario financiero|df|cnn chile|publimetro|adn|meganoticias|canal 13|el mercurio|el desconcierto|el dinamo|the clinic|ladera sur|pais circular|sabes|el nortero|agenda logistica|supermercado al dia|araucania|diario usach|es hoy|reporteagricola|redagricola|gobierno de chile|gob\.cl|corfo|sercotec|fosis|indap|aduana|cochilco|codelco|sag|sii|sence|anid|chile|chileno|chilena|df mas|el sur|la estrella|el austral|el pinguino|soy chile|ex-ante|ex ante|interferencia|pauta|biobio chile|elmostrador|latercera|economia y negocios|el observador|el rancagüino|el rancaguino|el dia|la discusion)\b)/;

/** Dominios (y nombres de fuente) cuyo contenido se trata como «oficial». */
export const DOMINIOS_OFICIALES = ["gob.cl", "sii.cl", "corfo.cl", "sercotec.cl", "indap.gob.cl", "odepa.gob.cl", "ine.gob.cl", "bcentral.cl", "bcn.cl", "diariooficial.interior.gob.cl", "sernac.cl", "subtel.gob.cl", "minsal.gob.cl", "mineduc.cl", "minvu.gob.cl", "energia.gob.cl", "mma.gob.cl", "sence.gob.cl", "fosis.gob.cl", "cochilco.cl", "anid.cl", "chileatiende.gob.cl", "dt.gob.cl", "sernatur.cl", "prochile.gob.cl", "subpesca.cl", "sernapesca.cl", "sag.gob.cl", "conaf.cl", "ine.cl"];

/** Dominios de estudios e informes sectoriales o internacionales (se buscan con «site:»). */
export const DOMINIOS_INFORMES = ["cepal.org", "oecd.org", "worldbank.org", "iadb.org", "cchc.cl", "sofofa.cl", "cnc.cl", "acti.cl", "asech.cl", "consejominero.cl", "cochilco.cl", "odepa.gob.cl", "ine.gob.cl", "bcentral.cl", "cmfchile.cl", "deloitte.com", "pwc.com", "kpmg.com", "ey.com", "mckinsey.com", "bcg.com", "iea.org", "irena.org", "fao.org", "cepchile.cl", "clapesuc.cl", "cieplan.org", "gemconsortium.org", "ide.cl"];

export const NOMBRES_OFICIALES = /\b(?:gob\.cl|gobierno de chile|ministerio de|servicio de impuestos internos|sii|corfo|sercotec|indap|odepa|instituto nacional de estadisticas|ine|banco central|biblioteca del congreso|diario oficial|sernac|subtel|sence|fosis|cochilco|chileatiende|subsecretaria)\b/;
