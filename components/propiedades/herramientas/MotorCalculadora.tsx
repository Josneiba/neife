"use client";

import { useEffect, useMemo, useState } from "react";
import { CALCULOS } from "@/lib/propiedades/herramientas/calculos";
import { faltan, type Campo, type DefCalculadora, type Salida } from "@/lib/propiedades/herramientas/tipos";
import { hoyChile, leerNumero, miles, pesos } from "@/lib/propiedades/herramientas/formato";
import { CampoUI, visible, type Valores } from "./Campos";
import { Resultado } from "./Resultado";
import { marcaActiva, useDatosPropiedad, useIndicadores, useMarca } from "./hooks";

const USA_UF = new Set(["costoCompra", "alcanza", "netoVenta", "captacion"]);

function formatear(c: Campo, n: number): string {
  if (c.tipo === "pesos") return miles(String(Math.round(n)));
  return String(n).replace(".", ",");
}

function valoresIniciales(campos: Campo[]): Valores {
  const v: Valores = {};
  for (const c of campos) {
    if (c.tipo === "si_no") v[c.id] = c.defecto ?? false;
    else if (c.tipo === "filas") v[c.id] = Array.from({ length: c.min }, () => ({}));
    else if (c.tipo === "opcion") v[c.id] = c.defecto ?? "";
    else if (c.tipo === "fecha") v[c.id] = c.defecto && c.defecto !== "hoy" ? c.defecto : "";
    else if ("defecto" in c && typeof c.defecto === "number") v[c.id] = formatear(c, c.defecto);
    else v[c.id] = "";
  }
  return v;
}

const NUMERICOS = new Set(["pesos", "numero", "entero", "porcentaje"]);

export function aEntrada(campos: Campo[], valores: Valores): Record<string, unknown> {
  const e: Record<string, unknown> = {};
  for (const c of campos) {
    if (!visible(c, valores)) continue;
    const v = valores[c.id];
    e[c.id] = NUMERICOS.has(c.tipo) ? leerNumero(v as string) : v;
  }
  return e;
}

type Props = { def: DefCalculadora; id: string; compacto?: boolean; alResultado?: (id: string, titulo: string, lineas: string[] | null) => void; titulo?: string };

export function MotorCalculadora({ def, id, compacto, alResultado, titulo }: Props) {
  const [valores, setValores] = useState<Valores>(() => valoresIniciales(def.campos));
  const [datos, setDatos] = useDatosPropiedad();
  const [marca] = useMarca();
  const ind = useIndicadores();
  const [ufManual, setUfManual] = useState("");
  const [hoy] = useState(() => hoyChile());

  // Fechas «hoy» después de hidratar, para no desfasar el HTML del servidor.
  useEffect(() => {
    setValores((v) => {
      const n = { ...v };
      for (const c of def.campos) if (c.tipo === "fecha" && c.defecto === "hoy" && !n[c.id]) n[c.id] = hoyChile();
      return n;
    });
  }, [def.campos]);

  // Datos compartidos: el almacén manda; si cambia en otra herramienta, este campo lo sigue.
  useEffect(() => {
    setValores((v) => {
      let cambio = false;
      const n = { ...v };
      for (const c of def.campos) {
        if (!("compartido" in c) || !c.compartido) continue;
        const s = datos[c.compartido];
        if (s === null || s === "" || s === undefined) continue;
        if (typeof s === "number") {
          if (leerNumero(n[c.id] as string) !== s) {
            n[c.id] = formatear(c, s);
            cambio = true;
          }
        } else if (n[c.id] !== s) {
          n[c.id] = s;
          cambio = true;
        }
      }
      return cambio ? n : v;
    });
  }, [datos, def.campos]);

  function cambiar(c: Campo, v: unknown) {
    setValores((p) => ({ ...p, [c.id]: v }));
    if ("compartido" in c && c.compartido) {
      const clave = c.compartido;
      if (clave === "comuna" || clave === "tipo") setDatos({ [clave]: String(v) });
      else setDatos({ [clave]: leerNumero(v as string) });
    }
  }

  const uf = leerNumero(ufManual) ?? ind.uf.valor;
  const entrada = useMemo(() => aEntrada(def.campos, valores), [def.campos, valores]);
  const resultado = useMemo(() => {
    try {
      return CALCULOS[def.calculo](entrada, { uf, utm: ind.utm.valor, hoy, marca: marcaActiva(marca), compartidos: datos });
    } catch {
      return { faltan: ["datos"] };
    }
  }, [def.calculo, entrada, uf, ind.utm.valor, hoy, marca, datos]);

  const salida: Salida | null = faltan(resultado) ? null : resultado;
  useEffect(() => {
    alResultado?.(id, titulo ?? id, salida ? (salida.resumen ?? [`${salida.principal.etiqueta}: ${salida.principal.valor}`]) : null);
  }, [salida, alResultado, id, titulo]);

  const pendientes = faltan(resultado)
    ? resultado.faltan.map((f) => def.campos.find((c) => c.id === f)?.etiqueta ?? (f === "comparables" ? "Al menos 3 comparables con precio y superficie" : f === "partes" ? "Al menos 2 partes con su porcentaje" : f === "algo" ? "Marca al menos una opción" : f))
    : [];

  return (
    <div className={`pr-motor${salida ? " pr-con-resultado" : ""}`}>
      <form className="pr-form" onSubmit={(e) => e.preventDefault()} noValidate>
        {USA_UF.has(def.calculo) ? (
          <details className="pr-uf">
            <summary>
              UF usada: {pesos(uf)} <small>({ufManual ? "la tuya" : `${ind.uf.fecha}, ${ind.origen === "api" ? "API pública" : "respaldo"}`})</small>
            </summary>
            <div className="pr-campo">
              <label htmlFor={`uf-${id}`} className="pr-etiqueta">Cambiar valor de la UF</label>
              <input id={`uf-${id}`} inputMode="decimal" value={ufManual} onChange={(e) => setUfManual(e.target.value.replace(/[^\d.,]/g, ""))} placeholder={String(ind.uf.valor).replace(".", ",")} />
            </div>
          </details>
        ) : null}
        {def.campos.map((c) => (visible(c, valores) ? <CampoUI key={c.id} campo={c} valor={valores[c.id]} alCambiar={(v) => cambiar(c, v)} valoresPadre={valores} /> : null))}
      </form>

      {salida ? (
        <Resultado salida={salida} textoPdf={def.textoPdf} compacto={compacto} />
      ) : (
        <p className="pr-pendiente" role="status">
          Completa para ver el resultado: {pendientes.join("; ")}.
        </p>
      )}
    </div>
  );
}
