/** «hace 5 min», «hace 3 h», «ayer»… calculado contra `ahora`, para que se pueda ir actualizando solo. */
export function haceTiempo(fecha: number | null | undefined, ahora: number = Date.now()): string {
  if (!fecha) return "";
  const min = Math.max(0, Math.floor((ahora - fecha) / 60_000));
  if (min < 1) return "justo ahora";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  if (d === 1) return "ayer";
  if (d < 30) return `hace ${d} días`;
  return "hace más de un mes";
}
