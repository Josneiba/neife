import { leerNumero } from "../inversion/simulador";

/**
 * Lee la descripción libre que escribe la persona y la desglosa: qué tipo de negocio parece, si presta un servicio o
 * vende productos, qué ofrece en concreto, por qué canal y qué cifras mencionó.
 *
 * Es un análisis DETERMINISTA con un léxico en español (sin IA generativa, sin red, sin guardar nada): el mismo texto da
 * siempre el mismo resultado y cada conclusión indica las palabras que la provocaron. Es una propuesta: la persona puede
 * corregir cada parte, y si no reconoce el rubro lo dice en vez de inventar uno.
 */
export type ModeloNegocio = "servicio" | "producto" | "mixto";
export type Canal = "online" | "local" | "domicilio" | "casa";
export type CampoCifra = "capital" | "inversion" | "precio" | "costosFijos" | "unidadesMes";

export type SectorDetectado = { id: string; puntos: number; palabras: string[] };
export type AnalisisIdea = {
  /** Muy poco texto para sacar conclusiones. */
  vacio: boolean;
  modelo: ModeloNegocio | null;
  /** Rubros con coincidencias, del más al menos probable. */
  sectores: SectorDetectado[];
  /** Rubro elegido solo si hay un ganador claro; si hay empate queda null y se muestran las opciones. */
  sector: string | null;
  confianza: "alta" | "media" | "ninguna";
  ofreces: string[];
  canales: Canal[];
  yaOpera: boolean;
  /** Montos que la persona escribió en su texto (son datos suyos, no nuestros). */
  cifras: Partial<Record<CampoCifra, number>>;
};

export const MIN_CARACTERES_IDEA = 8;
export const MAX_CARACTERES_IDEA = 600;

/** Minúsculas y sin tildes ni ñ, para comparar palabras. */
export const normalizar = (s: string): string => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/* Léxico por rubro. Cada entrada es el inicio de una palabra (cubre plurales y conjugaciones); con «=» al final debe ser la palabra exacta. */
const LEXICO: Record<string, string[]> = {
  cafeteria: ["cafe", "cafeter", "pasteler", "panader", "pan=", "panes=", "torta", "galleta", "kuchen", "helader", "helado", "reposter", "croissant", "muffin", "donut", "brownie", "chocolater", "bolleri", "cupcake"],
  comida: ["restaurant", "comida", "almuerzo", "cena=", "cenas=", "food truck", "foodtruck", "delivery", "sushi", "pizza", "hamburgues", "completo=", "completos=", "menu", "catering", "banquet", "cocina", "sandwich", "pollo", "parrill", "asado", "empanada", "fonda", "picada", "vianda", "fast food", "bar=", "pub=", "cervecer", "fuente de soda", "comedor"],
  tienda: ["tienda", "minimarket", "almacen", "ropa", "boutique", "libreri", "papeler", "ferreter", "abarrote", "kiosco", "quiosco", "bazar", "zapater", "jugueter", "regalo", "supermercado", "vestuario", "calzado", "accesorio", "joyeria", "bisuteria", "botilleria", "verduler", "fruter", "carnicer", "mascota", "local comercial"],
  online: ["online", "en linea", "internet", "ecommerce", "e-commerce", "comercio electronico", "instagram", "tiktok", "facebook", "pagina web", "sitio web", "tienda virtual", "marketplace", "mercadolibre", "mercado libre", "dropshipping", "shopify", "redes sociales", "whatsapp", "venta digital"],
  servicios: ["consultor", "asesor", "diseno", "disenad", "programa", "desarroll", "software", "contador", "contabilidad", "abogad", "clases", "curso", "profesor", "tutor", "ensenanza", "gasfiter", "electricist", "pintor", "pintura", "mudanza", "limpieza", "aseo", "jardin", "repar", "arregl", "fotograf", "video", "marketing", "publicidad", "traduc", "transporte", "flete", "cuidador", "cuidado de", "coaching", "terapia", "psicolog", "ingenier", "arquitect", "construccion", "mantencion", "instalacion", "seguridad", "lavado", "lavander", "tapicer", "cerrajer", "evento", "soporte", "tecnico", "mecanic"],
  belleza: ["peluquer", "barber", "manicur", "pedicur", "esmaltad", "estetica", "masaje", "spa=", "gimnasio", "gym=", "yoga", "pilates", "maquillaj", "depilacion", "cosmetic", "bienestar", "kinesiolog", "pestana", "cejas", "belleza", "tatuaj", "crossfit", "entrenamiento personal", "personal trainer", "nutricion", "tintura", "corte de pelo"],
  produccion: ["fabric", "produccion", "produzco", "producimos", "artesan", "carpinter", "conserva", "confeccion", "costura", "ceramic", "vela=", "velas=", "jabon", "cerveza artesanal", "huerto", "cultivo", "agricol", "elabor", "manufactur", "impresion 3d", "metalmecanic", "herreri", "soldadur", "mueble", "tejido", "bordado", "cosecha", "apicult", "miel=", "queso", "mermelada", "licor", "cuero", "madera", "embutido"],
};

const SERVICIO = ["arregl", "repar", "presto", "prestar", "prestamos", "servicio", "ofrezco", "atiendo", "asesoro", "asesoria", "ensen", "doy clases", "reparo", "instalo", "por hora", "consultoria", "atencion"];
const PRODUCTO = ["vend", "venta", "vendo", "vender", "vendemos", "venta de", "ventas de", "fabrico", "fabricar", "produzco", "elaboro", "elaborar", "comercializ", "distribuyo", "importo", "importar", "reventa", "revender", "productos"];

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const compilar = (clave: string): RegExp => {
  const exacta = clave.endsWith("=");
  const base = esc(exacta ? clave.slice(0, -1) : clave);
  return new RegExp(`(?:^|[^a-z0-9])${base}${exacta ? "(?![a-z0-9])" : ""}`);
};
const REGEX_LEXICO = Object.fromEntries(Object.entries(LEXICO).map(([id, claves]) => [id, claves.map((c) => ({ c: c.replace(/=$/, ""), re: compilar(c) }))]));
const REGEX_SERVICIO = SERVICIO.map(compilar);
const REGEX_PRODUCTO = PRODUCTO.map(compilar);

const ARTICULOS = /^(?:un|una|unos|unas|el|la|los|las|de|del|mi|mis|sus|su|algunos|varios|varias|todo tipo de|todos los)\s+/i;
const RELLENO = new Set(["etc", "etcetera", "cosas", "varias", "varios", "mas", "otros", "otras", "todo", "algo", "producto", "productos", "servicio", "servicios"]);
const VERBO_INICIO = /^(?:tambien\s+|ademas\s+|luego\s+)?(?:vend\w*|ofrec\w*|ofrezco|fabric(?:ar|o|amos)\b|elabor(?:ar|o|amos)\b|produc(?:ir|imos|zco)\b|import(?:ar|o|amos)\b|prest\w*|hac(?:er|emos|o)\b|hago\b|realiz\w*|repar\w*|instal\w*|compr(?:o|ar|amos)\b)/;
const TRIGGERS = /(?:\bvend(?:o|er|emos|iendo|e|en)\b|\bofrec(?:er|e|en|emos)\b|\bofrezco\b|\bfabric(?:ar|o|amos|a|an)\b|\belabor(?:ar|o|amos|a|an)\b|\bproduc(?:ir|imos|zco|e|en)\b|\bimport(?:ar|o|amos)\b|\bservicios?\s+de\b|\bpresto\s+servicios?\s+de\b|\bdoy\b|\bhago\b|\brealizo\b|\barregl(?:o|a|an|amos|ar)\b|\brepar(?:o|a|an|ar|amos)\b|\bclases(?:\s+particulares)?\s+de\b|\bcursos?\s+de\b|\b(?:food truck|foodtruck|local|restaurante|cafeter[ií]a|tienda|negocio|puesto|kiosco|emprendimiento|venta|ventas|taller|servicio)\s+de\b|\binstalo\b|\bcomercializ(?:ar|o|amos)\b)\s+/gi;
const CORTES = /\s+(?:para|a|al|en|por|que|donde|con|desde|cuando|porque|pero|mediante|a traves de|a través de|usando|como)\s+/i;

/** Qué cosas concretas dice que ofrece: «vendo velas, jabones y cremas» → velas · jabones · cremas. */
function extraerOfreces(texto: string): string[] {
  const out: string[] = [];
  const vistos = new Set<string>();
  for (const m of texto.matchAll(TRIGGERS)) {
    const inicio = (m.index ?? 0) + m[0].length;
    let resto = texto.slice(inicio).split(/[.;!?\n]/)[0] ?? "";
    // Quita un «servicios de» repetido y los cortes («para…», «en…», «con…»).
    resto = resto.replace(/^servicios?\s+de\s+/i, "");
    const corte = resto.search(CORTES);
    if (corte > 0) resto = resto.slice(0, corte);
    for (let parte of resto.split(/\s*,\s*|\s+y\s+|\s+e\s+|\s+o\s+/i)) {
      parte = parte.trim().replace(/^(?:y|e|o)\s+/i, "");
      if (VERBO_INICIO.test(normalizar(parte))) continue; // esa parte es otra frase: la lee su propio verbo
      for (let i = 0; i < 3 && ARTICULOS.test(parte); i++) parte = parte.replace(ARTICULOS, "");
      parte = parte.replace(/[\s"'«»()]+$/g, "").replace(/^["'«»(]+/, "").trim();
      const n = normalizar(parte);
      if (parte.length < 3 || RELLENO.has(n) || n.split(/\s+/).length > 7) continue;
      if (vistos.has(n)) continue;
      vistos.add(n);
      out.push(parte.slice(0, 40));
      if (out.length >= 8) return out;
    }
  }
  return out;
}

const CANALES: [Canal, RegExp][] = [
  ["online", /(?:^|[^a-z])(?:online|en linea|internet|pagina web|sitio web|tienda virtual|instagram|tiktok|facebook|whatsapp|redes sociales|marketplace|mercadolibre|mercado libre|e-?commerce|app)(?![a-z])/],
  ["domicilio", /(?:^|[^a-z])(?:a domicilio|delivery|despacho|reparto|envio|enviamos|llevo a)/],
  ["local", /(?:^|[^a-z])(?:local|tienda fisica|sucursal|oficina|taller|arriendo un|abrir un|abrir una|stand|feria|puesto)(?![a-z]{4,})/],
  ["casa", /(?:^|[^a-z])(?:desde mi casa|desde casa|en mi casa|en casa|home office)/],
];

const YA_OPERA = /(?:^|[^a-z])(?:ya (?:tengo|opero|vendo|funciona|llevo|atiendo)|llevo \d+|hace \d+ (?:anos|meses)|actualmente|mi negocio actual|tengo un negocio|tenemos un negocio|ya existe)/;

const MULT: Record<string, number> = { millon: 1e6, millones: 1e6, mm: 1e6, mil: 1e3, lucas: 1e3, luca: 1e3, k: 1e3 };

/** Montos escritos en el texto («tengo 5 millones», «cobro $15.000») asignados según las palabras que los rodean. */
function extraerCifras(texto: string): Partial<Record<CampoCifra, number>> {
  const out: Partial<Record<CampoCifra, number>> = {};
  const re = /(\$\s?)?(\d{1,3}(?:\.\d{3})+|\d+(?:,\d+)?)\s*(millones|millon|mm|mil|lucas|luca|k)?(?![a-z0-9])/gi;
  for (const m of texto.matchAll(re)) {
    const crudo = m[2]!;
    const base = leerNumero(crudo);
    if (base === null) continue;
    const mult = m[3] ? MULT[normalizar(m[3])] ?? 1 : 1;
    const valor = Math.round(base * mult * 100) / 100;
    const conPeso = !!m[1] || mult > 1;
    const i = m.index ?? 0;
    const antes = normalizar(texto.slice(Math.max(0, i - 40), i));
    const despues = normalizar(texto.slice(i + m[0].length, i + m[0].length + 25));
    let campo: CampoCifra | null = null;
    if (/(?:tengo|cuento con|ahorr\w*|capital|presupuesto|dispongo|fondos|disponible)\D*$/.test(antes) && conPeso) campo = "capital";
    else if (/(?:inversion|invertir|invertire|invertiria|gastar|montar|equipar|habilitar)\D*$/.test(antes) && conPeso) campo = "inversion";
    else if (/(?:arriendo|sueldos?|gastos? fijos?|costos? fijos?)\D*$/.test(antes) && conPeso) campo = "costosFijos";
    else if (/(?:cobro|cobrar|precio|vale|cuesta|valor|ticket|cada uno|cada una|a)\D*$/.test(antes) && conPeso && valor <= 5e6) campo = "precio";
    else if (!conPeso && /^\s*(?:\w+\s+)?(?:al mes|mensuales?|por mes|cada mes)/.test(despues)) campo = "unidadesMes";
    if (campo && out[campo] === undefined && valor > 0) out[campo] = valor;
  }
  return out;
}

export function analizarIdea(textoCrudo: string): AnalisisIdea {
  const texto = textoCrudo.slice(0, MAX_CARACTERES_IDEA).trim();
  const vacioBase: AnalisisIdea = { vacio: true, modelo: null, sectores: [], sector: null, confianza: "ninguna", ofreces: [], canales: [], yaOpera: false, cifras: {} };
  if (texto.length < MIN_CARACTERES_IDEA) return vacioBase;
  const n = normalizar(texto);

  const sectores: SectorDetectado[] = [];
  for (const [id, lista] of Object.entries(REGEX_LEXICO)) {
    const palabras = lista.filter((x) => x.re.test(n)).map((x) => x.c);
    if (palabras.length) sectores.push({ id, puntos: palabras.length, palabras });
  }
  // «Online» describe más un canal que un rubro: pesa la mitad para no tapar al rubro real.
  const peso = (x: SectorDetectado) => (x.id === "online" ? x.puntos / 2 : x.puntos);
  sectores.sort((x, y) => peso(y) - peso(x));
  const [a, b] = sectores;
  const claro = !!a && (!b || peso(a) - peso(b) > 0);
  const sector = claro ? a!.id : null;
  const confianza: AnalisisIdea["confianza"] = !a ? "ninguna" : claro && peso(a) >= 2 ? "alta" : claro ? "media" : "ninguna";

  const s = REGEX_SERVICIO.filter((r) => r.test(n)).length;
  const p = REGEX_PRODUCTO.filter((r) => r.test(n)).length;
  const modelo: ModeloNegocio | null = s && p ? "mixto" : s ? "servicio" : p ? "producto" : null;

  return {
    vacio: false,
    modelo,
    sectores,
    sector,
    confianza,
    ofreces: extraerOfreces(texto),
    canales: CANALES.filter(([, r]) => r.test(n)).map(([c]) => c),
    yaOpera: YA_OPERA.test(n),
    cifras: extraerCifras(texto),
  };
}

export const NOMBRE_CANAL: Record<Canal, string> = { online: "Por internet", local: "En un local", domicilio: "A domicilio o con despacho", casa: "Desde tu casa" };
export const NOMBRE_MODELO: Record<ModeloNegocio, string> = { servicio: "Prestas un servicio", producto: "Vendes productos", mixto: "Ambas cosas: servicio y productos" };
