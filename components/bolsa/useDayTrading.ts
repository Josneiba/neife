"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Candle } from "@/lib/bolsa/motor/types";
import type { MetaActivo, Mercado, FuenteId } from "@/lib/bolsa/tipos";

export type DatosDia = { velas: Candle[]; tfMs: number; fuente: string; ahora: number; meta: MetaActivo | null };
export const PERIODO_DIA_S = 15;

const esRegistro = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null;
const esNumero = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

function esMetaActivo(x: unknown): x is MetaActivo | null {
  if (x === null) return true;
  if (!esRegistro(x)) return false;
  const textos = ["nombre", "moneda", "bolsa", "tipo"];
  const numeros = ["precio", "precioT", "max52", "min52", "maxDia", "minDia", "volumen"];
  return textos.every((k) => x[k] === null || typeof x[k] === "string")
    && numeros.every((k) => x[k] === null || esNumero(x[k]));
}

function esDatosDia(x: unknown): x is DatosDia {
  if (!esRegistro(x) || !Array.isArray(x.velas) || x.velas.length < 40) return false;
  const velasValidas = x.velas.every((v) =>
    esRegistro(v) && esNumero(v.t) && esNumero(v.o) && esNumero(v.h) && esNumero(v.l) && esNumero(v.c) && esNumero(v.v),
  );
  return velasValidas && x.tfMs === 300_000 && typeof x.fuente === "string" && esNumero(x.ahora) && esMetaActivo(x.meta);
}

/**
 * Consulta las velas de 5 minutos mientras el motor de day trading está a la vista: cada 15 s, solo con la pestaña del
 * navegador visible y sin pausa. `analizarAhora` fuerza una consulta inmediata. Si cambia el activo, cancela la anterior.
 */
export function useDayTrading(activa: boolean, datos: { fuente: FuenteId; simbolo: string } | null, mercado: Mercado) {
  const [estado, setEstado] = useState<{ clave: string; datos: DatosDia | null; error: string | null; cargando: boolean }>({ clave: "", datos: null, error: null, cargando: false });
  const [pausa, setPausa] = useState(false);
  const [cuenta, setCuenta] = useState(PERIODO_DIA_S);
  const cuentaRef = useRef(PERIODO_DIA_S);
  const control = useRef<AbortController | null>(null);
  const clave = datos ? `${datos.fuente}|${datos.simbolo}|${mercado}` : "";

  const consultar = useCallback(async () => {
    if (!datos) return;
    control.current?.abort();
    const c = new AbortController();
    control.current = c;
    setEstado((e) => ({ ...e, clave, cargando: true }));
    try {
      const p = new URLSearchParams({ fuente: datos.fuente, simbolo: datos.simbolo, mercado });
      const r = await fetch(`/api/inversion/daytrading?${p}`, { signal: c.signal, cache: "no-store" });
      const j: unknown = await r.json().catch(() => null);
      if (!esRegistro(j) || j.ok !== true || !esDatosDia(j.data)) {
        const mensaje = esRegistro(j) && typeof j.message === "string" ? j.message.slice(0, 240) : "No se pudieron cargar las velas de 5 minutos.";
        throw new Error(mensaje);
      }
      if (control.current !== c) return;
      setEstado({ clave, datos: j.data, error: null, cargando: false });
      cuentaRef.current = PERIODO_DIA_S;
      setCuenta(PERIODO_DIA_S);
    } catch (e) {
      if (control.current !== c || (e instanceof Error && e.name === "AbortError")) return;
      setEstado((s) => ({ clave, datos: s.clave === clave ? s.datos : null, error: e instanceof Error ? e.message : "No se pudieron cargar las velas de 5 minutos.", cargando: false }));
      cuentaRef.current = PERIODO_DIA_S;
      setCuenta(PERIODO_DIA_S);
    }
  }, [datos, clave, mercado]);

  useEffect(() => {
    if (!activa || !datos) return;
    void consultar();
    return () => control.current?.abort();
  }, [activa, datos, consultar]);

  useEffect(() => {
    if (!activa || !datos || pausa) return;
    cuentaRef.current = PERIODO_DIA_S;
    setCuenta(PERIODO_DIA_S);
    const id = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const consultarAhora = cuentaRef.current <= 1;
      cuentaRef.current = consultarAhora ? PERIODO_DIA_S : cuentaRef.current - 1;
      setCuenta(cuentaRef.current);
      if (consultarAhora) void consultar();
    }, 1000);
    return () => clearInterval(id);
  }, [activa, datos, pausa, consultar]);

  const actual = estado.clave === clave ? estado : { clave, datos: null, error: null, cargando: Boolean(datos) };
  return { ...actual, pausa, setPausa, cuenta, analizarAhora: consultar };
}
