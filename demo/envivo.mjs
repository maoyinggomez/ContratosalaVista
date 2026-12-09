// Consulta en vivo al conjunto SECOP II - Contratos Electrónicos de Datos Abiertos Colombia.
// La API (Socrata) permite consultas desde el navegador, sin clave, para volúmenes moderados.

export const API_SECOP = "https://www.datos.gov.co/resource/jbjy-vk9h.json";
export const LIMITE_CONTRATOS = 2000;

export const DEPARTAMENTOS = [
  "Amazonas", "Antioquia", "Arauca", "Atlántico", "Bolívar", "Boyacá", "Caldas", "Caquetá",
  "Casanare", "Cauca", "Cesar", "Chocó", "Córdoba", "Cundinamarca", "Distrito Capital de Bogotá",
  "Guainía", "Guaviare", "Huila", "La Guajira", "Magdalena", "Meta", "Nariño", "Norte de Santander",
  "Putumayo", "Quindío", "Risaralda", "San Andrés, Providencia y Santa Catalina", "Santander",
  "Sucre", "Tolima", "Valle del Cauca", "Vaupés", "Vichada",
];

const CAMPOS = [
  "id_contrato", "ciudad", "departamento", "nombre_entidad", "objeto_del_contrato",
  "valor_del_contrato", "fecha_de_firma", "modalidad_de_contratacion",
  "proveedor_adjudicado", "dias_adicionados", "urlproceso",
];

const MONTO_DECIMAL = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
const FECHA_DE_FIRMA = /^\d{4}-\d{2}-\d{2}(?:T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?)?$/;

// En SoQL una comilla simple dentro de un texto se escribe doble.
export function textoSoql(valor) {
  return `'${String(valor).replaceAll("'", "''")}'`;
}

export function urlMunicipios(departamento) {
  const url = new URL(API_SECOP);
  url.searchParams.set("$select", "ciudad");
  url.searchParams.set("$where", `departamento=${textoSoql(departamento)} AND ciudad != 'No Definido'`);
  url.searchParams.set("$group", "ciudad");
  url.searchParams.set("$order", "ciudad");
  return url.href;
}

export function urlContratos({ departamento, municipio, desde, hasta, limite = LIMITE_CONTRATOS }) {
  const inicio = Number(desde);
  const fin = Number(hasta);
  if (!departamento || !municipio) throw new RangeError("Elige un departamento y un municipio.");
  if (!Number.isInteger(inicio) || !Number.isInteger(fin) || inicio > fin) {
    throw new RangeError("El año inicial debe ser menor o igual al año final.");
  }
  const url = new URL(API_SECOP);
  url.searchParams.set("$select", CAMPOS.join(","));
  url.searchParams.set("$where", [
    `departamento=${textoSoql(departamento)}`,
    `ciudad=${textoSoql(municipio)}`,
    `fecha_de_firma between '${inicio}-01-01T00:00:00' and '${fin}-12-31T23:59:59'`,
  ].join(" AND "));
  url.searchParams.set("$order", "fecha_de_firma DESC");
  url.searchParams.set("$limit", String(limite));
  return url.href;
}

function convertirMonto(monto) {
  if (typeof monto === "number") return monto;
  if (typeof monto === "string" && MONTO_DECIMAL.test(monto.trim())) return Number(monto);
  return NaN;
}

function anioDeFirma(fecha) {
  if (typeof fecha !== "string") return null;
  const fechaIso = fecha.trim();
  if (!FECHA_DE_FIRMA.test(fechaIso)) return null;

  const dia = fechaIso.slice(0, 10);
  const calendario = new Date(dia);
  // Date puede desplazar una fecha imposible al mes siguiente.
  if (!Number.isFinite(calendario.getTime()) || calendario.toISOString().slice(0, 10) !== dia) return null;
  return calendario.getUTCFullYear();
}

// Convierte un registro válido de la API al formato que usa el explorador.
export function mapearRegistro(registro) {
  if (!registro?.id_contrato) return null;

  const valor = convertirMonto(registro.valor_del_contrato);
  const anio = anioDeFirma(registro.fecha_de_firma);
  if (!Number.isFinite(valor) || valor <= 0 || !anio) return null;
  return {
    id: registro.id_contrato,
    municipio: registro.ciudad,
    departamento: registro.departamento,
    anio,
    entidad: registro.nombre_entidad ?? "",
    objeto: registro.objeto_del_contrato ?? "",
    valorCop: valor,
    urlFuente: registro.urlproceso?.url ?? "",
    modalidad: registro.modalidad_de_contratacion ?? "",
    proveedor: registro.proveedor_adjudicado ?? "",
    diasAdicionados: Number(registro.dias_adicionados) || 0,
  };
}

async function pedir(url, señal) {
  const respuesta = await fetch(url, { signal: señal });
  if (!respuesta.ok) throw new Error(`Datos Abiertos respondió ${respuesta.status}.`);
  return respuesta.json();
}

export async function cargarMunicipios(departamento, señal) {
  const filas = await pedir(urlMunicipios(departamento), señal);
  return filas.map(fila => fila.ciudad).filter(Boolean);
}

export async function cargarContratos(parametros, señal) {
  const filas = await pedir(urlContratos(parametros), señal);
  return filas.map(mapearRegistro).filter(Boolean);
}

// Resumen de todos los municipios de un departamento, calculado por la API (sin traer cada contrato).
export function urlResumenDepartamento({ departamento, desde, hasta }) {
  const url = new URL(API_SECOP);
  url.searchParams.set("$select", "ciudad, modalidad_de_contratacion, count(*) as cantidad, sum(valor_del_contrato) as valor");
  url.searchParams.set("$where", [
    `departamento=${textoSoql(departamento)}`,
    "ciudad != 'No Definido'",
    `fecha_de_firma between '${Number(desde)}-01-01T00:00:00' and '${Number(hasta)}-12-31T23:59:59'`,
    "valor_del_contrato > 0",
  ].join(" AND "));
  url.searchParams.set("$group", "ciudad, modalidad_de_contratacion");
  url.searchParams.set("$limit", "5000");
  return url.href;
}

export const MINIMO_CONTRATOS_COMPARACION = 30;

export function resumirDepartamento(filas, { minimo = MINIMO_CONTRATOS_COMPARACION } = {}) {
  const municipios = new Map();
  for (const fila of filas) {
    const actual = municipios.get(fila.ciudad) ?? { municipio: fila.ciudad, cantidad: 0, valor: 0, directos: 0 };
    const cantidad = Number(fila.cantidad) || 0;
    actual.cantidad += cantidad;
    actual.valor += Number(fila.valor) || 0;
    if (/contrataci[oó]n\s+directa/i.test(fila.modalidad_de_contratacion ?? "")) actual.directos += cantidad;
    municipios.set(fila.ciudad, actual);
  }
  const lista = [...municipios.values()]
    .filter(m => m.cantidad >= Math.max(1, minimo))
    .map(m => ({ ...m, porcentajeDirecta: Math.round(m.directos / m.cantidad * 1000) / 10 }))
    .sort((a, b) => b.porcentajeDirecta - a.porcentajeDirecta || a.municipio.localeCompare(b.municipio, "es"));
  // La mediana evita que una capital con muchos contratos domine la comparación.
  const ordenados = lista.map(m => m.porcentajeDirecta).sort((a, b) => a - b);
  const mitad = Math.floor(ordenados.length / 2);
  const mediana = !ordenados.length ? 0
    : ordenados.length % 2 ? ordenados[mitad]
    : Math.round((ordenados[mitad - 1] + ordenados[mitad]) / 2 * 10) / 10;
  return { municipios: lista, medianaDirecta: mediana };
}

export async function cargarResumenDepartamento(parametros, señal) {
  return resumirDepartamento(await pedir(urlResumenDepartamento(parametros), señal));
}
