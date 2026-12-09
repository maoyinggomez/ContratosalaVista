import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compararAnios, filtrar, resumir } from "../demo/demo.mjs";

const muestra = JSON.parse(
  readFileSync(new URL("../demo/muestra.json", import.meta.url), "utf8")
);

test("sin filtros o con objeto vacío devuelve los 18 contratos de la muestra", () => {
  const resultado = filtrar(muestra, { texto: "", municipio: "", anio: "", min: "", max: "" });
  assert.equal(resultado.length, 18);
  assert.equal(filtrar(muestra).length, 18);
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

test("combina texto, municipio, año y rango de valor en una sola consulta", () => {
  const objetivo = muestra.find(c => c.municipio === "Sevilla" && c.anio === 2025);
  assert.ok(objetivo);

  const resultado = filtrar(muestra, {
    texto: objetivo.id,
    municipio: "Sevilla",
    anio: "2025",
    min: String(objetivo.valorCop - 1),
    max: String(objetivo.valorCop + 1),
  });

  assert.equal(resultado.length, 1);
  assert.equal(resultado[0].id, objetivo.id);
});

test("devuelve lista vacía y resumen en cero cuando no hay coincidencias", () => {
  const resultado = filtrar(muestra, { texto: "contrato-inexistente-xyz" });
  assert.deepEqual(resultado, []);
  assert.deepEqual(resumir(resultado), {
    cantidad: 0,
    montoTotal: 0,
    municipios: 0,
  });
});

test("lanza RangeError cuando el mínimo supera el máximo, es negativo o no es numérico", () => {
  assert.throws(
    () => filtrar(muestra, { min: "50000000", max: "10000000" }),
    RangeError
  );
  assert.throws(
    () => filtrar(muestra, { min: "-1", max: "" }),
    RangeError
  );
  assert.throws(
    () => filtrar(muestra, { min: "abc", max: "" }),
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

const contratosDePrueba = [
  { id: "A", municipio: "Sevilla", anio: 2025, valorCop: 100_000 },
  { id: "B", municipio: "Sevilla", anio: 2025, valorCop: 200_000 },
  { id: "C", municipio: "Sevilla", anio: 2025, valorCop: 300_000 },
  { id: "D", municipio: "Sevilla", anio: 2024, valorCop: 200_000 },
  { id: "E", municipio: "Tuluá", anio: 2025, valorCop: 200_000 },
  { id: "F", municipio: "Tuluá", anio: 2024, valorCop: 0 },
];

function idsFiltrados(filtros) {
  return filtrar(contratosDePrueba, filtros).map(contrato => contrato.id);
}

test("filtra solo por municipio e incluye contratos de distintos años y valores", () => {
  assert.deepEqual(idsFiltrados({ municipio: "Tuluá" }), ["E", "F"]);
});

test("filtra solo por año con el valor en texto que envía el formulario", () => {
  assert.deepEqual(idsFiltrados({ anio: "2024" }), ["D", "F"]);
});

test("acepta un año numérico y conserva las coincidencias de todos los municipios", () => {
  assert.deepEqual(idsFiltrados({ anio: 2025 }), ["A", "B", "C", "E"]);
});

test("incluye el mínimo cuando se omite el máximo", () => {
  assert.deepEqual(idsFiltrados({ min: "200000" }), ["B", "C", "D", "E"]);
});

test("incluye el máximo cuando se omite el mínimo", () => {
  assert.deepEqual(idsFiltrados({ max: "100000" }), ["A", "F"]);
});

test("exige municipio, año y rango a la vez e incluye ambos límites", () => {
  const filtros = { municipio: "Sevilla", anio: "2025", min: "100000", max: "200000" };

  assert.deepEqual(idsFiltrados(filtros), ["A", "B"]);
});

test("incluye ambos límites de un rango en COP con decimales", () => {
  const datos = [100000, 100000.25, 200000.5, 200001].map(valorCop => ({ valorCop }));

  const resultado = filtrar(datos, { min: "100000.25", max: "200000.50" });

  assert.deepEqual(resultado.map(({ valorCop }) => valorCop), [100000.25, 200000.5]);
});

test("devuelve un resultado vacío cuando ningún contrato cumple los tres filtros", () => {
  const filtros = { municipio: "Sevilla", anio: "2024", min: "300000", max: "300000" };

  assert.deepEqual(idsFiltrados(filtros), []);
});

test("admite mínimo y máximo iguales para buscar un valor exacto", () => {
  assert.deepEqual(idsFiltrados({ min: "200000", max: "200000" }), ["B", "D", "E"]);
});

test("distingue el máximo de cero de un campo vacío", () => {
  assert.deepEqual(idsFiltrados({ max: "0" }), ["F"]);
});

test("compara todos los años solicitados respetando el municipio y el rango de valor", () => {
  const filtros = { municipio: "Sevilla", anio: "2025", min: "200000", max: "200000" };

  assert.deepEqual(compararAnios(contratosDePrueba, filtros, [2024, 2025, 2026]), [
    { anio: 2024, cantidad: 1, montoTotal: 200_000, municipios: 1 },
    { anio: 2025, cantidad: 1, montoTotal: 200_000, municipios: 1 },
    { anio: 2026, cantidad: 0, montoTotal: 0, municipios: 0 },
  ]);
});

test("la búsqueda también encuentra contratos por proveedor", () => {
  const datos = [
    { ...muestra[0], id: "A", proveedor: "ACA TOURS SAS" },
    { ...muestra[1], id: "B", proveedor: "Otra" },
  ];
  const resultado = filtrar(datos, { texto: "aca tours" });
  assert.deepEqual(resultado.map(c => c.id), ["A"]);
});
