import Link from "next/link";
import type { ReactNode } from "react";

/** Encabezado común de las páginas de «Mi espacio». */
export function CabeceraEspacio({ kicker, titulo, bajada, volver }: { kicker: string; titulo: string; bajada?: ReactNode; volver?: { href: string; texto: string } }) {
  return (
    <header className="inv-hero inv-hero-land inv-hero-compacto">
      <div className="contenedor">
        <p className="sala-kicker">{kicker}</p>
        <h1>{titulo}</h1>
        {bajada ? <p className="inv-bajada">{bajada}</p> : null}
        {volver ? <p className="ce-volver"><Link href={volver.href}>← {volver.texto}</Link></p> : null}
      </div>
    </header>
  );
}

export function Aviso({ error, ok }: { error?: string; ok?: string }) {
  if (error) return <p className="mt-error" role="alert">{error}</p>;
  if (ok) return <p className="mt-ok" role="status">{ok}</p>;
  return null;
}
