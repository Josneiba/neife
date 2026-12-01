import { Icono } from "@/components/Iconos";
import { AVISO_CORTO, AVISO_LARGO } from "@/lib/inversion/contenido";

export function AvisoCorto() {
  return (
    <p className="inv-aviso-corto">
      <Icono nombre="escudo" tam={15} /> {AVISO_CORTO}
    </p>
  );
}

export function AvisoLargo({ plegable = false }: { plegable?: boolean }) {
  if (plegable)
    return (
      <details className="inv-plegable inv-aviso-largo">
        <summary>Lo que esto no es</summary>
        <ul>
          {AVISO_LARGO.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </details>
    );
  return (
    <section className="inv-aviso-largo" aria-labelledby="inv-no-es">
      <h2 id="inv-no-es">Lo que esto no es</h2>
      <ul>
        {AVISO_LARGO.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </section>
  );
}
