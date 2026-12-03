"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { MercadoVivo } from "@/components/bolsa/MercadoVivo";
import { IDEAS, LEYES, type Idea, type TemaNoticias } from "@/lib/inversion/panorama";

type Noticia = { titulo: string; fuente: string; fecha: number | null; url: string };
type Pestana = "mercado" | "tratados" | "negocios" | "ideas";
type Carga = { estado: "cargando" } | { estado: "listo"; noticias: Noticia[] };

const PESTANAS: { id: Pestana; texto: string }[] = [
  { id: "mercado", texto: "Mercado" },
  { id: "tratados", texto: "Tratados de Chile" },
  { id: "negocios", texto: "Negocios y emprendimiento" },
  { id: "ideas", texto: "Ideas y leyes" },
];

const hace = (f: number | null): string => {
  if (!f) return "";
  const h = Math.max(0, Math.round((Date.now() - f) / 36e5));
  if (h < 1) return "hace minutos";
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ayer" : `hace ${d} días`;
};

function ListaNoticias({ tema, vacio, pie }: { tema: TemaNoticias; vacio: string; pie: React.ReactNode }) {
  const [carga, setCarga] = useState<Carga>({ estado: "cargando" });
  useEffect(() => {
    const c = new AbortController();
    void fetch(`/api/inversion/noticias?tema=${tema}`, { signal: c.signal })
      .then((r) => r.json() as Promise<{ noticias?: Noticia[] }>)
      .then((j) => setCarga({ estado: "listo", noticias: Array.isArray(j.noticias) ? j.noticias : [] }))
      .catch((e: unknown) => { if (!(e instanceof Error && e.name === "AbortError")) setCarga({ estado: "listo", noticias: [] }); });
    return () => c.abort();
  }, [tema]);

  return (
    <div className="pan-noticias">
      {carga.estado === "cargando" ? <p className="pan-estado" role="status">Buscando noticias…</p> : null}
      {carga.estado === "listo" && !carga.noticias.length ? <p className="pan-estado" role="status">{vacio}</p> : null}
      {carga.estado === "listo" && carga.noticias.length ? (
        <ul className="pan-lista">
          {carga.noticias.map((n) => (
            <li key={n.url}>
              <a href={n.url} target="_blank" rel="noopener noreferrer">
                <span className="pan-titulo">{n.titulo}</span>
                <small>{n.fuente}{n.fecha ? ` · ${hace(n.fecha)}` : ""}</small>
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="pan-pie">{pie}</p>
    </div>
  );
}

function Tarjetas({ titulo, items }: { titulo: string; items: Idea[] }) {
  return (
    <section className="pan-bloque" aria-label={titulo}>
      <h3>{titulo}</h3>
      <ul className="pan-ideas">
        {items.map((i) => (
          <li key={i.id}><b>{i.titulo}</b><span>{i.texto}</span></li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Panel de la portada de Inversión. Cuatro pestañas que se deslizan de lado a lado en el teléfono:
 * Mercado (la cinta y las pestañas de cotizaciones de siempre, con divisas), noticias de tratados comerciales de Chile,
 * noticias de negocios y emprendimiento, e ideas y leyes para hacer negocios. Contenido educativo, no asesoría.
 */
export function PanoramaHoy() {
  const [activa, setActiva] = useState<Pestana>("mercado");
  const id = useId();
  const barra = useRef<HTMLDivElement>(null);

  const elegir = useCallback((p: Pestana) => {
    setActiva(p);
    const b = barra.current?.querySelector<HTMLElement>(`[data-p="${p}"]`);
    b?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, []);

  return (
    <section className="pan" aria-label="Qué hay hoy en inversión y negocios">
      <div className="pan-barra" role="tablist" aria-label="Qué quieres ver" ref={barra}>
        {PESTANAS.map((p) => (
          <button key={p.id} type="button" role="tab" data-p={p.id} id={`${id}-t-${p.id}`} aria-selected={activa === p.id} aria-controls={`${id}-p-${p.id}`} onClick={() => elegir(p.id)}>{p.texto}</button>
        ))}
      </div>

      <div className="pan-panel" role="tabpanel" id={`${id}-p-${activa}`} aria-labelledby={`${id}-t-${activa}`}>
        {activa === "mercado" ? <MercadoVivo cinta embebido /> : null}
        {activa === "tratados" ? (
          <ListaNoticias
            tema="tratados"
            vacio="No pude traer noticias ahora. Mientras, revisa los acuerdos vigentes de Chile."
            pie={<>Noticias de medios públicos sobre acuerdos comerciales y aranceles. <Link href="/inversion/tratados">Ver los acuerdos vigentes de Chile →</Link></>}
          />
        ) : null}
        {activa === "negocios" ? (
          <ListaNoticias
            tema="negocios"
            vacio="No pude traer noticias ahora. Prueba de nuevo en unos minutos."
            pie="Noticias de emprendimiento, pymes y startups en Chile. Neife no es autor ni respalda su contenido."
          />
        ) : null}
        {activa === "ideas" ? (
          <div className="pan-doble">
            <Tarjetas titulo="Ideas para tu negocio" items={IDEAS} />
            <Tarjetas titulo="Leyes que conviene conocer" items={LEYES} />
            <p className="pan-pie pan-ancho">Contenido general y educativo, no es asesoría legal ni tributaria. Busca cada ley por su número en <a href="https://www.bcn.cl/leychile/" target="_blank" rel="noopener noreferrer">LeyChile</a>.</p>
          </div>
        ) : null}
      </div>
    </section>
  );
}
