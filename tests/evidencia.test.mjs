import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { filtrar } from "../demo/demo.mjs";
import { crearCsv } from "../demo/evidencia.mjs";

const muestra = JSON.parse(readFileSync(new URL("../demo/muestra.json", import.meta.url)));

test("exporta solo los resultados visibles con montos y ambos enlaces oficiales", () => {
  const visibles = filtrar(muestra, { municipio: "Sevilla", anio: "2025" });
  const csv = crearCsv(visibles);
  assert.equal(csv.charCodeAt(0), 0xfeff);
  assert.equal(visibles.length, 3);
  for (const { id, urlFuente, valorCop } of visibles) {
    assert.ok(csv.includes(`"${id}";"Sevilla"`));
    assert.ok(csv.includes(`;${valorCop};"${urlFuente}";`));
    assert.ok(csv.includes(`id_contrato=${encodeURIComponent(id)}"`));
  }
  assert.ok(!csv.includes('"Caicedonia"'));
});

test("protege celdas de texto y conserva comillas, separadores y saltos", () => {
  const csv = crearCsv([{
    ...muestra[0], entidad: "  =1+1", objeto: 'Compra; "ejemplo"\nDetalle',
  }]);
  assert.ok(csv.includes(`"'  =1+1"`));
  assert.ok(csv.includes('"Compra; ""ejemplo""\nDetalle"'));
});
