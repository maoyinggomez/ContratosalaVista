import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calcularSenales } from "../demo/senales.mjs";

const base = { municipio: "Sevilla", departamento: "Valle del Cauca", anio: 2026, entidad: "Alcaldía", objeto: "x", urlFuente: "" };
const contratos = [
  { ...base, id: "1", valorCop: 100, modalidad: "Contratación directa", proveedor: "ACME SAS", diasAdicionados: 0 },
  { ...base, id: "2", valorCop: 300, modalidad: "Contratación Directa (con ofertas)", proveedor: "acme sas ", diasAdicionados: 30 },
  { ...base, id: "3", valorCop: 600, modalidad: "Mínima cuantía", proveedor: "Otra Empresa", diasAdicionados: 0 },
  { ...base, id: "4", valorCop: 1000, modalidad: "Licitación pública", proveedor: "No Definido", diasAdicionados: 10 },
];

test("calcula la participación de la contratación directa en cantidad y valor", () => {
  const { directa, total, valorTotal } = calcularSenales(contratos);
  assert.equal(total, 4);
  assert.equal(valorTotal, 2000);
  assert.equal(directa.cantidad, 2);
  assert.equal(directa.valor, 400);
  assert.equal(directa.porcentajeCantidad, 50);
  assert.equal(directa.porcentajeValor, 20);
});

test("cuenta los contratos con días adicionados", () => {
  const { adiciones } = calcularSenales(contratos);
  assert.equal(adiciones.cantidad, 2);
  assert.equal(adiciones.porcentaje, 50);
});

test("agrupa proveedores sin importar mayúsculas ni espacios y omite los no definidos", () => {
  const { proveedores } = calcularSenales(contratos);
  assert.equal(proveedores.length, 1);
  assert.equal(proveedores[0].cantidad, 2);
  assert.equal(proveedores[0].valor, 400);
  assert.equal(proveedores[0].porcentajeValor, 20);
});

test("no muestra señales cuando los datos no traen modalidad, como la muestra", () => {
  const muestra = JSON.parse(readFileSync(new URL("../demo/muestra.json", import.meta.url), "utf8"));
  assert.equal(calcularSenales(muestra).disponible, false);
  assert.equal(calcularSenales([]).total, 0);
});
