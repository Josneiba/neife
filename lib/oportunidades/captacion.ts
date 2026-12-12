import type { Plantilla } from "./plantillas";

export type CanalCaptacion = "Email / formulario" | "WhatsApp / teléfono" | "LinkedIn" | "Gremios / asociaciones";

export function clientesObjetivo(quienCompra: string): string[] {
  return [...new Set(quienCompra.split(/[,;]|(?:\s+y\s+)/i).map((x) => x.trim().replace(/[.!?]+$/, "")).filter(Boolean))];
}

export function canalesCaptacion(p: Plantilla): CanalCaptacion[] {
  const digital = p.categoria === "Tecnología" || p.categoria === "Servicios profesionales";
  const canales: CanalCaptacion[] = digital
    ? ["Email / formulario", "LinkedIn"]
    : ["Email / formulario", "WhatsApp / teléfono"];
  if (p.tipo === "servicio" || p.tipo === "mixto") canales.push("Gremios / asociaciones");
  return canales;
}

