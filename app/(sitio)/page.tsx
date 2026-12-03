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
        <Link key={s.clave} href={s.href} className={`mitad mitad-${s.tema}`} aria-label={`${s.pregunta} ${s.texto} Ir a ${s.cta}`}>
          <Icono nombre={s.icono} tam={40} />
          <h2>{s.pregunta}</h2>
          <p>{s.texto}</p>
          <span className={`btn mitad-cta ${s.tema === "inversion" ? "btn-inversion" : s.tema === "propiedades" ? "btn-propiedades" : "btn-primario"}`} aria-hidden="true">
            {s.cta} <Icono nombre="flecha" tam={16} />
          </span>
        </Link>
      ))}
    </section>
  );
}
