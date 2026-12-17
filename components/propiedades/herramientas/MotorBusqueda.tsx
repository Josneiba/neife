"use client";

import { useMemo, useState } from "react";
import type { DefBusqueda, Termino } from "@/lib/propiedades/herramientas/tipos";
import { sinTildes } from "@/lib/propiedades/herramientas/texto";
import { Icono } from "@/components/Iconos";

function Glosario({ terminos }: { terminos: Termino[] }) {
  const [q, setQ] = useState("");
  const lista = useMemo(() => {
    const palabras = sinTildes(q).toLowerCase().split(/\s+/).filter(Boolean);
    const ordenados = [...terminos].sort((a, b) => a.termino.localeCompare(b.termino, "es"));
    if (!palabras.length) return ordenados;
    return ordenados.filter((t) => {
      const pajar = sinTildes(`${t.termino} ${t.definicion} ${t.ejemplo}`).toLowerCase();
      return palabras.every((p) => pajar.includes(p));
    });
  }, [q, terminos]);
  return (
    <div className="pr-busqueda">
      <div className="pr-campo">
        <label className="pr-etiqueta" htmlFor="gl-q">Busca un término</label>
        <div className="pr-entrada pr-entrada-prefijo">
          <span aria-hidden="true"><Icono nombre="buscar" tam={18} /></span>
          <input id="gl-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="garantía, hipoteca, desahucio…" autoComplete="off" />
        </div>
      </div>
      <p className="pr-ayuda" role="status" aria-live="polite">{lista.length} de {terminos.length} términos</p>
      {lista.length === 0 ? <p className="pr-aviso pr-aviso-info">No encontré ese término. Prueba con otra palabra o pregunta en el Asistente.</p> : null}
      <dl className="pr-glosario">
        {lista.map((t) => (
          <div key={t.termino}>
            <dt>{t.termino}</dt>
            <dd>{t.definicion}<small>Ejemplo: {t.ejemplo}</small></dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

type Articulo = { id: number; norma: string; numero: string; texto: string; fuente: string; version: string };

function Asistente() {
  const [p, setP] = useState("");
  const [cargando, setCargando] = useState(false);
  const [res, setRes] = useState<{ articulos: Articulo[]; tiene18101: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function preguntar() {
    setCargando(true);
    setError(null);
    setRes(null);
    try {
      const r = await fetch("/api/propiedades/asistente", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pregunta: p }) });
      const j = (await r.json()) as { articulos?: Articulo[]; tiene18101?: boolean; error?: string };
      if (!r.ok) throw new Error(j.error ?? "No se pudo consultar.");
      setRes({ articulos: j.articulos ?? [], tiene18101: j.tiene18101 === true });
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo consultar.");
    } finally {
      setCargando(false);
    }
  }

  return (
    <div className="pr-busqueda">
      <div className="pr-campo">
        <label className="pr-etiqueta" htmlFor="as-q">Tu pregunta</label>
        <textarea id="as-q" rows={3} maxLength={400} value={p} onChange={(e) => setP(e.target.value)} placeholder="Ej.: ¿Puede el arrendador cortarme la luz si me atraso?" />
      </div>
      <div className="pr-acciones">
        <button type="button" className="pr-btn" disabled={cargando || p.trim().length < 8} onClick={preguntar}>
          <Icono nombre="buscar" tam={18} /> {cargando ? "Buscando…" : "Buscar en la ley"}
        </button>
      </div>
      <p className="pr-ayuda">Tu consulta se envía al servidor de Neife para buscar en la biblioteca de leyes; no se guarda. No es un chat ni genera respuestas: muestra los artículos encontrados y su fuente.</p>
      {error ? <p className="pr-aviso pr-aviso-atencion" role="alert"><strong>Atención: </strong>{error}</p> : null}
      {res ? (
        <div role="status" aria-live="polite">
          {!res.tiene18101 ? <p className="pr-aviso pr-aviso-atencion"><strong>Atención: </strong>La Ley 18.101 (arriendo de predios urbanos) aún no está cargada en la biblioteca, por lo que estos resultados pueden no incluirla.</p> : null}
          {res.articulos.length === 0 ? <p className="pr-aviso pr-aviso-info">No encontré artículos relacionados. Prueba con otras palabras.</p> : null}
          <ul className="pr-articulos">
            {res.articulos.map((a) => (
              <li key={a.id}>
                <p className="pr-articulo-titulo"><strong>{a.norma}, art. {a.numero}</strong></p>
                <p>{a.texto}</p>
                <p className="pr-ayuda">Fuente: {a.fuente} · versión {a.version}</p>
              </li>
            ))}
          </ul>
          {res.articulos.length ? <p className="pr-aviso pr-aviso-info"><strong>Dato: </strong>Es el texto de la ley, no una opinión sobre tu caso. Si hay plazos o montos importantes, consulta a un abogado.</p> : null}
        </div>
      ) : null}
    </div>
  );
}

export function MotorBusqueda({ def }: { def: DefBusqueda }) {
  return def.fuente === "glosario" ? <Glosario terminos={def.terminos} /> : <Asistente />;
}
