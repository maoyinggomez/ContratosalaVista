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

// Convierte un registro de la API al formato que usa el explorador.
export function mapearRegistro(registro) {
  const valor = Number(registro.valor_del_contrato);
  const anio = Number(String(registro.fecha_de_firma ?? "").slice(0, 4));
  if (!registro.id_contrato || !Number.isFinite(valor) || valor <= 0 || !anio) return null;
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
