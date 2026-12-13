"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { planEmprender, type InsumoPlan } from "@/lib/oportunidades/plan";

const CLAVE = (id: string) => `neife-emprender:${id}`;
const TOPE_NOTA = 2000;

type Guardado = { marcas: string[]; notas: Record<string, string> };
type EstadoPersistencia = "cargando" | "ok" | "error";

function leer(id: string, acciones: Set<string>, notasValidas: Set<string>): { datos: Guardado; error: boolean } {
  try {
    const raw = localStorage.getItem(CLAVE(id));
    if (!raw) return { datos: { marcas: [], notas: {} }, error: false };
    const j = JSON.parse(raw) as Partial<Guardado>;
    const marcas = Array.isArray(j.marcas) ? j.marcas.filter((x): x is string => typeof x === "string" && acciones.has(x)) : [];
    const notas: Record<string, string> = {};
    if (j.notas && typeof j.notas === "object") {
      for (const [k, v] of Object.entries(j.notas)) {
        if (notasValidas.has(k) && typeof v === "string") notas[k] = v.slice(0, TOPE_NOTA);
      }
    }
    return { datos: { marcas, notas }, error: false };
  } catch {
    return { datos: { marcas: [], notas: {} }, error: true };
  }
}

function guardar(id: string, datos: Guardado): boolean {
  try {
    localStorage.setItem(CLAVE(id), JSON.stringify(datos));
    return true;
  } catch {
    return false;
  }
}

/** Plan de cinco decisiones. El seguimiento queda en el navegador; el PDF se crea al pedirlo. */
export function PlanEmprender({ insumo }: { insumo: InsumoPlan }) {
  const plan = useMemo(() => planEmprender(insumo), [insumo]);
  const acciones = useMemo(() => new Set(plan.pasos.flatMap((p) => p.acciones.map((a) => a.id))), [plan]);
  const notasValidas = useMemo(() => new Set(plan.pasos.flatMap((p) => (p.nota ? [p.nota.id] : []))), [plan]);
  const [datos, setDatos] = useState<Guardado>({ marcas: [], notas: {} });
  const [persistencia, setPersistencia] = useState<EstadoPersistencia>("cargando");
  const [descargando, setDescargando] = useState(false);
  const [errorPdf, setErrorPdf] = useState("");

  useEffect(() => {
    const r = leer(insumo.id, acciones, notasValidas);
    setDatos(r.datos);
    setPersistencia(r.error ? "error" : "ok");
  }, [insumo.id, acciones, notasValidas]);

  const hechas = new Set(datos.marcas);
  const total = acciones.size;
  const porcentaje = total ? Math.round((hechas.size / total) * 100) : 0;
  const pasosListos = plan.pasos.filter((p) => p.acciones.every((a) => hechas.has(a.id))).length;
  const aplicar = (siguiente: Guardado) => {
    setDatos(siguiente);
    setPersistencia(guardar(insumo.id, siguiente) ? "ok" : "error");
  };

  const descargar = async () => {
    setDescargando(true);
    setErrorPdf("");
    try {
      const r = await fetch(`/api/inversion/oportunidades/${encodeURIComponent(insumo.id)}/pdf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(datos),
      });
      if (!r.ok) throw new Error((await r.text()) || "No pude crear el PDF.");
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const enlace = document.createElement("a");
      enlace.href = url;
      enlace.download = `plan-emprender-${insumo.id}.pdf`;
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setErrorPdf("No pude crear el PDF ahora. Revisa la conexión e inténtalo otra vez.");
    } finally {
      setDescargando(false);
    }
  };

  return (
    <div className="op-emprender">
      <section className="op-emprender-resumen" aria-labelledby="op-emprender-titulo">
        <div>
          <p className="op-emprender-kicker">Plan de emprendedor</p>
          <h2 id="op-emprender-titulo">{plan.nombre}</h2>
          <p>Este plan no te dice que el negocio será rentable. Te obliga a conseguir evidencia antes de constituir.</p>
        </div>
        <div className="op-emprender-progreso">
          <p><b>{pasosListos} de 5 pasos completos</b></p>
          <div className="op-emprender-barra" role="progressbar" aria-label="Progreso del plan" aria-valuemin={0} aria-valuemax={100} aria-valuenow={porcentaje}>
            <span style={{ width: `${porcentaje}%` }} />
          </div>
          <small>{hechas.size} de {total} acciones marcadas</small>
        </div>
      </section>

      <div className="op-emprender-herramientas">
        <p role="status" className={persistencia === "error" ? "op-emprender-aviso op-emprender-aviso-error" : "op-emprender-aviso"}>
          {persistencia === "cargando"
            ? "Cargando tu seguimiento…"
            : persistencia === "error"
              ? "No pude guardar en este navegador. Puedes seguir, pero conserva una copia PDF."
              : "Tu seguimiento queda solo en este navegador."}
        </p>
        <button type="button" className="btn inv-btn inv-btn-auto" onClick={descargar} disabled={descargando}>
          {descargando ? "Creando PDF…" : "Descargar plan en PDF"}
        </button>
      </div>
      {errorPdf ? <p className="op-emprender-aviso op-emprender-aviso-error" role="alert">{errorPdf}</p> : null}

      <nav className="op-emprender-nav" aria-label="Pasos del plan">
        {plan.pasos.map((paso, indice) => {
          const listo = paso.acciones.every((a) => hechas.has(a.id));
          const empezado = paso.acciones.some((a) => hechas.has(a.id));
          return (
            <a key={paso.id} href={`#paso-${paso.id}`} className={listo ? "op-emprender-nav-listo" : empezado ? "op-emprender-nav-curso" : ""}>
              <span>{indice + 1}</span>{paso.titulo}
            </a>
          );
        })}
      </nav>

      <div className="op-emprender-pasos">
        {plan.pasos.map((paso, indice) => {
          const listo = paso.acciones.every((a) => hechas.has(a.id));
          const empezado = paso.acciones.some((a) => hechas.has(a.id));
          return (
            <article id={`paso-${paso.id}`} key={paso.id} className={`op-emprender-paso ${listo ? "op-emprender-paso-listo" : ""}`}>
              <div className="op-emprender-paso-cab">
                <span className="op-emprender-numero">{indice + 1}</span>
                <div>
                  <p className="op-emprender-paso-estado">{listo ? "Listo" : empezado ? "En curso" : "Pendiente"}</p>
                  <h3>{paso.titulo}</h3>
                </div>
              </div>
              <p>{paso.texto}</p>
              <div className="op-emprender-criterio">
                <b>Qué debes lograr</b>
                <p>{paso.criterio}</p>
              </div>
              <ul className="op-emprender-acciones">
                {paso.acciones.map((a) => (
                  <li key={a.id}>
                    <label>
                      <input
                        type="checkbox"
                        checked={hechas.has(a.id)}
                        onChange={() => {
                          const marcas = hechas.has(a.id) ? datos.marcas.filter((x) => x !== a.id) : [...datos.marcas, a.id];
                          aplicar({ marcas, notas: datos.notas });
                        }}
                      />
                      <span>{a.texto}</span>
                    </label>
                  </li>
                ))}
              </ul>
              {paso.nota ? (
                <label className="op-emprender-nota">
                  <span>{paso.nota.etiqueta}</span>
                  <textarea
                    value={datos.notas[paso.nota.id] ?? ""}
                    maxLength={TOPE_NOTA}
                    placeholder={paso.nota.placeholder}
                    onChange={(e) => aplicar({
                      marcas: datos.marcas,
                      notas: { ...datos.notas, [paso.nota!.id]: e.target.value.slice(0, TOPE_NOTA) },
                    })}
                  />
                  <small>Solo en este navegador. Se incluye cuando descargues el PDF.</small>
                </label>
              ) : null}
              <div className="op-emprender-decision">
                <b>Decisión de avance</b>
                <p>{paso.decision}</p>
              </div>
              {paso.enlace ? (
                paso.enlace.externo ? (
                  <a className="btn inv-btn inv-btn-auto" href={paso.enlace.href} target="_blank" rel="noopener noreferrer">{paso.enlace.texto}</a>
                ) : (
                  <Link className="btn inv-btn inv-btn-auto" href={paso.enlace.href}>{paso.enlace.texto}</Link>
                )
              ) : null}
            </article>
          );
        })}
      </div>
    </div>
  );
}
