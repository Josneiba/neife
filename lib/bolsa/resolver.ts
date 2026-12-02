import { buscarYahoo, ETIQUETA_MERCADO } from "./busqueda";
import { sugerenciasLocales } from "./busqueda";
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
  const parecidas = sugerenciasLocales(txt, 4).map((s) => `${s.nombre} (${s.simbolo})`);
  return parecidas.length ? { ...r, sugerencias: parecidas } : r;
}
