import Link from "next/link";
import { Icono, type NombreIcono } from "@/components/Iconos";
import { PRIVACIDAD } from "@/lib/libros/contenido";

const ICONOS: NombreIcono[] = ["usuario", "enviar", "escudo", "informe", "reloj"];

/** Aviso previo: qué se hace con lo que escribes. Se muestra siempre antes de la primera pregunta. */
export function PantallaPrivacidad({ titulo, alEmpezar }: { titulo: string; alEmpezar: () => void }) {
  return (
    <div className="lb-priv">
      <p className="lb-etiqueta">Libro {titulo}</p>
      <h1>{PRIVACIDAD.titulo}</h1>
      <ul className="lb-priv-lista">
        {PRIVACIDAD.puntos.map((p, i) => (
          <li key={p.titulo}>
            <Icono nombre={ICONOS[i % ICONOS.length]} tam={20} />
            <div>
              <strong>{p.titulo}</strong>
              <span>{p.texto}</span>
            </div>
          </li>
        ))}
      </ul>
      <p className="lb-limite"><strong>Importante: </strong>{PRIVACIDAD.limite}</p>
      <div className="lb-botones">
        <button type="button" className="btn btn-primario" onClick={alEmpezar}>Entiendo, empezar</button>
        <Link href="/casos/libros" className="btn btn-secundario">Volver a la biblioteca</Link>
      </div>
      <p className="lb-chica" style={{ marginTop: 14 }}>
        <Link href="/casos/libros/datos">Leer con más detalle cómo tratamos tu información</Link>
      </p>
    </div>
  );
}
