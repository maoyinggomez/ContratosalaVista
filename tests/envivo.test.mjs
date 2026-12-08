import test from "node:test";
import assert from "node:assert/strict";
import { mapearRegistro, textoSoql, urlContratos, urlMunicipios } from "../demo/envivo.mjs";

const registro = {
  id_contrato: "CO1.PCCNTR.8811120",
  ciudad: "Sevilla",
  departamento: "Valle del Cauca",
  nombre_entidad: "CONCEJO MUNICIPAL DE SEVILLA VALLE",
  objeto_del_contrato: "Apoyo a la gestión",
  valor_del_contrato: "15000000",
  fecha_de_firma: "2026-01-09T16:43:40.327",
  modalidad_de_contratacion: "Contratación directa",
  proveedor_adjudicado: "Proveedor de prueba",
  dias_adicionados: "61",
  urlproceso: { url: "https://community.secop.gov.co/Public/Tendering/OpportunityDetail/Index?noticeUID=CO1.NTC.9440433" },
};

test("convierte un registro de la API al formato del explorador", () => {
  assert.deepEqual(mapearRegistro(registro), {
    id: "CO1.PCCNTR.8811120",
    municipio: "Sevilla",
    departamento: "Valle del Cauca",
    anio: 2026,
    entidad: "CONCEJO MUNICIPAL DE SEVILLA VALLE",
    objeto: "Apoyo a la gestión",
    valorCop: 15000000,
    urlFuente: registro.urlproceso.url,
    modalidad: "Contratación directa",
    proveedor: "Proveedor de prueba",
    diasAdicionados: 61,
  });
});

test("descarta registros sin ID, sin fecha o con valor no positivo", () => {
  assert.equal(mapearRegistro({ ...registro, id_contrato: "" }), null);
  assert.equal(mapearRegistro({ ...registro, fecha_de_firma: undefined }), null);
  assert.equal(mapearRegistro({ ...registro, valor_del_contrato: "0" }), null);
  assert.equal(mapearRegistro({ ...registro, valor_del_contrato: "abc" }), null);
});

test("escapa comillas simples en los textos de la consulta", () => {
  assert.equal(textoSoql("San Andrés"), "'San Andrés'");
  assert.equal(textoSoql("O'Higgins"), "'O''Higgins'");
});

test("arma la consulta de contratos por departamento, municipio y años", () => {
  const url = new URL(urlContratos({ departamento: "Valle del Cauca", municipio: "Sevilla", desde: "2025", hasta: "2026" }));
  const where = url.searchParams.get("$where");
  assert.ok(where.includes("departamento='Valle del Cauca'"));
  assert.ok(where.includes("ciudad='Sevilla'"));
  assert.ok(where.includes("between '2025-01-01T00:00:00' and '2026-12-31T23:59:59'"));
  assert.equal(url.searchParams.get("$order"), "fecha_de_firma DESC");
  assert.equal(url.searchParams.get("$limit"), "2000");
});

test("rechaza consultas incompletas o con años invertidos", () => {
  assert.throws(() => urlContratos({ departamento: "", municipio: "Sevilla", desde: "2025", hasta: "2026" }), RangeError);
  assert.throws(() => urlContratos({ departamento: "Valle del Cauca", municipio: "Sevilla", desde: "2026", hasta: "2025" }), RangeError);
});

test("pide los municipios agrupados de un departamento", () => {
  const url = new URL(urlMunicipios("Valle del Cauca"));
  assert.equal(url.searchParams.get("$group"), "ciudad");
  assert.ok(url.searchParams.get("$where").startsWith("departamento='Valle del Cauca'"));
});

import { resumirDepartamento, urlResumenDepartamento } from "../demo/envivo.mjs";

test("resume el departamento por municipio con la mediana de contratación directa", () => {
  const filas = [
    { ciudad: "A", modalidad_de_contratacion: "Contratación directa", cantidad: "9", valor: "900" },
    { ciudad: "A", modalidad_de_contratacion: "Mínima cuantía", cantidad: "1", valor: "100" },
    { ciudad: "B", modalidad_de_contratacion: "Contratación Directa (con ofertas)", cantidad: "1", valor: "50" },
    { ciudad: "B", modalidad_de_contratacion: "Licitación pública", cantidad: "1", valor: "50" },
    { ciudad: "C", modalidad_de_contratacion: "Licitación pública", cantidad: "4", valor: "400" },
  ];
  const { municipios, medianaDirecta } = resumirDepartamento(filas, { minimo: 1 });
  assert.deepEqual(resumirDepartamento(filas, { minimo: 5 }).municipios.map(m => m.municipio), ["A"]);
  assert.deepEqual(municipios.map(m => [m.municipio, m.porcentajeDirecta]), [["A", 90], ["B", 50], ["C", 0]]);
  assert.equal(medianaDirecta, 50);
  assert.equal(municipios[0].valor, 1000);
});

test("agrupa la consulta del departamento por municipio y modalidad", () => {
  const url = new URL(urlResumenDepartamento({ departamento: "Chocó", desde: "2025", hasta: "2026" }));
  assert.equal(url.searchParams.get("$group"), "ciudad, modalidad_de_contratacion");
  assert.ok(url.searchParams.get("$where").includes("departamento='Chocó'"));
});
