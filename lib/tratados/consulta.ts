import type { DatosTratados } from "./datos";
import type { Operacion } from "./operaciones";
import type { Acuerdo, ConvenioDoble } from "./tipos";

/** Nombres con los que distintas fuentes llaman al mismo país. */
const ALIAS: Record<string, string> = {
  "Nueva Zelandia": "Nueva Zelanda",
  "Brunéi Darussalam": "Brunei",
  "Brunei Darussalam": "Brunei",
  "Hong Kong, China": "Hong Kong",
  "República de Corea": "Corea del Sur",
  Corea: "Corea del Sur",
  Turquía: "Türkiye",
  Turkiye: "Türkiye",
  "Estados Unidos de América": "Estados Unidos",
  "EE.UU.": "Estados Unidos",
};
export const normalizarPais = (p: string): string => ALIAS[p.trim()] ?? p.trim();

export type PaisListado = { nombre: string; acuerdos: Acuerdo[]; doble: ConvenioDoble | null };

const ES = new Intl.Collator("es-CL");

/** Todas las economías con al menos un acuerdo comercial o un convenio de doble tributación. */
export function listarPaises(d: DatosTratados): PaisListado[] {
  const mapa = new Map<string, PaisListado>();
  const get = (n: string) => {
    let x = mapa.get(n);
    if (!x) mapa.set(n, (x = { nombre: n, acuerdos: [], doble: null }));
    return x;
  };
  for (const a of d.acuerdos) for (const p of a.partes) get(normalizarPais(p)).acuerdos.push(a);
  for (const c of d.convenios) get(normalizarPais(c.pais)).doble = c;
  return [...mapa.values()].sort((a, b) => ES.compare(a.nombre, b.nombre));
}

/** Cuántas economías tienen al menos un acuerdo comercial (sin contar las que solo tienen convenio tributario). */
export const contarConAcuerdo = (l: PaisListado[]) => l.filter((p) => p.acuerdos.length > 0).length;

export function buscarPais(d: DatosTratados, nombre: string | null | undefined): PaisListado | null {
  if (!nombre) return null;
  const n = normalizarPais(nombre);
  return listarPaises(d).find((p) => p.nombre === n) ?? null;
}

export type Fuente = { texto: string; url: string };
export type Punto = { texto: string; estado?: "si" | "no" | "sin_dato"; fuente?: Fuente };
export type Bloque = { clave: string; titulo: string; nota?: string; puntos: Punto[] };

const fuentePagina = (a: Acuerdo): Fuente => ({ texto: `SUBREI · ${a.nombre}`, url: a.enlaces.pagina });
const siNo = (v: boolean | null): Punto["estado"] => (v === true ? "si" : v === false ? "no" : "sin_dato");

function puntoCapitulo(a: Acuerdo, etiqueta: string, valor: boolean | null, enlace?: string | null): Punto {
  const f = enlace ? { texto: `Capítulo · ${a.nombre}`, url: enlace } : fuentePagina(a);
  const txt =
    valor === true ? `${etiqueta}: el índice oficial lo incluye.` : valor === false ? `${etiqueta}: no consta en el índice que publica SUBREI.` : `${etiqueta}: la página no publica un índice para confirmarlo.`;
  return { texto: txt, estado: siNo(valor), fuente: f };
}

function bloqueArancel(a: Acuerdo, op: Operacion): Bloque {
  const puntos: Punto[] = [];
  puntos.push({
    texto: a.arancel.resumen ?? "La página oficial no detalla porcentajes de desgravación: consulta el buscador de aranceles con el producto exacto.",
    estado: a.arancel.resumen ? undefined : "sin_dato",
    fuente: fuentePagina(a),
  });
  if (a.arancel.plazo_completo) puntos.push({ texto: `Plazo de desgravación que indica SUBREI: ${a.arancel.plazo_completo}.`, fuente: fuentePagina(a) });
  puntos.push({
    texto: a.origen ? `Para usar la preferencia se acredita el origen del producto. Régimen que indica SUBREI: ${a.origen}.` : "Para usar la preferencia hay que acreditar el origen del producto; la página no indica el régimen.",
    fuente: fuentePagina(a),
  });
  if (a.enlaces.desgravacion) puntos.push({ texto: op === "importar" ? "Lista de desgravación (revisa la lista de Chile: es la que rige lo que ingresa al país)." : "Listas de desgravación del acuerdo (producto por producto).", fuente: { texto: `Desgravación · ${a.nombre}`, url: a.enlaces.desgravacion } });
  if (a.enlaces.buscador_aranceles) puntos.push({ texto: "Buscador oficial de aranceles de SUBREI: ahí se ve el arancel de un producto concreto.", fuente: { texto: "Buscador de aranceles (SUBREI)", url: a.enlaces.buscador_aranceles } });
  return { clave: "aranceles", titulo: `${op === "importar" ? "Aranceles al importar" : "Aranceles al exportar"} · ${a.nombre}`, puntos };
}

function bloqueInversion(a: Acuerdo, op: Operacion): Bloque {
  // Si SUBREI publica el documento del capítulo, consta aunque la página no traiga índice.
  const p = puntoCapitulo(a, "Capítulo de inversión", a.capitulos.inversion ?? (a.enlaces.capitulo_inversion ? true : null), a.enlaces.capitulo_inversion);
  const puntos: Punto[] = [p];
  puntos.push({
    texto:
      op === "invertir_en_chile"
        ? "El capítulo establece cómo se trata a una inversión de un inversionista de la otra parte. Léelo para ver qué activos, qué derechos y qué vías de reclamo cubre."
        : "El capítulo establece cómo se trata a una inversión chilena en el territorio de la otra parte. Léelo para ver qué activos, qué derechos y qué vías de reclamo cubre.",
    fuente: a.enlaces.capitulo_inversion ? { texto: `Capítulo · ${a.nombre}`, url: a.enlaces.capitulo_inversion } : fuentePagina(a),
  });
  puntos.push(puntoCapitulo(a, "Servicios", a.capitulos.servicios));
  puntos.push(puntoCapitulo(a, "Entrada temporal de personas de negocios", a.capitulos.personas_negocios));
  return { clave: "inversion", titulo: `Protección de inversiones · ${a.nombre}`, puntos };
}

export type FichaPais = {
  pais: PaisListado;
  op: Operacion;
  bloques: Bloque[];
  /** true si no hay acuerdo comercial con el país (puede haber convenio tributario). */
  sinAcuerdo: boolean;
};

/** Arma la ficha de un país para una situación. Todo punto lleva su fuente oficial. */
export function fichaPais(d: DatosTratados, pais: PaisListado, op: Operacion): FichaPais {
  const bloques: Bloque[] = [];
  const conInversion = op === "invertir_en_chile" || op === "invertir_afuera";

  for (const a of pais.acuerdos) {
    bloques.push(conInversion ? bloqueInversion(a, op) : bloqueArancel(a, op));
  }
  if (pais.doble) {
    const c = pais.doble;
    bloques.push({
      clave: "doble",
      titulo: "Convenio para evitar la doble tributación",
      nota: d.fuenteDoble.nota,
      puntos: [
        {
          texto: `Chile tiene convenio vigente con ${pais.nombre}${c.aplicacion ? ` (se aplica desde ${c.aplicacion.split("-").reverse().join("-")})` : ""}. Fija cómo se reparte el derecho a gravar dividendos, intereses y regalías entre ambos países.`,
          estado: "si",
          fuente: c.pdf ? { texto: `Convenio · ${pais.nombre} (SII)`, url: c.pdf } : { texto: d.fuenteDoble.texto, url: d.fuenteDoble.url },
        },
        ...(c.pdf_protocolo ? [{ texto: "Tiene un protocolo modificatorio: revísalo junto con el convenio.", fuente: { texto: "Protocolo (SII)", url: c.pdf_protocolo } }] : []),
      ],
    });
  } else {
    bloques.push({
      clave: "doble",
      titulo: "Convenio para evitar la doble tributación",
      puntos: [{ texto: `El SII no lista un convenio vigente con ${pais.nombre}. Sin convenio, cada país aplica su propia ley tributaria.`, estado: "no", fuente: { texto: d.fuenteDoble.texto, url: d.fuenteDoble.url } }],
    });
  }
  return { pais, op, bloques, sinAcuerdo: pais.acuerdos.length === 0 };
}

/** Qué acuerdos tienen capítulo de inversión según el índice oficial (para el resumen de la portada de tratados). */
export const conCapituloInversion = (d: DatosTratados) => d.acuerdos.filter((a) => a.capitulos.inversion === true);

/** Resumen de tratados de un país para la mesa de inversión (la mesa no lee archivos: se lo da la página). */
export function contextoTratados(d: DatosTratados, nombre: string | null | undefined) {
  const pais = buscarPais(d, nombre);
  if (!pais) return null;
  return {
    pais: pais.nombre,
    convenioDoble: pais.doble !== null,
    capituloInversion: pais.acuerdos.length ? pais.acuerdos.some((a) => a.capitulos.inversion === true || Boolean(a.enlaces.capitulo_inversion)) : null,
    acuerdos: pais.acuerdos.map((a) => a.nombre),
  };
}
