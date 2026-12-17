import type { Campo, DefChecklist, DefHerramienta, IdHerramienta, ItemChecklist, ItemGuia, PreguntaBandera, ReglaTexto, Termino } from "./tipos";
import checklistsJson from "../../../data/propiedades/checklists.json";
import reglasContratoJson from "../../../data/propiedades/reglas-contrato.json";
import reglasCorretajeJson from "../../../data/propiedades/reglas-corretaje.json";
import banderasJson from "../../../data/propiedades/banderas-rojas.json";
import guiaJson from "../../../data/propiedades/guia-postulante.json";
import glosarioJson from "../../../data/propiedades/glosario.json";
import derechosJson from "../../../data/propiedades/derechos.json";

const CHECKLISTS = checklistsJson.checklists as unknown as Record<string, Omit<DefChecklist, "motor"> & { grupos: { titulo: string; items: ItemChecklist[] }[] }>;
const lista = (id: string): DefChecklist => ({ motor: "checklist", ...CHECKLISTS[id] });

const SI_NO = (id: string, etiqueta: string, defecto?: boolean, extra: Partial<Campo> = {}): Campo => ({ tipo: "si_no", id, etiqueta, defecto, ...extra }) as Campo;

/* ---------- Campos reutilizables ---------- */
const PRECIO: Campo = { tipo: "pesos", id: "precio", etiqueta: "Precio de la propiedad", compartido: "precio", ayuda: "En pesos" };
const RENTA: Campo = { tipo: "pesos", id: "renta", etiqueta: "Renta mensual", compartido: "renta" };

function camposValor(detallado: boolean): Campo[] {
  return [
    { tipo: "opcion", id: "objetivo", etiqueta: "¿Qué quieres estimar?", opciones: [{ valor: "valor", texto: "Valor de la propiedad" }, { valor: "arriendo", texto: "Renta de arriendo" }], defecto: "valor" },
    { tipo: "opcion", id: "modo", etiqueta: "Modo", opciones: [{ valor: "rapido", texto: "Rápido (precio y metros)" }, { valor: "detallado", texto: "Detallado (con ajustes)" }], defecto: detallado ? "detallado" : "rapido" },
    { tipo: "comuna", id: "comuna", etiqueta: "Comuna", compartido: "comuna", opcional: true },
    { tipo: "texto", id: "propiedad", etiqueta: "Propiedad (para el informe)", max: 120, opcional: true, marcador: "Av. Ejemplo 123, depto 45" },
    { tipo: "numero", id: "superficie", etiqueta: "Superficie de tu propiedad", sufijo: "m²", compartido: "superficie", min: 1, max: 100000 },
    { tipo: "entero", id: "antiguedad", etiqueta: "Antigüedad de tu propiedad", sufijo: "años", min: 0, max: 200, opcional: true, visibleSi: { campo: "modo", igual: "detallado" } },
    { tipo: "entero", id: "piso", etiqueta: "Piso de tu propiedad", min: 0, max: 80, opcional: true, visibleSi: { campo: "modo", igual: "detallado" } },
    { tipo: "entero", id: "estac", etiqueta: "Estacionamientos de tu propiedad", min: 0, max: 20, opcional: true, visibleSi: { campo: "modo", igual: "detallado" } },
    { tipo: "si_no", id: "bodega", etiqueta: "¿Tiene bodega?", visibleSi: { campo: "modo", igual: "detallado" } },
    {
      tipo: "filas", id: "comparables", etiqueta: "Comparables del barrio", min: 3, max: 8, textoAgregar: "Agregar comparable",
      columnas: [
        { tipo: "pesos", id: "precio", etiqueta: "Precio o renta mensual" },
        { tipo: "numero", id: "superficie", etiqueta: "Superficie (m²)", min: 1, max: 100000 },
        { tipo: "entero", id: "antiguedad", etiqueta: "Antigüedad (años)", opcional: true, visibleSi: { campo: "modo", igual: "detallado" } },
        { tipo: "entero", id: "piso", etiqueta: "Piso", opcional: true, visibleSi: { campo: "modo", igual: "detallado" } },
        { tipo: "entero", id: "estac", etiqueta: "Estacionamientos", opcional: true, visibleSi: { campo: "modo", igual: "detallado" } },
        { tipo: "entero", id: "bodega", etiqueta: "Bodegas (0 o 1)", opcional: true, visibleSi: { campo: "modo", igual: "detallado" } },
      ],
    },
    { tipo: "porcentaje", id: "pctAntiguedad", etiqueta: "Ajuste por cada año de diferencia de antigüedad", ayuda: "0 = sin ajuste", defecto: 0, opcional: true, min: 0, max: 10, visibleSi: { campo: "modo", igual: "detallado" } },
    { tipo: "porcentaje", id: "pctPiso", etiqueta: "Ajuste por cada piso de diferencia", ayuda: "0 = sin ajuste", defecto: 0, opcional: true, min: 0, max: 10, visibleSi: { campo: "modo", igual: "detallado" } },
    { tipo: "pesos", id: "valorEstac", etiqueta: "Valor de un estacionamiento", ayuda: "0 = sin ajuste", defecto: 0, opcional: true, visibleSi: { campo: "modo", igual: "detallado" } },
    { tipo: "pesos", id: "valorBodega", etiqueta: "Valor de una bodega", ayuda: "0 = sin ajuste", defecto: 0, opcional: true, visibleSi: { campo: "modo", igual: "detallado" } },
    { tipo: "pesos", id: "avaluo", etiqueta: "Avalúo fiscal (para contrastar)", opcional: true, visibleSi: { campo: "objetivo", igual: "valor" } },
    { tipo: "pesos", id: "valorPropiedad", etiqueta: "Valor de la propiedad (para contrastar)", opcional: true, compartido: "precio", visibleSi: { campo: "objetivo", igual: "arriendo" } },
  ];
}

const REGLAS_CONTRATO = reglasContratoJson.reglas as ReglaTexto[];
const REGLAS_CORRETAJE = reglasCorretajeJson.reglas as ReglaTexto[];

const TERMINOS = glosarioJson.terminos as Termino[];

export const DEFS: Record<IdHerramienta, DefHerramienta> = {
  P01: lista("P01"),
  P02: { motor: "reglas", modo: "guia", items: guiaJson.items as ItemGuia[], secciones: guiaJson.secciones },
  P03: {
    motor: "calculadora", calculo: "contrato", textoPdf: "Descargar borrador en PDF",
    campos: [
      { tipo: "texto", id: "arrendador", etiqueta: "Nombre del arrendador (dueño)", max: 120 },
      { tipo: "texto", id: "rutArrendador", etiqueta: "RUT del arrendador", max: 14, opcional: true, marcador: "12.345.678-9" },
      { tipo: "texto", id: "domicilioArrendador", etiqueta: "Domicilio del arrendador", max: 160, opcional: true },
      { tipo: "texto", id: "arrendatario", etiqueta: "Nombre del arrendatario", max: 120 },
      { tipo: "texto", id: "rutArrendatario", etiqueta: "RUT del arrendatario", max: 14, opcional: true },
      { tipo: "texto", id: "direccion", etiqueta: "Dirección de la propiedad", max: 160 },
      { tipo: "comuna", id: "comuna", etiqueta: "Comuna", compartido: "comuna", opcional: true },
      { tipo: "texto", id: "rol", etiqueta: "Rol de avalúo", max: 20, opcional: true, marcador: "1234-56" },
      { ...RENTA, etiqueta: "Renta" },
      { tipo: "opcion", id: "moneda", etiqueta: "Moneda de la renta", opciones: [{ valor: "clp", texto: "Pesos" }, { valor: "uf", texto: "UF" }], defecto: "clp" },
      { tipo: "entero", id: "diaPago", etiqueta: "Pagar dentro de los primeros", sufijo: "días del mes", defecto: 5, min: 1, max: 28 },
      { tipo: "opcion", id: "reajuste", etiqueta: "Reajuste", opciones: [{ valor: "ninguno", texto: "Sin reajuste" }, { valor: "ipc-semestral", texto: "IPC cada 6 meses" }, { valor: "ipc-anual", texto: "IPC cada 12 meses" }, { valor: "uf", texto: "La renta va en UF" }], defecto: "ipc-anual" },
      { tipo: "fecha", id: "inicio", etiqueta: "Inicio del contrato", defecto: "hoy" },
      { tipo: "entero", id: "plazo", etiqueta: "Plazo", sufijo: "meses (0 = indefinido)", defecto: 12, min: 0, max: 120 },
      { tipo: "numero", id: "garantia", etiqueta: "Garantía", sufijo: "meses de renta", defecto: 1, min: 0, max: 12, decimales: 1 },
      { tipo: "entero", id: "devolucionDias", etiqueta: "Plazo para devolver la garantía", sufijo: "días", defecto: 30, min: 1, max: 180, ayuda: "No se encontró un plazo legal general: defínelo aquí." },
      SI_NO("gastosComunes", "El arrendatario paga los gastos comunes", true),
      { tipo: "entero", id: "avisoDias", etiqueta: "Aviso para terminar el contrato", sufijo: "días", defecto: 30, min: 1, max: 180 },
      { tipo: "entero", id: "visitasDias", etiqueta: "Aviso previo para visitas del arrendador", sufijo: "días", defecto: 2, min: 1, max: 30 },
      SI_NO("prohibeSubarriendo", "Prohibir subarriendo y cesión", true),
      SI_NO("mascotas", "Permitir mascotas", false),
    ],
  },
  P04: { motor: "acta", habitaciones: ["Entrada y pasillo", "Living y comedor", "Cocina", "Dormitorio principal", "Dormitorio 2", "Baño", "Terraza o logia", "Estacionamiento y bodega"], elementos: ["Paredes y pintura", "Piso", "Ventanas y puertas", "Luces y enchufes", "Instalaciones (llaves, desagües)", "Muebles y artefactos"] },
  P05: {
    motor: "calculadora", calculo: "rutaCobro", textoPdf: "Descargar ruta y cartas en PDF",
    campos: [
      { tipo: "fecha", id: "vence", etiqueta: "¿Cuándo venció la renta que no pagaron?" },
      { tipo: "pesos", id: "monto", etiqueta: "Monto adeudado", opcional: true },
      { tipo: "fecha", id: "requerimiento", etiqueta: "Fecha en que el tribunal requirió de pago (si ya hay demanda)", opcional: true },
      { tipo: "texto", id: "remitente", etiqueta: "Tu nombre (para las cartas)", max: 120, opcional: true },
      { tipo: "texto", id: "destinatario", etiqueta: "Nombre del arrendatario", max: 120, opcional: true },
      { tipo: "texto", id: "direccion", etiqueta: "Dirección de la propiedad", max: 160, opcional: true },
      { tipo: "texto", id: "ciudad", etiqueta: "Ciudad", max: 60, opcional: true },
      SI_NO("mesesVarios", "Hay más de un mes impago", false),
    ],
  },
  P06: lista("P06"),
  P07: {
    motor: "reglas", modo: "texto", reglas: REGLAS_CONTRATO, pdf: { titulo: "Revisión de contrato de arriendo" },
    textoVacio: "Pega aquí el texto de tu contrato, o sube un PDF o archivo de texto. Se lee en tu teléfono y no se envía a ningún servidor.",
    noEvalua: ["Si quien arrienda es realmente el dueño o su mandatario.", "La validez de las firmas y de los anexos.", "Cláusulas fuera de los temas revisados.", "Textos mal leídos de PDFs escaneados.", "Las reglas especiales de la Ley 18.101, que aún no está cargada en la biblioteca."],
  },
  P08: {
    motor: "calculadora", calculo: "derechos", textoPdf: "Descargar guía en PDF",
    campos: [
      { tipo: "opcion", id: "situacion", etiqueta: "¿Qué te está pasando?", opciones: Object.entries(derechosJson.situaciones).map(([valor, s]) => ({ valor, texto: (s as { titulo: string }).titulo })) },
      { tipo: "fecha", id: "fecha", etiqueta: "Fecha de referencia (cuando te lo comunicaron, notificaron o entregaste llaves)", opcional: true },
    ],
  },
  P09: {
    motor: "calculadora", calculo: "devolucion", textoPdf: "Descargar carta de reclamo",
    campos: [
      { tipo: "pesos", id: "garantia", etiqueta: "Garantía que entregaste" },
      { tipo: "porcentaje", id: "ipc", etiqueta: "Reajuste acumulado de la garantía (si el contrato lo pactó)", opcional: true, min: 0, max: 100 },
      { tipo: "pesos", id: "rentaImpaga", etiqueta: "Renta impaga", opcional: true },
      { tipo: "pesos", id: "cuentas", etiqueta: "Cuentas y gastos comunes impagos", opcional: true },
      { tipo: "pesos", id: "danos", etiqueta: "Daños más allá del desgaste normal (con cotización)", opcional: true },
      { tipo: "fecha", id: "llaves", etiqueta: "Fecha en que entregaste las llaves", opcional: true },
      { tipo: "entero", id: "plazoDias", etiqueta: "Plazo de devolución que dice tu contrato", sufijo: "días", opcional: true, min: 1, max: 365 },
      { tipo: "texto", id: "arrendatario", etiqueta: "Tu nombre (para la carta)", max: 120, opcional: true },
      { tipo: "texto", id: "arrendador", etiqueta: "Nombre del arrendador", max: 120, opcional: true },
      { tipo: "texto", id: "direccion", etiqueta: "Dirección de la propiedad", max: 160, opcional: true },
    ],
  },
  P10: {
    motor: "calculadora", calculo: "garantiaOSin",
    campos: [
      RENTA,
      { tipo: "numero", id: "meses", etiqueta: "Meses de garantía que te piden", sufijo: "meses", defecto: 1, min: 0.5, max: 12, decimales: 1 },
      { tipo: "porcentaje", id: "rentabilidad", etiqueta: "Lo que rinde tu dinero al año (ejemplo; usa el tuyo)", defecto: 3, min: 0, max: 100 },
      { tipo: "pesos", id: "costoUnico", etiqueta: "Costo único del seguro o fianza", opcional: true },
      { tipo: "pesos", id: "costoMensual", etiqueta: "Costo mensual del seguro o fianza", opcional: true },
      { tipo: "entero", id: "plazo", etiqueta: "Plazo del contrato", sufijo: "meses", defecto: 12, min: 1, max: 120 },
    ],
  },
  P11: lista("P11"),
  P12: {
    motor: "calculadora", calculo: "costoCompra",
    campos: [
      PRECIO,
      SI_NO("credito", "Compro con crédito hipotecario", true),
      { tipo: "porcentaje", id: "pie", etiqueta: "Pie", defecto: 20, min: 0, max: 100, visibleSi: { campo: "credito", igual: true } },
      { tipo: "entero", id: "plazo", etiqueta: "Plazo del crédito", sufijo: "años", defecto: 25, min: 1, max: 40, visibleSi: { campo: "credito", igual: true } },
    ],
  },
  P13: {
    motor: "calculadora", calculo: "alcanza",
    campos: [
      PRECIO,
      { tipo: "porcentaje", id: "pie", etiqueta: "Pie", defecto: 20, min: 0, max: 90 },
      { tipo: "entero", id: "plazo", etiqueta: "Plazo", sufijo: "años", defecto: 25, min: 1, max: 40 },
      { tipo: "numero", id: "tasa", etiqueta: "Tasa anual del crédito (ejemplo; usa la de tu cotización)", sufijo: "%", defecto: 4.5, min: 0, max: 30, decimales: 2 },
      { tipo: "pesos", id: "ingreso", etiqueta: "Tu ingreso mensual líquido", opcional: true },
      { tipo: "porcentaje", id: "pctIngreso", etiqueta: "Parte del ingreso para el dividendo", defecto: 25, min: 5, max: 60, opcional: true },
      { ...RENTA, etiqueta: "Arriendo equivalente", opcional: true },
    ],
  },
  P14: { motor: "reglas", modo: "preguntas", preguntas: banderasJson.preguntas as PreguntaBandera[], pdf: { titulo: "Banderas rojas de la propiedad" } },
  P15: lista("P15"),
  P16: {
    motor: "calculadora", calculo: "netoVenta",
    campos: [
      { ...PRECIO, etiqueta: "Precio de venta" },
      { tipo: "pesos", id: "hipoteca", etiqueta: "Hipoteca por pagar", opcional: true },
      { tipo: "porcentaje", id: "comision", etiqueta: "Comisión del corredor (más IVA)", defecto: 2, min: 0, max: 10 },
      { tipo: "pesos", id: "gastos", etiqueta: "Gastos de escritura y certificados (si lo sabes)", opcional: true },
      { tipo: "pesos", id: "costo", etiqueta: "Lo que pagaste al comprar, reajustado", opcional: true, ayuda: "Para estimar el impuesto al mayor valor" },
      { tipo: "pesos", id: "mejoras", etiqueta: "Mejoras acreditadas", opcional: true },
      { tipo: "numero", id: "exencionUsada", etiqueta: "UF de la exención de 8.000 que ya usaste", sufijo: "UF", opcional: true, min: 0, max: 8000 },
    ],
  },
  P17: {
    motor: "calculadora", calculo: "captacion", textoPdf: "Descargar propuesta en PDF",
    campos: [
      { tipo: "texto", id: "propietario", etiqueta: "Nombre del propietario", max: 120, opcional: true },
      { tipo: "texto", id: "propiedad", etiqueta: "Propiedad", max: 160, opcional: true },
      { ...PRECIO, etiqueta: "Precio de publicación" },
      { tipo: "porcentaje", id: "comision", etiqueta: "Tu comisión (más IVA)", defecto: 2, min: 0, max: 10 },
      { tipo: "pesos", id: "hipoteca", etiqueta: "Hipoteca por pagar", opcional: true },
      { tipo: "pesos", id: "gastos", etiqueta: "Gastos de escritura", opcional: true },
    ],
  },
  P18: { motor: "calculadora", calculo: "valor", textoPdf: "Descargar informe en PDF", campos: camposValor(true) },
  P19: {
    motor: "compuesta",
    partes: [
      { titulo: "Revisa un contrato existente", def: { motor: "reglas", modo: "texto", reglas: REGLAS_CORRETAJE, pdf: { titulo: "Revisión de contrato de corretaje" }, textoVacio: "Pega aquí el texto del contrato de corretaje, o sube un PDF. Se lee en tu teléfono.", noEvalua: ["Si el corredor tiene las inscripciones y habilitaciones que correspondan.", "La validez de las firmas.", "Cláusulas fuera de los temas revisados."] } },
      {
        titulo: "Arma las cláusulas",
        def: {
          motor: "calculadora", calculo: "clausulasCorretaje", textoPdf: "Descargar cláusulas en PDF",
          campos: [
            { tipo: "texto", id: "corredor", etiqueta: "Nombre del corredor", max: 120 },
            { tipo: "texto", id: "propietario", etiqueta: "Nombre del propietario", max: 120 },
            { tipo: "texto", id: "direccion", etiqueta: "Dirección de la propiedad", max: 160, opcional: true },
            { tipo: "opcion", id: "operacion", etiqueta: "Operación", opciones: [{ valor: "venta", texto: "Venta" }, { valor: "arriendo", texto: "Arriendo" }], defecto: "venta" },
            { tipo: "pesos", id: "precio", etiqueta: "Precio de publicación", opcional: true, compartido: "precio" },
            { tipo: "numero", id: "comision", etiqueta: "Comisión", sufijo: "%", defecto: 2, min: 0, max: 20, decimales: 2 },
            { tipo: "entero", id: "plazo", etiqueta: "Duración del encargo", sufijo: "días", defecto: 90, min: 7, max: 720 },
            SI_NO("exclusividad", "Con exclusividad", false),
            SI_NO("ventaDirecta", "Se debe comisión si el propietario vende directo a alguien presentado por el corredor", true, { visibleSi: { campo: "exclusividad", igual: true } }),
            SI_NO("renovacionAutomatica", "Renovación automática", false),
            SI_NO("gastosPublicidad", "Publicidad a cargo del propietario", false),
          ],
        },
      },
    ],
  },
  P20: {
    motor: "calculadora", calculo: "comisionCompartida", textoPdf: "Descargar acuerdo en PDF",
    campos: [
      { tipo: "texto", id: "operacion", etiqueta: "Operación (dirección o descripción)", max: 160, opcional: true },
      { tipo: "pesos", id: "monto", etiqueta: "Monto de la operación (precio de venta o renta)", compartido: "precio" },
      { tipo: "numero", id: "comision", etiqueta: "Comisión", sufijo: "%", defecto: 2, min: 0, max: 20, decimales: 2 },
      { tipo: "filas", id: "partes", etiqueta: "Partes", min: 2, max: 3, textoAgregar: "Agregar parte", columnas: [{ tipo: "texto", id: "nombre", etiqueta: "Nombre", max: 80 }, { tipo: "numero", id: "pct", etiqueta: "Su parte (%)", min: 0, max: 100, decimales: 1 }] },
    ],
  },
  P21: {
    motor: "compuesta",
    partes: [
      { titulo: "Protocolo de verificación", def: lista("P21") },
      {
        titulo: "Consentimiento y plazo de eliminación",
        def: {
          motor: "calculadora", calculo: "consentimiento", textoPdf: "Descargar consentimiento en PDF",
          campos: [
            { tipo: "texto", id: "responsable", etiqueta: "Quien recibe los antecedentes (tu nombre o empresa)", max: 120 },
            { tipo: "texto", id: "postulante", etiqueta: "Nombre del postulante", max: 120 },
            { tipo: "texto", id: "direccion", etiqueta: "Propiedad", max: 160, opcional: true },
            { tipo: "texto", id: "documentos", etiqueta: "Documentos que se piden", max: 300, multilinea: true, opcional: true, marcador: "cédula, liquidaciones, referencias" },
            { tipo: "entero", id: "plazo", etiqueta: "Eliminar los antecedentes a los", sufijo: "días", defecto: 90, min: 1, max: 365 },
          ],
        },
      },
    ],
  },
  P22: {
    motor: "calculadora", calculo: "cartas", textoPdf: "Descargar carta en PDF", vistaPrevia: true,
    campos: [
      { tipo: "opcion", id: "tipo", etiqueta: "Tipo de carta", opciones: [{ valor: "reajuste", texto: "Aviso de reajuste" }, { valor: "cobro", texto: "Cobro de renta" }, { valor: "termino", texto: "Término de contrato" }, { valor: "restitucion", texto: "Restitución del inmueble" }] },
      { tipo: "texto", id: "remitente", etiqueta: "Tu nombre", max: 120 },
      { tipo: "texto", id: "destinatario", etiqueta: "Nombre del destinatario", max: 120 },
      { tipo: "texto", id: "direccion", etiqueta: "Dirección de la propiedad", max: 160 },
      { tipo: "texto", id: "ciudad", etiqueta: "Ciudad", max: 60, opcional: true },
      { tipo: "fecha", id: "fecha", etiqueta: "Fecha de la carta", defecto: "hoy" },
      { tipo: "pesos", id: "monto", etiqueta: "Monto (renta actual o adeudada)", opcional: true, visibleSi: { campo: "tipo", igual: ["reajuste", "cobro"] } },
      { tipo: "pesos", id: "montoNuevo", etiqueta: "Nueva renta", opcional: true, visibleSi: { campo: "tipo", igual: "reajuste" } },
      { tipo: "fecha", id: "desde", etiqueta: "Rige desde", opcional: true, visibleSi: { campo: "tipo", igual: "reajuste" } },
      { tipo: "texto", id: "fundamento", etiqueta: "Qué dice el contrato (cláusula o índice)", max: 160, opcional: true, visibleSi: { campo: "tipo", igual: "reajuste" } },
      { tipo: "texto", id: "periodos", etiqueta: "Períodos adeudados", max: 120, opcional: true, visibleSi: { campo: "tipo", igual: "cobro" } },
      { tipo: "fecha", id: "limite", etiqueta: "Fecha límite", opcional: true, visibleSi: { campo: "tipo", igual: ["cobro", "termino", "restitucion"] } },
    ],
  },
  P23: { motor: "calculadora", calculo: "valor", campos: camposValor(false) },
  P24: { motor: "mapa" },
  P25: { motor: "busqueda", fuente: "glosario", terminos: TERMINOS },
  P26: {
    motor: "calculadora", calculo: "calendario", textoPdf: undefined,
    campos: [
      SI_NO("contribuciones", "Contribuciones", true),
      SI_NO("reajuste", "Reajustes de renta", false),
      { tipo: "fecha", id: "inicio", etiqueta: "Inicio del contrato", visibleSi: { campo: "reajuste", igual: true } },
      { tipo: "entero", id: "cadaMeses", etiqueta: "Reajuste cada", sufijo: "meses", defecto: 6, min: 1, max: 24, visibleSi: { campo: "reajuste", igual: true } },
      SI_NO("terminoContrato", "Término de contrato y aviso", false),
      { tipo: "fecha", id: "termino", etiqueta: "Fecha de término", visibleSi: { campo: "terminoContrato", igual: true } },
      { tipo: "entero", id: "avisoDias", etiqueta: "Aviso pactado", sufijo: "días", defecto: 30, min: 1, max: 180, visibleSi: { campo: "terminoContrato", igual: true } },
    ],
  },
  P27: { motor: "busqueda", fuente: "asistente" },
};
