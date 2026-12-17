import { CITAS, PARAMETROS, citar, textoVerificacion } from "@/lib/propiedades/herramientas/datos";

/** Artículos que respaldan una herramienta, con una marca clara de si ya están verificados en la biblioteca. */
export function PanelCitas({ ids }: { ids: string[] }) {
  const validos = [...new Set(ids)].filter((id) => CITAS[id]);
  if (validos.length === 0) return null;
  return (
    <ul className="pr-citas">
      {validos.map((id) => {
        const c = citar(id);
        return (
          <li key={id}>
            <strong>{c.texto}</strong>
            <span className={`pr-sello ${c.verificada ? "pr-sello-ok" : "pr-sello-pend"}`}>{c.verificada ? "Verificada en la biblioteca" : "Pendiente de la biblioteca"}</span>
            <span className="pr-cita-tema">{c.tema}</span>
          </li>
        );
      })}
    </ul>
  );
}

function valorLegible(clave: string): string {
  const p = PARAMETROS[clave];
  if (!p) return "";
  if (typeof p.valor === "number") {
    if (p.unidad.startsWith("fraccion")) return `${new Intl.NumberFormat("es-CL", { maximumFractionDigits: 3 }).format(p.valor * 100)} %`;
    return `${new Intl.NumberFormat("es-CL").format(p.valor)} ${p.unidad}`;
  }
  return p.valor === null ? "sin tope general encontrado" : "ver fuente";
}

/** Cifras con fecha: qué dato se usó, de dónde viene y cuándo se verificó. */
export function PanelParametros({ claves }: { claves: string[] }) {
  const validas = [...new Set(claves)].filter((c) => PARAMETROS[c]);
  if (validas.length === 0) return null;
  return (
    <ul className="pr-citas">
      {validas.map((c) => (
        <li key={c}>
          <strong>
            {PARAMETROS[c].etiqueta}: {valorLegible(c)}
          </strong>
          <span className={`pr-sello ${PARAMETROS[c].verificado_en === "pendiente" ? "pr-sello-pend" : "pr-sello-ok"}`}>
            {PARAMETROS[c].verificado_en === "pendiente" ? "Por confirmar" : `Verificado ${PARAMETROS[c].verificado_en}`}
          </span>
          <span className="pr-cita-tema">{textoVerificacion(c)}</span>
        </li>
      ))}
    </ul>
  );
}
