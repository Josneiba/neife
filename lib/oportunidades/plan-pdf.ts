import PDFDocument from "pdfkit";
import { CAMPOS_SUSTENTO, type PlanEmprender } from "./plan";

const M = 56;
const W = 595.28;
const H = 841.89;
const ANCHO = W - M * 2;

export type DatosPlanPdf = {
  plan: PlanEmprender;
  marcas: string[];
  notas: Record<string, string>;
  fecha: string;
};

const limpio = (t: string) => t
  .replace(/[‐‑‒]/g, "-")
  .replace(/ /g, " ")
  .replace(/[^\n\x20-\x7E¡-ÿ–—‘’“”•…€]/g, "");

export function generarPlanEmprenderPdf(datos: DatosPlanPdf): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margins: { top: M, bottom: M + 12, left: M, right: M },
      bufferPages: true,
      info: {
        Title: `Plan para emprender · ${datos.plan.nombre}`,
        Author: "Neife",
        Subject: "Plan de validación y seguimiento para emprender",
      },
    });
    const trozos: Buffer[] = [];
    doc.on("data", (t: Buffer) => trozos.push(t));
    doc.on("end", () => resolve(Buffer.concat(trozos)));
    doc.on("error", reject);

    const espacio = (alto: number) => {
      if (doc.y > H - M - alto) doc.addPage();
    };
    const parrafo = (texto: string, opciones: { bold?: boolean; color?: string; size?: number } = {}) => {
      doc.font(opciones.bold ? "Helvetica-Bold" : "Helvetica")
        .fontSize(opciones.size ?? 10)
        .fillColor(opciones.color ?? "#263033")
        .text(limpio(texto), M, doc.y, { width: ANCHO, lineGap: 3 });
      doc.moveDown(0.35);
    };
    const seccion = (texto: string) => {
      espacio(90);
      doc.moveDown(0.4);
      doc.font("Helvetica-Bold").fontSize(13).fillColor("#74483f").text(limpio(texto), M, doc.y, { width: ANCHO });
      doc.moveDown(0.15);
    };

    doc.rect(0, 0, W, 86).fill("#3b4848");
    doc.font("Helvetica-Bold").fontSize(22).fillColor("#e4cfbb").text("NEIFE", M, 25, { width: ANCHO, align: "right" });
    doc.font("Helvetica").fontSize(10).fillColor("#e4cfbb").text("Plan de emprendedor", M, 56, { width: ANCHO, align: "right" });
    doc.y = 108;

    doc.font("Helvetica-Bold").fontSize(20).fillColor("#263033").text(limpio(datos.plan.nombre), M, doc.y, { width: ANCHO });
    doc.moveDown(0.25);
    parrafo(`Fecha de descarga: ${datos.fecha}`, { color: "#5b6767", size: 9.5 });
    const hechas = new Set(datos.marcas);
    const total = datos.plan.pasos.flatMap((p) => p.acciones).length;
    const hechasTotal = datos.plan.pasos.flatMap((p) => p.acciones).filter((a) => hechas.has(a.id)).length;
    parrafo(`${hechasTotal} de ${total} acciones marcadas`, { bold: true, size: 11 });
    parrafo("Este plan es una guía de validación. No garantiza rentabilidad ni reemplaza cotizaciones, asesoría contable o jurídica.", { color: "#5b6767", size: 9.5 });

    datos.plan.pasos.forEach((paso, indice) => {
      seccion(`${indice + 1}. ${paso.titulo}`);
      parrafo(paso.texto);
      parrafo("Qué debes lograr", { bold: true, size: 10.5, color: "#74483f" });
      parrafo(paso.criterio);
      parrafo(`Meta: ${paso.meta}`);
      parrafo("Cómo hacerlo", { bold: true, size: 10.5, color: "#74483f" });
      paso.como.forEach((c, k) => parrafo(`${k + 1}. ${c}`));
      parrafo("Acciones", { bold: true, size: 10.5, color: "#74483f" });
      for (const accion of paso.acciones) {
        espacio(42);
        doc.font("Helvetica").fontSize(10).fillColor("#263033")
          .text(`${hechas.has(accion.id) ? "[x]" : "[ ]"}  ${limpio(accion.texto)}`, M + 4, doc.y, { width: ANCHO - 4, lineGap: 2.5 });
        doc.moveDown(0.25);
      }
      if (paso.herramienta === "sustento") {
        parrafo("Mis cifras para vivir del negocio", { bold: true, size: 10.5, color: "#74483f" });
        for (const c of CAMPOS_SUSTENTO) parrafo(`${c.etiqueta}: ${datos.notas[c.id]?.trim() || "Sin registro."}`);
      }
      for (const n of paso.notas) {
        const nota = datos.notas[n.id]?.trim();
        parrafo(n.etiqueta, { bold: true, size: 10.5, color: "#74483f" });
        parrafo(nota || "Sin registro.", { color: nota ? "#263033" : "#5b6767" });
      }
      parrafo("Cuándo detenerte o cambiar de idea", { bold: true, size: 10.5, color: "#74483f" });
      parrafo(paso.detener);
      parrafo("Decisión de avance", { bold: true, size: 10.5, color: "#74483f" });
      parrafo(paso.decision);
      if (paso.enlaces.length) {
        parrafo("Enlaces útiles", { bold: true, size: 10.5, color: "#74483f" });
        for (const e of paso.enlaces) parrafo(`${e.texto}: ${e.externo ? e.href : `en Neife: ${e.href}`}`, { size: 9 });
      }
    });

    doc.moveDown(0.8);
    parrafo("Notas de uso", { bold: true, size: 10.5, color: "#74483f" });
    parrafo("Las marcas y notas se guardan solo en el navegador que creó el plan. Este PDF contiene el estado al momento de descargarlo.");
    doc.end();
  });
}
