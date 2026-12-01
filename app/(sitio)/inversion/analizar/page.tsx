import type { Metadata } from "next";
import Link from "next/link";
import { BarraEnlace } from "@/components/bolsa/BarraEnlace";
import { ResultadoAutomatico } from "@/components/bolsa/ResultadoAutomatico";
import { reconocer, type Activo } from "@/lib/bolsa/enlace";
import { esHorizonte } from "@/lib/bolsa/fuentes";
import type { Horizonte } from "@/lib/bolsa/tipos";

export const metadata: Metadata = {
  title: "Analizar un activo",
  description: "Pega un enlace o escribe un símbolo: míralo en vivo dentro de Neife y deja que el motor lo lea al lado. Herramienta educativa.",
};

type Params = Record<string, string | string[] | undefined>;
const primero = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const HORIZONTES: { id: Horizonte; texto: string }[] = [
  { id: "intradia", texto: "Día a día" },
  { id: "swing", texto: "Días a semanas" },
  { id: "largo", texto: "Largo plazo" },
];
const EJEMPLOS = [
  { texto: "Apple", q: "AAPL" },
  { texto: "Bitcoin", q: "BTC-USD" },
  { texto: "SPY", q: "SPY" },
  { texto: "Ejemplo con datos ficticios", q: "demo" },
];
export default async function PaginaAnalizar({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const q = (primero(sp.q) ?? "").trim();
  const hq = primero(sp.h);
  let horizonte: Horizonte = esHorizonte(hq) ? hq : "swing";
  const divN = Number((primero(sp.d) ?? "").replace(",", "."));
  const dividendo = Number.isFinite(divN) && divN > 0 ? divN : null;

  if (!q) {
    return (
      <div className="ana">
        <div className="ana-vacio ana-market-empty">
          <Link href="/inversion" className="ana-volver">← Inversión</Link>
          <h1>Mercado</h1>
          <p>Busca una acción, ETF, criptomoneda o par de divisas. El gráfico y las herramientas de análisis se mantienen en el mismo espacio.</p>
          <BarraEnlace grande enfocar />
          <p className="ana-chips">
            {EJEMPLOS.map((e) => <Link key={e.q} href={`/inversion/analizar?q=${encodeURIComponent(e.q)}`} prefetch={false}>{e.texto}</Link>)}
          </p>
          <p className="ana-privacidad">La búsqueda aparece temporalmente en la dirección del navegador; Neife no la guarda en tu cuenta. Los sitios externos aplican sus propias políticas.</p>
        </div>
      </div>
    );
  }

  const demo = q.toLowerCase() === "demo";
  const r = demo ? null : reconocer(q);
  const activo: Activo | null = demo
    ? { entrada: q, sitio: null, urlOriginal: null, simbolo: "DEMO", mercado: "accion", tv: "", datos: null }
    : r && r.ok ? r.activo : null;
  const aviso: string[] = [];
  if (r && !r.ok) aviso.push(r.error);
  if (activo?.datos?.fuente === "stooq" && horizonte === "intradia") {
    horizonte = "swing";
    aviso.push("Las acciones y ETF solo tienen velas diarias en las fuentes gratuitas: se muestra «Días a semanas».");
  }

  const tv = activo?.tv || null;
  const urlPagina = r?.ok === true ? r.activo.urlOriginal : null;
  const urlExterna = r && !r.ok ? r.urlOriginal : null;
  const abrirEn = urlPagina
    ? { texto: "Abrir página original", href: urlPagina }
    : tv
      ? { texto: "Abrir en TradingView", href: `https://www.tradingview.com/chart/?symbol=${encodeURIComponent(tv)}` }
      : urlExterna
        ? { texto: "Abrir enlace externo", href: urlExterna }
        : null;

  return (
    <div className="ana">
      <header className="ana-market-top">
        <Link href="/inversion" className="ana-volver">← Inversión</Link>
        <div className="ana-market-heading">
          <div>
            <h1>Mercado</h1>
            <p>Gráfico, movimiento y herramientas de análisis; fundamentos para acciones cuando haya cifras disponibles.</p>
          </div>
        </div>
        <div className="ana-market-controls">
          <BarraEnlace valor={q} horizonte={horizonte} />
          <nav className="ana-horizontes" aria-label="Horizonte de análisis">
            {HORIZONTES.map((h) => (
              <Link key={h.id} href={`/inversion/analizar?q=${encodeURIComponent(q)}&h=${h.id}${dividendo ? `&d=${dividendo}` : ""}`} aria-current={h.id === horizonte ? "true" : undefined} prefetch={false}>{h.texto}</Link>
            ))}
          </nav>
        </div>
      </header>
      <ResultadoAutomatico
        activo={activo}
        demo={demo}
        horizonte={horizonte}
        dividendo={dividendo}
        q={q}
        avisoInicial={aviso}
        tv={tv}
        abrirEn={abrirEn}
      />
    </div>
  );
}
