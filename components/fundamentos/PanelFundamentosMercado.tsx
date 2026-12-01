"use client";

import { useEffect, useMemo, useState } from "react";
import { Resultado } from "@/components/fundamentos/Resultado";
import { calcular, etiquetas } from "@/lib/fundamentos/indicadores";
import { CAMPOS, cifrasVacias, SUPUESTOS_INICIALES, type Campo } from "@/lib/fundamentos/tipos";
import type { Cifras } from "@/lib/fundamentos/tipos";
import { mesaFundamentos } from "@/lib/mesa/mesas/fundamentos";

type CampoEditable = Exclude<Campo, "precio">;
type Valores = Record<CampoEditable, string>;
type Ficha = { nombre: string; cierre: string | null };

const CAMPOS_EDITABLES: CampoEditable[] = CAMPOS.filter((campo): campo is CampoEditable => campo !== "precio");
const ETIQUETAS: Record<CampoEditable, string> = {
  acciones: "Acciones en circulación",
  ingresos: "Ingresos del año",
  ingresosPrev: "Ingresos del año anterior",
  utilBruta: "Utilidad bruta",
  utilOperativa: "Utilidad operativa",
  utilNeta: "Utilidad neta",
  depreciacion: "Depreciación y amortización",
  cfo: "Flujo de caja operativo",
  capex: "Inversión en activos (CAPEX)",
  id: "Investigación y desarrollo",
  caja: "Efectivo y equivalentes",
  deuda: "Deuda total",
  patrimonio: "Patrimonio",
  intereses: "Intereses pagados",
  dividendoAccion: "Dividendo anual por acción",
};
const SECCIONES: { titulo: string; campos: CampoEditable[] }[] = [
  { titulo: "Acciones y resultados", campos: ["acciones", "ingresos", "ingresosPrev", "utilBruta", "utilOperativa", "utilNeta"] },
  { titulo: "Caja, inversión y deuda", campos: ["cfo", "capex", "depreciacion", "id", "caja", "deuda", "patrimonio", "intereses", "dividendoAccion"] },
];

function valoresVacios(): Valores {
  return Object.fromEntries(CAMPOS_EDITABLES.map((campo) => [campo, ""])) as Valores;
}

function numero(raw: string): number | null {
  const texto = raw.trim().replace(",", ".");
  if (!texto || texto.length > 32) return null;
  const valor = Number(texto);
  return Number.isFinite(valor) && Math.abs(valor) < 1e12 ? valor : null;
}

function esRegistro(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null;
}

function esCifras(x: unknown): x is Cifras {
  return esRegistro(x) && CAMPOS.every((campo) => x[campo] === null || (typeof x[campo] === "number" && Number.isFinite(x[campo])));
}

function leerFicha(x: unknown): { ok: true; cifras: Cifras; ficha: Ficha } | { ok: false; error: string } | null {
  if (!esRegistro(x)) return null;
  if (x.ok === false && typeof x.error === "string") return { ok: false, error: x.error };
  if (x.ok !== true || !esCifras(x.cifras) || typeof x.nombre !== "string" || !(typeof x.cierre === "string" || x.cierre === null)) return null;
  return { ok: true, cifras: x.cifras, ficha: { nombre: x.nombre, cierre: x.cierre } };
}

function textoCifra(valor: number | null): string {
  return valor === null ? "" : String(valor);
}

export function PanelFundamentosMercado({ simbolo, precio, fecha }: { simbolo: string; precio: number; fecha: string }) {
  const [valores, setValores] = useState<Valores>(valoresVacios);
  const [ficha, setFicha] = useState<Ficha>({ nombre: simbolo, cierre: null });
  const [estado, setEstado] = useState<{ tipo: "cargando" | "manual" | "sec"; mensaje: string }>({
    tipo: "cargando",
    mensaje: "Consultando cifras anuales de SEC EDGAR…",
  });
  const [editadas, setEditadas] = useState(false);
  const [calculoSolicitado, setCalculoSolicitado] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let vigente = true;
    setValores(valoresVacios());
    setFicha({ nombre: simbolo, cierre: null });
    setEditadas(false);
    setCalculoSolicitado(false);
    setEstado({ tipo: "cargando", mensaje: "Consultando cifras anuales de SEC EDGAR…" });

    void fetch(`/api/inversion/fundamentos?simbolo=${encodeURIComponent(simbolo)}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        let body: unknown;
        try {
          body = await response.json();
        } catch {
          throw new Error("No se pudo interpretar la respuesta de fundamentos.");
        }
        return leerFicha(body);
      })
      .then((resultado) => {
        if (!vigente) return;
        if (!resultado) {
          setEstado({ tipo: "manual", mensaje: "No se recibieron cifras verificables. Puedes completar los datos manualmente." });
          return;
        }
        if (!resultado.ok) {
          setEstado({ tipo: "manual", mensaje: resultado.error });
          return;
        }
        const nuevos = valoresVacios();
        for (const campo of CAMPOS_EDITABLES) nuevos[campo] = textoCifra(resultado.cifras[campo]);
        setValores(nuevos);
        setFicha(resultado.ficha);
        setEstado({ tipo: "sec", mensaje: "Cifras anuales obtenidas de SEC EDGAR; revisa el cierre y completa los campos faltantes." });
        setCalculoSolicitado(true);
      })
      .catch((error: unknown) => {
        if (!vigente || (error instanceof Error && error.name === "AbortError")) return;
        setEstado({ tipo: "manual", mensaje: "No se pudieron cargar las cifras de SEC ahora. Puedes completar los datos manualmente." });
      });

    return () => {
      vigente = false;
      controller.abort();
    };
  }, [simbolo]);

  const cifras = useMemo(() => {
    const resultado = cifrasVacias();
    resultado.precio = precio;
    for (const campo of CAMPOS_EDITABLES) resultado[campo] = numero(valores[campo]);
    return resultado;
  }, [precio, valores]);
  const hayCifras = CAMPOS_EDITABLES.some((campo) => cifras[campo] !== null);
  const indicadores = useMemo(() => calcular(cifras, SUPUESTOS_INICIALES), [cifras]);
  const resumen = useMemo(() => {
    if (!calculoSolicitado || !hayCifras) return null;
    const fuente = estado.tipo === "sec" ? editadas ? "SEC EDGAR y cifras corregidas" : "SEC EDGAR" : "cifras ingresadas manualmente";
    return {
      etiquetas: etiquetas(indicadores, cifras, SUPUESTOS_INICIALES),
      mesa: mesaFundamentos({
        empresa: ficha.nombre || simbolo,
        simbolo,
        cifras,
        supuestos: SUPUESTOS_INICIALES,
        indicadores,
        fuente,
        cierre: ficha.cierre,
        manual: estado.tipo !== "sec" || editadas,
      }),
      fuente,
    };
  }, [calculoSolicitado, hayCifras, estado.tipo, editadas, indicadores, cifras, ficha, simbolo]);

  return (
    <section className="ana-tool ana-fundamentos-tool" aria-labelledby="ana-fundamentos-titulo">
      <header className="ana-tool-cab">
        <div>
          <p className="ana-tool-kicker">Acciones · cifras anuales</p>
          <h2 id="ana-fundamentos-titulo">Fundamentos de {simbolo}</h2>
        </div>
        <p className="ana-tool-precio">Cierre {fecha} · US$ {precio.toLocaleString("es-CL", { maximumFractionDigits: 2 })}</p>
      </header>
      <p className={`ana-tool-estado${estado.tipo === "sec" ? " ana-tool-estado-ok" : ""}`} role="status">{estado.mensaje}</p>
      <details className="ana-tool-detalle" open={estado.tipo !== "sec"}>
        <summary>Completar o corregir cifras</summary>
        <form
          className="fun-form ana-fundamentos-form"
          onSubmit={(event) => {
            event.preventDefault();
            setCalculoSolicitado(true);
          }}
        >
          <p className="ana-tool-ayuda">Cifras en millones de US$ y acciones en millones. El precio usa el último cierre del gráfico. Usa números sin separador de miles.</p>
          {SECCIONES.map((seccion) => (
            <fieldset key={seccion.titulo}>
              <legend>{seccion.titulo}</legend>
              <div className="fun-rejilla ana-fundamentos-campos">
                {seccion.campos.map((campo) => (
                  <label key={campo} className="fun-campo">
                    <span>{ETIQUETAS[campo]}{campo === "acciones" ? " (millones)" : campo === "dividendoAccion" ? " (US$/acción)" : " (millones US$)"}</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      maxLength={32}
                      value={valores[campo]}
                      onChange={(event) => {
                        setValores((actuales) => ({ ...actuales, [campo]: event.currentTarget.value }));
                        setEditadas(true);
                      }}
                    />
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <button type="submit" className="ana-boton ana-boton-chico">Calcular fundamentos</button>
        </form>
      </details>
      {resumen ? (
        <div className="ana-fundamentos-resultado">
          <Resultado
            mesa={resumen.mesa}
            indicadores={indicadores}
            etiquetas={resumen.etiquetas}
            empresa={ficha.nombre || simbolo}
            simbolo={simbolo}
            precio={precio}
            cierre={ficha.cierre}
            fuente={resumen.fuente}
            avisos={[]}
          />
        </div>
      ) : (
        <p className="ana-tool-ayuda">Completa al menos una cifra financiera para ver la valoración, calidad, caja y deuda.</p>
      )}
    </section>
  );
}
