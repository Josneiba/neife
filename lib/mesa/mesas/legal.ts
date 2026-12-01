import { correrMesa, hallazgo } from "../motor";
import type { Hallazgo, InformeAnalista, Mesa, MiradaRiesgo, Veredicto } from "../tipos";

/**
 * Lo que la mesa legal necesita saber. Todo se calcula en el navegador de la persona: el relato NO sale de ahí
 * (la consulta no se guarda) y la mesa solo recibe estos resúmenes.
 */
export type ContextoLegal = {
  materia: string;
  nombreMateria: string;
  normas: { norma: string; numero: string }[];
  sinBase: boolean;
  pendientes: string[];
  relatoLargo: number;
  tieneFechas: boolean;
  tieneMontos: boolean;
  /** true si la materia tiene un plazo corto de caducidad o prescripción. */
  materiaConPlazo: boolean;
  /** Texto de plazos de la materia (el mismo que ya muestra la orientación). */
  plazosTexto: string;
  /** Plazo ya calculado, solo si la persona dio la fecha del hecho. */
  plazo: { titulo: string; restantes: number; tono: "ok" | "pronto" | "urgente" | "vencido"; base: string } | null;
  nDerechos: number;
};

const MATERIAS_CON_MONTOS = ["laboral", "consumidor", "civil", "arriendo", "familia"];

/** Detecta, sin guardar nada, si el relato menciona fechas y montos. Pura: corre en el navegador. */
export function detectarAntecedentes(relato: string): { tieneFechas: boolean; tieneMontos: boolean; relatoLargo: number } {
  const t = relato.trim();
  return {
    tieneFechas: /\d{1,2}[/\-.]\d{1,2}|\b(19|20)\d{2}\b|\b\d+\s*(días|dias|meses|años|anos|semanas)\b|\b(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b/i.test(t),
    tieneMontos: /\$\s?\d|\b\d[\d.]*\s*(pesos|clp|uf|utm)\b|\b(sueldo|renta|pensi[oó]n|deuda|cobro)\b/i.test(t),
    relatoLargo: t.length,
  };
}

function analistaNormas(c: ContextoLegal): InformeAnalista {
  const hs: Hallazgo[] = [];
  const limites: string[] = [];
  const distintas = new Set(c.normas.map((n) => n.norma)).size;
  if (c.sinBase) {
    limites.push(`Falta cargar la norma principal de la materia (${c.pendientes.join(", ")}).`);
    hs.push(hallazgo({ id: "normas-sin-base", tema: "normas", lado: "contra", peso: 3, texto: "No se puede orientar con normas porque falta la norma principal de esta materia.", evidencia: [{ clave: "normas_faltantes", valor: c.pendientes.length }] }));
  } else if (c.normas.length === 0) {
    hs.push(hallazgo({ id: "normas-ninguna", tema: "normas", lado: "contra", peso: 3, texto: "No hay artículos de la biblioteca con suficiente relación al relato.", evidencia: [{ clave: "articulos", valor: 0 }] }));
  } else {
    hs.push(
      hallazgo({
        id: "normas-hay",
        tema: "normas",
        lado: "favor",
        peso: c.normas.length >= 3 ? 2 : 1,
        texto: `Se encontraron ${c.normas.length} artículo(s) relacionados, de ${distintas} norma(s): ${[...new Set(c.normas.map((n) => n.norma))].slice(0, 3).join("; ")}.`,
        evidencia: [
          { clave: "articulos", valor: c.normas.length },
          { clave: "normas_distintas", valor: distintas },
        ],
      }),
    );
    if (c.normas.length < 3) limites.push("Pocos artículos relacionados: la lista puede estar incompleta.");
  }
  if (!c.sinBase && c.pendientes.length) limites.push(`Aún no están cargadas: ${c.pendientes.join(", ")}.`);
  return { agente: "Analista de normas", rol: "Mira qué leyes se parecen a tu situación", resumen: `${c.normas.length} artículo(s) en ${c.nombreMateria}.`, hallazgos: hs, limites };
}

function analistaAntecedentes(c: ContextoLegal): InformeAnalista {
  const hs: Hallazgo[] = [];
  hs.push(
    c.relatoLargo >= 300
      ? hallazgo({ id: "ant-relato", tema: "relato", lado: "favor", peso: 1, texto: "El relato es detallado, lo que permite orientar mejor.", evidencia: [{ clave: "caracteres", valor: c.relatoLargo }] })
      : hallazgo({ id: "ant-relato", tema: "relato", lado: "contra", peso: c.relatoLargo < 120 ? 2 : 1, texto: "El relato es breve: con más detalle (qué pasó, cuándo, con quién) la orientación mejora.", evidencia: [{ clave: "caracteres", valor: c.relatoLargo }] }),
  );
  hs.push(
    c.tieneFechas
      ? hallazgo({ id: "ant-fechas", tema: "fechas", lado: "favor", peso: 1, texto: "El relato menciona fechas o plazos.", evidencia: [{ clave: "menciona_fechas", valor: "sí" }] })
      : hallazgo({ id: "ant-fechas", tema: "fechas", lado: "contra", peso: 2, texto: "El relato no menciona fechas: sin ellas no se pueden revisar plazos.", evidencia: [{ clave: "menciona_fechas", valor: "no" }] }),
  );
  if (MATERIAS_CON_MONTOS.includes(c.materia)) {
    hs.push(
      c.tieneMontos
        ? hallazgo({ id: "ant-montos", tema: "montos", lado: "favor", peso: 1, texto: "El relato menciona montos o conceptos de pago.", evidencia: [{ clave: "menciona_montos", valor: "sí" }] })
        : hallazgo({ id: "ant-montos", tema: "montos", lado: "contra", peso: 1, texto: "El relato no menciona montos: suelen importar para calcular lo que corresponde.", evidencia: [{ clave: "menciona_montos", valor: "no" }] }),
    );
  }
  return { agente: "Analista de antecedentes", rol: "Revisa qué tan completo es lo que contaste", resumen: "Fechas, montos y detalle del relato.", hallazgos: hs, limites: [] };
}

function analistaPlazos(c: ContextoLegal): InformeAnalista {
  const hs: Hallazgo[] = [];
  const limites: string[] = [];
  if (c.plazo) {
    const p = c.plazo;
    const urgente = p.tono === "urgente" || p.tono === "vencido";
    hs.push(
      hallazgo({
        id: "plazo-calculado",
        tema: "plazos",
        lado: urgente ? "contra" : p.tono === "pronto" ? "contra" : "favor",
        peso: urgente ? 3 : p.tono === "pronto" ? 2 : 1,
        texto: `${p.titulo}: ${p.restantes < 0 ? `el plazo aproximado pasó hace ${Math.abs(p.restantes)} días` : `quedan unos ${p.restantes} días`} (${p.base}).`,
        evidencia: [{ clave: "dias_restantes", valor: p.restantes }],
      }),
    );
    limites.push("El plazo no considera feriados ni suspensiones: lo confirma un abogado.");
  } else if (c.materiaConPlazo) {
    hs.push(hallazgo({ id: "plazo-corto", tema: "plazos", lado: "contra", peso: 2, texto: "Esta materia suele tener un plazo corto para actuar, y sin fecha del hecho no se puede calcular.", evidencia: [{ clave: "materia_con_plazo", valor: "sí" }] }));
    limites.push("No se calculó el plazo porque falta la fecha del hecho.");
  } else {
    limites.push("Para esta materia no hay un plazo estándar calculable aquí.");
  }
  return { agente: "Analista de plazos", rol: "Mira cuánto tiempo puedes tener", resumen: c.plazosTexto.slice(0, 160), hallazgos: hs, limites };
}

function analistaVias(c: ContextoLegal): InformeAnalista {
  const hs: Hallazgo[] = [];
  if (c.nDerechos > 0) hs.push(hallazgo({ id: "vias-hay", tema: "vias", lado: "favor", peso: 1, texto: `La materia tiene ${c.nDerechos} derechos y vías habituales identificados (ver más arriba).`, evidencia: [{ clave: "derechos", valor: c.nDerechos }] }));
  return { agente: "Analista de vías", rol: "Mira qué caminos suelen existir", resumen: "Derechos y vías habituales de la materia.", hallazgos: hs, limites: [] };
}

function mirada(agente: string, lente: string, umbral: string, veredicto: Veredicto, razon: string, ajuste?: string): MiradaRiesgo {
  return { agente, lente, umbral, veredicto, razon, ajuste };
}

export function mesaLegal(c: ContextoLegal): Mesa {
  const urgente = c.plazo && (c.plazo.tono === "urgente" || c.plazo.tono === "vencido");
  return correrMesa({
    contexto: `Materia: ${c.nombreMateria}. ${c.normas.length} artículo(s) relacionados.`,
    informes: [analistaNormas(c), analistaAntecedentes(c), analistaPlazos(c), analistaVias(c)],
    miradas: () => [
      mirada(
        "Mirada de plazos",
        "¿Corre el tiempo en tu contra?",
        "Pasa si no hay un plazo corto sin calcular ni un plazo cercano.",
        urgente ? "no_pasa" : c.materiaConPlazo && !c.plazo ? "con_ajustes" : c.plazo?.tono === "pronto" ? "con_ajustes" : "pasa",
        urgente ? "El plazo aproximado está vencido o muy cerca." : c.materiaConPlazo && !c.plazo ? "La materia tiene plazo corto y no hay fecha para calcularlo." : "No se ve un plazo que apure.",
        c.materiaConPlazo && !c.plazo ? "Agrega la fecha del hecho para calcularlo." : undefined,
      ),
      mirada(
        "Mirada de prueba",
        "¿Hay suficiente para respaldar lo que cuentas?",
        "Pasa si el relato trae fechas, detalle y, cuando corresponde, montos.",
        c.tieneFechas && c.relatoLargo >= 120 && (c.tieneMontos || !MATERIAS_CON_MONTOS.includes(c.materia)) ? "pasa" : c.relatoLargo >= 120 ? "con_ajustes" : "no_pasa",
        c.relatoLargo < 120 ? "El relato es muy breve para sostener una orientación." : !c.tieneFechas ? "Faltan fechas." : !c.tieneMontos && MATERIAS_CON_MONTOS.includes(c.materia) ? "Faltan montos." : "El relato trae los datos básicos.",
        "Reúne contratos, cartas, mensajes y comprobantes relacionados.",
      ),
      mirada(
        "Mirada de alcance",
        "¿Hay normas en las que apoyar la orientación?",
        "Pasa si hay artículos relacionados y la norma principal está cargada.",
        c.sinBase || c.normas.length === 0 ? "no_pasa" : c.normas.length < 3 ? "con_ajustes" : "pasa",
        c.sinBase ? "Falta la norma principal." : c.normas.length === 0 ? "No hay artículos relacionados." : `Hay ${c.normas.length} artículo(s) relacionados.`,
      ),
    ],
    sintetizar: ({ riesgo, balance }) => {
      const faltan: string[] = [];
      if (!c.tieneFechas) faltan.push("las fechas de lo ocurrido");
      if (!c.tieneMontos && MATERIAS_CON_MONTOS.includes(c.materia)) faltan.push("los montos involucrados");
      if (c.relatoLargo < 120) faltan.push("más detalle del relato");
      return {
        titulo: "Lectura de la mesa legal",
        lectura:
          balance.inclinacion === "favor"
            ? "Hay referencias legales relacionadas y lo contado alcanza para orientarte. Un abogado debe confirmar qué normas aplican a tu caso."
            : balance.inclinacion === "contra"
              ? "Todavía hay pocos elementos para orientarte bien: faltan antecedentes o referencias. Un abogado puede revisarlo igual."
              : "Hay algunas referencias, pero también vacíos. Con más antecedentes la orientación mejora; un abogado debe confirmarla.",
        siguientes: [
          ...(faltan.length ? [`Reúne o agrega: ${faltan.join(", ")}.`] : []),
          ...(urgente ? ["Consulta cuanto antes con un abogado: el plazo aproximado está vencido o muy cerca."] : []),
          "Junta documentos: contratos, cartas, mensajes, comprobantes.",
          "Pide a un profesional que confirme qué normas y plazos aplican a tu caso.",
        ],
        cambiaria: [
          ...(c.materiaConPlazo && !c.plazo ? ["Si das la fecha del hecho, se calcula el plazo aproximado de esta materia."] : []),
          ...(c.normas.length < 3 ? ["Si cuentas más detalles, la búsqueda puede encontrar más artículos relacionados."] : []),
          ...(riesgo.every((m) => m.veredicto === "pasa") ? [] : ["Completar lo que falta puede cambiar el resultado de las miradas de arriba."]),
        ],
        enlaces: [{ texto: "Buscar asesoría legal", href: "/asesoria" }],
      };
    },
    aviso: "Orientación general generada por reglas, sin inteligencia artificial de pago. No es un dictamen legal: un abogado debe confirmarla.",
  });
}
