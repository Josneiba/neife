import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FormRegistroAbogado, FormRegistroCliente } from "@/components/formularios";
import { usuarioActual } from "@/lib/auth";
import { esArea, NOMBRE_AREA } from "@/lib/cuenta/areas";
import { registroAbierto } from "@/lib/cuenta/registro";

export const metadata: Metadata = { title: "Crear cuenta" };
export const dynamic = "force-dynamic";

export default async function Registro({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const u = await usuarioActual();
  if (u) redirect(u.rol === "admin" ? "/admin" : u.rol === "abogado" ? "/panel" : "/cuenta");
  if (!registroAbierto()) {
    return (
      <div className="contenedor pagina-estrecha">
        <h1>Crear cuenta</h1>
        <p>La creación de cuentas aún no está habilitada: estamos terminando de formalizar el sitio. Las herramientas abiertas de Neife siguen funcionando sin cuenta.</p>
        <p className="ayuda" style={{ marginTop: 16 }}>
          ¿Ya tienes una? <Link href="/ingresar">Ingresa</Link> · <Link href="/inversion">Volver a Inversión</Link>
        </p>
      </div>
    );
  }
  const areaSolicitada = Array.isArray(sp.area) ? sp.area[0] : sp.area;
  const area = esArea(areaSolicitada) ? areaSolicitada : undefined;
  const tipo = (Array.isArray(sp.tipo) ? sp.tipo[0] : sp.tipo) === "asesor" ? "asesor" : "cliente";

  return (
    <div className="contenedor pagina-estrecha">
      <h1>Crear cuenta</h1>
      <p>
        ¿Ya tienes una? <Link href="/ingresar">Ingresa</Link>.
      </p>

      <p className="ayuda" style={{ marginTop: 24 }}>Elige la opción según cómo usarás Neife:</p>
      <nav className="conmutador" aria-label="Tipo de cuenta" style={{ marginTop: 12 }}>
        <Link href="/registro" aria-current={tipo === "cliente" ? "true" : undefined}>
          Cliente · Busco asesoría
        </Link>
        <Link href="/registro?tipo=asesor" aria-current={tipo === "asesor" ? "true" : undefined}>
          Abogado o asesor · Ofrezco asesoría
        </Link>
      </nav>

      {tipo === "cliente" ? (
        <>
          <p className="ayuda" style={{ marginTop: 16 }}>
            Para pedir asesoría y consultar tus solicitudes. La cuenta es opcional: también puedes pedir asesoría sin crearla.
          </p>
          {area ? <p className="ayuda">Esta cuenta quedará con acceso a <b>{NOMBRE_AREA[area].titulo}</b>. Más adelante puedes activar las otras áreas con un clic.</p> : null}
          <FormRegistroCliente area={area} />
        </>
      ) : (
        <>
          <p className="ayuda" style={{ marginTop: 16 }}>
            Para ofrecer asesoría y gestionar tu perfil profesional. Revisaremos tus datos antes de publicar tu perfil.
          </p>
          <FormRegistroAbogado />
        </>
      )}
    </div>
  );
}
