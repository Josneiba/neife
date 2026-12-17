"use client";

import { crearIcsVarios } from "@/lib/ics";
import type { DocumentoPdf, EventoCalendario, Marca } from "@/lib/propiedades/herramientas/tipos";

function guardar(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Pide el PDF al servidor (se arma en memoria y no se guarda) y lo descarga. */
export async function descargarPdf(documento: DocumentoPdf, marca: Marca | null): Promise<string | null> {
  try {
    const r = await fetch("/api/propiedades/pdf", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ documento, marca }) });
    if (!r.ok) return r.status === 429 ? "Demasiadas descargas seguidas. Espera unos minutos." : "No se pudo generar el PDF. Inténtalo de nuevo.";
    guardar(await r.blob(), `${documento.archivo}.pdf`);
    return null;
  } catch {
    return "No se pudo generar el PDF. Revisa tu conexión.";
  }
}

export function descargarIcs(eventos: EventoCalendario[], nombre = "calendario-de-plazos") {
  const ics = crearIcsVarios(eventos.map((e) => ({ uid: `${e.uid}@neife.cl`, fecha: e.fecha, horaIni: "09:00", horaFin: "09:30", titulo: e.titulo, descripcion: e.descripcion })));
  guardar(new Blob([ics], { type: "text/calendar;charset=utf-8" }), `${nombre}.ics`);
}

export async function copiar(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}

/** Redimensiona un logo a un PNG pequeño (máx. 240 px) para que quepa en el PDF y en el navegador. */
export function logoDesdeArchivo(archivo: File): Promise<string> {
  return new Promise((resolver, rechazar) => {
    if (!/^image\/(png|jpeg)$/.test(archivo.type)) return rechazar(new Error("Usa una imagen PNG o JPG."));
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 240 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * k));
      c.height = Math.max(1, Math.round(img.height * k));
      c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const d = c.toDataURL("image/png");
      d.length > 270_000 ? rechazar(new Error("El logo es muy pesado.")) : resolver(d);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      rechazar(new Error("No se pudo leer la imagen."));
    };
    img.src = url;
  });
}
