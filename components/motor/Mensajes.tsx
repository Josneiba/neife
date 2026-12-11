/** Errores (rojo, leídos por lector de pantalla al aparecer) y aviso de éxito de un formulario. */
export function Mensajes({ errores, ok }: { errores?: string[]; ok?: string }) {
  return (
    <>
      {errores && errores.length > 0 ? (
        <div className="mt-error" role="alert">
          <b>{errores.length === 1 ? "Hay algo que corregir:" : "Hay que corregir esto:"}</b>
          <ul>{errores.map((e, i) => <li key={i}>{e}</li>)}</ul>
        </div>
      ) : null}
      {ok ? <p className="mt-ok" role="status">{ok}</p> : null}
    </>
  );
}
