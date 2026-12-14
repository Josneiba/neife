"use client";

import type { EstadoEmpresa } from "@/components/bolsa/useEmpresa";

const fechaCorta = (t: number | null) => (t ? new Date(t).toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric" }) : "");

/** Panel «Empresa»: descripción (Wikipedia / Yahoo) y noticias recientes (Google Noticias). */
export function PanelEmpresa({ simbolo, nombre, estado }: { simbolo: string; nombre?: string; estado: EstadoEmpresa }) {
  const actual = estado.cargando ? null : estado;

  if (!actual) return <p className="emp-estado" role="status">Buscando descripción y noticias…</p>;
  if (actual.error || !actual.empresa) return <p className="emp-estado" role="status">{actual.error ?? "No se pudo cargar la ficha."}</p>;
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
        <p className="emp-fuente">Titulares de Google Noticias y Yahoo Finance; cada enlace abre el medio original. Neife no los edita ni los valora.</p>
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
