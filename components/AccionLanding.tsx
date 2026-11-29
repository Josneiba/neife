"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const acciones = {
  "/casos": { href: "/asesoria/solicitar", texto: "Contar mi caso" },
  "/inversion": { href: "/inversion/simulador", texto: "Abrir el simulador" },
  "/propiedades": { href: "/propiedades/panel", texto: "Entrar a Propiedades" },
} as const;

export function AccionLanding({ ubicacion }: { ubicacion: "encabezado" | "pie" }) {
  const pathname = usePathname();
  const accion = pathname === "/casos" || pathname === "/inversion" || pathname === "/propiedades" ? acciones[pathname] : null;
  if (!accion) return null;

  return (
    <Link
      href={accion.href}
      className={ubicacion === "encabezado" ? `btn ${pathname === "/propiedades" ? "btn-propiedades" : "btn-primario"} btn-chico` : undefined}
    >
      {accion.texto}
    </Link>
  );
}
