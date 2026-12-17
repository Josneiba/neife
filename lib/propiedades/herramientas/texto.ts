/** Normalización de texto que conserva el largo, para poder mostrar el fragmento original donde se encontró algo. */

/** Minúsculas y sin tildes, carácter por carácter (el resultado mide lo mismo que el original). */
export function normalizar(texto: string): string {
  let salida = "";
  for (const ch of texto) {
    if (ch.length !== 1) {
      salida += ch;
      continue;
    }
    const base = ch.normalize("NFD")[0] ?? ch;
    const minus = base.toLowerCase();
    salida += minus.length === 1 ? minus : base;
  }
  return salida;
}

export function fragmento(original: string, desde: number, hasta: number, margen = 140): string {
  const a = Math.max(0, desde - margen);
  const b = Math.min(original.length, hasta + margen);
  const corte = original.slice(a, b).replace(/\s+/g, " ").trim();
  return `${a > 0 ? "…" : ""}${corte}${b < original.length ? "…" : ""}`;
}

export function sinTildes(t: string): string {
  return t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function slug(t: string): string {
  return sinTildes(t).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
