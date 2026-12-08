import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { filtrar, resumir } from "../demo/demo.mjs";

const muestra = JSON.parse(
  readFileSync(new URL("../demo/muestra.json", import.meta.url), "utf8")
);

test("sin filtros devuelve los 18 contratos de la muestra", () => {
  const resultado = filtrar(muestra, { texto: "", municipio: "", anio: "", min: "", max: "" });
  assert.equal(resultado.length, 18);
});

test("filtra por municipio y año de firma", () => {
  const resultado = filtrar(muestra, { municipio: "Sevilla", anio: "2025", min: "", max: "" });
  assert.equal(resultado.length, 3);
  assert.ok(resultado.every(c => c.municipio === "Sevilla" && c.anio === 2025));
});

test("filtra por rango de valor en COP", () => {
  const resultado = filtrar(muestra, { min: "10000000", max: "50000000" });
  assert.ok(resultado.length > 0);
  assert.ok(resultado.every(c => c.valorCop >= 10_000_000 && c.valorCop <= 50_000_000));
});

test("filtra por palabra clave sin distinguir mayúsculas ni tildes", () => {
  const primero = muestra[0];
  const porId = filtrar(muestra, { texto: primero.id.toLowerCase() });
  assert.equal(porId.length, 1);
  assert.equal(porId[0].id, primero.id);

  const porMunicipioSinTilde = filtrar(muestra, { texto: "tulua" });
  assert.equal(porMunicipioSinTilde.length, 6);
  assert.ok(porMunicipioSinTilde.every(c => c.municipio === "Tuluá"));
});

test("lanza RangeError cuando el mínimo supera el máximo o es negativo", () => {
  assert.throws(
    () => filtrar(muestra, { min: "50000000", max: "10000000" }),
    RangeError
  );
  assert.throws(
    () => filtrar(muestra, { min: "-1", max: "" }),
    RangeError
  );
});

test("resumir calcula cantidad, monto acumulado y municipios únicos", () => {
  const sevilla = filtrar(muestra, { municipio: "Sevilla" });
  const resumen = resumir(sevilla);
  const esperado = sevilla.reduce((acc, c) => acc + c.valorCop, 0);

  assert.equal(resumen.cantidad, 6);
  assert.equal(resumen.municipios, 1);
  assert.equal(resumen.montoTotal, esperado);
});
