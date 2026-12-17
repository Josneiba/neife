"use client";

/** Utilidades del navegador: copiar, descargar e imprimir texto. Nada sale del dispositivo. */

export async function copiarTexto(texto: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(texto);
      return true;
    }
  } catch {
    /* se intenta el método alternativo */
  }
  try {
    const t = document.createElement("textarea");
    t.value = texto;
    t.setAttribute("readonly", "");
    t.style.position = "fixed";
    t.style.opacity = "0";
    document.body.appendChild(t);
    t.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(t);
    return ok;
  } catch {
    return false;
  }
}

export function descargarTexto(nombre: string, texto: string) {
  const limpio = nombre.replace(/[^\p{L}\p{N} ._-]/gu, "").trim() || "documento";
  const url = URL.createObjectURL(new Blob([texto], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = limpio.endsWith(".txt") ? limpio : `${limpio}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Abre el diálogo de impresión (o «guardar como PDF») con el texto, sin salir de la página. */
export function imprimirTexto(titulo: string, texto: string) {
  const f = document.createElement("iframe");
  f.setAttribute("aria-hidden", "true");
  f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  document.body.appendChild(f);
  const d = f.contentDocument;
  if (!d || !f.contentWindow) { document.body.removeChild(f); return; }
  d.open();
  d.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>body{font:12pt/1.55 Georgia,"Times New Roman",serif;margin:2cm;color:#000}h1{font-size:15pt;margin:0 0 12pt}pre{white-space:pre-wrap;font:inherit;margin:0}</style></head><body><h1>${esc(titulo)}</h1><pre>${esc(texto)}</pre></body></html>`);
  d.close();
  const w = f.contentWindow;
  setTimeout(() => {
    try { w.focus(); w.print(); } finally { setTimeout(() => { if (f.parentNode) f.parentNode.removeChild(f); }, 1500); }
  }, 150);
}
