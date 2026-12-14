import type { EstadoConsulta, Estadisticas, FiltroLista, Hallazgo, PaginaHallazgos, ResultadoCorrida } from "./tipos";

/** Dónde se guarda lo descubierto. Hay una versión en memoria (pruebas, desarrollo) y una en PostgreSQL. */
export interface Almacen {
  iniciarCorrida(origen: ResultadoCorrida["origen"], ahora: number, ventanaMs: number): Promise<number | null>;
  terminarCorrida(id: number, r: ResultadoCorrida): Promise<void>;
  ultimaCorridaFin(): Promise<number | null>;
  /** Inserta las ideas del catálogo que aún no existen. Devuelve cuántas eran nuevas. */
  sembrar(hs: Hallazgo[]): Promise<number>;
  obtenerPorClaves(claves: string[]): Promise<Map<string, Hallazgo>>;
  /** Crea o actualiza. `nuevos` son los slugs creados. */
  guardar(hs: Hallazgo[]): Promise<{ nuevos: string[]; actualizados: number }>;
  estadoFrontera(): Promise<Map<string, EstadoConsulta>>;
  /** Reserva consultas para que dos corridas simultáneas no repitan trabajo. Devuelve las que logró reservar. */
  reclamar(claves: { clave: string; clase: string }[], hasta: number, ahora: number): Promise<string[]>;
  registrarConsulta(clave: string, clase: string, r: { ok: boolean; hallazgos: number; omitir?: boolean }, ahora: number): Promise<void>;
  candidatosRefuerzo(n: number): Promise<Hallazgo[]>;
  /** Hallazgos con el puntaje más desactualizado, para recalcularlos. */
  paraRepuntuar(n: number): Promise<Hallazgo[]>;
  listar(f: FiltroLista): Promise<PaginaHallazgos>;
  obtener(slug: string): Promise<Hallazgo | null>;
  estadisticas(ahora: number): Promise<Estadisticas>;
  archivar(sinEvidenciaDesde: number): Promise<number>;
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Orden y filtros compartidos por la versión en memoria (y base de las pruebas). */
export function filtrarYOrdenar(todos: readonly Hallazgo[], f: FiltroLista): PaginaHallazgos {
  const q = f.q ? norm(f.q).trim() : "";
  const excl = new Set(f.excluirSlugs ?? []);
  let l = todos.filter((h) => h.estado === "activo" && !excl.has(h.slug));
  if (f.categoria) l = l.filter((h) => h.categoria === f.categoria);
  if (f.tipo) l = l.filter((h) => h.tipos.includes(f.tipo!));
  if (!f.debiles) l = l.filter((h) => h.origen === "catalogo" || h.respaldada);
  if (!f.sinSenal) l = l.filter((h) => h.puntaje > 0);
  if (q) l = l.filter((h) => norm(`${h.titulo} ${h.tema} ${h.resumen} ${h.mecanismo}`).includes(q));
  const orden = f.orden ?? "respaldo";
  if (orden === "nuevas") l = l.filter((h) => h.puntaje > 0).sort((a, b) => b.primeraVez - a.primeraVez || b.puntaje - a.puntaje);
  else if (orden === "recientes") l = l.sort((a, b) => (b.ultimaEvidencia ?? 0) - (a.ultimaEvidencia ?? 0) || b.puntaje - a.puntaje);
  else l = l.sort((a, b) => b.puntaje - a.puntaje || (b.ultimaEvidencia ?? 0) - (a.ultimaEvidencia ?? 0) || a.slug.localeCompare(b.slug));
  return { items: l.slice(f.desde, f.desde + f.limite), total: l.length };
}

export class AlmacenMemoria implements Almacen {
  hallazgos = new Map<string, Hallazgo>();
  frontera = new Map<string, EstadoConsulta>();
  puntuado = new Map<string, number>();
  corridas: { id: number; origen: string; inicio: number; fin: number | null }[] = [];

  async iniciarCorrida(origen: ResultadoCorrida["origen"], ahora: number, ventanaMs: number) {
    if (this.corridas.some((c) => c.fin === null && c.inicio > ahora - ventanaMs)) return null;
    const id = this.corridas.length + 1;
    this.corridas.push({ id, origen, inicio: ahora, fin: null });
    return id;
  }
  async terminarCorrida(id: number, r: ResultadoCorrida) {
    const c = this.corridas.find((x) => x.id === id);
    if (c) c.fin = r.fin;
  }
  async ultimaCorridaFin() {
    return this.corridas.reduce<number | null>((m, c) => (c.fin !== null && (m === null || c.fin > m) ? c.fin : m), null);
  }
  async sembrar(hs: Hallazgo[]) {
    let n = 0;
    for (const h of hs) if (!this.hallazgos.has(h.clave)) { this.hallazgos.set(h.clave, h); n++; }
    return n;
  }
  async obtenerPorClaves(claves: string[]) {
    return new Map(claves.flatMap((c) => (this.hallazgos.has(c) ? [[c, this.hallazgos.get(c)!] as const] : [])));
  }
  async guardar(hs: Hallazgo[]) {
    const nuevos: string[] = [];
    let actualizados = 0;
    for (const h of hs) {
      if (this.hallazgos.has(h.clave)) actualizados++;
      else nuevos.push(h.slug);
      this.hallazgos.set(h.clave, h);
      this.puntuado.set(h.clave, Date.now() + this.puntuado.size);
    }
    return { nuevos, actualizados };
  }
  async estadoFrontera() {
    return new Map(this.frontera);
  }
  async reclamar(claves: { clave: string; clase: string }[], hasta: number, ahora: number) {
    const ok: string[] = [];
    for (const { clave } of claves) {
      const e = this.frontera.get(clave) ?? { clave, ultima: 0, corridas: 0, hallazgos: 0, fallos: 0, reservadaHasta: 0 };
      if (e.reservadaHasta > ahora) continue;
      this.frontera.set(clave, { ...e, reservadaHasta: hasta });
      ok.push(clave);
    }
    return ok;
  }
  async registrarConsulta(clave: string, _clase: string, r: { ok: boolean; hallazgos: number; omitir?: boolean }, ahora: number) {
    const e = this.frontera.get(clave) ?? { clave, ultima: 0, corridas: 0, hallazgos: 0, fallos: 0, reservadaHasta: 0 };
    if (r.omitir) return void this.frontera.set(clave, { ...e, reservadaHasta: 0 });
    this.frontera.set(clave, { ...e, ultima: ahora, corridas: e.corridas + 1, hallazgos: e.hallazgos + r.hallazgos, fallos: r.ok ? 0 : e.fallos + 1, reservadaHasta: 0 });
  }
  async candidatosRefuerzo(n: number) {
    return [...this.hallazgos.values()].filter((h) => h.origen === "emergente" && h.estado === "activo" && !h.respaldada).sort((a, b) => b.puntaje - a.puntaje).slice(0, n);
  }
  async paraRepuntuar(n: number) {
    return [...this.hallazgos.values()].filter((h) => h.estado === "activo").sort((a, b) => (this.puntuado.get(a.clave) ?? 0) - (this.puntuado.get(b.clave) ?? 0)).slice(0, n);
  }
  async listar(f: FiltroLista) {
    return filtrarYOrdenar([...this.hallazgos.values()], f);
  }
  async obtener(slug: string) {
    return [...this.hallazgos.values()].find((h) => h.slug === slug) ?? null;
  }
  async estadisticas(ahora: number): Promise<Estadisticas> {
    const todos = [...this.hallazgos.values()].filter((h) => h.estado === "activo");
    const fin = await this.ultimaCorridaFin();
    return {
      total: todos.length,
      conSenal: todos.filter((h) => h.puntaje > 0).length,
      nuevas24h: todos.filter((h) => h.origen === "emergente" && h.primeraVez > ahora - 86_400_000).length,
      ultimaCorrida: fin,
      enCurso: this.corridas.some((c) => c.fin === null && c.inicio > ahora - 120_000),
      consultasTotales: 0,
      consultasCubiertas: [...this.frontera.values()].filter((e) => e.corridas > 0).length,
    };
  }
  async archivar(desde: number) {
    let n = 0;
    for (const h of this.hallazgos.values()) {
      if (h.origen === "emergente" && h.estado === "activo" && (h.ultimaEvidencia ?? h.ultimaVez) < desde) { h.estado = "archivado"; n++; }
    }
    return n;
  }
}
