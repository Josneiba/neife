import type { Metadata } from "next";
import Link from "next/link";
import "@/app/libros.css";
import { Estante } from "@/components/libros/Estante";

export const metadata: Metadata = {
  title: "Biblioteca de orientación",
  description: "Libros de orientación legal en Chile: laboral, arriendos, consumidor, familia, deudas y urgencias. Sin cuenta y sin guardar tus respuestas.",
};

export default function Biblioteca() {
  return (
    <section className="lb-fondo">
      <div className="lb-hoja lb-ancha">
        <p className="lb-etiqueta">Orientación legal en Chile</p>
        <h1 className="lb-titulo">Biblioteca de orientación</h1>
        <p className="lb-bajada">Elige un libro, contesta unas preguntas con tus palabras y recibe al instante qué te favorece, qué podría perjudicarte, tus plazos y a dónde acudir.</p>
        <p className="lb-chica" style={{ marginTop: 12 }}>Sin cuenta. Tus respuestas no se guardan. Es una guía general, no asesoría legal. <Link href="/casos/libros/datos">Cómo tratamos tu información</Link>.</p>
      </div>
      <div className="contenedor">
        <Estante />
      </div>
    </section>
  );
}
