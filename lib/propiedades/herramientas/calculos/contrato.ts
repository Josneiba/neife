import { fechaLarga, numero, pesos } from "../formato";
import { citar } from "../datos";
import type { Bloque, Contexto, Entrada, Faltan, Salida } from "../tipos";
import { bool, num, txt } from "./comunes";
import { nombreComuna } from "../datos";

type Clausula = { titulo: string; texto: string; simple: string; citas?: string[] };

export function clausulasContrato(e: Entrada, ctx: Contexto): Clausula[] {
  const arrendador = txt(e, "arrendador");
  const arrendatario = txt(e, "arrendatario");
  const direccion = `${txt(e, "direccion")}${ctx.compartidos.comuna || txt(e, "comuna") ? `, comuna de ${nombreComuna(txt(e, "comuna") || ctx.compartidos.comuna)}` : ""}`;
  const renta = num(e, "renta") ?? 0;
  const enUf = txt(e, "moneda") === "uf";
  const rentaTxt = enUf ? `${numero(renta, 2)} Unidades de Fomento mensuales, pagaderas en pesos al valor de la UF del día de pago` : `${pesos(renta)} mensuales`;
  const dia = Math.round(num(e, "diaPago") ?? 5);
  const meses = Math.round(num(e, "plazo") ?? 12);
  const inicio = txt(e, "inicio");
  const reaj = txt(e, "reajuste");
  const gMeses = num(e, "garantia") ?? 1;
  const devDias = Math.round(num(e, "devolucionDias") ?? 30);
  const aviso = Math.round(num(e, "avisoDias") ?? 30);
  const visitas = Math.round(num(e, "visitasDias") ?? 2);
  const c: Clausula[] = [];
  c.push({
    titulo: "Partes y propiedad",
    texto: `${arrendador}, RUT ${txt(e, "rutArrendador") || "[RUT]"}, domiciliado en ${txt(e, "domicilioArrendador") || "[domicilio]"}, en adelante «el arrendador», da en arrendamiento a ${arrendatario}, RUT ${txt(e, "rutArrendatario") || "[RUT]"}, en adelante «el arrendatario», el inmueble ubicado en ${direccion}${txt(e, "rol") ? `, rol de avalúo ${txt(e, "rol")}` : ""}.`,
    simple: "Identifica a quién arrienda a quién y qué propiedad es. Verifica que el arrendador sea el dueño o tenga mandato.",
    citas: ["cc-1924"],
  });
  c.push({ titulo: "Destino", texto: "El inmueble se destina exclusivamente a vivienda del arrendatario y su grupo familiar. No podrá darse otro uso sin autorización escrita del arrendador.", simple: "Solo para vivir. Si quieres otro uso (oficina, negocio), debe pactarse." });
  c.push({
    titulo: "Plazo",
    texto: meses > 0 ? `El contrato rige por ${meses} meses${inicio ? `, contados desde el ${fechaLarga(inicio)}` : ""}.` : `El contrato es de duración indefinida${inicio ? `, desde el ${fechaLarga(inicio)}` : ""}.`,
    simple: meses > 0 ? "Fija cuánto dura. Al terminar, vuelven a acordar si siguen." : "No tiene fecha de término: cualquiera puede ponerle fin avisando con la anticipación pactada.",
  });
  c.push({
    titulo: "Renta y forma de pago",
    texto: `La renta es de ${rentaTxt}, que el arrendatario pagará dentro de los primeros ${dia} días de cada mes, por transferencia a la cuenta que indique el arrendador, quien emitirá comprobante.`,
    simple: "Cuánto se paga, cuándo y cómo. Guarda cada comprobante.",
    citas: ["cc-1944"],
  });
  const textoReaj: Record<string, string> = {
    ninguno: "La renta no se reajustará durante la vigencia del contrato.",
    "ipc-semestral": "La renta se reajustará cada seis meses según la variación del Índice de Precios al Consumidor del período, aplicada sobre la última renta vigente.",
    "ipc-anual": "La renta se reajustará cada doce meses según la variación del Índice de Precios al Consumidor del período, aplicada sobre la última renta vigente.",
    uf: "Como la renta está expresada en UF, se reajusta diariamente con el valor de la UF, sin otro reajuste.",
  };
  c.push({ titulo: "Reajuste", texto: textoReaj[reaj] ?? textoReaj.ninguno, simple: "Dice si sube y cómo se calcula. Si no estuviera escrito, no hay alza unilateral dentro del plazo.", citas: ["cc-1545"] });
  c.push({
    titulo: "Garantía",
    texto: `El arrendatario entrega al arrendador ${numero(gMeses, Number.isInteger(gMeses) ? 0 : 1)} mes${gMeses === 1 ? "" : "es"} de renta (${pesos(renta * gMeses)}) en garantía del pago de la renta, de las cuentas de servicios y de los daños que excedan el desgaste normal. El arrendador la devolverá dentro de ${devDias} días corridos desde la restitución del inmueble, con el detalle y los comprobantes de cualquier descuento.`,
    simple: "Un dinero en resguardo. Se devuelve menos solo lo que se acredite. Lo importante: el plazo de devolución queda por escrito.",
    citas: ["cc-1947"],
  });
  const gc = bool(e, "gastosComunes", true);
  c.push({
    titulo: "Gastos comunes y servicios",
    texto: `${gc ? "El arrendatario pagará los gastos comunes ordinarios y" : "El arrendador pagará los gastos comunes y el arrendatario pagará"} los consumos de luz, agua, gas, internet y demás servicios del inmueble, acreditándolo cuando el arrendador lo pida. Las contribuciones de bienes raíces serán de cargo del arrendador.`,
    simple: "Quién paga qué. Pide el último comprobante de gastos comunes antes de firmar.",
    citas: ["l21442-20"],
  });
  c.push({
    titulo: "Conservación y reparaciones",
    texto: "El arrendatario cuidará el inmueble como un buen padre de familia y hará las reparaciones locativas, es decir, las de los deterioros que ordinariamente se producen por culpa del arrendatario o de sus dependientes. Las reparaciones necesarias que no sean locativas, o las que se deban a fuerza mayor o a la mala calidad del inmueble, son del arrendador. El arrendatario avisará por escrito de todo desperfecto.",
    simple: "El uso normal no se cobra al arrendatario; el daño por descuido sí. Avisa los problemas por escrito.",
    citas: ["cc-1927", "cc-1939", "cc-1940", "cc-1970"],
  });
  if (bool(e, "prohibeSubarriendo", true)) {
    c.push({ titulo: "Subarriendo y cesión", texto: "El arrendatario no podrá ceder el contrato ni subarrendar el inmueble sin autorización escrita del arrendador.", simple: "No se puede pasar el arriendo a un tercero sin permiso.", citas: ["cc-1946"] });
  }
  c.push({
    titulo: "Visitas al inmueble",
    texto: `El arrendador podrá visitar el inmueble para verificar su estado con aviso previo de al menos ${visitas} días y en horario acordado, sin turbar el goce del arrendatario.`,
    simple: "El dueño no puede entrar cuando quiera: debe avisar.",
    citas: ["cc-1928"],
  });
  if (!bool(e, "mascotas", false)) c.push({ titulo: "Mascotas", texto: "No se permite mantener mascotas en el inmueble sin autorización escrita del arrendador.", simple: "Si tienes mascota, pídela por escrito antes de firmar." });
  c.push({
    titulo: "Término del contrato",
    texto: `Cualquiera de las partes podrá poner término al contrato avisando por escrito con ${aviso} días de anticipación, sin perjuicio de lo que establezca la Ley 18.101 y de lo dispuesto para el incumplimiento grave.`,
    simple: "Cómo y con cuánta anticipación se avisa. Revisa que respete los mínimos legales.",
    citas: ["cc-1976", "l18101-1"],
  });
  c.push({
    titulo: "Mora en el pago",
    texto: "La mora en el pago de la renta dará derecho al arrendador a exigir el pago y, si corresponde, a poner término al contrato y demandar la restitución del inmueble, conforme a la ley.",
    simple: "Qué pasa si no se paga: el dueño puede cobrar y, si sigue, pedir la restitución por la vía legal.",
    citas: ["cc-1977", "l18101-18a"],
  });
  c.push({
    titulo: "Restitución y acta de entrega",
    texto: "Al término, el arrendatario restituirá el inmueble desocupado, en el estado en que lo recibió salvo el desgaste del uso legítimo, y entregará las llaves. Las partes firmarán un acta de entrega con fotos al inicio y otra al término.",
    simple: "Con el acta de entrega al inicio se evitan discusiones al final. Hazla.",
    citas: ["cc-1947", "cc-1948"],
  });
  c.push({ titulo: "Domicilio y ejemplares", texto: "Para todos los efectos del contrato las partes fijan domicilio en la ciudad donde se ubica el inmueble. Se firma en dos ejemplares del mismo tenor, uno para cada parte.", simple: "Cada uno guarda su copia firmada." });
  return c;
}

export function calcularContrato(e: Entrada, ctx: Contexto): Salida | Faltan {
  const falta = ["arrendador", "arrendatario", "direccion", "renta"].filter((k) => (k === "renta" ? !num(e, k) : !txt(e, k)));
  if (falta.length) return { faltan: falta };
  const clausulas = clausulasContrato(e, ctx);
  const bloques: Bloque[] = [
    { t: "aviso", texto: "BORRADOR. Cada cláusula trae su explicación en lenguaje simple. Que un abogado lo revise antes de firmar: esto es orientación general, no asesoría jurídica." },
  ];
  clausulas.forEach((cl, i) => {
    bloques.push({ t: "h", texto: `${ORDINALES[i] ?? `${i + 1}°`}: ${cl.titulo}` });
    bloques.push({ t: "p", texto: cl.texto });
    bloques.push({ t: "nota", texto: `En simple: ${cl.simple}` });
    if (cl.citas?.length) bloques.push({ t: "cita", texto: cl.citas.map((id) => `${citar(id).texto}${citar(id).verificada ? "" : " (pendiente de la biblioteca)"}`).join(" · ") });
  });
  bloques.push({ t: "firmas", etiquetas: [txt(e, "arrendador"), txt(e, "arrendatario")] });
  return {
    principal: { etiqueta: "Borrador listo", valor: `${clausulas.length} cláusulas`, nota: "Cada una con su explicación y artículo" },
    filas: clausulas.map((c) => ({ etiqueta: c.titulo, valor: c.simple })),
    avisos: [
      { nivel: "atencion", texto: "Es un borrador general. No sustituye la revisión de un abogado, sobre todo si hay montos altos, amoblado, local comercial o algo fuera de lo habitual." },
      { nivel: "info", texto: "Los plazos de aviso, garantía y visitas son los que tú elegiste: revísalos contra la Ley 18.101 cuando esté cargada en la biblioteca." },
    ],
    citas: [...new Set(clausulas.flatMap((c) => c.citas ?? []))],
    documento: { titulo: "Contrato de arrendamiento (borrador)", subtitulo: txt(e, "direccion"), archivo: "contrato-de-arriendo-borrador", bloques },
    resumen: [`Contrato: borrador de ${clausulas.length} cláusulas para ${txt(e, "direccion")}.`],
  };
}

const ORDINALES = ["PRIMERO", "SEGUNDO", "TERCERO", "CUARTO", "QUINTO", "SEXTO", "SÉPTIMO", "OCTAVO", "NOVENO", "DÉCIMO", "UNDÉCIMO", "DUODÉCIMO", "DECIMOTERCERO", "DECIMOCUARTO", "DECIMOQUINTO"];
