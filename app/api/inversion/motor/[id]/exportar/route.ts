import { NextResponse } from "next/server";
import { usuarioActual } from "@/lib/auth";
import { cuentaPuedeUsarMotor } from "@/lib/motor/acceso";
import { exportarNegocio } from "@/lib/motor/servicio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Descarga todo lo que el motor guarda de un negocio (derecho de acceso y portabilidad). Solo para su dueño. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await usuarioActual();
  if (!u || !cuentaPuedeUsarMotor(u.estado, u.emailVerificado)) return NextResponse.json({ ok: false, error: "Ingresa a tu cuenta." }, { status: 401 });
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) return NextResponse.json({ ok: false, error: "No encontré ese negocio." }, { status: 404 });
  const datos = await exportarNegocio(u.id, id);
  if (!datos) return NextResponse.json({ ok: false, error: "No encontré ese negocio." }, { status: 404 });
  return new NextResponse(JSON.stringify(datos, null, 2), {
    headers: { "content-type": "application/json; charset=utf-8", "content-disposition": `attachment; filename="neife-negocio-${id}.json"`, "cache-control": "private, no-store" },
  });
}
