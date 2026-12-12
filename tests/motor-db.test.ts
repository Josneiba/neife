import test from "node:test";
import assert from "node:assert/strict";

/**
 * Prueba de integración del motor contra una base PostgreSQL real (con todas las migraciones aplicadas).
 * Si no hay DATABASE_URL se omite, igual que las demás pruebas que necesitan base de datos.
 */
const HAY_BASE = Boolean(process.env.DATABASE_URL);
process.env.DATA_ENCRYPTION_KEY ||= "a".repeat(64);

test("motor + base de datos: estudios versionados, resultados reales y aprendizaje", { skip: !HAY_BASE && "sin DATABASE_URL" }, async () => {
  const { getDb } = await import("../lib/db");
  const S = await import("../lib/motor/servicio");
  const { SUPUESTOS_INICIALES } = await import("../lib/motor/entrada");
  const db = await getDb();
  const mail = (n: string) => `motor-${n}-${Date.now()}@prueba.test`;
  const crear = async (n: string) => Number((await db.execute({ sql: "INSERT INTO usuarios (email, password_hash, rol, nombre) VALUES (?, 'x', 'cliente', ?) RETURNING id", args: [mail(n), n] })).rows[0]!.id);
  const ana = await crear("ana");
  const beto = await crear("beto");
  try {
    // Negocio: nombre cifrado en la base, legible solo con la clave.
    const id = await S.crearNegocio(ana, { nombre: "Panadería Sol", rubro: "Alimentos", modo: "nuevo" });
    const crudo = String((await db.execute({ sql: "SELECT nombre_enc FROM motor_negocios WHERE id = ?", args: [id] })).rows[0]!.nombre_enc);
    assert.ok(crudo.startsWith("v1:") && !crudo.includes("Panadería"));
    assert.equal((await S.obtenerNegocio(ana, id))?.nombre, "Panadería Sol");
    // Otro usuario no ve ni toca el negocio.
    assert.equal(await S.obtenerNegocio(beto, id), null);
    assert.deepEqual(await S.listarNegocios(beto), []);
    await assert.rejects(() => S.guardarEstudio(beto, id, SUPUESTOS_INICIALES), /No encontré/);
    await assert.rejects(() => S.guardarReales(beto, id, [{ periodo: "2027-01", ventas: 1 }], "manual"), /No encontré/);
    assert.equal(await S.exportarNegocio(beto, id), null);

    // Estudios: cada guardado es una versión nueva y las estimaciones por mes quedan registradas.
    const base = { ...SUPUESTOS_INICIALES, inicioPeriodo: "2027-01", horizonteMeses: 12, senalDemanda: "prueba_propia" as const, capitalDisponible: 30_000_000 };
    assert.equal(await S.guardarEstudio(ana, id, base), 1);
    assert.equal(await S.guardarEstudio(ana, id, { ...base, unidadesMesCentral: 900 }), 2);
    const lista = await S.listarEstudios(id);
    assert.deepEqual(lista.map((e) => e.version), [2, 1]);
    const e1 = await S.obtenerEstudio(id, 1);
    assert.equal(e1?.supuestos.unidadesMesCentral, 700); // el estudio 1 no cambió al guardar el 2
    assert.equal(e1?.resultado.escenarios.central.filas.length, 12);
    assert.equal(Number((await db.execute({ sql: "SELECT COUNT(*) AS n FROM motor_predicciones p JOIN motor_estudios e ON e.id = p.estudio_id WHERE e.negocio_id = ?", args: [id] })).rows[0]!.n), 2 * 12 * 5);

    // Resultados reales: versionados, sin duplicar lo idéntico.
    assert.equal(await S.guardarReales(ana, id, [{ periodo: "2027-01", ventas: 1_000_000, costos_variables: 500_000 }], "manual"), 2);
    assert.equal(await S.guardarReales(ana, id, [{ periodo: "2027-01", ventas: 1_000_000 }], "manual"), 0); // igual: no se repite
    assert.equal(await S.guardarReales(ana, id, [{ periodo: "2027-01", ventas: 1_100_000 }], "csv"), 1); // corrección: versión 2
    const reales = await S.listarReales(id);
    assert.equal(reales.find((r) => r.metrica === "ventas")?.valor, 1_100_000);
    assert.equal(Number((await db.execute({ sql: "SELECT COUNT(*) AS n FROM motor_reales WHERE negocio_id = ? AND metrica = 'ventas'", args: [id] })).rows[0]!.n), 2); // la versión vieja se conserva

    // Aprendizaje: estudios hechos AHORA para 2027-01 son anteriores al mes, así que se comparan.
    const ap = await S.aprendizajeDe(id);
    assert.ok(ap.comparaciones.some((c) => c.metrica === "ventas" && c.periodo === "2027-01"));
    assert.equal(ap.comparaciones.filter((c) => c.metrica === "ventas" && c.periodo === "2027-01").length, 1); // un solo estudio por mes, no dos
    assert.equal(ap.resumenes.find((r) => r.metrica === "ventas")?.nivel, "insuficiente"); // un mes no basta
    assert.equal(ap.factor, null);

    // Exportar y borrar.
    const exp = await S.exportarNegocio(ana, id);
    assert.equal(exp?.estudios.length, 2);
    assert.equal(exp?.negocio.nombre, "Panadería Sol");
    await S.eliminarNegocio(beto, id); // beto no puede borrar el de ana
    assert.ok(await S.obtenerNegocio(ana, id));
    await S.eliminarNegocio(ana, id);
    assert.equal(await S.obtenerNegocio(ana, id), null);
    for (const t of ["motor_estudios", "motor_predicciones", "motor_reales"]) {
      assert.equal(Number((await db.execute(`SELECT COUNT(*) AS n FROM ${t}`)).rows[0]!.n), 0, `${t} debe quedar vacía al borrar el negocio`);
    }
  } finally {
    await db.execute({ sql: "DELETE FROM usuarios WHERE id IN (?, ?)", args: [ana, beto] });
  }
});

test("motor + base de datos: límite de negocios por persona", { skip: !HAY_BASE && "sin DATABASE_URL" }, async () => {
  const { getDb } = await import("../lib/db");
  const S = await import("../lib/motor/servicio");
  const db = await getDb();
  const u = Number((await db.execute({ sql: "INSERT INTO usuarios (email, password_hash, rol, nombre) VALUES (?, 'x', 'cliente', 'lim') RETURNING id", args: [`lim-${Date.now()}@prueba.test`] })).rows[0]!.id);
  try {
    for (let i = 0; i < S.MAX_NEGOCIOS; i++) await S.crearNegocio(u, { nombre: `Negocio ${i}`, rubro: "", modo: "nuevo" });
    await assert.rejects(() => S.crearNegocio(u, { nombre: "Uno más", rubro: "", modo: "nuevo" }), /máximo/);
    await assert.rejects(() => S.crearNegocio(u, { nombre: " ", rubro: "", modo: "nuevo" }), /entre 2 y 80/);
  } finally {
    await db.execute({ sql: "DELETE FROM usuarios WHERE id = ?", args: [u] });
  }
});

test("motor + base de datos: visitantes sin cuenta, aislados entre sí y de las cuentas", { skip: !HAY_BASE && "sin DATABASE_URL" }, async () => {
  const { getDb } = await import("../lib/db");
  const S = await import("../lib/motor/servicio");
  const { SUPUESTOS_INICIALES } = await import("../lib/motor/entrada");
  const db = await getDb();
  const v1 = { visitante: "11111111-1111-4111-8111-111111111111" };
  const v2 = { visitante: "22222222-2222-4222-8222-222222222222" };
  try {
    const id = await S.crearNegocio(v1, { nombre: "Cafetería Luna", rubro: "", modo: "nuevo" });
    assert.equal((await S.obtenerNegocio(v1, id))?.nombre, "Cafetería Luna");
    assert.equal(await S.obtenerNegocio(v2, id), null);
    assert.deepEqual(await S.listarNegocios(v2), []);
    assert.equal(await S.obtenerNegocio(1, id), null);
    await assert.rejects(() => S.guardarEstudio(v2, id, SUPUESTOS_INICIALES), /No encontré/);
    assert.equal(await S.guardarEstudio(v1, id, SUPUESTOS_INICIALES), 1);
    assert.equal((await S.exportarNegocio(v1, id))?.estudios.length, 1);
    await S.eliminarNegocio(v2, id);
    assert.ok(await S.obtenerNegocio(v1, id));
    await S.eliminarNegocio(v1, id);
    assert.equal(await S.obtenerNegocio(v1, id), null);
  } finally {
    await db.execute({ sql: "DELETE FROM motor_negocios WHERE visitante IN (?, ?)", args: [v1.visitante, v2.visitante] });
  }
});
