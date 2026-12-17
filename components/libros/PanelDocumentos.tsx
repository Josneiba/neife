"use client";

import { useState } from "react";
import { PLANTILLAS, prefill, type Plantilla } from "@/lib/libros/documentos";
import type { Respuestas } from "@/lib/libros/tipos";
import { Generador } from "./Generador";

const GRUPOS: { libro: Plantilla["libro"]; titulo: string }[] = [
  { libro: "laboral", titulo: "Laboral" },
  { libro: "arriendo", titulo: "Arriendos" },
  { libro: "consumidor", titulo: "Consumidor" },
  { libro: "deudas", titulo: "Deudas y cobros" },
];

/** Lista de cartas modelo. Con `ids`, muestra solo las sugeridas; con `respuestas`, adelanta datos ya contestados. */
export function PanelDocumentos({ ids, respuestas }: { ids?: string[]; respuestas?: Respuestas }) {
  const [abierto, setAbierto] = useState<string | null>(ids?.length === 1 ? ids[0] : null);
  const lista = ids ? PLANTILLAS.filter((p) => ids.includes(p.id)) : PLANTILLAS;

  function bloque(p: Plantilla) {
    const esta = abierto === p.id;
    return (
      <li className="lb-doc" key={p.id}>
        <button type="button" aria-expanded={esta} onClick={() => setAbierto(esta ? null : p.id)}>
          <strong>{p.titulo}</strong>
          <span>{p.paraQue}</span>
        </button>
        {esta ? <Generador plantilla={p} inicial={respuestas ? prefill(p.id, respuestas) : undefined} /> : null}
      </li>
    );
  }

  if (ids) return <ul className="lb-doc-lista">{lista.map(bloque)}</ul>;
  return (
    <>
      {GRUPOS.map((g) => (
        <section key={g.libro} aria-label={g.titulo}>
          <h2 className="lb-grupo">{g.titulo}</h2>
          <ul className="lb-doc-lista">{lista.filter((p) => p.libro === g.libro).map(bloque)}</ul>
        </section>
      ))}
    </>
  );
}
