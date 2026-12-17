"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import { ATRIBUCION, TILES, cargarLeaflet } from "@/components/crm/leaflet";
import { Icono } from "@/components/Iconos";
import type { ResumenEntorno } from "@/lib/propiedades/herramientas/entorno";
import { FACTOR_RODEO, METROS_POR_MINUTO } from "@/lib/propiedades/herramientas/entorno";

const COLORES: Record<string, string> = { transporte: "#1d5f8a", salud: "#b3261e", educacion: "#6b4aa0", comercio: "#9a6700" };

function Mapa({ r }: { r: ResumenEntorno }) {
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let vivo = true;
    let quitar: (() => void) | null = null;
    (async () => {
      const L = await cargarLeaflet();
      if (!vivo || !caja.current) return;
      const m = L.map(caja.current, { scrollWheelZoom: false }).setView([r.centro.lat, r.centro.lon], 15);
      L.tileLayer(TILES, { maxZoom: 19, attribution: ATRIBUCION }).addTo(m);
      for (const min of [5, 10, 15]) L.circle([r.centro.lat, r.centro.lon], { radius: (min * METROS_POR_MINUTO) / FACTOR_RODEO, color: "#94503f", weight: 1, fill: false, dashArray: "4 4" }).addTo(m).bindTooltip(`${min} min`, { permanent: false });
      L.circleMarker([r.centro.lat, r.centro.lon], { radius: 8, color: "#1f252b", fillColor: "#ffde59", fillOpacity: 1, weight: 2 }).addTo(m).bindTooltip("Tu dirección");
      for (const l of r.lugares.slice(0, 80)) L.circleMarker([l.lat, l.lon], { radius: 5, color: COLORES[l.categoria], fillOpacity: 0.85, weight: 1 }).addTo(m).bindTooltip(l.nombre || l.categoria);
      quitar = () => m.remove();
    })();
    return () => {
      vivo = false;
      quitar?.();
    };
  }, [r]);
  return <div ref={caja} className="pr-mapa" role="img" aria-label={`Mapa del entorno de ${r.centro.nombre}`} />;
}

export function MotorMapa() {
  const [dir, setDir] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [r, setR] = useState<ResumenEntorno | null>(null);

  async function buscar() {
    setCargando(true);
    setError(null);
    try {
      const res = await fetch("/api/propiedades/entorno", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ direccion: dir }) });
      const j = (await res.json()) as ResumenEntorno & { error?: string };
      if (!res.ok) throw new Error(j.error ?? "No se pudo consultar el mapa.");
      setR(j);
    } catch (e) {
      setR(null);
      setError(e instanceof Error ? e.message : "No se pudo consultar el mapa.");
    } finally {
      setCargando(false);
    }
  }

  return (
    <div className="pr-busqueda">
      <div className="pr-campo">
        <label className="pr-etiqueta" htmlFor="mp-dir">Dirección</label>
        <input id="mp-dir" type="text" value={dir} onChange={(e) => setDir(e.target.value)} placeholder="Calle y número, comuna" maxLength={160} autoComplete="street-address" onKeyDown={(e) => e.key === "Enter" && dir.trim().length >= 5 && !cargando && void buscar()} />
        <p className="pr-ayuda">La dirección se envía al servidor de Neife y a OpenStreetMap para buscar; no se guarda.</p>
      </div>
      <div className="pr-acciones">
        <button type="button" className="pr-btn" disabled={cargando || dir.trim().length < 5} onClick={buscar}>
          <Icono nombre="buscar" tam={18} /> {cargando ? "Buscando…" : "Ver el entorno"}
        </button>
      </div>
      {error ? <p className="pr-aviso pr-aviso-atencion" role="alert"><strong>Atención: </strong>{error}</p> : null}
      {r ? (
        <div role="status" aria-live="polite">
          <p className="pr-ayuda">{r.centro.nombre}</p>
          <div className="pr-tabla-scroll">
            <table className="pr-tabla">
              <caption className="pr-sr">Lugares cercanos, caminando</caption>
              <thead>
                <tr><th scope="col">Qué hay</th><th scope="col">A 5 min</th><th scope="col">A 10 min</th><th scope="col">A 15 min</th><th scope="col">Más cercano</th></tr>
              </thead>
              <tbody>
                {r.porCategoria.map((c) => (
                  <tr key={c.id}>
                    <th scope="row">{c.nombre}</th>
                    <td>{c.a5}</td><td>{c.a10}</td><td>{c.a15}</td>
                    <td>{c.masCercano ? `${c.masCercano.nombre || "Sin nombre"} (${c.masCercano.minutos} min)` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Mapa r={r} />
          <p className="pr-ayuda">Tiempos estimados a pie (unos 80 metros por minuto, con rodeo de calles). Datos de OpenStreetMap: pueden estar incompletos.</p>
        </div>
      ) : null}
    </div>
  );
}
