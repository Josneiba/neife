"use client";

import { useEffect, useMemo, useState } from "react";
import { calcular } from "@/lib/fundamentos/indicadores";
import { CAMPOS, SUPUESTOS_INICIALES, type Cifras } from "@/lib/fundamentos/tipos";
import { resumirValoracion, type ResumenFund } from "@/lib/bolsa/resumen";

export type EstadoValoracion = { fund: ResumenFund | null; estado: "no_aplica" | "cargando" | "listo" | "sin_datos" };
const SIMBOLO_SEC = /^[A-Za-z]{1,5}([.-][A-Za-z])?$/;
const esRegistro = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null;
const esCifras = (x: unknown): x is Cifras => esRegistro(x) && CAMPOS.every((c) => x[c] === null || (typeof x[c] === "number" && Number.isFinite(x[c])));

/**
 * Cifras anuales de la empresa (SEC EDGAR, la misma fuente de «Fundamentos») convertidas en P/E, EV/EBITDA, caja libre,
 * Graham y demás, para poder decir si el precio es caro o barato. Si la SEC no responde o la empresa no reporta allí,
 * el resumen valora solo con el historial del precio.
 */
export function useValoracion(activa: boolean, simbolo: string, precio: number | null): EstadoValoracion {
  const [guardado, setGuardado] = useState<{ simbolo: string; cifras: Cifras | null } | null>(null);
  const posible = activa && SIMBOLO_SEC.test(simbolo);

  useEffect(() => {
    if (!posible) return;
    const c = new AbortController();
    void fetch(`/api/inversion/fundamentos?simbolo=${encodeURIComponent(simbolo)}`, { signal: c.signal, cache: "no-store" })
      .then(async (r) => {
        const j: unknown = await r.json().catch(() => null);
        setGuardado({ simbolo, cifras: esRegistro(j) && j.ok === true && esCifras(j.cifras) ? j.cifras : null });
      })
      .catch((e: unknown) => {
        if (e instanceof Error && e.name === "AbortError") return;
        setGuardado({ simbolo, cifras: null });
      });
    return () => c.abort();
  }, [posible, simbolo]);

  const actual = guardado?.simbolo === simbolo ? guardado : null;
  const fund = useMemo(() => {
    if (!actual?.cifras || precio === null) return null;
    return resumirValoracion(calcular({ ...actual.cifras, precio }, SUPUESTOS_INICIALES), "SEC EDGAR");
  }, [actual, precio]);

  if (!posible) return { fund: null, estado: "no_aplica" };
  if (!actual) return { fund: null, estado: "cargando" };
  return { fund, estado: fund ? "listo" : "sin_datos" };
}
