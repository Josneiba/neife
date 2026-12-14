"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { clp, numero } from "@/lib/motor/formato";
import { calcularSustento, CAMPOS_SUSTENTO, planEmprender, type InsumoPlan } from "@/lib/oportunidades/plan";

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
  const notasValidas = useMemo(() => new Set([...plan.pasos.flatMap((p) => p.notas.map((n) => n.id)), ...CAMPOS_SUSTENTO.map((c) => c.id)]), [plan]);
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
  const siguiente = plan.pasos.find((p) => !p.acciones.every((a) => hechas.has(a.id)));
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

      {siguiente ? (
        <p className="op-emprender-siguiente"><b>Tu siguiente paso:</b> <a href={`#paso-${siguiente.id}`}>{siguiente.titulo}</a></p>
      ) : (
        <p className="op-emprender-siguiente"><b>Completaste los 5 pasos.</b> Revisa tu plan a los 90 días y decide si sigues, ajustas o cierras.</p>
      )}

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
                <p><b>Meta:</b> {paso.meta}</p>
              </div>
              <div>
                <b>Cómo hacerlo</b>
                <ol className="mt-vineta op-emprender-como">{paso.como.map((c) => <li key={c}>{c}</li>)}</ol>
              </div>
              {paso.guion ? (
                <details className="mt-avanzado">
                  <summary>Guion de la conversación (7 preguntas)</summary>
                  <ol className="mt-vineta">{paso.guion.preguntas.map((q) => <li key={q}>{q}</li>)}</ol>
                  <h4 className="mt-subtitulo">Qué evitar</h4>
                  <ul className="mt-vineta">{paso.guion.evitar.map((q) => <li key={q}>{q}</li>)}</ul>
                </details>
              ) : null}
              {paso.herramienta === "sustento" ? <CalculoSustento insumo={insumo} datos={datos} aplicar={aplicar} /> : null}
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
              {paso.notas.map((nota) => (
                <label className="op-emprender-nota" key={nota.id}>
                  <span>{nota.etiqueta}</span>
                  <textarea
                    value={datos.notas[nota.id] ?? ""}
                    maxLength={TOPE_NOTA}
                    placeholder={nota.placeholder}
                    onChange={(e) => aplicar({
                      marcas: datos.marcas,
                      notas: { ...datos.notas, [nota.id]: e.target.value.slice(0, TOPE_NOTA) },
                    })}
                  />
                  <small>Solo en este navegador. Se incluye cuando descargues el PDF.</small>
                </label>
              ))}
              <div className="op-emprender-detener">
                <b>Cuándo detenerte o cambiar de idea</b>
                <p>{paso.detener}</p>
              </div>
              <div className="op-emprender-decision">
                <b>Decisión de avance</b>
                <p>{paso.decision}</p>
              </div>
              {paso.enlaces.length ? (
                <ul className="op-emprender-enlaces" aria-label="Enlaces útiles">
                  {paso.enlaces.map((e) => (
                    <li key={e.href}>
                      {e.externo ? <a href={e.href} target="_blank" rel="noopener noreferrer">{e.texto}</a> : <Link href={e.href}>{e.texto}</Link>}
                    </li>
                  ))}
                </ul>
              ) : null}
            </article>
          );
        })}
      </div>
    </div>
  );
}

const aNum = (t: string | undefined): number => (t === undefined || t.trim() === "" ? Number.NaN : Number(t.replace(/[.\s$]/g, "").replace(",", ".")));

/** ¿Lo que queda alcanza para vivir? Aritmética simple con lo que te confirmaron: antes de impuestos y sin garantía. */
function CalculoSustento({ insumo, datos, aplicar }: { insumo: InsumoPlan; datos: Guardado; aplicar: (g: Guardado) => void }) {
  const poner = (id: string, v: string) => aplicar({ marcas: datos.marcas, notas: { ...datos.notas, [id]: v.slice(0, 20) } });
  const precio = aNum(datos.notas["calc-precio"]);
  const unidades = aNum(datos.notas["calc-unidades"]);
  const sueldo = aNum(datos.notas["calc-sueldo"]);
  const r = [precio, unidades, sueldo].every(Number.isFinite) ? calcularSustento(insumo, precio, unidades, sueldo) : null;
  return (
    <div className="op-sustento">
      <b>¿Alcanza para vivir? Con tus cifras</b>
      <div className="op-sustento-campos">
        {CAMPOS_SUSTENTO.map((c) => (
          <label className="op-filtro" key={c.id}>
            <span>{c.etiqueta}{c.id === "calc-unidades" ? ` (${insumo.unidadPlural})` : " (CLP)"}</span>
            <input type="text" inputMode="numeric" value={datos.notas[c.id] ?? ""} onChange={(e) => poner(c.id, e.target.value)} placeholder={c.id === "calc-precio" ? String(insumo.precio) : ""} />
          </label>
        ))}
      </div>
      {r ? (
        <ul className="op-sustento-resultado">
          <li>Margen por {insumo.unidad}: <b>{clp(r.margenUnidad)}</b> (con costo variable de referencia de {insumo.costoVariablePct} %).</li>
          <li>Gastos fijos de referencia: <b>{clp(insumo.costosFijos)}</b> al mes.</li>
          <li>Te queda al mes, antes de impuestos: <b className={r.gananciaMes < 0 ? "mt-falta" : undefined}>{clp(r.gananciaMes)}</b>. {sueldo > 0 ? (r.cubreSueldo ? "Cubre lo que necesitas para vivir." : "No cubre lo que necesitas para vivir.") : ""}</li>
          {r.unidadesNecesarias !== null ? <li>Para pagar los gastos fijos y lo que necesitas para vivir tendrías que vender <b>{numero(r.unidadesNecesarias)} {insumo.unidadPlural}</b> al mes; tú estimas {numero(unidades)}.</li> : <li>Con ese precio el margen por unidad no es positivo: sube el precio o baja el costo.</li>}
          <li>Si vendes 30 % menos de lo que estimas, te quedaría <b className={r.gananciaConMenos < 0 ? "mt-falta" : undefined}>{clp(r.gananciaConMenos)}</b> al mes.</li>
        </ul>
      ) : <p className="mt-ayuda">Completa las tres cifras para ver si alcanza. Los gastos fijos y el costo variable son de referencia: reemplázalos con tus cotizaciones en el estimador.</p>}
      <p className="mt-ayuda">No incluye impuestos ni IVA y supone que las ventas ya llegaron a ese ritmo; en los primeros meses serán menores. Pide a un contador que revise tus cifras.</p>
    </div>
  );
}
