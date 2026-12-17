import type { PreguntaBandera, ReglaTexto } from "./tipos";
import { fragmento, normalizar } from "./texto";

export type Nivel = "alta" | "media" | "baja" | "info";
export type Hallazgo = {
  id: string;
  tema: string;
  explicacion: string;
  estado: "ok" | "revisar" | "falta";
  mensajes: { nivel: Nivel; texto: string }[];
  fragmento?: string;
  citas: string[];
};
export type ResumenRevision = { revisar: number; ok: number; falta: number; alta: number; hallazgos: Hallazgo[] };

const compilar = (fuente: string) => new RegExp(fuente, "i");

/**
 * Revisa un texto con reglas declarativas. No interpreta: marca lo que encuentra, cita el artículo y avisa
 * lo que no pudo evaluar. Corre en el navegador: el texto no sale del teléfono.
 */
export function revisarTexto(textoOriginal: string, reglas: ReglaTexto[]): ResumenRevision {
  const norm = normalizar(textoOriginal);
  const hallazgos: Hallazgo[] = reglas.map((r) => {
    let desde = -1;
    let hasta = -1;
    for (const p of r.patrones) {
      const m = compilar(p).exec(norm);
      if (m && (desde === -1 || m.index < desde)) {
        desde = m.index;
        hasta = m.index + m[0].length;
      }
    }
    const base = { id: r.id, tema: r.tema, explicacion: r.explicacion, citas: r.citas ?? [] };
    if (desde === -1) {
      return { ...base, estado: "falta" as const, mensajes: r.ausente ? [r.ausente] : [] };
    }
    const margen = 220;
    const a = Math.max(0, desde - margen);
    const b = Math.min(norm.length, hasta + margen);
    const zona = norm.slice(a, b);
    const mensajes = (r.presente ?? [])
      .filter((c) => compilar(c.si).test(zona) && !(c.no_si && compilar(c.no_si).test(zona)))
      .map((c) => ({ nivel: c.nivel, texto: c.texto }));
    const preocupa = mensajes.some((m) => m.nivel === "alta" || m.nivel === "media");
    return { ...base, estado: preocupa ? ("revisar" as const) : ("ok" as const), mensajes, fragmento: fragmento(textoOriginal, desde, hasta) };
  });
  return {
    hallazgos,
    revisar: hallazgos.filter((h) => h.estado === "revisar").length,
    ok: hallazgos.filter((h) => h.estado === "ok").length,
    falta: hallazgos.filter((h) => h.estado === "falta" && h.mensajes.some((m) => m.nivel === "alta" || m.nivel === "media")).length,
    alta: hallazgos.filter((h) => h.mensajes.some((m) => m.nivel === "alta")).length,
  };
}

/** Texto sin estructura suficiente para revisar (muy corto, o casi sin palabras). */
export function textoRevisable(texto: string): { ok: boolean; motivo?: string } {
  const t = texto.trim();
  if (t.length < 400) return { ok: false, motivo: "El texto es muy corto para ser un contrato. Pega el documento completo." };
  const palabras = t.split(/\s+/).length;
  if (palabras < 80) return { ok: false, motivo: "Se leyeron muy pocas palabras. Si subiste un PDF escaneado, pega el texto a mano." };
  return { ok: true };
}

export type ResultadoBanderas = {
  activadas: PreguntaBandera[];
  respondidas: number;
  total: number;
  nivel: "sin-datos" | "bajo" | "medio" | "alto";
};

/** Preguntas sí/no: cada «sí» activa una bandera. */
export function evaluarBanderas(respuestas: Record<string, boolean | undefined>, preguntas: PreguntaBandera[]): ResultadoBanderas {
  const activadas = preguntas.filter((p) => respuestas[p.id] === true);
  const respondidas = preguntas.filter((p) => respuestas[p.id] !== undefined).length;
  const alta = activadas.filter((p) => p.nivel === "alta").length;
  const media = activadas.filter((p) => p.nivel === "media").length;
  const nivel: ResultadoBanderas["nivel"] = respondidas === 0 ? "sin-datos" : alta > 0 ? "alto" : media > 0 || activadas.length >= 3 ? "medio" : "bajo";
  return { activadas, respondidas, total: preguntas.length, nivel };
}
