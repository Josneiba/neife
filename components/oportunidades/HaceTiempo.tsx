"use client";

import { useAhora } from "@/components/inversion/useNoticias";
import { haceTiempo } from "@/lib/inversion/tiempo";

/** «hace 5 h» que se actualiza solo cada minuto con el reloj compartido (se detiene si la pestaña no se ve). */
export function HaceTiempo({ desde, prefijo = "" }: { desde: number | null; prefijo?: string }) {
  const ahora = useAhora();
  if (desde === null) return null;
  // Antes de que corra el reloj en el navegador (0) se usa la hora del dato para no mostrar un valor raro.
  return <time dateTime={new Date(desde).toISOString()}>{prefijo}{haceTiempo(desde, ahora || Date.now())}</time>;
}
