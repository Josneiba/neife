import type { Metadata } from "next";
import Link from "next/link";
import { Icono } from "@/components/Iconos";
import { SECCIONES } from "@/lib/contenido";

export const metadata: Metadata = {
  title: { absolute: "Neife · Casos, inversión y propiedades" },
  description: "Neife reúne herramientas para ordenar tus casos legales, inversiones y propiedades. Elige una sección y empieza.",
};

export default function Inicio() {
  return (
    <section className="mitades" style={{ "--n": SECCIONES.length } as React.CSSProperties} aria-label="Elige una sección">
      <h1 className="solo-lectores">Neife: casos legales e inversión</h1>
      {SECCIONES.map((s) => (
        <div key={s.clave} className={`mitad mitad-${s.tema}`}>
          <Icono nombre={s.icono} tam={40} />
          <h2>{s.pregunta}</h2>
          <p>{s.texto}</p>
          <Link href={s.href} className={`btn ${s.tema === "inversion" ? "btn-inversion" : s.tema === "propiedades" ? "btn-propiedades" : "btn-primario"}`}>
            {s.cta} <Icono nombre="flecha" tam={16} />
          </Link>
        </div>
      ))}
    </section>
  );
}
