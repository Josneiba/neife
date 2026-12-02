"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Sugerencia } from "@/lib/bolsa/busqueda";
import type { Horizonte } from "@/lib/bolsa/tipos";

const ETQ: Record<Sugerencia["mercado"], string> = { accion: "Acción", etf: "ETF", cripto: "Cripto", divisa: "Divisa", materia: "Materia prima", indice: "Índice" };

/**
 * Campo único: pega un enlace o escribe un nombre o símbolo («oro», «dólar», «apple», «BTC-USD»).
 * Con JavaScript muestra sugerencias mientras escribes; sin JavaScript sigue funcionando como formulario GET.
 */
export function BarraEnlace({ valor = "", horizonte, grande = false, enfocar = false }: {
  valor?: string; horizonte?: Horizonte; grande?: boolean; enfocar?: boolean;
}) {
  const router = useRouter();
  const id = useId();
  const [texto, setTexto] = useState(valor);
  const [lista, setLista] = useState<Sugerencia[]>([]);
  const [abierta, setAbierta] = useState(false);
  const [activa, setActiva] = useState(-1);
  const [buscando, setBuscando] = useState(false);
  const caja = useRef<HTMLFormElement>(null);

  useEffect(() => { setTexto(valor); }, [valor]);

  useEffect(() => {
    const q = texto.trim();
    if (q.length < 2 || /^https?:\/\//i.test(q) || q === valor) { setLista([]); setBuscando(false); return; }
    const c = new AbortController();
    setBuscando(true);
    const t = setTimeout(() => {
      void fetch(`/api/inversion/buscar?q=${encodeURIComponent(q)}`, { signal: c.signal })
        .then((r) => r.json() as Promise<{ ok?: boolean; sugerencias?: Sugerencia[] }>)
        .then((j) => { setLista(Array.isArray(j.sugerencias) ? j.sugerencias.slice(0, 8) : []); setActiva(-1); setBuscando(false); })
        .catch((e: unknown) => { if (!(e instanceof Error && e.name === "AbortError")) setBuscando(false); });
    }, 220);
    return () => { clearTimeout(t); c.abort(); };
  }, [texto, valor]);

  useEffect(() => {
    const fuera = (e: MouseEvent) => { if (caja.current && !caja.current.contains(e.target as Node)) setAbierta(false); };
    document.addEventListener("mousedown", fuera);
    return () => document.removeEventListener("mousedown", fuera);
  }, []);

  const ir = (q: string) => {
    setAbierta(false);
    router.push(`/inversion/analizar?q=${encodeURIComponent(q)}${horizonte ? `&h=${horizonte}` : ""}`);
  };
  const visible = abierta && lista.length > 0;

  return (
    <form ref={caja} method="get" action="/inversion/analizar" className={`ana-barra${grande ? " ana-barra-grande" : ""}`} role="search">
      <label className="ana-sr" htmlFor={`${id}-q`}>Enlace, nombre o símbolo</label>
      <div className="ana-combo">
        <input
          id={`${id}-q`} name="q" type="text" value={texto} required maxLength={500} autoFocus={enfocar}
          placeholder="Busca por nombre o símbolo: oro, dólar, Apple, BTC-USD… o pega un enlace"
          autoComplete="off" spellCheck={false}
          role="combobox" aria-expanded={visible} aria-controls={`${id}-lista`} aria-autocomplete="list" aria-activedescendant={visible && activa >= 0 ? `${id}-o${activa}` : undefined}
          onChange={(e) => { setTexto(e.target.value); setAbierta(true); }}
          onFocus={() => setAbierta(true)}
          onKeyDown={(e) => {
            if (e.key === "Escape") { setAbierta(false); return; }
            if (!lista.length) return;
            if (e.key === "ArrowDown") { e.preventDefault(); setAbierta(true); setActiva((a) => (a + 1) % lista.length); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setAbierta(true); setActiva((a) => (a <= 0 ? lista.length - 1 : a - 1)); }
            else if (e.key === "Enter" && visible && activa >= 0) { e.preventDefault(); ir(lista[activa]!.simbolo); }
          }}
        />
        {visible ? (
          <ul id={`${id}-lista`} role="listbox" className="ana-sugerencias" aria-label="Sugerencias">
            {lista.map((s, i) => (
              <li key={`${s.simbolo}-${i}`} id={`${id}-o${i}`} role="option" aria-selected={i === activa} onMouseDown={(e) => { e.preventDefault(); ir(s.simbolo); }} onMouseEnter={() => setActiva(i)}>
                <b>{s.simbolo}</b>
                <span className="ana-sug-nombre">{s.nombre}</span>
                <span className="ana-sug-etq">{ETQ[s.mercado]}</span>
                {s.detalle ? <small>{s.detalle}</small> : null}
              </li>
            ))}
          </ul>
        ) : null}
        {buscando && !visible ? <span className="ana-combo-estado" role="status">Buscando…</span> : null}
      </div>
      {horizonte ? <input type="hidden" name="h" value={horizonte} /> : null}
      <button type="submit" className="ana-boton">Analizar</button>
    </form>
  );
}
