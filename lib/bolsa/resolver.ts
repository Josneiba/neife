import { buscarYahoo, ETIQUETA_MERCADO } from "./busqueda";
import { sugerenciasLocales } from "./busqueda";
import { buscarTradingView } from "./tradingview";
import { reconocer, type Activo, type Reconocido } from "./enlace";

/**
 * Como `reconocer`, pero si no entiende la entrada pregunta al buscador de Yahoo («microsoft», «banco itau»…) y toma el
 * primer resultado. Solo se usa en el servidor, para páginas que llegan con ?q=… escrito a mano.
 */
export async function resolverEntrada(entrada: string): Promise<Reconocido & { aviso?: string; sugerencias?: string[] }> {
  const r = reconocer(entrada);
  if (r.ok) return r;
  const txt = entrada.trim();
  if (!txt || txt.length > 60 || /^https?:\/\//i.test(txt) || /\s{2,}/.test(txt)) return r;
  const { cotizaciones } = await buscarYahoo(txt);
  const primera = cotizaciones[0];
  if (primera) {
    const base = reconocer(primera.simbolo);
    if (base.ok) {
      const activo: Activo = { ...base.activo, entrada: txt, mercado: primera.mercado, nombre: primera.nombre };
      return { ok: true, activo, aviso: `Busqué «${txt}» y encontré ${primera.nombre} (${primera.simbolo}, ${ETIQUETA_MERCADO[primera.mercado].toLowerCase()}). Si no era esa, afina la búsqueda.` };
    }
  }
  // Yahoo no lo conoce: se prueba con TradingView. Si el símbolo se puede traducir a Yahoo, hay datos; si no, solo gráfico.
  const [tv] = await buscarTradingView(txt, 1);
  if (tv) {
    const base = tv.yahoo ? reconocer(tv.yahoo) : null;
    const activo: Activo = base && base.ok
      ? { ...base.activo, entrada: txt, mercado: tv.mercado, nombre: tv.nombre, tv: tv.tv }
      : { entrada: txt, sitio: null, urlOriginal: null, simbolo: tv.simbolo, mercado: tv.mercado, tv: tv.tv, datos: null, nombre: tv.nombre, sinDatos: "Encontré este símbolo en TradingView, pero no hay velas gratuitas para el análisis automático. El gráfico de TradingView sí está disponible." };
    return { ok: true, activo, aviso: `Busqué «${txt}» en TradingView y encontré ${tv.nombre} (${tv.tv}). Si no era ese, afina la búsqueda.` };
  }
  const parecidas = sugerenciasLocales(txt, 4).map((s) => `${s.nombre} (${s.simbolo})`);
  return parecidas.length ? { ...r, sugerencias: parecidas } : r;
}
