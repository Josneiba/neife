const formatos = new Map<number, Intl.NumberFormat>();

function nf(d: number): Intl.NumberFormat {
  const decimales = Number.isFinite(d) ? Math.min(20, Math.max(0, Math.trunc(d))) : 1;
  let formato = formatos.get(decimales);
  if (!formato) {
    formato = new Intl.NumberFormat("es-CL", { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
    formatos.set(decimales, formato);
  }
  return formato;
}

export const num = (x: number | null | undefined, d = 1): string => (x === null || x === undefined || !Number.isFinite(x) ? "—" : nf(d).format(x));
/** Fracción → «12,3 %». */
export const pct = (x: number | null | undefined, d = 1): string => (x === null || x === undefined || !Number.isFinite(x) ? "—" : `${nf(d).format(x * 100)} %`);
/** Con signo explícito: «+12,3 %». */
export const pctSigno = (x: number | null | undefined, d = 1): string => (x === null || x === undefined || !Number.isFinite(x) ? "—" : `${x > 0 ? "+" : ""}${nf(d).format(x * 100)} %`);
export const veces = (x: number | null | undefined, d = 1): string => (x === null || x === undefined || !Number.isFinite(x) ? "—" : `${nf(d).format(x)}x`);
export const precioTxt = (x: number): string => (x >= 100 ? nf(1).format(x) : x >= 1 ? nf(2).format(x) : new Intl.NumberFormat("es-CL", { maximumSignificantDigits: 4 }).format(x));
