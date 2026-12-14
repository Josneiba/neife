import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Aviso, CabeceraEspacio } from "@/components/cuenta/Cabecera";
import { agregarTareaAccion, alternarTareaAccion, eliminarProyectoAccion, guardarNotaAccion, quitarTareaAccion } from "@/lib/acciones/mi-espacio";
import { requerirArea } from "@/lib/cuenta/areas";
import { resolverPlantilla } from "@/lib/descubrimiento/resolver";
import { ETAPAS, NOMBRE_ETAPA, NOMBRE_TIPO, progreso } from "@/lib/ruta/etapas";
import { obtenerProyecto, tareasDe } from "@/lib/ruta/servicio";

export const metadata: Metadata = { title: "Proyecto · Mi espacio", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Proyecto({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const id = Number((await params).id);
  const sp = await searchParams;
  const u = await requerirArea("inversion", `/inversion/cuenta/ruta/${Number.isInteger(id) ? id : ""}`);
  if (!Number.isInteger(id) || id < 1) notFound();
  const p = await obtenerProyecto(u.id, id);
  if (!p) notFound();
  const op = p.oportunidad ? await resolverPlantilla(p.oportunidad) : null;
  const tareas = await tareasDe(p, op);
  const pr = progreso(tareas);

  return (
    <div className="inv-pagina mt-pagina">
      <CabeceraEspacio
        kicker={`Mi espacio · ${NOMBRE_TIPO[p.tipo]}`}
        titulo={p.nombre}
        bajada={`${pr.hechas} de ${pr.total} tareas hechas. Etapa actual: ${NOMBRE_ETAPA[pr.actual].titulo}.`}
        volver={{ href: "/inversion/cuenta/ruta", texto: "Mis proyectos" }}
      />
      <div className="contenedor inv-land-cuerpo">
        <Aviso error={sp.error} />
        {op ? <p className="mt-ayuda">Nació de la oportunidad <Link href={`/inversion/oportunidades/${op.id}`}>{op.nombre}</Link>.</p> : null}

        <ol className="ce-pasos" aria-label="Etapas del proyecto">
          {pr.etapas.map((e) => (
            <li key={e.etapa} className={e.etapa === pr.actual ? "ce-paso ce-paso-actual" : e.total > 0 && e.hechas === e.total ? "ce-paso ce-paso-listo" : "ce-paso"}>
              <a href={`#et-${e.etapa}`}>
                <b>{NOMBRE_ETAPA[e.etapa].titulo}</b>
                <span>{e.hechas}/{e.total}</span>
              </a>
            </li>
          ))}
        </ol>

        {ETAPAS.map((et) => {
          const ts = tareas.filter((t) => t.etapa === et);
          return (
            <section key={et} id={`et-${et}`} className="mt-tarjeta" aria-labelledby={`h-${et}`}>
              <h2 id={`h-${et}`}>{NOMBRE_ETAPA[et].titulo}</h2>
              <p className="mt-ayuda">{NOMBRE_ETAPA[et].pregunta}</p>
              <ul className="ce-tareas">
                {ts.map((t) => (
                  <li key={t.clave} className={t.hecha ? "ce-tarea ce-hecha" : "ce-tarea"}>
                    <form action={alternarTareaAccion} className="ce-check">
                      <input type="hidden" name="proyecto" value={p.id} />
                      <input type="hidden" name="clave" value={t.clave} />
                      <input type="hidden" name="hecha" value={t.hecha ? "no" : "si"} />
                      <button type="submit" className="ce-casilla" aria-pressed={t.hecha} aria-label={`${t.hecha ? "Desmarcar" : "Marcar como hecha"}: ${t.titulo}`}>{t.hecha ? "✓" : ""}</button>
                    </form>
                    <div className="ce-tarea-cuerpo">
                      <p className="ce-tarea-titulo">{t.titulo}</p>
                      {t.detalle ? <p className="mt-ayuda">{t.detalle}</p> : null}
                      {t.enlace ? (
                        t.enlace.url.startsWith("/") ? (
                          <Link href={t.enlace.url}>{t.enlace.texto}</Link>
                        ) : (
                          <a href={t.enlace.url} target="_blank" rel="noopener noreferrer">{t.enlace.texto} ↗</a>
                        )
                      ) : null}
                      <details className="ce-nota">
                        <summary>{t.nota ? "Ver o editar mi nota" : "Agregar una nota"}</summary>
                        <form action={guardarNotaAccion} className="mt-form">
                          <input type="hidden" name="proyecto" value={p.id} />
                          <input type="hidden" name="clave" value={t.clave} />
                          <label className="mt-campo">
                            <span>Mi nota (solo la ves tú)</span>
                            <textarea name="nota" maxLength={600} defaultValue={t.nota} rows={3} />
                          </label>
                          <button className="inv-btn inv-btn-sec mt-btn" type="submit">Guardar nota</button>
                        </form>
                      </details>
                      {t.origen === "propia" ? (
                        <form action={quitarTareaAccion}>
                          <input type="hidden" name="proyecto" value={p.id} />
                          <input type="hidden" name="clave" value={t.clave} />
                          <button type="submit" className="ce-quitar">Quitar esta tarea</button>
                        </form>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
              <form action={agregarTareaAccion} className="ce-agregar">
                <input type="hidden" name="proyecto" value={p.id} />
                <input type="hidden" name="etapa" value={et} />
                <label className="mt-campo">
                  <span>Agregar una tarea propia a esta etapa</span>
                  <input name="titulo" minLength={2} maxLength={140} autoComplete="off" required />
                </label>
                <button className="inv-btn inv-btn-sec mt-btn" type="submit">Agregar</button>
              </form>
            </section>
          );
        })}

        <section className="mt-tarjeta" aria-labelledby="h-eliminar">
          <h2 id="h-eliminar">Eliminar este proyecto</h2>
          <form action={eliminarProyectoAccion} className="mt-form">
            <input type="hidden" name="proyecto" value={p.id} />
            <label className="mt-opciones"><input type="checkbox" name="confirmo" value="si" /> Entiendo que se borran sus tareas y notas, y que no se puede deshacer.</label>
            <button className="mt-btn-peligro" type="submit">Eliminar proyecto</button>
          </form>
        </section>
      </div>
    </div>
  );
}
