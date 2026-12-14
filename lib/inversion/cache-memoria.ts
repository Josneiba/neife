/**
 * Caché en memoria del servidor, pensada para que muchas visitas compartan UNA sola consulta a la fuente externa.
 *
 *  - Fresco: se responde al instante, sin consultar nada.
 *  - Rancio (pasó el tiempo de frescura pero no el de gracia): se responde al instante con lo que hay y se
 *    actualiza en segundo plano (stale-while-revalidate). Nadie espera a la fuente.
 *  - Sin dato: se consulta una sola vez aunque lleguen 100 visitas a la vez (las demás esperan la misma promesa).
 *  - Si la fuente falla: se conserva el último dato bueno y se reintenta recién pasado `falloMs`, para no martillarla.
 *
 * Tiene un tope de claves para que la memoria no crezca sin límite.
 */
export type ResultadoCache<T> = { valor: T | null; creado: number; estado: "fresco" | "rancio" | "nuevo" };

type Entrada<T> = { valor: T | null; creado: number; fresco: number; vence: number };

export type OpcionesCache = {
  /** Cuánto tiempo un dato se considera fresco. */
  ttlMs: number;
  /** Tiempo extra durante el cual se puede servir un dato rancio mientras se actualiza de fondo. */
  rancioMs: number;
  /** Espera antes de reintentar cuando la fuente falló. Por defecto 60 s. */
  falloMs?: number;
  /** Máximo de claves guardadas. Por defecto 40. */
  max?: number;
};

export function crearCacheMemoria<T>({ ttlMs, rancioMs, falloMs = 60_000, max = 40 }: OpcionesCache) {
  const datos = new Map<string, Entrada<T>>();
  const enVuelo = new Map<string, Promise<void>>();

  const refrescar = (clave: string, cargar: () => Promise<T | null>): Promise<void> => {
    const previa = enVuelo.get(clave);
    if (previa) return previa;
    const p = (async () => {
      let v: T | null = null;
      try {
        v = await cargar();
      } catch {
        v = null;
      }
      const ahora = Date.now();
      const anterior = datos.get(clave);
      if (v !== null) datos.set(clave, { valor: v, creado: ahora, fresco: ahora + ttlMs, vence: ahora + ttlMs + rancioMs });
      else if (anterior && anterior.valor !== null) datos.set(clave, { ...anterior, fresco: ahora + falloMs });
      else datos.set(clave, { valor: null, creado: ahora, fresco: ahora + falloMs, vence: ahora + falloMs });
      while (datos.size > max) {
        const primera = datos.keys().next().value;
        if (primera === undefined) break;
        datos.delete(primera);
      }
    })().finally(() => {
      enVuelo.delete(clave);
    });
    enVuelo.set(clave, p);
    return p;
  };

  return {
    async obtener(clave: string, cargar: () => Promise<T | null>, forzar = false): Promise<ResultadoCache<T>> {
      if (forzar) {
        await refrescar(clave, cargar);
        const n = datos.get(clave);
        return { valor: n?.valor ?? null, creado: n?.creado ?? Date.now(), estado: "nuevo" };
      }
      const e = datos.get(clave);
      const ahora = Date.now();
      if (e && ahora < e.fresco) return { valor: e.valor, creado: e.creado, estado: "fresco" };
      if (e && e.valor !== null && ahora < e.vence) {
        void refrescar(clave, cargar);
        return { valor: e.valor, creado: e.creado, estado: "rancio" };
      }
      await refrescar(clave, cargar);
      const n = datos.get(clave);
      return { valor: n?.valor ?? null, creado: n?.creado ?? ahora, estado: "nuevo" };
    },
    /** ¿Hay un dato bueno que todavía se puede servir sin consultar la fuente? */
    sePuedeServir(clave: string): boolean {
      const e = datos.get(clave);
      return !!e && (Date.now() < e.fresco || (e.valor !== null && Date.now() < e.vence));
    },
    vaciar() {
      datos.clear();
      enVuelo.clear();
    },
  };
}
