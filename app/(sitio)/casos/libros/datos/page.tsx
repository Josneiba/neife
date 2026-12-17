import type { Metadata } from "next";
import Link from "next/link";
import "@/app/libros.css";
import { Icono, type NombreIcono } from "@/components/Iconos";
import { AVISO_LEGAL, PRIVACIDAD } from "@/lib/libros/contenido";

export const metadata: Metadata = { title: "Cómo tratamos tu información en los libros" };

const ICONOS: NombreIcono[] = ["usuario", "enviar", "escudo", "informe", "reloj"];

export default function Datos() {
  return (
    <section className="lb-fondo">
      <div className="lb-hoja lb-priv">
        <div className="lb-migas"><Link href="/casos/libros"><Icono nombre="libro" tam={16} /> Biblioteca</Link></div>
        <p className="lb-etiqueta">Libros de orientación</p>
        <h1 className="lb-titulo">Cómo tratamos tu información</h1>
        <ul className="lb-priv-lista">
          {PRIVACIDAD.puntos.map((p, i) => (
            <li key={p.titulo}>
              <Icono nombre={ICONOS[i % ICONOS.length]} tam={20} />
              <div><strong>{p.titulo}</strong><span>{p.texto}</span></div>
            </li>
          ))}
        </ul>
        <h2 style={{ marginTop: 22, fontSize: "1.1rem" }}>Qué viaja al servidor y qué no</h2>
        <p className="lb-chica" style={{ marginTop: 8 }}>
          Viaja: la materia, las opciones elegidas, fechas, montos, números y respuestas de sí o no, ya interpretados. No viaja: el texto exacto que escribes en la caja, ni lo que completas en las cartas modelo.
          El servidor calcula el resultado y lo devuelve. No guarda las respuestas ni el resultado, y solo lleva un contador temporal en memoria para frenar abusos, que se borra solo.
        </p>
        <h2 style={{ marginTop: 22, fontSize: "1.1rem" }}>Qué conviene no escribir</h2>
        <p className="lb-chica" style={{ marginTop: 8 }}>Nombres completos, RUT, direcciones, teléfonos, números de causa o datos de otras personas. No los necesitamos para orientarte.</p>
        <h2 style={{ marginTop: 22, fontSize: "1.1rem" }}>Qué no hacemos</h2>
        <p className="lb-chica" style={{ marginTop: 8 }}>No usamos inteligencia artificial para analizar tu caso, no armamos un perfil tuyo y no compartimos tus respuestas: las reglas son fijas y las puedes revisar en las normas que se citan en cada resultado.</p>
        <p className="lb-limite">{PRIVACIDAD.limite}</p>
        <p className="lb-aviso-legal">{AVISO_LEGAL}</p>
        <p className="lb-chica" style={{ marginTop: 12 }}>Para el resto del sitio, revisa la <Link href="/privacidad">política de privacidad</Link>.</p>
      </div>
    </section>
  );
}
