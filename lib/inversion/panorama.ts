import { parseRss, type Noticia } from "@/lib/bolsa/empresa";

/**
 * Noticias del panel «¿Qué quieres mirar hoy?» de Inversión. Igual que las noticias de cada empresa: RSS público de
 * Google Noticias en español (Chile), sin claves ni cuentas. Si la fuente no responde, la lista queda vacía y la
 * pantalla lo dice; nunca se inventa una noticia.
 */
export type TemaNoticias = "tratados" | "negocios";

const CONSULTAS: Record<TemaNoticias, string> = {
  tratados: '("tratado de libre comercio" OR "acuerdo comercial" OR "acuerdo de asociación" OR aranceles) Chile when:30d',
  negocios: '(emprendimiento OR emprendedores OR pymes OR startups OR "nuevos negocios") Chile when:14d',
};

export const esTema = (x: unknown): x is TemaNoticias => x === "tratados" || x === "negocios";

export async function traerNoticiasPanorama(tema: TemaNoticias): Promise<Noticia[]> {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(CONSULTAS[tema])}&hl=es-419&gl=CL&ceid=CL:es-419`;
  const control = new AbortController();
  const timer = setTimeout(() => control.abort(), 6000);
  try {
    const r = await fetch(url, {
      headers: { "user-agent": "Mozilla/5.0 (compatible; NeifeBot/1.0; herramienta educativa)", accept: "application/rss+xml, application/xml, text/xml" },
      signal: control.signal,
      next: { revalidate: 900 },
    });
    if (!r.ok) return [];
    const xml = (await r.text()).slice(0, 600_000);
    const vistos = new Set<string>();
    return parseRss(xml, 20)
      .filter((n) => { const k = n.titulo.toLowerCase().slice(0, 60); if (vistos.has(k)) return false; vistos.add(k); return true; })
      .sort((a, b) => (b.fecha ?? 0) - (a.fecha ?? 0))
      .slice(0, 8);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Ideas y leyes para hacer negocios. Es contenido fijo y general (no depende de una fuente en vivo): orienta qué mirar,
 * no recomienda nada. Las leyes se citan por número para que se puedan buscar en LeyChile (bcn.cl/leychile).
 */
export type Idea = { id: string; titulo: string; texto: string };
export const IDEAS: Idea[] = [
  { id: "validar", titulo: "Valida antes de gastar", texto: "Antes de arrendar o producir, vende a 5 personas reales. Si nadie paga, el problema es la oferta, no el capital." },
  { id: "caja", titulo: "Mira la caja, no solo las ventas", texto: "Un negocio rentable puede quedarse sin plata si cobra tarde. Calcula cuántos días pasan entre pagar y cobrar." },
  { id: "separar", titulo: "Separa tu plata de la del negocio", texto: "Una cuenta propia para el negocio ordena tus números y facilita impuestos, créditos y socios." },
  { id: "formalizar", titulo: "Formalizar también protege", texto: "Con inicio de actividades puedes emitir documentos, postular a fondos y contratar con empresas que lo exigen." },
  { id: "red", titulo: "Pregunta por apoyos públicos", texto: "Corfo, Sercotec y los centros de negocios ofrecen asesoría, cofinanciamiento y capacitaciones. Revisa requisitos y plazos en sus sitios." },
];
export const LEYES: Idea[] = [
  { id: "empresa-un-dia", titulo: "Ley 20.659 · Empresa en un día", texto: "Permite constituir, modificar y disolver sociedades por internet, de forma simplificada y con firma electrónica." },
  { id: "pago-30", titulo: "Ley 21.131 · Pago a 30 días", texto: "Fija el plazo de pago entre empresas en 30 días desde la recepción de la factura, con reglas para pactar excepciones." },
  { id: "pyme", titulo: "Ley 20.416 · Estatuto de las empresas de menor tamaño", texto: "Define qué es una micro, pequeña y mediana empresa y reúne reglas especiales para ellas." },
  { id: "pro-pyme", titulo: "Ley 21.210 · Modernización tributaria", texto: "Creó regímenes tributarios simplificados para pymes. Conviene revisar con un contador cuál te acomoda." },
  { id: "inversion-ext", titulo: "Ley 20.848 · Marco de inversión extranjera", texto: "Regula cómo entra capital extranjero a Chile y qué derechos y obligaciones tiene quien lo invierte." },
];
