"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ACTIVOS_POR_PAGINA, paginaMovimientos } from "@/lib/bolsa/paginacion-movimientos";
import type { CategoriaMov, Movimiento } from "@/lib/bolsa/movimientos";

const n = (x: number, d: number) => x.toLocaleString("es-CL", { minimumFractionDigits: d, maximumFractionDigits: d });
const decs = (p: number) => (p < 1 ? 5 : p < 10 ? 3 : p < 1000 ? 2 : 0);
const ROTA_MS = 6000;

function Mini({ serie, sube }: { serie: number[]; sube: boolean }) {
  const mn = Math.min(...serie), mx = Math.max(...serie), r = mx - mn || 1;
  const pts = serie.map((y, i) => `${((i * 64) / Math.max(1, serie.length - 1)).toFixed(1)},${(28 - ((y - mn) / r) * 26).toFixed(1)}`).join(" ");
  return <svg className="mv-mini" viewBox="0 0 64 30" aria-hidden="true"><polyline fill="none" strokeWidth="1.6" stroke={sube ? "var(--sb-sube)" : "var(--sb-baja)"} points={pts} /></svg>;
}

function Fila({ m }: { m: Movimiento }) {
  const sube = m.cambioPct >= 0;
  return (
    <Link className="mv-fila" href={`/inversion/analizar?q=${encodeURIComponent(m.q)}`} prefetch={false}>
      <span className="mv-id"><b>{m.simbolo}</b><small>{m.nombre}</small></span>
      <Mini serie={m.serie} sube={sube} />
      <span className="mv-precio num">{n(m.precio, decs(m.precio))}</span>
      <span className="mv-cambio num" data-sube={sube}>{sube ? "▲ +" : "▼ −"}{n(Math.abs(m.cambioPct), 2)} %</span>
    </Link>
  );
}

/**
 * «Mercado ahora»: pestañas por tema que rotan solas cada 6 s y páginas de activos que avanzan en cada vuelta. La
 * rotación se detiene al pasar el mouse, al enfocar o si la persona elige una pestaña. Sin datos: no muestra nada.
 */
export function MercadoVivo({ cinta = false, titulo = "Mercado ahora", embebido = false }: { cinta?: boolean; titulo?: string; embebido?: boolean }) {
  const [cats, setCats] = useState<CategoriaMov[] | null>(null);
  const [i, setI] = useState(0);
  const [ciclo, setCiclo] = useState(0);
  const [avances, setAvances] = useState<Record<string, number>>({});
  const [fija, setFija] = useState(false);
  const [encima, setEncima] = useState(false);
  const caja = useRef<HTMLElement>(null);
  const vueltas = useRef(0);

  useEffect(() => {
    const c = new AbortController();
    void fetch("/api/inversion/movimientos", { signal: c.signal })
      .then((r) => r.json() as Promise<{ categorias?: CategoriaMov[] }>)
      .then((j) => setCats(Array.isArray(j.categorias) ? j.categorias : []))
      .catch((e: unknown) => { if (!(e instanceof Error && e.name === "AbortError")) setCats([]); });
    return () => c.abort();
  }, []);

  const hay = cats?.length ?? 0;
  useEffect(() => {
    if (hay < 2 || fija || encima) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      setI((x) => (x + 1) % hay);
      vueltas.current++;
      if (vueltas.current % hay === 0) setCiclo((x) => x + 1);
    }, ROTA_MS);
    return () => clearInterval(id);
  }, [hay, fija, encima]);

  if (cats === null) return <section className={`mv${embebido ? " mv-embebido" : ""}`} aria-busy="true" aria-label={titulo}><div className="mv-tit">{embebido ? null : <span>{titulo}</span>}</div><p className="mv-vacio" role="status">Consultando el mercado…</p></section>;
  if (!cats.length) return null;
  const cat = cats[Math.min(i, cats.length - 1)]!;
  const paginas = Math.max(1, Math.ceil(cat.items.length / ACTIVOS_POR_PAGINA));
  const pagina = ((ciclo + (avances[cat.id] ?? 0)) % paginas + paginas) % paginas;
  const items = paginaMovimientos(cat.items, pagina);
  const desde = pagina * ACTIVOS_POR_PAGINA;
  const todas = [...new Map(cats.flatMap((c) => c.items.slice(0, 3)).map((m) => [m.q, m])).values()];

  return (
    <>
      {cinta ? (
        <div className="mv-cinta" aria-hidden="true">
          <div className="mv-cinta-i">
            {[0, 1].map((k) => todas.map((m) => <span key={`${k}-${m.q}`}><b>{m.simbolo}</b>{n(m.precio, decs(m.precio))} <i data-sube={m.cambioPct >= 0}>{m.cambioPct >= 0 ? "▲" : "▼"} {n(Math.abs(m.cambioPct), 1)}%</i></span>))}
          </div>
        </div>
      ) : null}
      <section className={`mv${embebido ? " mv-embebido" : ""}`} ref={caja} aria-label={titulo} onMouseEnter={() => setEncima(true)} onMouseLeave={() => setEncima(false)} onFocusCapture={() => setEncima(true)} onBlurCapture={() => setEncima(false)}>
        <div className="mv-tit">
          {embebido ? null : <span>{titulo}</span>}
          <div className="mv-cats" role="tablist" aria-label="Tema del mercado">
            {cats.map((c, k) => <button key={c.id} type="button" role="tab" aria-selected={k === i} onClick={() => { setI(k); setFija(true); }}>{c.nombre}</button>)}
          </div>
        </div>
        <div className="mv-barra" aria-hidden="true">{!fija && !encima && hay > 1 ? <i key={`${cat.id}`} /> : null}</div>
        <div className="mv-filas" key={`${cat.id}-${pagina}`} role="tabpanel">{items.map((m) => <Fila key={m.q} m={m} />)}</div>
        {paginas > 1 ? (
          <div className="mv-paginacion">
            <span aria-live="polite">Activos {desde + 1}–{Math.min(desde + ACTIVOS_POR_PAGINA, cat.items.length)} de {cat.items.length} · página {pagina + 1} de {paginas}</span>
            <button type="button" onClick={() => setAvances((actuales) => ({ ...actuales, [cat.id]: (actuales[cat.id] ?? 0) + 1 }))}>
              Ver otros activos
            </button>
          </div>
        ) : null}
        <p className="mv-nota">Datos públicos con posible retraso. Toca un activo para analizarlo.</p>
      </section>
    </>
  );
}
