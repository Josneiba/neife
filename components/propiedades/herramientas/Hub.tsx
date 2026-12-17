"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { GRUPOS, HERRAMIENTAS, buscarHerramientas, grupoPorId, URL_HERRAMIENTA } from "@/lib/propiedades/herramientas/catalogo";
import type { GrupoId } from "@/lib/propiedades/herramientas/tipos";
import { Icono } from "@/components/Iconos";

const ROTULO_MOTOR: Record<string, string> = { calculadora: "Calculadora", checklist: "Lista", reglas: "Revisor", documento: "Documento", plazos: "Plazos", mapa: "Mapa", busqueda: "Búsqueda" };

export function Hub({ grupoInicial, qInicial }: { grupoInicial: GrupoId | ""; qInicial: string }) {
  const [q, setQ] = useState(qInicial);
  const lista = useMemo(() => buscarHerramientas(q, grupoInicial), [q, grupoInicial]);
  return (
    <div className="pr-hub">
      <div className="pr-campo">
        <label htmlFor="hub-q" className="pr-etiqueta">Busca por lo que necesitas</label>
        <div className="pr-entrada pr-entrada-prefijo">
          <span aria-hidden="true"><Icono nombre="buscar" tam={18} /></span>
          <input id="hub-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="garantía, contrato, comprar, impuesto…" autoComplete="off" />
        </div>
      </div>
      <nav className="pr-chips" aria-label="Filtrar por rol">
        <Link href="/propiedades/herramientas" aria-current={!grupoInicial ? "true" : undefined}>Todas ({HERRAMIENTAS.length})</Link>
        {GRUPOS.map((g) => (
          <Link key={g.id} href={`/propiedades/herramientas?grupo=${g.id}`} aria-current={grupoInicial === g.id ? "true" : undefined}>{g.nombre}</Link>
        ))}
      </nav>
      <p className="pr-ayuda" role="status" aria-live="polite">{lista.length} herramienta{lista.length === 1 ? "" : "s"}{grupoInicial ? ` en «${grupoPorId(grupoInicial)?.nombre}»` : ""}</p>
      {lista.length === 0 ? <p className="pr-aviso pr-aviso-info">No encontré herramientas con esas palabras. Prueba con otras o mira todas.</p> : null}
      <ul className="pr-tarjetas">
        {lista.map((h) => {
          const g = grupoPorId(h.grupo);
          const titulo = grupoInicial && "tituloEnGrupo" in h ? String((h as { tituloEnGrupo: string }).tituloEnGrupo) : h.titulo;
          return (
            <li key={h.id}>
              <Link href={URL_HERRAMIENTA(h)} className="pr-tarjeta">
                <span className="pr-tarjeta-grupo">{g?.nombre}</span>
                <strong>{titulo}</strong>
                <span>{h.ayuda}</span>
                <span className="pr-tarjeta-motores">{h.motores.map((m) => ROTULO_MOTOR[m]).filter(Boolean).join(" · ")}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
