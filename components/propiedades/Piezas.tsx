import Link from "next/link";
import { IconoCrm } from "@/components/crm/IconosCrm";
import { porcentaje } from "@/lib/crm/vista";
import type { Indicador } from "@/lib/propiedades/servicio";
import { NOMBRE_PAGO, type EstadoPagoVista } from "@/lib/propiedades/calculo";

const ICONO_KPI: Record<Indicador["icono"], React.ComponentProps<typeof IconoCrm>["nombre"]> = {
  inicio: "edificio",
  check: "check",
  informe: "billete",
  alerta: "alerta",
  documento: "documento",
  reloj: "reloj",
  maletin: "maletin",
  tarea: "herramienta",
};

/** Tarjeta de indicador: igual que la del CRM (icono, nombre, «real/meta» y barra de avance). */
export function TarjetaKpi({ i }: { i: Indicador }) {
  const pct = porcentaje(i.real, i.meta);
  const cumplida = !i.sinMeta && i.meta > 0 && i.real >= i.meta;
  return (
    <div className={`crm-kpi${i.ancha ? " ancha" : ""}${cumplida ? " cumplida" : ""}`}>
      <Link href={i.href} className="crm-kpi-enlace" aria-label={`${i.nombre}: ${i.textoReal ?? i.real}${i.sinMeta ? "" : ` de ${i.textoMeta ?? i.meta}`}`}>
        <span className="crm-kpi-icono">
          <IconoCrm nombre={ICONO_KPI[i.icono]} tam={28} />
        </span>
        <span className="crm-kpi-texto">
          <span className="crm-kpi-nombre">{i.nombre}</span>
          <span className="crm-kpi-valor">
            {i.textoReal ?? i.real}
            {i.sinMeta ? null : (
              <>
                <span className="sep">/</span>
                {i.textoMeta ?? i.meta}
              </>
            )}
            {cumplida ? <IconoCrm nombre="check" tam={16} className="ok" /> : null}
          </span>
        </span>
        {i.sinMeta ? null : (
          <span className="crm-kpi-barra" role="progressbar" aria-valuenow={i.real} aria-valuemin={0} aria-valuemax={Math.max(i.meta, 1)} aria-label={`Avance de ${i.nombre}`}>
            <span style={{ width: `${pct}%` }} />
          </span>
        )}
      </Link>
    </div>
  );
}

/** Aviso de error o de éxito que llega por la dirección tras una acción. */
export function AvisoAccion({ error, ok }: { error?: string; ok?: string }) {
  if (!error && !ok) return null;
  return (
    <div className={`aviso ${error ? "aviso-error" : "aviso-ok"}`} role={error ? "alert" : "status"} style={{ margin: "12px 0" }}>
      {(error ?? ok ?? "").slice(0, 300)}
    </div>
  );
}

const CLASE_PAGO: Record<EstadoPagoVista, string> = { pagado: "activo", informado: "entregada", pendiente: "pendiente", atrasado: "rechazada" };

export function EtiquetaPago({ estado }: { estado: EstadoPagoVista }) {
  return <span className={`etiqueta etiqueta-${CLASE_PAGO[estado]}`}>{NOMBRE_PAGO[estado]}</span>;
}

export const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
