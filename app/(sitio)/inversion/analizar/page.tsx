import type { Metadata } from "next";
import Link from "next/link";
import { BarraEnlace } from "@/components/bolsa/BarraEnlace";
import { ResultadoAutomatico } from "@/components/bolsa/ResultadoAutomatico";
import { type Activo } from "@/lib/bolsa/enlace";
import { resolverEntrada } from "@/lib/bolsa/resolver";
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
  { texto: "Oro", q: "oro" },
  { texto: "Dólar / peso chileno", q: "USDCLP" },
  { texto: "Apple", q: "AAPL" },
  { texto: "Bitcoin", q: "BTC-USD" },
  { texto: "S&P 500", q: "SPY" },
  { texto: "IPSA", q: "IPSA" },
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
        <div className="ana-vacio">
          <p className="ana-kicker">Mercado</p>
          <h1>Analiza un activo</h1>
          <p>Busca por nombre o símbolo: acciones, ETF, criptomonedas, divisas, oro y otras materias primas, e índices. Verás el gráfico en grande y los motores de lectura al lado.</p>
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
  const r = demo ? null : await resolverEntrada(q);
  const activo: Activo | null = demo
    ? { entrada: q, sitio: null, urlOriginal: null, simbolo: "DEMO", mercado: "accion", tv: "", datos: null }
    : r && r.ok ? r.activo : null;
  const aviso: string[] = [];
  if (r && !r.ok) {
    aviso.push(r.error);
    if (r.sugerencias?.length) aviso.push(`¿Quisiste decir: ${r.sugerencias.join(", ")}?`);
  }
  if (r?.ok && r.aviso) aviso.push(r.aviso);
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
      <header className="ana-tope">
        <BarraEnlace valor={q} horizonte={horizonte} />
        <nav className="ana-horizontes" aria-label="Horizonte de análisis">
          {HORIZONTES.map((h) => (
            <Link key={h.id} href={`/inversion/analizar?q=${encodeURIComponent(q)}&h=${h.id}${dividendo ? `&d=${dividendo}` : ""}`} aria-current={h.id === horizonte ? "true" : undefined} prefetch={false}>{h.texto}</Link>
          ))}
        </nav>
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
