"use client";

import type { DefHerramienta } from "@/lib/propiedades/herramientas/tipos";
import { MotorCalculadora } from "./MotorCalculadora";
import { MotorChecklist } from "./MotorChecklist";
import { MotorReglas } from "./MotorReglas";
import { MotorActa } from "./MotorActa";
import { MotorBusqueda } from "./MotorBusqueda";
import { MotorMapa } from "./MotorMapa";

type Props = { def: DefHerramienta; id: string; titulo: string; compacto?: boolean; alResultado?: (id: string, titulo: string, lineas: string[] | null) => void };

/** Elige el motor según la definición. Las herramientas compuestas apilan sus partes con un título cada una. */
export function VistaHerramienta({ def, id, titulo, compacto, alResultado }: Props) {
  switch (def.motor) {
    case "calculadora":
      return <MotorCalculadora def={def} id={id} titulo={titulo} compacto={compacto} alResultado={alResultado} />;
    case "checklist":
      return <MotorChecklist def={def} titulo={titulo} />;
    case "reglas":
      return <MotorReglas def={def} />;
    case "acta":
      return <MotorActa def={def} />;
    case "busqueda":
      return <MotorBusqueda def={def} />;
    case "mapa":
      return <MotorMapa />;
    case "compuesta":
      return (
        <div className="pr-compuesta">
          {def.partes.map((p, i) => (
            <section key={i} className="pr-parte">
              <h2>{p.titulo}</h2>
              <VistaHerramienta def={p.def} id={`${id}-${i}`} titulo={`${titulo}: ${p.titulo}`} compacto={compacto} alResultado={alResultado} />
            </section>
          ))}
        </div>
      );
  }
}
