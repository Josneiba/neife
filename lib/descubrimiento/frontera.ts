import { z } from "zod";
import fuentesCrudo from "../../data/descubrimiento/fuentes.json";
import { consultaDeTemas, entreComillas, SEMILLAS } from "./catalogo";
import { DOMINIOS_INFORMES, DOMINIOS_OFICIALES, PATRONES, SECTORES } from "./lexico";
import type { Consulta, EstadoConsulta, Hallazgo } from "./tipos";

/**
 * La «frontera» es el conjunto de búsquedas que el motor puede hacer. Es grande (más de mil) y se recorre por
 * rotación: primero lo que nunca se buscó, después lo más antiguo y lo que más hallazgos dio. Además crece sola:
 * cada hallazgo con una sola fuente genera una búsqueda de refuerzo para confirmarlo.
 */
const esquemaFuentes = z.object({
  fuentes: z.array(z.object({
    id: z.string().regex(/^[a-z0-9-]{2,30}$/),
    nombre: z.string().min(2).max(60),
    url: z.string().url().startsWith("https://"),
    formato: z.enum(["html", "rss"]),
    tipo: z.enum(["oficial", "informe", "noticia"]),
    activa: z.boolean(),
  })),
});
export type FuenteDirecta = z.infer<typeof esquemaFuentes>["fuentes"][number];

export function fuentesDirectas(): FuenteDirecta[] {
  return esquemaFuentes.parse(fuentesCrudo).fuentes.filter((f) => f.activa);
}

const trozos = <T>(xs: readonly T[], n: number): T[][] => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

const PATRONES_BUSQUEDA = PATRONES.filter((p) => p.id !== "informe");
const PALABRAS_INFORME = ["informe", "estudio", "encuesta", '"análisis de mercado"', "proyecta", "brecha", "catastro"];
const PALABRAS_SITIO_INFORME = ["brecha", "déficit", "demanda", "oportunidad", "crece", "escasez", "proyección", "desafío"];
const PALABRAS_SITIO_OFICIAL = ["convocatoria", "fondo", "subsidio", "nueva", "norma", "obligatorio", "programa", "plazo"];

export type Refuerzo = Pick<Hallazgo, "clave" | "sector" | "patron"> & { ancla: string };

/** Frontera completa. `refuerzos` son hallazgos débiles a los que conviene buscarles una segunda fuente. */
export function construirFrontera(refuerzos: readonly Refuerzo[] = []): Consulta[] {
  const out: Consulta[] = [];
  for (const s of SEMILLAS) {
    out.push({ clave: `cat:${s.id}`, clase: "catalogo", q: consultaDeTemas(s.tema), tipo: "noticia", semilla: s.id, peso: 6, exigeChile: false });
  }
  for (const sector of SECTORES) {
    trozos(sector.anclas, 5).forEach((anclas, i) => {
      const lista = anclas.map(entreComillas).join(" OR ");
      for (const p of PATRONES_BUSQUEDA) {
        out.push({ clave: `pat:${sector.id}:${i}:${p.id}`, clase: "patron", q: `(${lista}) (${p.busqueda.map(entreComillas).join(" OR ")}) Chile when:30d`, tipo: "noticia", sector: sector.id, peso: 2 + p.peso / 3, exigeChile: false });
      }
      out.push({ clave: `inf:${sector.id}:${i}`, clase: "informe", q: `(${lista}) (${PALABRAS_INFORME.join(" OR ")}) Chile when:120d`, tipo: "informe", sector: sector.id, peso: 5, exigeChile: false });
    });
  }
  for (const d of DOMINIOS_INFORMES) {
    out.push({ clave: `sit:${d}`, clase: "informe", q: `site:${d} (${PALABRAS_SITIO_INFORME.join(" OR ")}) Chile when:180d`, tipo: "informe", peso: 5, exigeChile: true });
  }
  for (const d of DOMINIOS_OFICIALES) {
    out.push({ clave: `ofi:${d}`, clase: "oficial", q: `site:${d} (${PALABRAS_SITIO_OFICIAL.join(" OR ")}) when:60d`, tipo: "oficial", peso: 5, exigeChile: false });
  }
  for (const f of fuentesDirectas()) {
    out.push({ clave: `dir:${f.id}`, clase: "directa", q: f.url, tipo: f.tipo === "noticia" ? "noticia" : f.tipo, peso: 7, exigeChile: false });
  }
  for (const r of refuerzos) {
    const p = PATRONES.find((x) => x.id === r.patron);
    out.push({ clave: `ref:${r.clave}`, clase: "refuerzo", q: `(${entreComillas(r.ancla)}) (${(p?.busqueda ?? ["demanda", "falta", "alza"]).map(entreComillas).join(" OR ")}) Chile when:60d`, tipo: "noticia", sector: r.sector, peso: 9, exigeChile: false });
  }
  return out;
}

const DIA = 86_400_000;

export function prioridad(c: Consulta, e: EstadoConsulta | undefined, ahora: number, azar: () => number): number {
  if (!e) return c.peso + 20 + azar() * 4;
  const edad = (ahora - e.ultima) / DIA;
  const rinde = e.corridas ? Math.min(10, (e.hallazgos / e.corridas) * 2) : 0;
  return c.peso + Math.min(15, edad * 2) + rinde - e.fallos * 5 + azar() * 3;
}

/** Elige las próximas `n` consultas: las de mayor prioridad, sin que una sola clase acapare toda la corrida. */
export function seleccionar(frontera: readonly Consulta[], estado: ReadonlyMap<string, EstadoConsulta>, n: number, ahora: number, azar: () => number = Math.random): Consulta[] {
  const disponibles = frontera.filter((c) => {
    const e = estado.get(c.clave);
    if (!e) return true;
    if (e.reservadaHasta > ahora) return false;
    if (e.fallos >= 3 && ahora - e.ultima < DIA) return false; // fuente que falla: se pausa un día
    return ahora - e.ultima > 30 * 60_000; // nada se repite antes de media hora
  });
  const puntuadas = disponibles.map((c) => ({ c, p: prioridad(c, estado.get(c.clave), ahora, azar) })).sort((a, b) => b.p - a.p);
  const general = Math.max(2, Math.ceil(n * 0.45));
  const topes: Record<string, number> = { directa: 2, oficial: 2, refuerzo: 3, informe: Math.max(2, Math.ceil(n * 0.25)) };
  const porClase = new Map<string, number>();
  const elegidas: Consulta[] = [];
  for (const { c } of puntuadas) {
    if (elegidas.length >= n) break;
    if ((porClase.get(c.clase) ?? 0) >= (topes[c.clase] ?? general)) continue;
    porClase.set(c.clase, (porClase.get(c.clase) ?? 0) + 1);
    elegidas.push(c);
  }
  for (const { c } of puntuadas) {
    if (elegidas.length >= n) break;
    if (!elegidas.includes(c)) elegidas.push(c);
  }
  return elegidas;
}
