import type { Metadata } from "next";
import "../../../panel.css";
import "../../../crm.css";
import "../../../tema-panel.css";
import "../../../propiedades.css";
import { contextoProp } from "@/lib/propiedades/sesion";
import { ShellPropiedades } from "@/components/propiedades/ShellPropiedades";
import { TablasMovil } from "@/components/TablasMovil";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "Propiedades", template: "%s · Propiedades" }, robots: { index: false, follow: false } };

/** Marco de Propiedades (propietario, arrendatario y corredor). Mismo aspecto que el panel de Neife. */
export default async function PanelPropiedades({ children }: { children: React.ReactNode }) {
  const { u, roles, rol } = await contextoProp({ permitirSinRol: true });
  // Sin rol todavía: solo se muestra la pantalla para elegirlo.
  if (roles.length === 0) {
    return (
      <main id="contenido" className="contenedor pagina-estrecha" style={{ paddingTop: 32 }}>
        {children}
      </main>
    );
  }
  return (
    <ShellPropiedades nombre={u.nombre} email={u.email} rol={rol} roles={roles} avisos={0}>
      <TablasMovil />
      {children}
    </ShellPropiedades>
  );
}
