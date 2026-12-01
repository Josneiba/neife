import type { Metadata } from "next";
import Link from "next/link";
import { FormFundamentos } from "@/components/fundamentos/FormFundamentos";
import { Resultado } from "@/components/fundamentos/Resultado";
import { SubnavInversion } from "@/components/inversion/SubnavInversion";
import { desdeSimbolo } from "@/lib/bolsa/enlace";
import { traerVelas } from "@/lib/bolsa/fuentes";
import { cifrasDemo } from "@/lib/fundamentos/demo";
import { calcular, etiquetas as hacerEtiquetas } from "@/lib/fundamentos/indicadores";
import { indicadoresPrecio } from "@/lib/fundamentos/riesgo";
import { traerCifras } from "@/lib/fundamentos/sec";
import { CAMPOS, cifrasVacias, SUPUESTOS_INICIALES, type Cifras, type Origen, type Supuestos } from "@/lib/fundamentos/tipos";
import { mesaFundamentos } from "@/lib/mesa/mesas/fundamentos";
import type { Candle } from "@/lib/bolsa/motor/types";

export const metadata: Metadata = {
  title: "Fundamentos de una empresa",
  description: "Escribe el símbolo de una acción: Neife trae sus últimos resultados y calcula las ecuaciones clásicas de valoración, calidad, gasto y deuda. Herramienta educativa.",
};

type Params = Record<string, string | string[] | undefined>;
const primero = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const EJEMPLOS = [{ texto: "Apple", t: "AAPL" }, { texto: "Nvidia", t: "NVDA" }, { texto: "Coca-Cola", t: "KO" }, { texto: "Ejemplo con cifras ficticias", t: "demo" }];

function numero(v: string | undefined): number | null {
  if (v === undefined) return null;
  const t = v.trim().replace(/\s/g, "").replace(/\./g, (m, i, s) => (s.includes(",") ? "" : m)).replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && Math.abs(n) < 1e12 ? n : null;
}

export default async function PaginaFundamentos({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const t = (primero(sp.t) ?? "").trim().toUpperCase();
  const manual = Object.fromEntries(CAMPOS.map((k) => [k, numero(primero(sp[k]))])) as Cifras;
  const hayManual = CAMPOS.some((k) => manual[k] !== null);
  const sup: Supuestos = {
    tasaLibre: numero(primero(sp.tl)) ?? SUPUESTOS_INICIALES.tasaLibre,
    retornoExigido: numero(primero(sp.re)) ?? SUPUESTOS_INICIALES.retornoExigido,
    crecimientoEsperado: numero(primero(sp.ce)),
    impuesto: numero(primero(sp.im)) ?? SUPUESTOS_INICIALES.impuesto,
    crecimientoTerminal: numero(primero(sp.ct)) ?? SUPUESTOS_INICIALES.crecimientoTerminal,
  };
  if (!(sup.retornoExigido > sup.crecimientoTerminal)) sup.crecimientoTerminal = Math.max(0, sup.retornoExigido - 1);

  if (!t && !hayManual) {
    return (
      <div className="ana">
        <SubnavInversion actual="fundamentos" />
        <div className="ana-vacio contenedor">
          <h1>Fundamentos de una empresa</h1>
          <p>Escribe el símbolo de una acción: traigo sus últimos resultados y calculo qué dicen las ecuaciones.</p>
          <FormFundamentos simbolo="" supuestos={sup} grande />
          <p className="ana-chips">
            {EJEMPLOS.map((e) => <Link key={e.t} href={`/inversion/fundamentos?t=${e.t}`}>{e.texto}</Link>)}
          </p>
        </div>
      </div>
    );
  }

  const avisos: string[] = [];
  const demo = t === "DEMO";
  let base: Cifras = cifrasVacias();
  let nombre = t || "Cifras ingresadas";
  let cierre: string | null = null;
  let fuente = "cifras escritas a mano";
  let origen: Origen = {};
  let velas: Candle[] | null = null;
  let simbolo = demo ? "DEMO" : t;
  let falloSec = false;

  if (demo) {
    base = cifrasDemo(); nombre = "Empresa ficticia"; fuente = "datos de demostración";
  } else if (t) {
    const activoPrecio = desdeSimbolo(t);
    const [r, precio] = await Promise.all([
      traerCifras(t),
      activoPrecio?.datos
        ? traerVelas(activoPrecio.datos.fuente, activoPrecio.datos.simbolo, "largo", "accion", Date.now())
        : Promise.resolve(null),
    ]);
    if (r.ok) { base = r.cifras; origen = r.origen; nombre = r.nombre || t; cierre = r.cierre; fuente = "SEC EDGAR"; }
    else { avisos.push(r.error); falloSec = true; }
    if (precio?.ok) {
      velas = precio.velas;
      const ult = precio.velas[precio.velas.length - 1]!;
      base = { ...base, precio: ult.c };
      origen.precio = `${precio.fuente.nombre} · cierre ${new Date(ult.t).toISOString().slice(0, 10)}`;
    } else if (activoPrecio?.datos) {
      avisos.push("No pude traer el precio: escríbelo a mano en «cifras a mano».");
    }
  }
  const cifras: Cifras = { ...base };
  for (const k of CAMPOS) if (manual[k] !== null) cifras[k] = manual[k];
  if (hayManual && !demo) fuente = t && !falloSec ? "SEC EDGAR y cifras a mano" : "cifras escritas a mano";
  const faltaTodo = CAMPOS.every((k) => cifras[k] === null);

  const indicadores = [...calcular(cifras, sup), ...indicadoresPrecio(velas, sup.tasaLibre)];
  const etiquetas = hacerEtiquetas(indicadores, cifras, sup);
  const mesa = faltaTodo ? null : mesaFundamentos({ empresa: nombre, simbolo: simbolo && !demo ? simbolo : undefined, cifras, supuestos: sup, indicadores, fuente, cierre, manual: hayManual || falloSec, demo });
  const abrir = falloSec || (!demo && !hayManual && t !== "" && cifras.ingresos === null);

  return (
    <div className="ana">
      <SubnavInversion actual="fundamentos" />
      <div className="ana-tope contenedor fun-tope">
        <FormFundamentos simbolo={t} cifras={cifras} supuestos={sup} abrir={abrir} />
      </div>
      {avisos.length ? <div className="ana-avisos contenedor" role="status">{avisos.map((a) => <p key={a}>{a}</p>)}</div> : null}
      {mesa ? (
        <div className="contenedor fun-cuerpo">
          <Resultado mesa={mesa} indicadores={indicadores} etiquetas={etiquetas} empresa={nombre} simbolo={simbolo} precio={cifras.precio} cierre={cierre} fuente={fuente} avisos={[]} />
        </div>
      ) : (
        <div className="ana-avisos contenedor"><p>No hay cifras para calcular. Abre «Escribir o corregir cifras a mano» y completa al menos ingresos, utilidad neta, acciones y precio.</p></div>
      )}
    </div>
  );
}
