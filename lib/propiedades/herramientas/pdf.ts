import PDFDocument from "pdfkit";
import type { Bloque, DocumentoPdf, Marca } from "./tipos";

const C = { pizarra: "#1F252B", terracota: "#94503F", mostaza: "#FFDE59", crema: "#F5EDE3", suave: "#4B5560", linea: "#D9CCBD", alerta: "#8A2D1E" };
const M = 54;
const ANCHO = 595.28 - M * 2;

/** Las fuentes estándar del PDF solo cubren caracteres latinos; el resto se descarta. */
export function limpio(t: string): string {
  return t
    .replace(/[‐‑‒]/g, "-")
    .replace(/[\u00a0\u202f]/g, " ")
    .replace(/−/g, "-")
    .replace(/[^\n\x20-\x7E¡-ÿ–—‘’“”•…€]/g, "");
}

function logoBuffer(m: Marca | null): Buffer | null {
  const d = m?.logo;
  if (!d) return null;
  const i = d.indexOf(",");
  try {
    return Buffer.from(d.slice(i + 1), "base64");
  } catch {
    return null;
  }
}

/** Genera el PDF en memoria; nada se guarda en disco ni en base de datos. */
export function generarPdf(documento: DocumentoPdf, marca: Marca | null): Promise<Buffer> {
  return new Promise((resolver, rechazar) => {
    const doc = new PDFDocument({ size: "A4", margin: M, bufferPages: true, info: { Title: limpio(documento.titulo), Producer: "Neife Propiedades" } });
    const partes: Buffer[] = [];
    doc.on("data", (c: Buffer) => partes.push(c));
    doc.on("end", () => resolver(Buffer.concat(partes)));
    doc.on("error", rechazar);

    const espacio = (alto: number) => {
      if (doc.y + alto > 841.89 - M - 24) doc.addPage();
    };

    // Encabezado
    doc.rect(0, 0, 595.28, 70).fill(C.pizarra);
    doc.rect(0, 70, 595.28, 4).fill(C.terracota);
    const logo = logoBuffer(marca);
    let xTexto = M;
    if (logo) {
      try {
        doc.image(logo, M, 14, { fit: [80, 42] });
        xTexto = M + 92;
      } catch {
        /* logo inválido: se omite */
      }
    }
    doc.fillColor("#FFFFFF").font("Helvetica-Bold").fontSize(15).text(limpio(marca?.nombre?.trim() || "Neife Propiedades"), xTexto, 20, { width: 300 });
    const contacto = [marca?.telefono, marca?.correo].filter(Boolean).join("  ·  ");
    if (marca && contacto) doc.font("Helvetica").fontSize(9).fillColor(C.crema).text(limpio(contacto), xTexto, 42, { width: 360 });
    doc.y = 96;
    doc.x = M;

    doc.fillColor(C.pizarra).font("Helvetica-Bold").fontSize(20).text(limpio(documento.titulo), M, doc.y, { width: ANCHO });
    if (documento.subtitulo) doc.moveDown(0.2).font("Helvetica").fontSize(11).fillColor(C.suave).text(limpio(documento.subtitulo), { width: ANCHO });
    doc.moveDown(0.8);

    const dibujar = (b: Bloque) => {
      switch (b.t) {
        case "h":
          espacio(40);
          doc.moveDown(0.5).font("Helvetica-Bold").fontSize(12.5).fillColor(C.terracota).text(limpio(b.texto), M, doc.y, { width: ANCHO });
          doc.moveDown(0.25);
          break;
        case "p":
          doc.font("Helvetica").fontSize(10.5).fillColor(C.pizarra).text(limpio(b.texto), M, doc.y, { width: ANCHO, lineGap: 2 });
          doc.moveDown(0.5);
          break;
        case "nota":
          doc.font("Helvetica-Oblique").fontSize(9.5).fillColor(C.suave).text(limpio(b.texto), M + 10, doc.y, { width: ANCHO - 10, lineGap: 1.5 });
          doc.moveDown(0.4);
          break;
        case "cita":
          doc.font("Helvetica").fontSize(8.5).fillColor(C.suave).text(`Respaldo: ${limpio(b.texto)}`, M + 10, doc.y, { width: ANCHO - 10 });
          doc.moveDown(0.5);
          break;
        case "lista":
          for (const it of b.items) {
            espacio(24);
            doc.font("Helvetica").fontSize(10.5).fillColor(C.pizarra).text(`•  ${limpio(it)}`, M + 8, doc.y, { width: ANCHO - 8, lineGap: 1.5 });
            doc.moveDown(0.15);
          }
          doc.moveDown(0.4);
          break;
        case "tabla":
          for (const [a, v] of b.filas) {
            const alto = Math.max(doc.heightOfString(limpio(a), { width: 190 }), doc.heightOfString(limpio(v), { width: ANCHO - 200 })) + 8;
            espacio(alto);
            const y = doc.y;
            doc.font("Helvetica-Bold").fontSize(9.5).fillColor(C.suave).text(limpio(a), M, y + 3, { width: 190 });
            doc.font("Helvetica").fontSize(10).fillColor(C.pizarra).text(limpio(v), M + 200, y + 3, { width: ANCHO - 200 });
            doc.moveTo(M, y + alto).lineTo(M + ANCHO, y + alto).strokeColor(C.linea).lineWidth(0.5).stroke();
            doc.y = y + alto + 2;
          }
          doc.moveDown(0.5);
          break;
        case "cifra":
          espacio(80);
          doc.roundedRect(M, doc.y, ANCHO, 62, 6).fill(C.crema);
          doc.fillColor(C.suave).font("Helvetica").fontSize(9.5).text(limpio(b.etiqueta), M + 14, doc.y - 54, { width: ANCHO - 28 });
          doc.fillColor(C.pizarra).font("Helvetica-Bold").fontSize(22).text(limpio(b.valor), M + 14, doc.y + 1, { width: ANCHO - 28 });
          if (b.nota) doc.fillColor(C.suave).font("Helvetica").fontSize(9).text(limpio(b.nota), M + 14, doc.y + 1, { width: ANCHO - 28 });
          doc.y += 18;
          doc.moveDown(0.5);
          break;
        case "aviso": {
          const alto = doc.heightOfString(limpio(b.texto), { width: ANCHO - 24 }) + 16;
          espacio(alto + 6);
          const y = doc.y;
          doc.rect(M, y, 3, alto).fill(C.terracota);
          doc.font("Helvetica").fontSize(9).fillColor(C.suave).text(limpio(b.texto), M + 12, y + 8, { width: ANCHO - 24 });
          doc.y = y + alto + 6;
          break;
        }
        case "firmas": {
          espacio(90);
          doc.moveDown(2);
          const n = Math.max(1, b.etiquetas.length);
          const w = (ANCHO - (n - 1) * 24) / n;
          const y = doc.y + 20;
          b.etiquetas.forEach((e, i) => {
            const x = M + i * (w + 24);
            doc.moveTo(x, y).lineTo(x + w, y).strokeColor(C.pizarra).lineWidth(0.7).stroke();
            doc.font("Helvetica").fontSize(9).fillColor(C.suave).text(limpio(e) || "Firma", x, y + 4, { width: w, align: "center" });
          });
          doc.y = y + 30;
          break;
        }
      }
    };
    for (const b of documento.bloques) dibujar(b);

    // Pie con número de página
    const rango = doc.bufferedPageRange();
    for (let i = rango.start; i < rango.start + rango.count; i++) {
      doc.switchToPage(i);
      doc.font("Helvetica").fontSize(8).fillColor(C.suave);
      doc.text(`Neife Propiedades · Orientación general, no asesoría jurídica · Página ${i - rango.start + 1} de ${rango.count}`, M, 841.89 - 36, { width: ANCHO, align: "center", lineBreak: false });
    }
    doc.end();
  });
}
