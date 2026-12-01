import type { Horizonte } from "@/lib/bolsa/tipos";

/** Campo único: pega un enlace o escribe un símbolo. Funciona sin JavaScript (formulario GET). */
export function BarraEnlace({ valor = "", horizonte, grande = false, enfocar = false }: {
  valor?: string;
  horizonte?: Horizonte;
  grande?: boolean;
  enfocar?: boolean;
}) {
  return (
    <form method="get" action="/inversion/analizar" className={`ana-barra${grande ? " ana-barra-grande" : ""}`} role="search">
      <label className="ana-sr" htmlFor="ana-q">Enlace o símbolo</label>
      <input id="ana-q" name="q" type="text" defaultValue={valor} placeholder="Pega un enlace (TradingView, Yahoo Finance…) o escribe AAPL, BTC-USD" autoComplete="off" spellCheck={false} maxLength={500} required autoFocus={enfocar} />
      {horizonte ? <input type="hidden" name="h" value={horizonte} /> : null}
      <button type="submit" className="ana-boton">Analizar</button>
    </form>
  );
}
