import Link from "next/link";

const ITEMS = [
  { id: "inicio", href: "/inversion", texto: "Inicio" },
  { id: "analizar", href: "/inversion/analizar", texto: "Analizar mercado" },
  { id: "fundamentos", href: "/inversion/fundamentos", texto: "Fundamentos" },
  { id: "meta", href: "/inversion/simulador", texto: "Mi meta" },
  { id: "tratados", href: "/inversion/tratados", texto: "Tratados" },
] as const;

export type SeccionInversion = (typeof ITEMS)[number]["id"];

/** Barra común a todas las herramientas de Inversión: siempre se sabe dónde se está y a dónde ir. */
export function SubnavInversion({ actual }: { actual: SeccionInversion }) {
  return (
    <nav className="inv-subnav" aria-label="Herramientas de inversión">
      <ul className="contenedor">
        {ITEMS.map((i) => (
          <li key={i.id}>
            <Link href={i.href} aria-current={i.id === actual ? "page" : undefined}>{i.texto}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
