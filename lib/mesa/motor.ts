import type { Balance, Hallazgo, InformeAnalista, Mesa, MiradaRiesgo, Sintesis, Turno } from "./tipos";

/** Frases que una herramienta educativa no debe decir. Un hallazgo que las contenga se descarta. */
const PROHIBIDO = /\b(te conviene|te recomendamos|recomendamos|deber[ií]as (invertir|comprar|vender|arrendar)|garantizad[oa]s?|sin riesgo|seguro que ganar)/i;

export const pct = (x: number, dec = 0) => `${(Math.round(x * 10 ** (dec + 2)) / 10 ** dec).toLocaleString("es-CL")} %`;

/** Validación de la mesa (como la validación semántica de los planes en trading-agent): cada hallazgo debe tener sustento. */
export function validarHallazgos(informes: InformeAnalista[]): { informes: InformeAnalista[]; auditoria: string[] } {
  const auditoria: string[] = [];
  const vistos = new Set<string>();
  const limpios = informes.map((inf) => ({
    ...inf,
    hallazgos: inf.hallazgos.filter((h) => {
      const motivo = !h.texto.trim()
        ? "sin texto"
        : vistos.has(h.id)
          ? "id repetido"
          : h.evidencia.length === 0
            ? "sin evidencia"
            : h.evidencia.some((e) => typeof e.valor === "number" && !Number.isFinite(e.valor))
              ? "evidencia no numérica"
              : PROHIBIDO.test(h.texto)
                ? "lenguaje de recomendación"
                : null;
      if (motivo) {
        auditoria.push(`${inf.agente}: se descartó «${h.id}» (${motivo}).`);
        return false;
      }
      vistos.add(h.id);
      return true;
    }),
  }));
  return { informes: limpios, auditoria };
}

export function balancear(hallazgos: Hallazgo[]): Balance {
  const favor = hallazgos.filter((h) => h.lado === "favor").reduce((t, h) => t + h.peso, 0);
  const contra = hallazgos.filter((h) => h.lado === "contra").reduce((t, h) => t + h.peso, 0);
  const total = favor + contra;
  const neto = total === 0 ? 0 : (favor - contra) / total;
  return { favor, contra, neto, inclinacion: neto > 0.2 ? "favor" : neto < -0.2 ? "contra" : "equilibrada" };
}

const porPeso = (a: Hallazgo, b: Hallazgo) => b.peso - a.peso || a.id.localeCompare(b.id);

/**
 * Debate entre el Defensor (lo que respalda) y el Contrapunto (lo que pesa en contra), en rondas.
 * En cada ronda el Contrapunto responde al tema del Defensor si tiene algo sobre ese tema; si no, usa su siguiente
 * argumento más pesado. Determinista: mismos hallazgos, mismo debate.
 */
export function debatir(hallazgos: Hallazgo[], rondas = 2): Turno[] {
  const favor = hallazgos.filter((h) => h.lado === "favor").sort(porPeso);
  const contra = hallazgos.filter((h) => h.lado === "contra").sort(porPeso);
  const turnos: Turno[] = [];
  const usados = new Set<string>();
  const tomar = (lista: Hallazgo[], tema?: string): Hallazgo | undefined => {
    const h = (tema ? lista.find((x) => x.tema === tema && !usados.has(x.id)) : undefined) ?? lista.find((x) => !usados.has(x.id));
    if (h) usados.add(h.id);
    return h;
  };
  let temaPrevio: string | undefined;
  for (let r = 1; r <= rondas; r++) {
    // El Defensor responde, si puede, al tema que planteó el Contrapunto en la ronda anterior.
    const f = tomar(favor, temaPrevio);
    turnos.push(
      f
        ? { agente: "Defensor", ronda: r, texto: `${r === 1 ? "Lo que más respalda" : "Frente a eso"}: ${f.texto}`, hallazgoIds: [f.id] }
        : { agente: "Defensor", ronda: r, texto: "No quedan argumentos a favor con evidencia.", hallazgoIds: [] },
    );
    const c = tomar(contra, f?.tema);
    temaPrevio = c?.tema;
    turnos.push(
      c
        ? { agente: "Contrapunto", ronda: r, texto: `${r === 1 ? "Lo que más pesa en contra" : "Aun así"}: ${c.texto}`, hallazgoIds: [c.id] }
        : { agente: "Contrapunto", ronda: r, texto: "No quedan argumentos en contra con evidencia.", hallazgoIds: [] },
    );
  }
  return turnos;
}

/** Qué tan clara es la lectura: depende de cuántos límites tuvieron los analistas y de si las miradas coinciden. */
export function claridadDe(informes: InformeAnalista[], riesgo: MiradaRiesgo[], balance: Balance, nHallazgos: number): { nivel: Sintesis["claridad"]; motivo: string } {
  const limites = informes.reduce((t, i) => t + i.limites.length, 0);
  const coinciden = riesgo.length > 0 && riesgo.every((m) => m.veredicto === riesgo[0].veredicto);
  if (nHallazgos < 3 || limites >= 3) return { nivel: "baja", motivo: nHallazgos < 3 ? "Hay muy pocos datos para sostener una lectura." : `Los analistas no pudieron mirar ${limites} cosas (ver sus límites).` };
  if (coinciden && limites <= 1 && Math.abs(balance.neto) >= 0.3) return { nivel: "alta", motivo: "Las tres miradas de riesgo coinciden y los argumentos pesan claramente hacia un lado." };
  return { nivel: "media", motivo: coinciden ? "Las miradas coinciden, pero los argumentos están parejos o hay límites." : "Las miradas de riesgo no coinciden entre sí." };
}

export type Receta = {
  contexto: string;
  informes: InformeAnalista[];
  rondas?: number;
  miradas: (b: Balance, hallazgos: Hallazgo[]) => MiradaRiesgo[];
  sintetizar: (x: { balance: Balance; riesgo: MiradaRiesgo[]; hallazgos: Hallazgo[] }) => Pick<Sintesis, "titulo" | "lectura" | "siguientes" | "cambiaria" | "enlaces">;
  aviso: string;
};

/** Corre la mesa completa: valida → debate → balance → riesgo → síntesis. Pura y sin red. */
export function correrMesa(r: Receta): Mesa {
  const { informes, auditoria } = validarHallazgos(r.informes);
  const hallazgos = informes.flatMap((i) => i.hallazgos);
  const debate = debatir(hallazgos, r.rondas ?? 2);
  const balance = balancear(hallazgos);
  const riesgo = r.miradas(balance, hallazgos);
  const base = r.sintetizar({ balance, riesgo, hallazgos });
  const c = claridadDe(informes, riesgo, balance, hallazgos.length);
  return { contexto: r.contexto, informes, debate, balance, riesgo, sintesis: { ...base, claridad: c.nivel, claridadMotivo: c.motivo, aviso: r.aviso }, auditoria };
}

/** Atajo para armar un hallazgo con id estable. */
export function hallazgo(h: Omit<Hallazgo, "evidencia"> & { evidencia?: Hallazgo["evidencia"] }): Hallazgo {
  return { evidencia: [], ...h };
}
