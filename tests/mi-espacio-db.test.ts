import test from "node:test";
import assert from "node:assert/strict";

/** Integración de «Mi espacio» contra PostgreSQL real (con las migraciones aplicadas). Se omite sin DATABASE_URL. */
const HAY_BASE = Boolean(process.env.DATABASE_URL);
process.env.DATA_ENCRYPTION_KEY ||= "a".repeat(64);

test("mi espacio: áreas de la cuenta", { skip: !HAY_BASE && "sin DATABASE_URL" }, async () => {
  const { getDb } = await import("../lib/db");
  const A = await import("../lib/cuenta/areas");
  const db = await getDb();
  const u = Number((await db.execute({ sql: "INSERT INTO usuarios (email, password_hash, rol, nombre) VALUES (?, 'x', 'cliente', 'a') RETURNING id", args: [`areas-${Date.now()}@prueba.test`] })).rows[0]!.id);
  try {
    assert.deepEqual(await A.areasDe(u), []);
    await A.activarArea(u, "inversion", "registro");
    await A.activarArea(u, "inversion"); // idempotente
    assert.deepEqual(await A.areasDe(u), ["inversion"]);
    assert.equal(await A.tieneArea(u, "casos"), false);
    await A.activarArea(u, "casos");
    assert.equal((await A.areasDe(u)).length, 2);
    await assert.rejects(() => db.execute({ sql: "INSERT INTO cuenta_areas (usuario_id, area) VALUES (?, 'otra')", args: [u] }));
  } finally {
    await db.execute({ sql: "DELETE FROM usuarios WHERE id = ?", args: [u] });
  }
});

test("mi espacio: proyectos, tareas y cálculos cifrados y aislados por cuenta", { skip: !HAY_BASE && "sin DATABASE_URL" }, async () => {
  const { getDb } = await import("../lib/db");
  const R = await import("../lib/ruta/servicio");
  const db = await getDb();
  const crear = async (n: string) => Number((await db.execute({ sql: "INSERT INTO usuarios (email, password_hash, rol, nombre) VALUES (?, 'x', 'cliente', ?) RETURNING id", args: [`ruta-${n}-${Date.now()}@prueba.test`, n] })).rows[0]!.id);
  const ana = await crear("ana");
  const beto = await crear("beto");
  try {
    const id = await R.crearProyecto(ana, { nombre: "Importar ácido", tipo: "importacion", oportunidad: "insumos-criticos" });
    const crudo = String((await db.execute({ sql: "SELECT nombre_enc FROM inv_proyectos WHERE id = ?", args: [id] })).rows[0]!.nombre_enc);
    assert.ok(!crudo.includes("ácido"));
    assert.equal((await R.obtenerProyecto(ana, id))?.nombre, "Importar ácido");
    assert.equal(await R.obtenerProyecto(beto, id), null);
    assert.deepEqual(await R.listarProyectos(beto), []);
    await assert.rejects(() => R.marcarTarea(beto, id, "for.agente", true), /No encontré/);
    await assert.rejects(() => R.crearProyecto(ana, { nombre: "x", tipo: "negocio" }), /entre 2 y 80/);
    await assert.rejects(() => R.crearProyecto(ana, { nombre: "Bien", tipo: "otro" }), /tipo/);

    const p = (await R.obtenerProyecto(ana, id))!;
    await R.marcarTarea(ana, id, "for.agente", true);
    await assert.rejects(() => R.marcarTarea(ana, id, "no.existe", true), /no existe/);
    await R.guardarNota(ana, id, "for.agente", "Llamar a Pedro el lunes");
    await R.agregarTareaPropia(ana, id, "financiamiento", "Pedir cotización al banco");
    let ts = await R.tareasDe(p);
    assert.equal(ts.find((t) => t.clave === "for.agente")?.hecha, true);
    assert.equal(ts.find((t) => t.clave === "for.agente")?.nota, "Llamar a Pedro el lunes");
    const propia = ts.find((t) => t.origen === "propia")!;
    assert.equal(propia.titulo, "Pedir cotización al banco");
    const notaCruda = String((await db.execute({ sql: "SELECT nota_enc FROM inv_tareas WHERE proyecto_id = ? AND clave = 'for.agente'", args: [id] })).rows[0]!.nota_enc);
    assert.ok(!notaCruda.includes("Pedro"));
    assert.ok(ts.some((t) => t.clave === "op.v0")); // pasos de la oportunidad
    await R.marcarTarea(ana, id, "for.agente", false);
    await R.quitarTareaPropia(ana, id, propia.clave);
    await assert.rejects(() => R.quitarTareaPropia(ana, id, "for.agente"), /agregaste/);
    ts = await R.tareasDe(p);
    assert.equal(ts.find((t) => t.clave === "for.agente")?.hecha, false);
    assert.ok(!ts.some((t) => t.origen === "propia"));

    const c = await R.guardarCalculo(ana, { tipo: "importacion", titulo: "Lote 1", proyectoId: id, datos: { unidades: "100", fobUsd: "1000" } });
    assert.deepEqual((await R.obtenerCalculo(ana, c))?.datos, { unidades: "100", fobUsd: "1000" });
    assert.equal(await R.obtenerCalculo(beto, c), null);
    await assert.rejects(() => R.guardarCalculo(beto, { tipo: "importacion", titulo: "Ajeno", proyectoId: id, datos: {} }), /No encontré/);
    await R.eliminarCalculo(beto, c); // no borra lo ajeno
    assert.ok(await R.obtenerCalculo(ana, c));
    await R.eliminarProyecto(beto, id);
    assert.ok(await R.obtenerProyecto(ana, id));
    await R.eliminarProyecto(ana, id);
    assert.equal(await R.obtenerProyecto(ana, id), null);
    assert.equal((await R.obtenerCalculo(ana, c))?.proyectoId ?? null, null); // el cálculo se conserva, sin proyecto
  } finally {
    await db.execute({ sql: "DELETE FROM usuarios WHERE id IN (?, ?)", args: [ana, beto] });
  }
});
