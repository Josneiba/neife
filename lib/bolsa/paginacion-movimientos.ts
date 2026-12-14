export const ACTIVOS_POR_PAGINA = 6;

export function paginaMovimientos<T>(items: readonly T[], pagina: number): T[] {
  if (!items.length) return [];
  const paginas = Math.ceil(items.length / ACTIVOS_POR_PAGINA);
  const indice = Number.isFinite(pagina) ? Math.trunc(pagina) : 0;
  const actual = ((indice % paginas) + paginas) % paginas;
  const inicio = actual * ACTIVOS_POR_PAGINA;
  return items.slice(inicio, inicio + ACTIVOS_POR_PAGINA);
}
