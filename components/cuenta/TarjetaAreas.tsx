import Link from "next/link";
import { activarAreaAccion } from "@/lib/acciones/cuenta-areas";
import { AREAS, NOMBRE_AREA, type Area } from "@/lib/cuenta/areas";

/** Las tres áreas del sitio y cuáles tiene activas la cuenta. Activar una no cuesta y se puede hacer de inmediato. */
export function TarjetaAreas({ activas, destacar, volver }: { activas: Area[]; destacar?: Area; volver?: string }) {
  return (
    <ul className="ce-areas">
      {AREAS.map((a) => {
        const on = activas.includes(a);
        const info = NOMBRE_AREA[a];
        return (
          <li key={a} className={`ce-area${destacar === a ? " ce-area-destacada" : ""}`}>
            <div>
              <h3>{info.titulo}</h3>
              <p>{info.descripcion}</p>
            </div>
            {on ? (
              <p className="ce-area-estado">
                <span className="ce-visto">✓ Activa</span> · <Link href={info.inicio}>Abrir</Link>
              </p>
            ) : (
              <form action={activarAreaAccion}>
                <input type="hidden" name="area" value={a} />
                {volver ? <input type="hidden" name="volver" value={volver} /> : null}
                <button type="submit" className="btn btn-secundario">Sí, quiero usar estas herramientas</button>
              </form>
            )}
          </li>
        );
      })}
    </ul>
  );
}
