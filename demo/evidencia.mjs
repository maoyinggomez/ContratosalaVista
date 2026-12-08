const columnas = [
  "ID SECOP II", "Municipio de la entidad", "Departamento", "Año de firma",
  "Entidad", "Objeto", "Valor (COP)", "Proceso oficial", "Registro oficial por ID",
];

export function urlRegistroOficial(id) {
  return `https://www.datos.gov.co/resource/jbjy-vk9h.json?id_contrato=${encodeURIComponent(id)}`;
}

function celda(valor) {
  if (typeof valor === "number" && Number.isFinite(valor)) return String(valor);

  const texto = String(valor ?? "");
  // Evita que una hoja de cálculo ejecute texto de la fuente como fórmula.
  const seguro = /^\s*[=+@-]|^[\t\r\n]/.test(texto) ? `'${texto}` : texto;
  return `"${seguro.replaceAll('"', '""')}"`;
}

export function crearCsv(contratos) {
  const filas = contratos.map(contrato => [
    contrato.id, contrato.municipio, contrato.departamento, contrato.anio,
    contrato.entidad, contrato.objeto, contrato.valorCop, contrato.urlFuente,
    urlRegistroOficial(contrato.id),
  ]);
  const lineas = [columnas, ...filas].map(fila => fila.map(celda).join(";"));
  return `\uFEFF${lineas.join("\r\n")}\r\n`;
}
