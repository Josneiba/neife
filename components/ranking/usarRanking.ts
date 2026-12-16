"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { entrenarModelo, puntuar, type FilaRanking, type Modelo } from "@/lib/ranking/puntuar";
import type { Crudo, Factor, FalloActivo, RespuestaLote } from "@/lib/ranking/tipos";
import { UNIVERSO } from "@/lib/ranking/universo";

/**
 * Carga el universo por lotes pequeños (ninguna petición es larga), arma el ranking a medida que llegan los activos y lo
 * vuelve a actualizar solo cada `cadaMs`. Mientras se actualiza, se sigue mostrando lo último que llegó.
 */
const LOTE = 6;
const SIMULTANEOS = 2;
export const REFRESCO_MS = 15 * 60_000;

/** El S&P 500 (referencia) y los ETF primero: así el ranking aparece en segundos; las acciones con SEC, que tardan más, al final. */
function lotes(): string[][] {
  const orden = [...UNIVERSO].sort((a, b) => Number(a.sec) - Number(b.sec) || (a.id === "SPY" ? -1 : b.id === "SPY" ? 1 : 0));
  const out: string[][] = [];
  for (let i = 0; i < orden.length; i += LOTE) out.push(orden.slice(i, i + LOTE).map((a) => a.id));
  return out;
}

async function pedirLote(ids: string[], signal: AbortSignal): Promise<RespuestaLote> {
  for (let intento = 0; intento < 2; intento++) {
    try {
      const r = await fetch(`/api/inversion/ranking/lote?ids=${encodeURIComponent(ids.join(","))}`, { signal });
      const j = (await r.json()) as RespuestaLote;
      if (j.ok || r.status === 429) return j;
    } catch (e) {
      if (signal.aborted) throw e;
    }
    await new Promise((res) => setTimeout(res, 1500));
  }
  return { ok: false, error: "No se pudo consultar este grupo de activos." };
}

export type EstadoRanking = {
  crudos: Crudo[];
  fallos: FalloActivo[];
  total: number;
  listos: number;
  cargando: boolean;
  actualizado: number | null;
  errorGeneral: string | null;
  refrescar: () => void;
};

export function useDatosRanking(auto: boolean): EstadoRanking {
  const [mapa, setMapa] = useState<Map<string, Crudo>>(new Map());
  const [fallos, setFallos] = useState<Map<string, string>>(new Map());
  const [procesados, setProcesados] = useState(0);
  const [cargando, setCargando] = useState(false);
  const [actualizado, setActualizado] = useState<number | null>(null);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const control = useRef<AbortController | null>(null);
  const activo = useRef(false);

  const ciclo = useCallback(async () => {
    if (activo.current) return;
    activo.current = true;
    const c = new AbortController();
    control.current = c;
    setCargando(true); setProcesados(0); setErrorGeneral(null);
    const cola = lotes();
    let hechos = 0, exitos = 0, limitado = false;
    const trabajador = async () => {
      while (cola.length && !c.signal.aborted && !limitado) {
        const ids = cola.shift()!;
        const r = await pedirLote(ids, c.signal);
        if (c.signal.aborted) return;
        if (r.ok) {
          exitos++;
          setMapa((prev) => { const n = new Map(prev); for (const x of r.crudos) n.set(x.id, x); return n; });
          setFallos((prev) => { const n = new Map(prev); for (const x of r.crudos) n.delete(x.id); for (const x of r.fallos) n.set(x.id, x.error); return n; });
        } else {
          if (/Demasiadas/.test(r.error)) limitado = true;
          setFallos((prev) => { const n = new Map(prev); for (const id of ids) n.set(id, r.error); return n; });
        }
        hechos += ids.length;
        setProcesados(hechos);
      }
    };
    try {
      await Promise.all(Array.from({ length: SIMULTANEOS }, trabajador));
    } catch { /* cancelado */ }
    if (!c.signal.aborted) {
      if (limitado) setErrorGeneral("Hiciste muchas consultas seguidas. Espera unos minutos y se retoma sola.");
      else if (!exitos) setErrorGeneral("No pude traer datos del mercado ahora. Se reintentará sola.");
      if (exitos) setActualizado(Date.now());
    }
    setCargando(false);
    activo.current = false;
  }, []);

  useEffect(() => {
    void ciclo();
    return () => { control.current?.abort(); activo.current = false; };
  }, [ciclo]);

  useEffect(() => {
    if (!auto) return;
    const id = setInterval(() => { if (document.visibilityState === "visible") void ciclo(); }, REFRESCO_MS);
    return () => clearInterval(id);
  }, [auto, ciclo]);

  const crudos = useMemo(() => [...mapa.values()], [mapa]);
  const lista = useMemo(() => [...fallos.entries()].filter(([id]) => !mapa.has(id)).map(([id, error]) => ({ id, error })), [fallos, mapa]);
  const refrescar = useCallback(() => { if (!activo.current) void ciclo(); }, [ciclo]);
  return { crudos, fallos: lista, total: UNIVERSO.length, listos: mapa.size, cargando, actualizado, errorGeneral, refrescar };
}

/**
 * Entrena el modelo (logística + backtest) con lo que haya llegado. Es la parte más pesada, así que no se rehace con
 * cada activo: solo cuando terminó la carga o cuando llegó una cantidad importante de activos nuevos.
 */
export function useModelo(crudos: Crudo[], cargando: boolean): Modelo | null {
  const [modelo, setModelo] = useState<Modelo | null>(null);
  const ultimo = useRef(0);
  useEffect(() => {
    if (crudos.length < 25) return;
    if (cargando && crudos.length < ultimo.current * 1.3 + 5) return;
    const id = setTimeout(() => { ultimo.current = crudos.length; setModelo(entrenarModelo(crudos)); }, 30);
    return () => clearTimeout(id);
  }, [crudos, cargando]);
  return modelo;
}

export function useFilas(crudos: Crudo[], pesos: Record<Factor, number>, modelo: Modelo | null): FilaRanking[] {
  return useMemo(() => puntuar(crudos, pesos, modelo), [crudos, pesos, modelo]);
}
