import { normalizar } from "../motor/idea";
import { titularCoincide } from "../oportunidades/senales";
import type { Plantilla } from "../oportunidades/plantillas";
import type { Almacen } from "./almacen";
import { PLANTILLAS_AMPLIADAS, SEMILLAS } from "./catalogo";
import { esDeChile, extraerCandidatas, limpiarTexto, patronesDe, planoAlineado, tipoDeEvidencia, type Candidata } from "./extraccion";
import type { ItemFeed } from "./feed";
import { construirFrontera, fuentesDirectas, seleccionar, type Refuerzo } from "./frontera";
import { agrupar, hallazgoDeGrupo, hallazgoDeSemilla, repuntuar, VENTANA_NOTICIA_DIAS } from "./hallazgos";
import { RUIDO, SECTORES } from "./lexico";
import { consultarNoticias, consultarPagina, type Respuesta } from "./red";
import type { Consulta, Evidencia, Hallazgo, ResultadoCorrida } from "./tipos";

/**
 * Una «corrida» del motor: elige las próximas búsquedas de la frontera, las ejecuta, convierte los titulares en
 * oportunidades (emergentes y del catálogo), las agrupa, las puntúa y las guarda. Cada corrida deja la frontera
 * un poco más cubierta, así que dos corridas seguidas casi nunca repiten trabajo.
 */
export type Buscador = (c: Consulta) => Promise<Respuesta>;

export const buscadorReal: Buscador = async (c) => {
  if (c.clase === "directa") {
    const f = fuentesDirectas().find((x) => `dir:${x.id}` === c.clave);
    return f ? consultarPagina(f.url, f.formato, f.nombre) : { ok: false, items: [] };
  }
  return consultarNoticias(c.q);
};

export type OpcionesCorrida = {
  almacen: Almacen;
  origen: ResultadoCorrida["origen"];
  maxConsultas?: number;
  maxMs?: number;
  concurrencia?: number;
  ahora?: () => number;
  buscar?: Buscador;
  azar?: () => number;
  /** Segundos que debe esperar una corrida de usuario después de la anterior. */
  enfriamientoMs?: number;
};

const sectorDeCategoria = (categoria: string): string => SECTORES.find((s) => s.categoria === categoria)?.id ?? "general";
const hostDe = (u: string): string | undefined => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return undefined; } };

function aEvidencia(i: ItemFeed, c: Consulta): Evidencia | null {
  const titulo = limpiarTexto(i.titulo, 220);
  if (titulo.length < 25 || !/^https:\/\//.test(i.url)) return null;
  return { url: i.url.slice(0, 800), titulo, fuente: limpiarTexto(i.fuente || "Fuente", 60), fecha: i.fecha, tipo: tipoDeEvidencia(titulo, i.fuente, c.tipo, i.host) };
}

/** Evidencia de un titular para una idea del catálogo, o null si no calza, es ruido, no es de Chile o es muy vieja. */
export function evidenciaParaSemilla(p: Plantilla, i: ItemFeed, c: Consulta, ahora: number): Evidencia | null {
  const plano = planoAlineado(i.titulo);
  if (RUIDO.test(plano) || !titularCoincide(p, i.titulo)) return null;
  if (!esDeChile(i.titulo, i.fuente, i.host)) return null;
  if (i.fecha === null) return null;
  const edad = (ahora - i.fecha) / 86_400_000;
  if (edad > (c.tipo === "noticia" ? VENTANA_NOTICIA_DIAS : 120)) return null;
  return aEvidencia(i, c);
}

export function hallazgosIniciales(ahora: number): Hallazgo[] {
  return SEMILLAS.map((s) => hallazgoDeSemilla(s, sectorDeCategoria(s.categoria), s.arq, [], ahora, null));
}

export async function ejecutarCorrida(o: OpcionesCorrida): Promise<ResultadoCorrida> {
  const reloj = o.ahora ?? Date.now;
  const inicio = reloj();
  const maxMs = o.maxMs ?? 40_000;
  const buscar = o.buscar ?? buscadorReal;
  const azar = o.azar ?? Math.random;
  const base: ResultadoCorrida = { id: null, origen: o.origen, inicio, fin: inicio, consultas: 0, consultasFallidas: 0, evidenciasLeidas: 0, nuevos: 0, actualizados: 0, slugsNuevos: [], omitida: false, fuentesCaidas: [] };

  if (o.origen === "usuario") {
    const fin = await o.almacen.ultimaCorridaFin();
    if (fin !== null && inicio - fin < (o.enfriamientoMs ?? 20_000)) return { ...base, omitida: true, motivo: "Acaba de buscarse. Espera unos segundos." };
  }
  const id = await o.almacen.iniciarCorrida(o.origen, inicio, 120_000);
  if (id === null) return { ...base, omitida: true, motivo: "Ya hay una búsqueda en curso." };

  const liberar: { clave: string; clase: string }[] = [];
  try {
    await o.almacen.sembrar(hallazgosIniciales(inicio));

    const refuerzos: Refuerzo[] = (await o.almacen.candidatosRefuerzo(8)).map((h) => ({ clave: h.clave, sector: h.sector, patron: h.patron, ancla: h.clave.split("|")[1] ?? h.tema }));
    const frontera = construirFrontera(refuerzos);
    const estado = await o.almacen.estadoFrontera();
    const elegidas = seleccionar(frontera, estado, (o.maxConsultas ?? 12) + 4, inicio, azar);
    const reservadas = new Set(await o.almacen.reclamar(elegidas.map((c) => ({ clave: c.clave, clase: c.clase })), inicio + maxMs + 30_000, inicio));
    const consultas = elegidas.filter((c) => reservadas.has(c.clave)).slice(0, o.maxConsultas ?? 12);
    for (const c of elegidas) if (reservadas.has(c.clave) && !consultas.includes(c)) liberar.push({ clave: c.clave, clase: c.clase });

    const candidatas: Candidata[] = [];
    const porSemilla = new Map<string, Evidencia[]>();
    const rendimiento = new Map<string, number>();
    let siguiente = 0;
    const caidas = new Set<string>();

    const trabajar = async () => {
      while (true) {
        const k = siguiente++;
        const c = consultas[k];
        if (!c) break;
        if (reloj() - inicio > maxMs) {
          liberar.push({ clave: c.clave, clase: c.clase });
          continue;
        }
        if (k > 0) await new Promise((r) => setTimeout(r, 120));
        const r = await buscar(c).catch((): Respuesta => ({ ok: false, items: [] }));
        if (r.limitada) {
          base.consultas++;
          base.consultasFallidas++;
          caidas.add(c.clase === "directa" ? c.clave : "Buscadores de noticias (límite temporal)");
          await o.almacen.registrarConsulta(c.clave, c.clase, { ok: false, hallazgos: 0 }, reloj());
          continue;
        }
        base.consultas++;
        if (!r.ok) {
          base.consultasFallidas++;
          if (c.clase === "directa") caidas.add(c.clave);
          await o.almacen.registrarConsulta(c.clave, c.clase, { ok: false, hallazgos: 0 }, reloj());
          continue;
        }
        base.evidenciasLeidas += r.items.length;
        let rinde = 0;
        for (const i of r.items) {
          const host = i.host ?? hostDe(i.url);
          const cs = extraerCandidatas({ titulo: i.titulo, fuente: i.fuente, url: i.url, fecha: i.fecha, tipo: c.tipo, implicitoChile: c.clase === "oficial" || c.clase === "directa", sector: c.sector, host });
          candidatas.push(...cs);
          rinde += cs.length;
          for (const p of PLANTILLAS_AMPLIADAS) {
            const ev = evidenciaParaSemilla(p, { ...i, host }, c, inicio);
            if (ev) {
              porSemilla.set(p.id, [...(porSemilla.get(p.id) ?? []), ev]);
              rinde++;
            }
          }
        }
        rendimiento.set(c.clave, rinde);
        await o.almacen.registrarConsulta(c.clave, c.clase, { ok: true, hallazgos: rinde }, reloj());
      }
    };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(o.concurrencia ?? 4, consultas.length)) }, trabajar));
    base.fuentesCaidas = [...caidas];

    // Emergentes
    const grupos = agrupar(candidatas);
    const previos = await o.almacen.obtenerPorClaves(grupos.map((g) => g.clave));
    const fin1 = reloj();
    const aGuardar: Hallazgo[] = grupos.map((g) => hallazgoDeGrupo(g, fin1, previos.get(g.clave)));
    // Catálogo
    if (porSemilla.size) {
      const prev = await o.almacen.obtenerPorClaves([...porSemilla.keys()].map((id) => `catalogo|${id}`));
      for (const [id, evs] of porSemilla) {
        const s = SEMILLAS.find((x) => x.id === id)!;
        const patron = evs.flatMap((e) => patronesDe(planoAlineado(e.titulo))).sort((a, b) => b.peso - a.peso)[0]?.id ?? null;
        aGuardar.push(hallazgoDeSemilla(s, sectorDeCategoria(s.categoria), s.arq, evs, fin1, patron, prev.get(`catalogo|${id}`)));
      }
    }
    if (aGuardar.length) {
      const r = await o.almacen.guardar(aGuardar);
      base.nuevos = r.nuevos.length;
      base.actualizados = r.actualizados;
      base.slugsNuevos = r.nuevos;
    }
    // Mantenimiento: recalcular puntajes que envejecieron
    const viejos = await o.almacen.paraRepuntuar(100);
    if (viejos.length) await o.almacen.guardar(viejos.map((h) => repuntuar(h, fin1)));
    if (o.origen === "cron") await o.almacen.archivar(fin1 - 120 * 86_400_000);
  } finally {
    for (const l of liberar) await o.almacen.registrarConsulta(l.clave, l.clase, { ok: true, hallazgos: 0, omitir: true }, reloj()).catch(() => undefined);
    base.fin = reloj();
    base.id = id;
    await o.almacen.terminarCorrida(id, base).catch(() => undefined);
  }
  return base;
}

export { normalizar };
