/** Textos de privacidad y avisos de los libros. Se muestran antes de empezar y en la página de datos. */

export const REVISION = {
  /** Fecha en que se prepararon las reglas a partir de las normas citadas. */
  fecha: "2026-12-15",
  /** Cambiar a true cuando un abogado haya revisado las reglas y los textos de los libros. */
  revisadoPorAbogado: false,
};

export const AVISO_LEGAL =
  "Esto es una guía general de orientación. No es asesoría legal ni crea una relación con un abogado. Cada caso tiene detalles que pueden cambiar el resultado: antes de decidir o firmar algo importante, consulta a un abogado o a la Corporación de Asistencia Judicial.";

export const PRIVACIDAD = {
  titulo: "Antes de empezar: cómo tratamos tu información",
  puntos: [
    { titulo: "No te pedimos tus datos", texto: "No necesitas cuenta, nombre, RUT ni dirección. Evita escribirlos, y no incluyas datos de otras personas." },
    { titulo: "Pasa por nuestro servidor", texto: "Lo que escribes se interpreta en tu dispositivo. Al terminar, enviamos a nuestro servidor solo las respuestas ya interpretadas (fechas, montos, sí o no y opciones) para calcular tu orientación." },
    { titulo: "No se guarda", texto: "No guardamos tus respuestas ni el resultado: no se registran en una base de datos ni en archivos. Cuando cierras o recargas la página, se pierden. Si quieres conservar el resumen, descárgalo o imprímelo." },
    { titulo: "Los documentos se arman en tu dispositivo", texto: "Las cartas modelo se completan solo en tu navegador. Nada de lo que escribes ahí se envía." },
    { titulo: "Registros técnicos", texto: "Como en cualquier sitio, el proveedor de alojamiento puede registrar datos técnicos de la conexión (por ejemplo, la dirección IP). No registramos el contenido de tus respuestas." },
  ],
  limite:
    "Esto es una guía, no asesoría legal. No reemplaza a un abogado: sirve para que entiendas tu situación, tus plazos y a dónde acudir.",
};

export const PIE_CONFIANZA = [
  "Cada resultado cita la norma en que se basa y enlaza a LeyChile.",
  "Los plazos no cuentan feriados: la fecha real puede ser un poco posterior. No esperes al último día.",
  "Las reglas son generales. Un abogado debe revisar tu caso antes de que tomes decisiones importantes.",
];
