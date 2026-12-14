import type { Metadata } from "next";
import Link from "next/link";
import { CabeceraEspacio } from "@/components/cuenta/Cabecera";
import { TarjetaAreas } from "@/components/cuenta/TarjetaAreas";
import { usuarioActual } from "@/lib/auth";
import { areasDe } from "@/lib/cuenta/areas";
import { registroAbierto } from "@/lib/cuenta/registro";
import { listarProyectos } from "@/lib/ruta/servicio";

export const metadata: Metadata = {
  title: "Mi espacio · Inversión",
  description: "Ruta por etapas, seguimiento mensual, calculadora de importación y exportación, y buscador de fondos. Requiere cuenta.",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

const HERRAMIENTAS = [
  { href: "/inversion/cuenta/ruta", titulo: "Ruta por etapas", texto: "De la idea a la operación en seis etapas, con tareas, enlaces oficiales y tus notas. Puede partir desde una oportunidad.", id: "ruta" },
  { href: "/inversion/cuenta/seguimiento", titulo: "Seguimiento mensual", texto: "Anota las ventas y gastos reales de cada mes y mira si vas dentro de lo que estimaste.", id: "seg" },
  { href: "/inversion/cuenta/importacion", titulo: "Calculadora de importación y exportación", texto: "Costo real puesto en tu bodega, o margen de exportar, con aranceles, IVA, flete y el efecto del dólar.", id: "calc" },
  { href: "/inversion/cuenta/fondos", titulo: "Buscador de fondos y subsidios", texto: "Contesta unas preguntas y ve a qué apoyos de Corfo, Sercotec y otros calzas, con su enlace oficial.", id: "fondos" },
];

export default async function MiEspacio() {
  const u = await usuarioActual();
  const activas = u ? await areasDe(u.id) : [];
  const dentro = !!u && u.estado === "activo" && u.emailVerificado && activas.includes("inversion");
  const proyectos = dentro ? await listarProyectos(u.id) : [];
  const abierto = registroAbierto();

  return (
    <div className="inv-pagina mt-pagina">
      <CabeceraEspacio
        kicker="Inversión · con cuenta"
        titulo="Mi espacio"
        bajada="Cuando ya decidiste avanzar, aquí llevas el proyecto de la idea a la operación: qué hacer en cada etapa, cuánto cuesta realmente importar o exportar, a qué fondos postular y cómo vas contra lo que estimaste."
      />
      <div className="contenedor inv-land-cuerpo">
        {!dentro ? (
          <section className="mt-tarjeta ce-acceso" aria-labelledby="ce-acc">
            <h2 id="ce-acc">Estas herramientas guardan tu avance, por eso necesitan una cuenta</h2>
            {!u ? (
              abierto ? (
                <p className="mt-cta-fila">
                  <Link className="inv-btn mt-btn" href="/registro?area=inversion">Crear mi cuenta</Link>
                  <Link className="inv-btn inv-btn-sec mt-btn" href="/ingresar?siguiente=/inversion/cuenta">Ya tengo cuenta</Link>
                </p>
              ) : (
                <>
                  <p>La creación de cuentas todavía no está habilitada: estamos terminando de formalizar el sitio. Apenas se abra, podrás crear tu cuenta desde aquí.</p>
                  <p><Link href="/ingresar?siguiente=/inversion/cuenta">Ya tengo cuenta · Ingresar</Link></p>
                </>
              )
            ) : !u.emailVerificado ? (
              <p>Confirma tu correo para usar tu espacio. <Link href="/registro/verifica-correo">Ir a confirmar</Link></p>
            ) : (
              <>
                <p>Tu cuenta aún no tiene activadas las herramientas de Inversión. Activarlas no cuesta nada.</p>
                <TarjetaAreas activas={activas} destacar="inversion" volver="/inversion/cuenta" />
              </>
            )}
            <p className="mt-ayuda">Mientras tanto, la estimación rápida, el motor de negocios y las oportunidades de negocio siguen abiertos y sin cuenta.</p>
          </section>
        ) : null}

        <section aria-labelledby="ce-herr">
          <h2 id="ce-herr" className="inv-sub">Lo que incluye</h2>
          <ul className="ce-herramientas">
            {HERRAMIENTAS.map((h) => (
              <li key={h.id} className="mt-tarjeta">
                <h3>{dentro ? <Link href={h.href}>{h.titulo}</Link> : h.titulo}</h3>
                <p>{h.texto}</p>
              </li>
            ))}
          </ul>
        </section>

        {dentro ? (
          <>
            <section className="mt-tarjeta" aria-labelledby="ce-proy">
              <div className="mt-cabeza">
                <h2 id="ce-proy">Mis proyectos</h2>
                <Link className="inv-btn mt-btn" href="/inversion/cuenta/ruta/nueva">Nuevo proyecto</Link>
              </div>
              {proyectos.length ? (
                <ul className="ce-lista">
                  {proyectos.slice(0, 6).map((p) => (
                    <li key={p.id}><Link href={`/inversion/cuenta/ruta/${p.id}`}>{p.nombre}</Link></li>
                  ))}
                </ul>
              ) : (
                <p>Aún no tienes proyectos. Crea uno desde cero o parte desde una <Link href="/inversion/oportunidades">oportunidad de negocio</Link>.</p>
              )}
            </section>
            <section className="mt-tarjeta" aria-labelledby="ce-areas">
              <h2 id="ce-areas">Otras áreas de tu cuenta</h2>
              <p>Con la misma cuenta puedes usar las otras partes de Neife. Activarlas no cuesta nada.</p>
              <TarjetaAreas activas={activas} />
            </section>
          </>
        ) : null}
      </div>
    </div>
  );
}
