import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import "@/app/libros.css";
import { Icono } from "@/components/Iconos";
import { Asistente } from "@/components/libros/Asistente";
import { LibroUrgencia } from "@/components/libros/LibroUrgencia";
import { PanelDocumentos } from "@/components/libros/PanelDocumentos";
import { infoLibro, LIBROS } from "@/lib/libros/catalogo";
import { esLibroAsistente } from "@/lib/libros/preguntas";
import { AVISO_LEGAL } from "@/lib/libros/contenido";
import { SITIO } from "@/lib/contenido";

export const dynamicParams = false;

export function generateStaticParams() {
  return LIBROS.map((l) => ({ libro: l.clave }));
}

export async function generateMetadata({ params }: { params: Promise<{ libro: string }> }): Promise<Metadata> {
  const { libro } = await params;
  const info = infoLibro(libro);
  return info ? { title: `Libro ${info.titulo}`, description: `${info.lema}. Orientación legal general en Chile, sin cuenta y sin guardar tus respuestas.` } : {};
}

export default async function PaginaLibro({ params }: { params: Promise<{ libro: string }> }) {
  const { libro } = await params;
  const info = infoLibro(libro);
  if (!info) notFound();

  return (
    <section className="lb-fondo">
      <div className="lb-hoja">
        <div className="lb-migas">
          <Link href="/casos/libros"><Icono nombre="libro" tam={16} /> Biblioteca</Link>
          {info.tipo !== "urgencia" ? <Link href="/casos/libros/urgencia" className="lb-urgente-link"><Icono nombre="alerta" tam={16} /> ¿Es urgente?</Link> : null}
        </div>
        {esLibroAsistente(info.clave) ? (
          <Asistente libro={info.clave} titulo={info.titulo} correo={SITIO.correoContacto || undefined} />
        ) : info.tipo === "urgencia" ? (
          <>
            <p className="lb-etiqueta">Libro de urgencia</p>
            <h1 className="lb-titulo">Qué hacer ahora</h1>
            <p className="lb-bajada">Elige lo que está pasando. Sin preguntas: pasos inmediatos, qué evitar y a quién llamar.</p>
            <LibroUrgencia />
          </>
        ) : (
          <>
            <p className="lb-etiqueta">Libro de documentos</p>
            <h1 className="lb-titulo">Modelos de documentos</h1>
            <p className="lb-bajada">Cartas listas para completar. Se arman en tu dispositivo: nada de lo que escribes se envía ni se guarda.</p>
            <div style={{ marginTop: 14 }}><PanelDocumentos /></div>
            <p className="lb-aviso-legal">{AVISO_LEGAL}</p>
          </>
        )}
      </div>
    </section>
  );
}
