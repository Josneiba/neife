"use client";

import { useCallback, useState } from "react";
import { analizarCaso } from "@/lib/acciones/libros";
import { analizar } from "@/lib/libros/motor";
import type { LibroAsistente, Resultado as Res, Respuestas } from "@/lib/libros/tipos";
import { PantallaPrivacidad } from "./PantallaPrivacidad";
import { Chat } from "./Chat";
import { Resultado } from "./Resultado";

type Estado =
  | { fase: "privacidad" }
  | { fase: "chat"; intento: number }
  | { fase: "calculando" }
  | { fase: "resultado"; res: Res; respuestas: Respuestas; origen: "servidor" | "dispositivo" }
  | { fase: "error"; mensaje: string; respuestas: Respuestas };

/**
 * Un libro de orientación: pantalla de privacidad → preguntas → cálculo → resultado.
 * Nada se guarda en el navegador: si recargas la página, se vuelve a empezar.
 */
export function Asistente({ libro, titulo, correo }: { libro: LibroAsistente; titulo: string; correo?: string }) {
  const [estado, setEstado] = useState<Estado>({ fase: "privacidad" });

  const calcular = useCallback(async (respuestas: Respuestas) => {
    setEstado({ fase: "calculando" });
    window.scrollTo?.({ top: 0 });
    try {
      const r = await analizarCaso(libro, respuestas);
      if (r.ok) { setEstado({ fase: "resultado", res: r.resultado, respuestas, origen: r.origen }); return; }
      setEstado({ fase: "error", mensaje: r.error, respuestas });
    } catch {
      // Sin conexión con el servidor: las mismas reglas corren en este dispositivo.
      try {
        setEstado({ fase: "resultado", res: analizar(libro, respuestas), respuestas, origen: "dispositivo" });
      } catch {
        setEstado({ fase: "error", mensaje: "No se pudo calcular la orientación. Inténtalo de nuevo.", respuestas });
      }
    }
  }, [libro]);

  const reiniciar = useCallback(() => setEstado((e) => ({ fase: "chat", intento: (e.fase === "chat" ? e.intento : 0) + 1 })), []);

  if (estado.fase === "privacidad") return <PantallaPrivacidad titulo={titulo} alEmpezar={() => setEstado({ fase: "chat", intento: 0 })} />;
  if (estado.fase === "chat") return <Chat key={estado.intento} libro={libro} alTerminar={calcular} alReiniciar={reiniciar} />;
  if (estado.fase === "calculando") {
    return (
      <div className="lb-calculando" role="status" aria-live="polite">
        <h1 className="lb-q-texto">Preparando tu orientación…</h1>
        <div className="lb-progreso"><i /></div>
        <p className="lb-chica">Enviamos tus respuestas a nuestro servidor solo para calcular. No se guardan.</p>
      </div>
    );
  }
  if (estado.fase === "error") {
    return (
      <div className="lb-calculando">
        <h1 className="lb-q-texto">No pudimos calcularlo</h1>
        <p className="lb-error" role="alert">{estado.mensaje}</p>
        <div className="lb-botones">
          <button type="button" className="btn btn-primario" onClick={() => calcular(estado.respuestas)}>Intentar de nuevo</button>
          <button type="button" className="btn btn-secundario" onClick={reiniciar}>Empezar de nuevo</button>
        </div>
      </div>
    );
  }
  return <Resultado res={estado.res} respuestas={estado.respuestas} libro={libro} origen={estado.origen} correo={correo} alReiniciar={reiniciar} />;
}
