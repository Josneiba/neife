"use client";

import { useEffect, useState } from "react";
import type { Empresa } from "@/lib/bolsa/empresa";
import type { Mercado } from "@/lib/bolsa/tipos";

type Estado = { clave: string; empresa: Empresa | null; error: string | null };

const fechaCorta = (t: number | null) => (t ? new Date(t).toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric" }) : "");

/** Panel «Empresa»: descripción (Wikipedia / Yahoo) y noticias recientes (Google Noticias). Se pide solo al abrir la pestaña. */
export function PanelEmpresa({ simbolo, mercado, nombre, nota, tv }: { simbolo: string; mercado: Mercado; nombre?: string; nota?: string; tv?: string }) {
  const clave = `${simbolo}|${mercado}`;
  const [estado, setEstado] = useState<Estado | null>(null);
  const actual = estado?.clave === clave ? estado : null;

  useEffect(() => {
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
  }, [clave, simbolo, mercado, nombre, nota, tv]);

  if (!actual) return <p className="emp-estado" role="status">Buscando descripción y noticias…</p>;
  if (actual.error || !actual.empresa) return <p className="emp-estado" role="status">{actual.error}</p>;
  const { perfil, noticias, enlaces, avisos } = actual.empresa;
  const datos = [perfil.sector, perfil.industria, perfil.bolsa].filter(Boolean);

  return (
    <div className="emp">
      <section aria-label="Descripción">
        <h3 className="mot-tit">{perfil.nombre ?? nombre ?? simbolo}</h3>
        {datos.length ? <p className="emp-datos">{datos.map((d) => <span key={d}>{d}</span>)}</p> : null}
        {perfil.descripcion ? (
          <>
            <p className="emp-desc">{perfil.descripcion}</p>
            {perfil.fuenteDescripcion ? <p className="emp-fuente">Fuente: <a href={perfil.fuenteDescripcion.url} target="_blank" rel="noopener noreferrer">{perfil.fuenteDescripcion.nombre} ↗</a></p> : null}
          </>
        ) : <p className="emp-desc emp-vacio">No encontré una descripción confiable para este activo. Puedes consultar las fuentes de abajo.</p>}
      </section>

      <section aria-label="Noticias recientes">
        <h3 className="mot-tit">Noticias recientes</h3>
        {noticias.length ? (
          <ul className="emp-noticias">
            {noticias.map((n) => (
              <li key={n.url}>
                <a href={n.url} target="_blank" rel="noopener noreferrer">{n.titulo}</a>
                <small>{[n.fuente, fechaCorta(n.fecha)].filter(Boolean).join(" · ")}</small>
              </li>
            ))}
          </ul>
        ) : <p className="emp-desc emp-vacio">Sin noticias disponibles en este momento.</p>}
        <p className="emp-fuente">Titulares tomados de Google Noticias; cada enlace abre el medio original. Neife no los edita ni los valora.</p>
      </section>

      {enlaces.length ? (
        <section aria-label="Más fuentes">
          <h3 className="mot-tit">Seguir leyendo</h3>
          <ul className="emp-enlaces">{enlaces.map((e) => <li key={e.url}><a href={e.url} target="_blank" rel="noopener noreferrer">{e.nombre} ↗</a></li>)}</ul>
        </section>
      ) : null}
      {avisos.map((a) => <p key={a} className="emp-fuente">{a}</p>)}
    </div>
  );
}
