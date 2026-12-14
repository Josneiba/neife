"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { TemaNoticias } from "@/lib/inversion/panorama";

export type Noticia = { titulo: string; fuente: string; fecha: number | null; url: string };
type Respuesta = { noticias: Noticia[]; actualizado: number | null };
type ResultadoPeticion = { datos: Respuesta | null; error: string | null };

const VIGENTE_MS = 10 * 60_000; // cuánto se reutiliza lo ya traído antes de volver a pedir
const REINTENTO_MS = 60_000; // si no llegó nada, esperar esto antes de insistir
const TICK_MS = 60_000;

/* ---------- Reloj compartido ----------
 * UN solo temporizador para toda la pantalla (no uno por tarjeta). Solo corre mientras haya alguien mirando y la
 * pestaña del navegador esté visible; al volver a la pestaña se actualiza al instante. Así «hace 18 h» se mantiene
 * al día sin gastar batería ni procesador. */
let ahoraGlobal = Date.now();
const oyentes = new Set<() => void>();
let reloj: ReturnType<typeof setInterval> | null = null;

function tic() {
  ahoraGlobal = Date.now();
  oyentes.forEach((f) => f());
}
function alCambiarVisibilidad() {
  if (document.visibilityState === "visible") tic();
}
function suscribirReloj(f: () => void) {
  oyentes.add(f);
  if (oyentes.size === 1) {
    ahoraGlobal = Date.now();
    reloj = setInterval(() => {
      if (document.visibilityState === "visible") tic();
    }, TICK_MS);
    document.addEventListener("visibilitychange", alCambiarVisibilidad);
  }
  return () => {
    oyentes.delete(f);
    if (oyentes.size === 0) {
      if (reloj) clearInterval(reloj);
      reloj = null;
      document.removeEventListener("visibilitychange", alCambiarVisibilidad);
    }
  };
}

/** Hora actual (ms) que se refresca cada minuto mientras la pestaña está visible. */
export function useAhora(): number {
  return useSyncExternalStore(suscribirReloj, () => ahoraGlobal, () => 0);
}

/* ---------- Caché del navegador ----------
 * Al cambiar de pestaña y volver no se pide de nuevo: se reutiliza lo traído hace menos de 10 minutos. Si varias
 * tarjetas piden lo mismo a la vez, comparten una sola petición. */
const guardado = new Map<TemaNoticias, { datos: Respuesta; en: number }>();
const enVuelo = new Map<TemaNoticias, Promise<ResultadoPeticion>>();

function pedir(tema: TemaNoticias, forzar = false): Promise<ResultadoPeticion> {
  const previa = enVuelo.get(tema);
  if (previa) return previa;
  const query = new URLSearchParams({ tema });
  if (forzar) query.set("actualizar", "1");
  const p = fetch(`/api/inversion/noticias?${query}`, { cache: "no-store" })
    .then(async (r): Promise<ResultadoPeticion> => {
      const j = await r.json() as { noticias?: Noticia[]; actualizado?: number | null; error?: string };
      if (!r.ok) return { datos: null, error: j.error ?? "No se pudieron actualizar las noticias." };
      const d: Respuesta = { noticias: Array.isArray(j.noticias) ? j.noticias : [], actualizado: typeof j.actualizado === "number" ? j.actualizado : null };
      // Si no llegó nada, se anota como «viejo» para reintentar pronto en vez de esperar los 10 minutos completos.
      guardado.set(tema, { datos: d, en: d.noticias.length ? Date.now() : Date.now() - VIGENTE_MS + REINTENTO_MS });
      return { datos: d, error: null };
    })
    .catch((): ResultadoPeticion => ({ datos: null, error: "No se pudieron actualizar las noticias. Comprueba tu conexión e inténtalo de nuevo." }))
    .finally(() => {
      enVuelo.delete(tema);
    });
  enVuelo.set(tema, p);
  return p;
}

export type EstadoNoticias = { cargando: boolean; actualizando: boolean; datos: Respuesta | null; error: string | null };

/**
 * Noticias de un tema. Muestra al instante lo que ya se había traído, se actualiza sola cada 10 minutos mientras la
 * persona sigue mirando (y la pestaña está visible) y permite pedir una actualización a mano.
 */
export function useNoticias(tema: TemaNoticias): EstadoNoticias & { actualizar: () => void } {
  const ahora = useAhora();
  const [estado, setEstado] = useState<EstadoNoticias>(() => {
    const g = guardado.get(tema);
    return { cargando: !g, actualizando: false, datos: g?.datos ?? null, error: null };
  });
  const vivo = useRef(true);
  useEffect(() => {
    vivo.current = true;
    return () => {
      vivo.current = false;
    };
  }, []);

  const cargar = useCallback(
    (forzar: boolean) => {
      const g = guardado.get(tema);
      if (g && !forzar && Date.now() - g.en < VIGENTE_MS) {
        setEstado({ cargando: false, actualizando: false, datos: g.datos, error: null });
        return;
      }
      setEstado((e) => ({ cargando: !g && !e.datos, actualizando: true, datos: g?.datos ?? e.datos, error: null }));
      void pedir(tema, forzar).then(({ datos: d, error }) => {
        if (!vivo.current) return;
        setEstado((e) => ({ cargando: false, actualizando: false, datos: d && (d.noticias.length || !e.datos) ? d : e.datos, error }));
      });
    },
    [tema],
  );

  // Al cambiar de tema: mostrar lo guardado o pedir.
  useEffect(() => {
    const g = guardado.get(tema);
    setEstado({ cargando: !g, actualizando: false, datos: g?.datos ?? null, error: null });
    cargar(false);
  }, [tema, cargar]);

  // Con cada tic del reloj compartido: si lo guardado ya está viejo y la pestaña es visible, renovar.
  useEffect(() => {
    if (ahora === 0 || document.visibilityState !== "visible") return;
    const g = guardado.get(tema);
    if (g && Date.now() - g.en >= VIGENTE_MS && !enVuelo.has(tema)) cargar(true);
  }, [ahora, tema, cargar]);

  const actualizar = useCallback(() => cargar(true), [cargar]);
  return { ...estado, actualizar };
}
