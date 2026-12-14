"use client";

import { useEffect, useState } from "react";
import type { Empresa } from "@/lib/bolsa/empresa";
import type { Mercado } from "@/lib/bolsa/tipos";

export type EstadoEmpresa = { empresa: Empresa | null; error: string | null; cargando: boolean };
type Guardado = { clave: string; empresa: Empresa | null; error: string | null };

/**
 * Ficha, noticias y próximas fechas del activo. Se piden una vez por activo (el servidor las guarda 5 minutos) y las
 * comparten el «Resumen» y la pestaña «Empresa», para no repetir la consulta.
 */
export function useEmpresa(activa: boolean, simbolo: string, mercado: Mercado, nombre?: string, nota?: string, tv?: string): EstadoEmpresa {
  const clave = JSON.stringify([simbolo, mercado, nombre ?? "", nota ?? "", tv ?? ""]);
  const [estado, setEstado] = useState<Guardado | null>(null);

  useEffect(() => {
    if (!activa) return;
    const c = new AbortController();
    const p = new URLSearchParams({ simbolo, mercado });
    if (nombre) p.set("nombre", nombre);
    if (nota) p.set("nota", nota);
    if (tv) p.set("tv", tv);
    void fetch(`/api/inversion/empresa?${p}`, { signal: c.signal })
      .then(async (r) => {
        const j = (await r.json()) as { ok?: boolean; empresa?: Empresa; error?: string };
        if (!j.ok || !j.empresa) throw new Error(j.error ?? "No se pudo cargar la ficha.");
        setEstado({ clave, empresa: j.empresa, error: null });
      })
      .catch((e: unknown) => {
        if (e instanceof Error && e.name === "AbortError") return;
        setEstado({ clave, empresa: null, error: e instanceof Error ? e.message : "No se pudo cargar la ficha." });
      });
    return () => c.abort();
  }, [activa, clave, simbolo, mercado, nombre, nota, tv]);

  const actual = estado?.clave === clave ? estado : null;
  return { empresa: actual?.empresa ?? null, error: actual?.error ?? null, cargando: activa && !actual };
}
