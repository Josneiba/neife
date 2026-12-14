import type { Metadata } from "next";
import { TarjetaAreas } from "@/components/cuenta/TarjetaAreas";
import { areasDe, esArea } from "@/lib/cuenta/areas";
import { requerirUsuario } from "@/lib/guards";

export const metadata: Metadata = { title: "Áreas de mi cuenta", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AreasDeLaCuenta({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const u = await requerirUsuario("/cuenta/areas");
  const activas = await areasDe(u.id);
  const destacar = esArea(sp.activar) ? sp.activar : undefined;
  const volver = sp.volver && sp.volver.startsWith("/") && !sp.volver.startsWith("//") ? sp.volver : undefined;
  return (
    <div className="contenedor pagina-estrecha">
      <h1>Áreas de mi cuenta</h1>
      <p>Una misma cuenta puede usar las distintas partes de Neife. Activar un área no cuesta nada: solo habilita sus herramientas para ti.</p>
      {sp.aviso === "limite" ? <p className="aviso" role="status">Hiciste muchos cambios seguidos. Espera unos minutos.</p> : null}
      {destacar && !activas.includes(destacar) ? <p className="ayuda">Para seguir necesitas activar esta área en tu cuenta.</p> : null}
      <TarjetaAreas activas={activas} destacar={destacar} volver={volver} />
    </div>
  );
}
