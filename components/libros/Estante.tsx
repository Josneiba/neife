"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Icono } from "@/components/Iconos";
import { LIBROS } from "@/lib/libros/catalogo";

/** Estantería: cada libro se abre al tocarlo (la tapa gira) y luego lleva a su contenido. Sin JavaScript, es un enlace normal. */
export function Estante() {
  const router = useRouter();
  const [abriendo, setAbriendo] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function abrir(e: React.MouseEvent, href: string, clave: string) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (abriendo) return;
    const reducido = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reducido) { router.push(href); return; }
    setAbriendo(clave);
    timer.current = setTimeout(() => router.push(href), 620);
  }

  return (
    <ul className="lb-estante">
      {LIBROS.map((l) => {
        const href = `/casos/libros/${l.clave}`;
        return (
          <li className="lb-casilla" key={l.clave}>
            <Link
              href={href}
              className={`lb-libro${abriendo === l.clave ? " lb-abriendo" : ""}`}
              style={{ ["--tapa" as string]: l.color }}
              onClick={(e) => abrir(e, href, l.clave)}
              aria-label={`Abrir el libro ${l.titulo}: ${l.lema}`}
              prefetch={false}
            >
              {l.clave === "urgencia" ? <span className="lb-cinta">Si es urgente</span> : null}
              <span className="lb-hojas" aria-hidden="true">Abriendo…</span>
              <span className="lb-tapa">
                <span className="lb-icono-tapa"><Icono nombre={l.icono} tam={30} /></span>
                <span className="lb-nombre-tapa">{l.titulo}</span>
                <span className="lb-lema-tapa">{l.lema}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
