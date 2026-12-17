/** Fechas como día local «YYYY-MM-DD» (Chile). Funciones puras, sin dependencias. */

const ZONA = "America/Santiago";
const aUTC = (f: string) => new Date(`${f}T00:00:00Z`);
const aTexto = (d: Date) => d.toISOString().slice(0, 10);

export function hoyChile(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);
}

export function esFechaReal(f: unknown): f is string {
  if (typeof f !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(f)) return false;
  const d = aUTC(f);
  return !Number.isNaN(d.getTime()) && aTexto(d) === f;
}

export function sumarDias(f: string, n: number): string {
  const d = aUTC(f);
  d.setUTCDate(d.getUTCDate() + n);
  return aTexto(d);
}

export function diasEntre(desde: string, hasta: string): number {
  return Math.round((aUTC(hasta).getTime() - aUTC(desde).getTime()) / 86_400_000);
}

/** Suma (o resta) meses; si el día no existe en el mes final, usa el último día de ese mes. */
export function sumarMeses(desde: string, n: number): string {
  const [a, m, d] = desde.split("-").map(Number);
  const total = a * 12 + (m - 1) + n;
  const aa = Math.floor(total / 12);
  const mm = ((total % 12) + 12) % 12 + 1;
  const ultimo = new Date(Date.UTC(aa, mm, 0)).getUTCDate();
  return `${aa}-${String(mm).padStart(2, "0")}-${String(Math.min(d, ultimo)).padStart(2, "0")}`;
}

/** Suma días hábiles (lunes a viernes), sin contar feriados: la fecha real puede ser un poco posterior. */
export function sumarDiasHabiles(desde: string, n: number): string {
  let f = desde;
  let falta = n;
  while (falta > 0) {
    f = sumarDias(f, 1);
    const dow = aUTC(f).getUTCDay();
    if (dow !== 0 && dow !== 6) falta--;
  }
  return f;
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const NOMBRES_MESES = MESES;

export function fechaLegible(f: string): string {
  const [a, m, d] = f.split("-").map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
}

export function fechaCortaCL(f: string): string {
  const [a, m, d] = f.split("-");
  return `${d}-${m}-${a}`;
}

export function pesosCL(n: number): string {
  return "$" + Math.round(n).toLocaleString("es-CL");
}

/** Años de servicio: los completos, más uno si la fracción pasa de 6 meses. Tope de 11. */
export function aniosDeServicio(inicio: string, termino: string): number {
  const [a1, m1, d1] = inicio.split("-").map(Number);
  const [a2, m2, d2] = termino.split("-").map(Number);
  let meses = (a2 - a1) * 12 + (m2 - m1);
  if (d2 < d1) meses -= 1;
  if (meses < 0) return 0;
  const completos = Math.floor(meses / 12);
  const resto = meses % 12;
  return Math.min(11, completos + (resto > 6 || (resto === 6 && d2 > d1) ? 1 : 0));
}
