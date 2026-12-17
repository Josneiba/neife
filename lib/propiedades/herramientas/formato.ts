/** Formato y lectura de cifras chilenas: miles con punto, decimales con coma. */

const nf0 = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 0 });

export function pesos(n: number): string {
  if (!Number.isFinite(n)) return "—";
  const r = Math.round(n);
  return `${r < 0 ? "−" : ""}$${nf0.format(Math.abs(r))}`;
}

export function uf(n: number, decimales = 2): string {
  if (!Number.isFinite(n)) return "—";
  return `${new Intl.NumberFormat("es-CL", { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(n)} UF`;
}

export function numero(n: number, decimales = 0): string {
  if (!Number.isFinite(n)) return "—";
  return new Intl.NumberFormat("es-CL", { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(n);
}

export function porcentaje(fraccion: number, decimales = 1): string {
  if (!Number.isFinite(fraccion)) return "—";
  return `${numero(fraccion * 100, decimales)} %`;
}

export function rangoPesos(min: number, max: number): string {
  return Math.round(min) === Math.round(max) ? pesos(min) : `${pesos(min)} a ${pesos(max)}`;
}

/** Lee «1.234.567», «1234567», «1.234,5» o «12,5». Devuelve null si no es un número. */
export function leerNumero(texto: string | number | null | undefined): number | null {
  if (typeof texto === "number") return Number.isFinite(texto) ? texto : null;
  if (typeof texto !== "string") return null;
  let t = texto.trim().replace(/[$\s]|UF|%/gi, "");
  if (!t) return null;
  const negativo = t.startsWith("-") || t.startsWith("−");
  t = t.replace(/^[-−]/, "");
  if (!/^[\d.,]+$/.test(t)) return null;
  if (t.includes(",")) {
    t = t.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(t)) {
    t = t.replace(/\./g, "");
  }
  const n = Number(t);
  if (!Number.isFinite(n)) return null;
  return negativo ? -n : n;
}

/** Texto con separador de miles para mostrar dentro de un campo de pesos mientras se escribe. */
export function miles(texto: string): string {
  const soloDigitos = texto.replace(/\D/g, "");
  if (!soloDigitos) return "";
  return nf0.format(Number(soloDigitos.slice(0, 15)));
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
export function fechaLarga(iso: string): string {
  if (!FECHA.test(iso)) return iso;
  return new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
}
export function fechaCorta(iso: string): string {
  if (!FECHA.test(iso)) return iso;
  return new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
}

/** Hoy en Chile como AAAA-MM-DD. */
export function hoyChile(ahora: Date = new Date()): string {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago", year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);
  return p;
}
