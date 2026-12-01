import { VEREDICTOS } from "../../inversion/contenido";
import { evaluar, type Entrada, type Evaluacion, type Resultado } from "../../inversion/simulador";
import type { Snapshot } from "../../inversion/tipos";
import { correrMesa, hallazgo, pct } from "../motor";
import type { Hallazgo, InformeAnalista, Mesa, MiradaRiesgo, Veredicto } from "../tipos";

/** Datos de tratados que la persona ya eligió (si eligió un país). Los arma la página; la mesa no lee archivos. */
export type ContextoTratados = { pais: string; convenioDoble: boolean; capituloInversion: boolean | null; acuerdos: string[] } | null;

export type OpcionesInversion = { diasDatos: number; tratados?: ContextoTratados };

const DIAS_AVISO = 10;
const UMBRAL = { prudente: 0.6, equilibrada: 0.35, audaz: 0.12 } as const;

function mirar(ev: Evaluacion): Resultado | null {
  return ev.mejor ?? ev.masCercano;
}

function analistaMeta(ev: Evaluacion): InformeAnalista {
  const r = mirar(ev);
  const hs: Hallazgo[] = [];
  const limites: string[] = [];
  if (!r) {
    limites.push("Ningún estilo tiene historia suficiente para este plazo.");
    return { agente: "Analista de la meta", rol: "Mide cuánto exige tu meta frente a la historia", resumen: "Sin historia suficiente para este plazo.", hallazgos: hs, limites };
  }
  const anual = ev.anualNecesario;
  const cagr = r.estilo.cagr;
  hs.push(
    hallazgo({
      id: "meta-anual",
      tema: "retorno",
      lado: cagr >= anual ? "favor" : "contra",
      peso: cagr >= anual ? 2 : 3,
      texto:
        cagr >= anual
          ? `Tu meta pide cerca de ${pct(anual)} al año y «${r.estilo.nombre}» rindió en promedio ${pct(cagr)} anual en su historia.`
          : `Tu meta pide cerca de ${pct(anual)} al año, pero «${r.estilo.nombre}» rindió en promedio ${pct(cagr)} anual en su historia.`,
      evidencia: [
        { clave: "anual_necesario", valor: Math.round(anual * 1000) / 10 },
        { clave: "cagr_estilo", valor: Math.round(cagr * 1000) / 10 },
      ],
    }),
  );
  const p = r.prud.valor;
  const mod = r.prud.cota === "exacta" ? "" : r.prud.cota === "mayor" ? "más de " : "menos de ";
  hs.push(
    hallazgo({
      id: "meta-prudente",
      tema: "probabilidad",
      lado: p >= UMBRAL.equilibrada ? "favor" : "contra",
      peso: p >= UMBRAL.prudente ? 3 : p >= UMBRAL.equilibrada ? 1 : p >= UMBRAL.audaz ? 2 : 3,
      texto: `En el escenario prudente, «${r.estilo.nombre}» llegó a tu meta en ${mod}${pct(p)} de los casos${p >= UMBRAL.equilibrada && p < UMBRAL.prudente ? ", cerca del azar" : ""}.`,
      evidencia: [{ clave: "prob_prudente", valor: Math.round(p * 1000) / 10 }],
    }),
  );
  const h = r.hist.valor;
  if (h - p > 0.25) {
    hs.push(
      hallazgo({
        id: "meta-brecha",
        tema: "probabilidad",
        lado: "contra",
        peso: 2,
        texto: `La historia tal cual es mucho más generosa (${pct(h)}) que el escenario prudente (${pct(p)}): parte del resultado depende de que el pasado se repita.`,
        evidencia: [
          { clave: "prob_historia", valor: Math.round(h * 1000) / 10 },
          { clave: "prob_prudente", valor: Math.round(p * 1000) / 10 },
        ],
      }),
    );
  }
  return { agente: "Analista de la meta", rol: "Mide cuánto exige tu meta frente a la historia", resumen: `Meta de ${pct(ev.entrada.metaPct / 100)} en ${ev.entrada.meses} meses, mirada con «${r.estilo.nombre}».`, hallazgos: hs, limites };
}

function analistaRiesgo(ev: Evaluacion): InformeAnalista {
  const r = mirar(ev);
  const hs: Hallazgo[] = [];
  if (!r) return { agente: "Analista de riesgo", rol: "Mide cuánto podrías perder", resumen: "Sin datos.", hallazgos: hs, limites: ["No hay un estilo con historia para medir el riesgo."] };
  const limPerd = ev.entrada.perdidaMaxPct / 100;
  const limCaida = ev.entrada.caidaMaxPct / 100;
  const mal = -r.malCaso; // pérdida positiva
  const estado = (valor: number, limite: number) => (valor <= limite * 0.8 ? "holgado" : valor <= limite ? "justo" : "excede");
  const ePerd = estado(Math.max(mal, 0), limPerd);
  hs.push(
    hallazgo({
      id: "riesgo-mal-caso",
      tema: "perdida",
      lado: ePerd === "excede" ? "contra" : "favor",
      peso: ePerd === "excede" ? 3 : ePerd === "justo" ? 1 : 2,
      texto:
        ePerd === "excede"
          ? `En el 5 % peor de los casos podrías perder cerca de ${pct(Math.max(mal, 0))}, más de lo que aceptas (${pct(limPerd)}).`
          : `En el 5 % peor de los casos la pérdida fue de cerca de ${pct(Math.max(mal, 0))}, ${ePerd === "justo" ? "justo dentro" : "dentro"} de lo que aceptas (${pct(limPerd)}).`,
      evidencia: [
        { clave: "mal_caso_pct", valor: Math.round(Math.max(mal, 0) * 1000) / 10 },
        { clave: "limite_perdida_pct", valor: ev.entrada.perdidaMaxPct },
      ],
    }),
  );
  const eCaida = estado(r.estilo.caida_max, limCaida);
  hs.push(
    hallazgo({
      id: "riesgo-caida",
      tema: "caida",
      lado: eCaida === "excede" ? "contra" : "favor",
      peso: eCaida === "excede" ? 3 : eCaida === "justo" ? 1 : 2,
      texto:
        eCaida === "excede"
          ? `Su peor caída histórica fue de ${pct(r.estilo.caida_max)}, más profunda que la que aguantarías (${pct(limCaida)}).`
          : `Su peor caída histórica fue de ${pct(r.estilo.caida_max)}, ${eCaida === "justo" ? "justo dentro" : "dentro"} de lo que aguantarías (${pct(limCaida)}).`,
      evidencia: [
        { clave: "caida_max_pct", valor: Math.round(r.estilo.caida_max * 1000) / 10 },
        { clave: "limite_caida_pct", valor: ev.entrada.caidaMaxPct },
      ],
    }),
  );
  return { agente: "Analista de riesgo", rol: "Mide cuánto podrías perder", resumen: `Volatilidad histórica de ${pct(r.estilo.vol)} anual.`, hallazgos: hs, limites: [] };
}

function analistaDatos(ev: Evaluacion, snap: Snapshot, dias: number): InformeAnalista {
  const hs: Hallazgo[] = [];
  const limites: string[] = [];
  if (snap.demo) {
    hs.push(hallazgo({ id: "datos-demo", tema: "datos", lado: "contra", peso: 3, texto: "Los datos son de demostración: no reflejan el mercado real, así que esta lectura no sirve como base.", evidencia: [{ clave: "demo", valor: "sí" }] }));
  }
  if (dias > DIAS_AVISO) {
    hs.push(hallazgo({ id: "datos-viejos", tema: "datos", lado: "contra", peso: dias > 30 ? 2 : 1, texto: `Los datos tienen ${dias} días de antigüedad.`, evidencia: [{ clave: "dias_antiguedad", valor: dias }] }));
  }
  const r = mirar(ev);
  if (r && r.estilo.anios < 10) {
    hs.push(hallazgo({ id: "datos-poca-historia", tema: "datos", lado: "contra", peso: 2, texto: `«${r.estilo.nombre}» tiene solo ${r.estilo.anios.toLocaleString("es-CL", { maximumFractionDigits: 1 })} años de historia: pocos ciclos para sacar conclusiones.`, evidencia: [{ clave: "anios_historia", valor: Math.round(r.estilo.anios * 10) / 10 }] }));
  } else if (r) {
    hs.push(hallazgo({ id: "datos-historia", tema: "datos", lado: "favor", peso: 1, texto: `«${r.estilo.nombre}» tiene ${r.estilo.anios.toLocaleString("es-CL", { maximumFractionDigits: 0 })} años de historia, que incluyen más de un ciclo.`, evidencia: [{ clave: "anios_historia", valor: Math.round(r.estilo.anios) }] }));
  }
  if (ev.excluidos.length) limites.push(`${ev.excluidos.length} estilo(s) con sesgo de selección quedaron fuera a propósito.`);
  if (ev.sinDatos.length) limites.push(`${ev.sinDatos.length} estilo(s) no tienen historia para este plazo.`);
  return { agente: "Analista de datos", rol: "Revisa qué tan confiable es la base", resumen: snap.demo ? "Datos de demostración." : `Datos hasta hace ${dias} días, fuente: ${snap.fuente}.`, hallazgos: hs, limites };
}

function analistaContexto(t: ContextoTratados | undefined): InformeAnalista {
  const hs: Hallazgo[] = [];
  const limites = ["El cálculo no incluye impuestos, costo de cambiar pesos a dólares ni retenciones."];
  if (!t) {
    limites.push("No elegiste un país: no se miraron los tratados de Chile.");
    return { agente: "Analista de tratados e impuestos", rol: "Mira qué dicen los tratados de Chile", resumen: "Sin país elegido.", hallazgos: hs, limites };
  }
  hs.push(
    hallazgo({
      id: "ctx-doble",
      tema: "impuestos",
      lado: "neutral",
      peso: 1,
      texto: t.convenioDoble ? `Chile tiene un convenio vigente para evitar la doble tributación con ${t.pais}.` : `El SII no lista un convenio vigente con ${t.pais}: cada país aplicaría su propia ley tributaria.`,
      evidencia: [{ clave: "convenio_doble_tributacion", valor: t.convenioDoble ? "sí" : "no" }],
    }),
  );
  if (t.acuerdos.length) {
    hs.push(
      hallazgo({
        id: "ctx-acuerdos",
        tema: "tratados",
        lado: "neutral",
        peso: 1,
        texto: `Acuerdos de Chile que incluyen a ${t.pais}: ${t.acuerdos.join(", ")}${t.capituloInversion ? "; al menos uno tiene capítulo de inversión" : ""}.`,
        evidencia: [{ clave: "acuerdos", valor: t.acuerdos.length }],
      }),
    );
  }
  return { agente: "Analista de tratados e impuestos", rol: "Mira qué dicen los tratados de Chile", resumen: `Mirada con ${t.pais}.`, hallazgos: hs, limites };
}

function mirada(agente: string, lente: string, umbral: number, ev: Evaluacion): MiradaRiesgo {
  const r = ev.mejor;
  const txt = `Exige que el mejor estilo que respete tus límites llegue a la meta en al menos ${pct(umbral)} del escenario prudente`;
  if (!r) {
    const c = ev.masCercano;
    return { agente, lente, umbral: txt, veredicto: "no_pasa", razon: c ? `Ningún estilo respeta tus límites; el más cercano («${c.estilo.nombre}») ${c.motivos.join(" y ")}.` : "No hay estilos con historia para este plazo." };
  }
  const p = r.prud.valor;
  const veredicto: Veredicto = p >= umbral ? "pasa" : p >= umbral - 0.15 ? "con_ajustes" : "no_pasa";
  return {
    agente,
    lente,
    umbral: txt,
    veredicto,
    razon: `«${r.estilo.nombre}» llegó en ${pct(p)} del escenario prudente (${veredicto === "pasa" ? "supera" : "queda bajo"} el umbral de ${pct(umbral)}).`,
  };
}

/** Efecto de cambiar la meta, el plazo o los límites. Se calcula con el mismo motor del simulador. */
export function sensibilidad(snap: Snapshot, ev: Evaluacion): string[] {
  const out: string[] = [];
  const e = ev.entrada;
  const objetivo = UMBRAL.prudente;
  if ((ev.mejor?.prud.valor ?? 0) < objetivo) {
    // Solo se informa una meta alternativa que siga siendo razonable (al menos la cuarta parte de la tuya).
    const piso = Math.max(2, Math.ceil(e.metaPct / 4));
    let hallada = false;
    for (let m = Math.floor(e.metaPct) - 1; m >= piso; m--) {
      const x = evaluar(snap, { ...e, metaPct: m });
      if (x.mejor && x.mejor.prud.valor >= objetivo) {
        out.push(`Con una meta de ${m} % en vez de ${e.metaPct} %, «${x.mejor.estilo.nombre}» llegó en ${pct(x.mejor.prud.valor)} del escenario prudente.`);
        hallada = true;
        break;
      }
    }
    if (!hallada) out.push(`Ni siquiera una meta cuatro veces menor (${piso} %) fue alcanzada con esa frecuencia respetando tus límites.`);
    for (let meses = e.meses + 3; meses <= 60; meses += 3) {
      const x = evaluar(snap, { ...e, meses });
      if (x.mejor && x.mejor.prud.valor >= objetivo) {
        out.push(`Con ${meses} meses en vez de ${e.meses}, «${x.mejor.estilo.nombre}» llegó en ${pct(x.mejor.prud.valor)} del escenario prudente.`);
        break;
      }
    }
  }
  if (!ev.mejor && ev.masCercano) {
    const c = ev.masCercano;
    const perd = Math.ceil(Math.max(-c.malCaso, 0) * 100);
    const caida = Math.ceil(c.estilo.caida_max * 100);
    out.push(`«${c.estilo.nombre}» (el más cercano) solo respetaría tus límites si aceptaras perder hasta ${perd} % en un mal escenario y una caída de ${caida} %.`);
  }
  return out;
}

export function mesaInversion(ev: Evaluacion, snap: Snapshot, op: OpcionesInversion): Mesa {
  const informes = [analistaMeta(ev), analistaRiesgo(ev), analistaDatos(ev, snap, op.diasDatos), analistaContexto(op.tratados)];
  const e: Entrada = ev.entrada;
  const mesa = correrMesa({
    contexto: `Meta de ${pct(e.metaPct / 100)} en ${e.meses} meses, pérdida aceptada ${pct(e.perdidaMaxPct / 100)} y caída aceptada ${pct(e.caidaMaxPct / 100)}.`,
    informes,
    miradas: () => [
      mirada("Mirada prudente", "Exige que la meta se alcance en la mayoría de los casos", UMBRAL.prudente, ev),
      mirada("Mirada equilibrada", "Acepta que la meta se alcance cerca de la mitad de las veces", UMBRAL.equilibrada, ev),
      mirada("Mirada audaz", "Acepta que la meta sea difícil, pero no que rompa tus límites", UMBRAL.audaz, ev),
    ],
    sintetizar: ({ riesgo }) => {
      const pasan = riesgo.filter((m) => m.veredicto === "pasa").length;
      const v = VEREDICTOS[ev.veredicto];
      return {
        titulo: `Lectura de la mesa: ${v.titulo}`,
        lectura: `${v.texto} ${pasan} de 3 miradas de riesgo dejan pasar esta meta. Es una lectura de la historia, no un pronóstico ni una recomendación.`,
        siguientes: [
          "Prueba otra meta o plazo y mira cómo cambia la lectura.",
          snap.demo ? "Espera a que los datos sean reales antes de sacar conclusiones." : "Contrasta esta lectura con un asesor o corredor autorizado antes de usar dinero real.",
          "Revisa impuestos y costos de cambio de moneda: no están en este cálculo.",
        ],
        cambiaria: sensibilidad(snap, ev),
        enlaces: [
          { texto: "Si inviertes o vendes en otro país, mira los tratados de Chile", href: "/inversion/tratados?op=invertir_afuera" },
          { texto: "Lado legal de invertir con otro país", href: "/casos/comercio-exterior?op=invertir_afuera" },
        ],
      };
    },
    aviso: "Lectura educativa generada por reglas, sin inteligencia artificial de pago. No es asesoría ni recomendación de inversión.",
  });
  // Con datos de demostración la lectura nunca puede ser clara: el resultado no refleja el mercado.
  if (snap.demo) {
    mesa.sintesis.claridad = "baja";
    mesa.sintesis.claridadMotivo = "Los datos son de demostración: esta lectura solo muestra cómo funciona la mesa.";
  }
  return mesa;
}
