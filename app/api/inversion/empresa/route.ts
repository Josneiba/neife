import { NextResponse } from "next/server";
import { traerEmpresa } from "@/lib/bolsa/empresa";
import { permitir } from "@/lib/ratelimit";
import { ipActual } from "@/lib/guards";
import type { Mercado } from "@/lib/bolsa/tipos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MERCADOS: Mercado[] = ["cripto", "accion", "etf", "divisa", "materia", "indice"];

/** Ficha y noticias de un activo. Solo llama a direcciones fijas; el símbolo se valida antes y va codificado. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const simbolo = (u.searchParams.get("simbolo") ?? "").trim();
  const mercado = u.searchParams.get("mercado") as Mercado;
  if (!/^[A-Za-z0-9.=^\-_/]{1,24}$/.test(simbolo) || !MERCADOS.includes(mercado)) return NextResponse.json({ ok: false, error: "Símbolo o mercado no válido." }, { status: 400 });
  if (!(await permitir(`empresa:${await ipActual()}`, 60, 600_000))) return NextResponse.json({ ok: false, error: "Demasiadas consultas. Espera unos minutos." }, { status: 429 });
  const nombre = (u.searchParams.get("nombre") ?? "").slice(0, 80) || null;
  const nota = (u.searchParams.get("nota") ?? "").slice(0, 240) || null;
  const tv = (u.searchParams.get("tv") ?? "").slice(0, 40) || null;
  const empresa = await traerEmpresa({ simbolo, mercado, nombre, nota, tv });
  return NextResponse.json({ ok: true, empresa }, { headers: { "cache-control": "private, max-age=300" } });
}
