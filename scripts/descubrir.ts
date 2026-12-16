import { cerrarDb } from "../lib/db";
import { crearAlmacenPg } from "../lib/descubrimiento/almacen-pg";
import { construirFrontera } from "../lib/descubrimiento/frontera";
import { ejecutarCorrida } from "../lib/descubrimiento/motor";
import { consultarNoticias } from "../lib/descubrimiento/red";
import { cargarEnv } from "./_env";
cargarEnv();

/**
 * Uso:
 *   npm run descubrir                    una corrida de 24 búsquedas
 *   npm run descubrir -- --n 40          cambia la cantidad de búsquedas
 *   npm run descubrir -- --diagnostico   prueba las fuentes (sin guardar) y muestra el estado de la frontera
 */
const args = process.argv.slice(2);
const n = Number(args[args.indexOf("--n") + 1]) || 24;

async function main() {
  if (args.includes("--diagnostico")) {
    const g = await consultarNoticias("escasez Chile when:7d");
    console.log(`Google Noticias + Bing Noticias: ${g.ok ? `OK (${g.items.length} titulares combinados)` : `FALLA (${g.limitada ? "límite de uso" : `estado ${g.estado ?? "sin respuesta"}`})`}`);
    const f = construirFrontera();
    const est = await crearAlmacenPg().estadoFrontera();
    const clases = new Map<string, { total: number; cubiertas: number }>();
    for (const c of f) {
      const x = clases.get(c.clase) ?? { total: 0, cubiertas: 0 };
      x.total++;
      if ((est.get(c.clave)?.corridas ?? 0) > 0) x.cubiertas++;
      clases.set(c.clase, x);
    }
    console.log("Frontera (búsquedas cubiertas / total):");
    for (const [k, v] of clases) console.log(`  ${k.padEnd(10)} ${v.cubiertas} / ${v.total}`);
    console.log("Fuentes directas:");
    for (const c of f.filter((x) => x.clase === "directa")) {
      const e = est.get(c.clave);
      console.log(`  ${c.clave.padEnd(16)} ${e ? `corridas ${e.corridas}, fallos seguidos ${e.fallos}` : "aún sin probar"}  ${c.q}`);
    }
    return;
  }
  const r = await ejecutarCorrida({ almacen: crearAlmacenPg(), origen: "manual", maxConsultas: n, maxMs: 120_000, concurrencia: 4 });
  console.log(r.omitida ? `Omitida: ${r.motivo}` : `Búsquedas: ${r.consultas} (${r.consultasFallidas} fallidas) · titulares leídos: ${r.evidenciasLeidas} · oportunidades nuevas: ${r.nuevos} · actualizadas: ${r.actualizados}`);
  if (r.fuentesCaidas.length) console.log(`Fuentes con problemas: ${r.fuentesCaidas.join(", ")}`);
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => cerrarDb());
