"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Almacén pequeño sobre localStorage, compartido entre componentes de la misma página.
 * En el servidor y en la primera pintura devuelve el valor por defecto (sin diferencias de hidratación).
 */
type Oyente = () => void;
const oyentes = new Map<string, Set<Oyente>>();
const cache = new Map<string, { crudo: string | null; valor: unknown }>();

function leer<T>(clave: string, defecto: T): T {
  if (typeof window === "undefined") return defecto;
  let crudo: string | null = null;
  try {
    crudo = window.localStorage.getItem(clave);
  } catch {
    return defecto;
  }
  const previo = cache.get(clave);
  if (previo && previo.crudo === crudo) return previo.valor as T;
  let valor: T = defecto;
  if (crudo !== null) {
    try {
      valor = { ...(typeof defecto === "object" && defecto !== null && !Array.isArray(defecto) ? defecto : {}), ...JSON.parse(crudo) } as T;
      if (Array.isArray(defecto)) valor = JSON.parse(crudo) as T;
    } catch {
      valor = defecto;
    }
  }
  cache.set(clave, { crudo, valor });
  return valor;
}

function escribir<T>(clave: string, valor: T): void {
  try {
    const crudo = JSON.stringify(valor);
    window.localStorage.setItem(clave, crudo);
    cache.set(clave, { crudo, valor });
  } catch {
    cache.set(clave, { crudo: null, valor });
  }
  oyentes.get(clave)?.forEach((o) => o());
}

export function useAlmacen<T>(clave: string, defecto: T): [T, (cambio: Partial<T> | ((actual: T) => T)) => void, () => void] {
  const suscribir = useCallback(
    (o: Oyente) => {
      let set = oyentes.get(clave);
      if (!set) oyentes.set(clave, (set = new Set()));
      set.add(o);
      const alStorage = (e: StorageEvent) => e.key === clave && o();
      window.addEventListener("storage", alStorage);
      return () => {
        set?.delete(o);
        window.removeEventListener("storage", alStorage);
      };
    },
    [clave],
  );
  const valor = useSyncExternalStore(
    suscribir,
    () => leer(clave, defecto),
    () => defecto,
  );
  const cambiar = useCallback(
    (cambio: Partial<T> | ((actual: T) => T)) => {
      const actual = leer(clave, defecto);
      escribir(clave, typeof cambio === "function" ? (cambio as (a: T) => T)(actual) : ({ ...actual, ...cambio } as T));
    },
    [clave, defecto],
  );
  const borrar = useCallback(() => {
    try {
      window.localStorage.removeItem(clave);
    } catch {
      /* sin almacenamiento */
    }
    cache.delete(clave);
    oyentes.get(clave)?.forEach((o) => o());
  }, [clave]);
  return [valor, cambiar, borrar];
}
