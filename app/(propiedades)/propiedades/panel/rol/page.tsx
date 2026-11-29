import type { Metadata } from "next";
import Link from "next/link";
import { elegirRolAccion } from "@/lib/acciones/propiedades";
import { ROLES_PROP } from "@/lib/propiedades/calculo";
import { contextoProp } from "@/lib/propiedades/sesion";
import { AvisoAccion, uno } from "@/components/propiedades/Piezas";

export const metadata: Metadata = { title: "Elige cómo usarás Propiedades" };
export const dynamic = "force-dynamic";

export default async function ElegirRol({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { roles: tiene } = await contextoProp({ permitirSinRol: true });
  return (
    <>
      <h1>¿Cómo vas a usar Propiedades?</h1>
      <p style={{ marginTop: 8 }}>Puedes agregar más roles después y cambiar entre ellos desde el menú.</p>
      <AvisoAccion error={uno(sp.error)} />
      <div className="crm-baldosas" style={{ marginTop: 20 }}>
        {ROLES_PROP.filter((r) => r.clave !== "arrendatario").map((r) => (
          <form key={r.clave} action={elegirRolAccion}>
            <input type="hidden" name="rol" value={r.clave} />
            <button type="submit" className="crm-baldosa" style={{ width: "100%" }}>
              <span className="crm-baldosa-texto">
                <strong>{r.nombre}</strong>
                <br />
                {r.frase}
                {tiene.includes(r.clave) ? " · ya lo tienes" : ""}
              </span>
            </button>
          </form>
        ))}
      </div>
      <p className="ayuda" style={{ marginTop: 20 }}>
        ¿Arriendas una propiedad? Entra con el enlace que te envió tu propietario o corredor: ahí se activa tu cuenta de arrendatario.
      </p>
      <p style={{ marginTop: 16 }}>
        <Link href="/propiedades">Volver a Propiedades</Link>
      </p>
    </>
  );
}
