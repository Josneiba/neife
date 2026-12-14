"use client";

import Link from "next/link";
import { useCallback, useId, useMemo, useRef, useState } from "react";
import { MercadoVivo } from "@/components/bolsa/MercadoVivo";
import { useAhora, useNoticias } from "@/components/inversion/useNoticias";
import { IDEAS, LEYES, periodoActual, ventana, type Idea } from "@/lib/inversion/ideas";
import type { TemaNoticias } from "@/lib/inversion/panorama";
import { haceTiempo } from "@/lib/inversion/tiempo";

type Pestana = "mercado" | "tratados" | "negocios" | "ideas";
type SubNegocios = Extract<TemaNoticias, "negocios" | "historias" | "eventos">;

const PESTANAS: { id: Pestana; texto: string }[] = [
  { id: "mercado", texto: "Mercado" },
  { id: "tratados", texto: "Tratados de Chile" },
  { id: "negocios", texto: "Negocios y emprendimiento" },
  { id: "ideas", texto: "Ideas y leyes" },
];

const SUBS: { id: SubNegocios; texto: string; vacio: string; pie: React.ReactNode }[] = [
  {
    id: "negocios",
    texto: "Noticias",
    vacio: "No pude traer noticias ahora. Prueba de nuevo en unos minutos.",
    pie: "Noticias de emprendimiento, pymes y startups en Chile. Neife no es autor ni respalda su contenido.",
  },
  {
    id: "historias",
    texto: "Cómo crecieron",
    vacio: "No encontré historias nuevas ahora. Prueba de nuevo en unos minutos.",
    pie: "Casos y experiencias de negocios que crecieron, según medios públicos. Sirven de inspiración: no garantizan resultados y cada negocio es distinto.",
  },
  {
    id: "eventos",
    texto: "Encuentros y convocatorias",
    vacio: "No encontré encuentros ni convocatorias nuevas ahora. Prueba de nuevo en unos minutos.",
    pie: (
      <>
        Ferias, talleres, rondas y convocatorias que mencionan los medios. Confirma fechas, costos y requisitos en la fuente oficial antes de inscribirte; también puedes mirar{" "}
        <a href="https://www.corfo.cl" target="_blank" rel="noopener noreferrer">Corfo</a> y{" "}
        <a href="https://www.sercotec.cl" target="_blank" rel="noopener noreferrer">Sercotec</a>.
      </>
    ),
  },
];

const POR_PAGINA = 6;

/**
 * Lista de noticias de un tema. Los «hace X» se actualizan solos cada minuto (con un único reloj compartido que se
 * detiene si la pestaña del navegador no se ve), el contenido se renueva cada 10 minutos y «Ver otras» muestra las
 * siguientes sin volver a pedir nada.
 */
function ListaNoticias({ tema, vacio, pie }: { tema: TemaNoticias; vacio: string; pie: React.ReactNode }) {
  const { cargando, actualizando, datos, error, actualizar } = useNoticias(tema);
  const ahora = useAhora();
  const [pagina, setPagina] = useState(0);
  const noticias = datos?.noticias ?? [];
  const paginas = Math.max(1, Math.ceil(noticias.length / POR_PAGINA));
  const visibles = useMemo(() => {
    const p = pagina % paginas;
    return noticias.slice(p * POR_PAGINA, p * POR_PAGINA + POR_PAGINA);
  }, [noticias, pagina, paginas]);
  const ref = ahora || Date.now();

  return (
    <div className="pan-noticias">
      {cargando ? <p className="pan-estado" role="status">Buscando en la web…</p> : null}
      {error ? <p className="pan-estado" role="status">{error}{noticias.length ? " Se conservan los datos anteriores." : ""}</p> : null}
      {!cargando && !noticias.length ? <p className="pan-estado" role="status">{vacio}</p> : null}
      {noticias.length ? (
        <>
          <ul className="pan-lista">
            {visibles.map((n) => (
              <li key={n.url}>
                <a href={n.url} target="_blank" rel="noopener noreferrer">
                  <span className="pan-titulo">{n.titulo}</span>
                  <small>{n.fuente}{n.fecha ? ` · ${haceTiempo(n.fecha, ref)}` : ""}</small>
                </a>
              </li>
            ))}
          </ul>
          <div className="pan-controles">
            <span className="pan-actualizado" role="status" aria-live="polite">
              {actualizando ? "Actualizando…" : datos?.actualizado ? `Actualizado ${haceTiempo(datos.actualizado, ref)}` : ""}
            </span>
            {paginas > 1 ? (
              <button type="button" className="pan-boton" onClick={() => setPagina((p) => (p + 1) % paginas)}>
                Ver otras ({(pagina % paginas) + 1}/{paginas})
              </button>
            ) : null}
            <button type="button" className="pan-boton" onClick={() => { setPagina(0); actualizar(); }} disabled={actualizando}>
              Actualizar
            </button>
          </div>
        </>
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
          <li key={i.id}>
            {i.etiqueta ? <em className="pan-etiqueta">{i.etiqueta}</em> : null}
            <b>{i.titulo}</b>
            <span>{i.texto}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Ideas y leyes que rotan: el conjunto cambia solo cada 6 horas y con «Mostrar otras» se avanza a las siguientes,
 * sin repetir hasta recorrer todo. Todo se calcula en el navegador, sin pedir nada al servidor.
 */
function IdeasRotativas() {
  const ahora = useAhora();
  const periodo = periodoActual(ahora);
  const [paso, setPaso] = useState(0);
  const ideas = useMemo(() => ventana(IDEAS, 5, periodo, paso), [periodo, paso]);
  const leyes = useMemo(() => ventana(LEYES, 4, periodo, paso), [periodo, paso]);
  return (
    <div className="pan-doble">
      <Tarjetas titulo="Ideas para tu negocio" items={ideas} />
      <Tarjetas titulo="Leyes que conviene conocer" items={leyes} />
      <div className="pan-controles pan-ancho">
        <span className="pan-actualizado">{IDEAS.length} ideas y {LEYES.length} leyes · cambian solas durante el día</span>
        <button type="button" className="pan-boton" onClick={() => setPaso((p) => p + 1)}>Mostrar otras</button>
      </div>
      <p className="pan-pie pan-ancho">Contenido general y educativo, no es asesoría legal ni tributaria. Busca cada ley por su número en <a href="https://www.bcn.cl/leychile/" target="_blank" rel="noopener noreferrer">LeyChile</a>.</p>
    </div>
  );
}

function Negocios() {
  const [sub, setSub] = useState<SubNegocios>("negocios");
  const actual = SUBS.find((s) => s.id === sub)!;
  return (
    <>
      <div className="pan-subtabs" role="group" aria-label="Qué quieres ver de negocios">
        {SUBS.map((s) => (
          <button key={s.id} type="button" className="pan-chip" aria-pressed={sub === s.id} onClick={() => setSub(s.id)}>{s.texto}</button>
        ))}
      </div>
      <ListaNoticias key={sub} tema={sub} vacio={actual.vacio} pie={actual.pie} />
    </>
  );
}

/**
 * Panel de la portada de Inversión. Cuatro pestañas que se deslizan de lado a lado en el teléfono:
 * Mercado (la cinta y las pestañas de cotizaciones de siempre, con divisas), noticias de tratados comerciales de Chile,
 * negocios y emprendimiento (noticias, historias de negocios que crecieron y encuentros o convocatorias, todo buscado en la
 * web y renovado solo) e ideas y leyes que rotan. Contenido educativo, no asesoría.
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
        {activa === "negocios" ? <Negocios /> : null}
        {activa === "ideas" ? <IdeasRotativas /> : null}
      </div>
    </section>
  );
}
