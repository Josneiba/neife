import type { Metadata } from "next";
import Link from "next/link";
import { usuarioActual } from "@/lib/auth";
import { aceptarInvitacionAccion } from "@/lib/acciones/propiedades";
import { BotonEnviar } from "@/components/BotonEnviar";
import { AvisoAccion, uno } from "@/components/propiedades/Piezas";

export const metadata: Metadata = { title: "Invitación de arriendo", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Invitacion({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { token } = await params;
  const sp = await searchParams;
  const valido = /^[a-f0-9]{48}$/.test(token);
  const u = await usuarioActual();
  const ruta = `/propiedades/invitacion/${token}`;
  return (
    <div className="contenedor pagina-estrecha">
      <h1>Invitación de arriendo</h1>
      {!valido ? (
        <p style={{ marginTop: 12 }}>Este enlace no es válido. Pídele uno nuevo a tu propietario o corredor.</p>
      ) : (
        <>
          <p style={{ marginTop: 12 }}>Te invitaron a ver tu arriendo en Neife: contrato, pagos y mantenciones.</p>
          <AvisoAccion error={uno(sp.error)} />
          {u ? (
            <form action={aceptarInvitacionAccion} style={{ marginTop: 20 }}>
              <input type="hidden" name="token" value={token} />
              <BotonEnviar>Vincular mi arriendo</BotonEnviar>
            </form>
          ) : (
            <div className="botones" style={{ marginTop: 20 }}>
              <Link href={`/ingresar?siguiente=${encodeURIComponent(ruta)}`} className="btn btn-primario">Ingresar</Link>
              <Link href="/registro" className="btn btn-secundario">Crear cuenta</Link>
            </div>
          )}
          {u ? null : <p className="ayuda" style={{ marginTop: 12 }}>Después de crear tu cuenta, vuelve a abrir este mismo enlace.</p>}
        </>
      )}
    </div>
  );
}
