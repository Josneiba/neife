import { fechaLarga, pesos } from "../formato";
import { parametro, valor } from "../datos";
import derechosJson from "../../../../data/propiedades/derechos.json";
import type { Aviso, Contexto, Entrada, EventoCalendario, Faltan, PasoLinea, Salida } from "../tipos";
import { bool, num, txt } from "./comunes";
import { construirCarta, cartaComoDocumento } from "./cartas";
import { sumarDias, diasEntre, esFecha } from "../../../crm/fechas";
import { sumarMeses } from "../../../plazos";

/* ---------- P05: ruta de cobro ---------- */

export function rutaCobro(p: { vence: string; hoy: string; requerimiento?: string | null }): PasoLinea[] {
  const periodoCompleto = sumarMeses(p.vence, 1);
  const rec1 = periodoCompleto;
  const rec2 = sumarDias(rec1, valor("reconvencion_dias_entre"));
  const seguridad = sumarDias(rec2, valor("reconvencion_plazo_seguridad_dias"));
  const dias = valor("monitorio_dias_pago");
  const paso: PasoLinea[] = [
    { fecha: p.vence, titulo: "Vence la renta", detalle: "Desde este día hay atraso. Guarda el contrato y los comprobantes de pagos anteriores.", tipo: "hecho", cita: "cc-1944" },
    { fecha: sumarDias(p.vence, 1), titulo: "Cobro amistoso por escrito", detalle: "Un mensaje o carta recordando el monto y pidiendo fecha de pago. Deja prueba de la fecha de envío.", tipo: "accion", cita: "cc-1942" },
    { fecha: rec1, titulo: "Primera reconvención", detalle: "Cuando la mora completa un período de renta, el Código Civil prevé dos reconvenciones. La carta viene lista abajo.", tipo: "accion", cita: "cc-1977" },
    { fecha: rec2, titulo: "Segunda reconvención", detalle: `Debe haber al menos ${valor("reconvencion_dias_entre")} días entre la primera y la segunda.`, tipo: "accion", cita: "cc-1977" },
    { fecha: seguridad, titulo: "Fin del plazo de seguridad de pago", detalle: `Si el arrendatario no da seguridad de que pagará en un plazo razonable (no menor a ${valor("reconvencion_plazo_seguridad_dias")} días), puede hacerse cesar el arriendo.`, tipo: "plazo", cita: "cc-1977" },
    { fecha: null, titulo: "Alternativa judicial: demanda monitoria de cobro y restitución", detalle: "Procedimiento de la Ley 21.461 (Título III bis de la Ley 18.101). Se presenta ante el juzgado civil; consulta a un abogado para saber cuándo conviene presentarla.", tipo: "accion", cita: "l18101-18a" },
    { fecha: p.requerimiento ? sumarDias(p.requerimiento, dias) : null, titulo: `Plazo de ${dias} días corridos para pagar u oponerse`, detalle: p.requerimiento ? `Desde el requerimiento del ${fechaLarga(p.requerimiento)}.` : "Corre desde que el tribunal requiere de pago al arrendatario. Ingresa esa fecha para calcularlo.", tipo: "plazo", cita: "l21461" },
    { fecha: null, titulo: "Si no paga ni se opone", detalle: "Se le tiene por condenado al pago y se puede avanzar al lanzamiento, con auxilio de la fuerza pública si es necesario. El tiempo depende del tribunal.", tipo: "hecho", cita: "l18101-18a" },
    { fecha: null, titulo: "Si hay daños graves en el inmueble", detalle: "El juez puede ordenar la restitución anticipada si el inmueble se destruyó parcialmente o quedó inutilizado por el arrendatario, acreditando presunción grave del derecho.", tipo: "hecho", cita: "l18101-8-7bis" },
  ];
  return paso;
}

export function calcularRutaCobro(e: Entrada, ctx: Contexto): Salida | Faltan {
  const vence = txt(e, "vence");
  if (!esFecha(vence)) return { faltan: ["vence"] };
  const requerimiento = txt(e, "requerimiento");
  const linea = rutaCobro({ vence, hoy: ctx.hoy, requerimiento: esFecha(requerimiento) ? requerimiento : null });
  const monto = num(e, "monto");
  const atraso = diasEntre(vence, ctx.hoy);
  const meses = bool(e, "mesesVarios") ? "varios meses" : "";
  const datos = { remitente: txt(e, "remitente"), destinatario: txt(e, "destinatario"), direccion: txt(e, "direccion"), ciudad: txt(e, "ciudad"), fecha: ctx.hoy, monto, periodos: meses || `la renta vencida el ${fechaLarga(vence)}` };
  const carta1 = construirCarta({ ...datos, tipo: "reconvencion", numeroReconvencion: 1, limite: linea[3].fecha ?? undefined });
  const carta2 = construirCarta({ ...datos, tipo: "reconvencion", numeroReconvencion: 2, limite: linea[4].fecha ?? undefined });
  const cobro = construirCarta({ ...datos, tipo: "cobro", limite: sumarDias(ctx.hoy, 5) });
  const calendario: EventoCalendario[] = linea.filter((l) => l.fecha && l.fecha >= ctx.hoy).map((l, i) => ({ uid: `cobro-${vence}-${i}`, fecha: l.fecha!, titulo: l.titulo, descripcion: l.detalle }));
  const avisos: Aviso[] = [
    { nivel: "atencion", texto: "Los plazos de tribunal dependen de cada causa. Esta línea de tiempo ordena los pasos; la estrategia la define un abogado." },
    { nivel: "info", texto: "Si el contrato no consta por escrito, la renta se presume por los pagos de al menos 3 meses seguidos (Ley 21.461)." },
  ];
  return {
    principal: { etiqueta: atraso >= 0 ? "Días de atraso" : "Aún no vence", valor: atraso >= 0 ? String(atraso) : `en ${-atraso} días`, nota: monto ? `Monto adeudado: ${pesos(monto)}` : undefined, tono: atraso > 30 ? "alerta" : "atencion" },
    avisos,
    linea,
    calendario,
    cartas: [{ titulo: cobro.titulo, texto: cobro.parrafos.join("\n\n") }, { titulo: "Primera reconvención", texto: carta1.parrafos.join("\n\n") }, { titulo: "Segunda reconvención", texto: carta2.parrafos.join("\n\n") }],
    citas: ["cc-1977", "cc-1942", "l18101-18a", "l18101-8-7bis", "l21461"],
    parametros: ["monitorio_dias_pago", "reconvencion_dias_entre", "reconvencion_plazo_seguridad_dias", "presuncion_renta_meses_pago"],
    como: ["Las fechas con día se calculan desde el vencimiento de la renta, con días corridos y sin descontar feriados.", "Las reconvenciones siguen el artículo 1977 del Código Civil; el cobro judicial sigue el procedimiento monitorio de la Ley 21.461."],
    documento: {
      ...cartaComoDocumento(carta1, "ruta-de-cobro"),
      titulo: "Ruta de cobro y cartas",
      bloques: [
        { t: "h", texto: "Línea de tiempo" },
        { t: "tabla", filas: linea.map((l) => [l.fecha ? fechaLarga(l.fecha) : "Según el caso", `${l.titulo}. ${l.detalle}`] as [string, string]) },
        { t: "aviso", texto: "Orientación general, no asesoría jurídica. Los plazos judiciales dependen de cada causa." },
        { t: "h", texto: cobro.titulo }, ...cobro.parrafos.map((t) => ({ t: "p" as const, texto: t })),
        { t: "h", texto: "Primera reconvención" }, ...carta1.parrafos.map((t) => ({ t: "p" as const, texto: t })),
        { t: "h", texto: "Segunda reconvención" }, ...carta2.parrafos.map((t) => ({ t: "p" as const, texto: t })),
      ],
    },
    resumen: [`Ruta de cobro: ${atraso >= 0 ? `${atraso} días de atraso` : "renta aún no vencida"}.`],
  };
}

/* ---------- P08: mis derechos ---------- */

type PasoDerecho = { titulo: string; detalle: string; dias?: number };
type Situacion = { titulo: string; referencia: string; citas: string[]; pasos: PasoDerecho[]; no_hacer: string[] };
export const SITUACIONES = derechosJson.situaciones as Record<string, Situacion>;

export function calcularDerechos(e: Entrada, ctx: Contexto): Salida | Faltan {
  const clave = txt(e, "situacion");
  const s = SITUACIONES[clave];
  if (!s) return { faltan: ["situacion"] };
  const ref = txt(e, "fecha");
  const hay = esFecha(ref);
  const linea: PasoLinea[] = s.pasos.map((p) => ({ fecha: hay && p.dias ? sumarDias(ref, p.dias) : null, titulo: p.titulo, detalle: p.detalle, tipo: p.dias ? "plazo" : "accion" }));
  const proximo = linea.find((l) => l.fecha && l.fecha >= ctx.hoy);
  return {
    principal: { etiqueta: s.titulo, valor: `${s.pasos.length} pasos`, nota: proximo ? `Próximo plazo: ${fechaLarga(proximo.fecha!)}` : hay ? undefined : `Ingresa «${s.referencia.toLowerCase()}» para ver fechas` },
    linea,
    avisos: [
      ...s.no_hacer.map((t) => ({ nivel: "atencion" as const, texto: t })),
      { nivel: "info", texto: "Guía general. Cada caso depende de tu contrato y de los hechos: si hay plazos corriendo, consulta a un abogado o a la Corporación de Asistencia Judicial." },
    ],
    citas: s.citas,
    como: ["Los pasos ordenan lo que suele convenir hacer primero.", "Las fechas se calculan en días corridos desde la fecha de referencia que ingresaste."],
    documento: {
      titulo: s.titulo, subtitulo: "Mis derechos: pasos y plazos", archivo: `mis-derechos-${clave}`,
      bloques: [
        ...linea.flatMap((l, i) => [{ t: "h" as const, texto: `${i + 1}. ${l.titulo}${l.fecha ? ` (hasta el ${fechaLarga(l.fecha)})` : ""}` }, { t: "p" as const, texto: l.detalle }]),
        { t: "h", texto: "Qué evitar" }, { t: "lista", items: s.no_hacer },
        { t: "aviso", texto: "Orientación general, no asesoría jurídica." },
      ],
    },
    resumen: [`Derechos: ${s.titulo}.`],
  };
}

/* ---------- P26: calendario de plazos ---------- */

export function proximasContribuciones(hoy: string): { fecha: string; cuota: number }[] {
  const cuotas = parametro("contribuciones_cuotas").valor as number[][];
  const año = Number(hoy.slice(0, 4));
  const limite = sumarDias(hoy, 365);
  const res: { fecha: string; cuota: number }[] = [];
  for (const a of [año, año + 1]) cuotas.forEach(([m, d], i) => {
    const f = `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    if (f >= hoy && f <= limite) res.push({ fecha: f, cuota: i + 1 });
  });
  return res.sort((x, y) => x.fecha.localeCompare(y.fecha));
}

export function calcularCalendario(e: Entrada, ctx: Contexto): Salida | Faltan {
  const linea: PasoLinea[] = [];
  if (bool(e, "contribuciones", true)) {
    for (const c of proximasContribuciones(ctx.hoy)) {
      linea.push({ fecha: c.fecha, titulo: `Contribuciones, cuota ${c.cuota}`, detalle: c.cuota >= 3 ? "Las cuotas del segundo semestre se reajustan según el IPC. Se paga en sii.cl o tgr.cl." : "Se paga en sii.cl, en tgr.cl o en bancos habilitados.", tipo: "plazo" });
    }
  }
  const inicio = txt(e, "inicio");
  const cada = Math.round(num(e, "cadaMeses") ?? 0);
  if (bool(e, "reajuste", false)) {
    if (!esFecha(inicio) || cada <= 0) return { faltan: [!esFecha(inicio) ? "inicio" : "", cada <= 0 ? "cadaMeses" : ""].filter(Boolean) };
    const limite = sumarDias(ctx.hoy, 365);
    for (let k = 1; k < 200; k++) {
      const f = sumarMeses(inicio, cada * k);
      if (f > limite) break;
      if (f >= ctx.hoy) linea.push({ fecha: f, titulo: "Reajuste de la renta", detalle: "Calcula el nuevo valor según tu contrato y avisa por escrito.", tipo: "accion", cita: "cc-1545" });
    }
  }
  const termino = txt(e, "termino");
  if (bool(e, "terminoContrato", false)) {
    if (!esFecha(termino)) return { faltan: ["termino"] };
    const aviso = Math.round(num(e, "avisoDias") ?? 30);
    if (sumarDias(termino, -aviso) >= ctx.hoy) linea.push({ fecha: sumarDias(termino, -aviso), titulo: "Último día para avisar el término", detalle: `Según el aviso de ${aviso} días que pactaste. Revisa que cumpla el mínimo legal.`, tipo: "plazo", cita: "cc-1976" });
    if (termino >= ctx.hoy) linea.push({ fecha: termino, titulo: "Termina el contrato", detalle: "Coordina el acta de restitución, la entrega de llaves y la devolución de la garantía.", tipo: "hecho", cita: "cc-1948" });
  }
  linea.sort((a, b) => (a.fecha ?? "").localeCompare(b.fecha ?? ""));
  if (linea.length === 0) return { faltan: ["algo"] };
  const calendario: EventoCalendario[] = linea.map((l, i) => ({ uid: `cal-${l.fecha}-${i}`, fecha: l.fecha!, titulo: l.titulo, descripcion: l.detalle }));
  return {
    principal: { etiqueta: "Fechas en los próximos 12 meses", valor: String(linea.length), nota: `Próxima: ${fechaLarga(linea[0].fecha!)}` },
    linea,
    calendario,
    avisos: [{ nivel: "info", texto: "Fechas calculadas sin considerar feriados. Si un vencimiento cae en día inhábil, confirma en sii.cl o tgr.cl." }],
    parametros: ["contribuciones_cuotas"],
    como: ["Contribuciones: cuatro cuotas, el 30 de abril, junio, septiembre y noviembre.", "Reajustes: se cuentan desde el inicio del contrato cada cierta cantidad de meses.", "Término: la fecha de aviso resta los días de aviso pactados a la fecha de término."],
    resumen: [`Calendario: ${linea.length} fechas en 12 meses.`],
  };
}
