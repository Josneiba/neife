import type { Almacen } from "./almacen";
import { repuntuar } from "./hallazgos";
import { PLANTILLAS } from "../oportunidades/plantillas";
import type { Estadisticas, FiltroLista, Hallazgo, Orden, ResumenHallazgo, TipoEvidencia } from "./tipos";
import { SECTORES } from "./lexico";

/** Capa de consulta compartida por la API y las páginas: valida parámetros y entrega resúmenes seguros para el navegador. */
export const CATEGORIAS = [...new Set(SECTORES.map((s) => s.categoria))].sort();
const TIPOS: TipoEvidencia[] = ["noticia", "oficial", "informe", "norma"];
const ORDENES: Orden[] = ["respaldo", "nuevas", "recientes"];
const ORIGINALES = new Set(PLANTILLAS.map((p) => p.id));

const entero = (v: string | null, def: number, min: number, max: number): number => {
  const n = Number(v);
  return Number.isInteger(n) ? Math.min(max, Math.max(min, n)) : def;
};

export function filtroDeParametros(p: URLSearchParams): FiltroLista {
  const tipo = p.get("tipo") as TipoEvidencia | null;
  const orden = p.get("orden") as Orden | null;
  const categoria = p.get("categoria");
  const excluir = (p.get("vistas") ?? "").split(",").map((s) => s.trim()).filter((s) => /^[a-z0-9-]{3,100}$/.test(s)).slice(0, 300);
  return {
    limite: entero(p.get("limite"), 12, 1, 30),
    desde: entero(p.get("desde"), 0, 0, 5000),
    categoria: categoria && CATEGORIAS.includes(categoria) ? categoria : undefined,
    tipo: tipo && TIPOS.includes(tipo) ? tipo : undefined,
    orden: orden && ORDENES.includes(orden) ? orden : "respaldo",
    q: (p.get("q") ?? "").slice(0, 80) || undefined,
    debiles: p.get("debiles") === "1",
    sinSenal: p.get("sinsenal") !== "0",
    excluirSlugs: excluir,
  };
}

export function resumir(h: Hallazgo, ahora: number): ResumenHallazgo {
  const v = repuntuar(h, ahora);
  const { clave: _c, desglose: _d, estado: _e, ...resto } = v;
  void _c; void _d; void _e;
  return { ...resto, evidencias: v.evidencias.slice(0, 4), nuevo: h.origen === "emergente" && h.primeraVez > ahora - 48 * 3_600_000 };
}

export async function listarPublico(almacen: Almacen, f: FiltroLista, ahora = Date.now()) {
  const pagina = await almacen.listar({ ...f, excluirSlugs: f.excluirSlugs?.filter((s) => !ORIGINALES.has(s)) });
  const items = pagina.items.filter((h) => !ORIGINALES.has(h.slug)).map((h) => resumir(h, ahora));
  const siguiente = f.desde + f.limite < pagina.total ? f.desde + f.limite : null;
  return { items, total: pagina.total, siguiente };
}

export type EstadoPublico = Estadisticas & { categorias: string[] };
export const estadoPublico = async (a: Almacen, ahora = Date.now()): Promise<EstadoPublico> => ({ ...(await a.estadisticas(ahora)), categorias: CATEGORIAS });
