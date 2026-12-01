import test from "node:test";
import assert from "node:assert/strict";
import { GET } from "../app/api/inversion/velas/route";

test("la ruta de velas rechaza parámetros inválidos sin consultar fuentes externas", async () => {
  const response = await GET(new Request(
    "http://localhost/api/inversion/velas?fuente=invalid&simbolo=AAPL&horizonte=swing&mercado=accion",
  ));

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    ok: false,
    message: "La consulta de datos no es válida.",
  });
  assert.equal(response.headers.get("cache-control"), "no-store");
});
