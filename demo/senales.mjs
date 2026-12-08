// Señales para revisar: patrones que vale la pena mirar en la fuente oficial.
// No son prueba de irregularidades.

function esDirecta(modalidad) {
  return /contrataci[oó]n\s+directa/i.test(modalidad ?? "");
}

function clave(texto) {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

function porcentaje(parte, total) {
  return total > 0 ? Math.round(parte / total * 1000) / 10 : 0;
}

export function calcularSenales(contratos, { topProveedores = 5 } = {}) {
  const total = contratos.length;
  const valorTotal = contratos.reduce((suma, c) => suma + c.valorCop, 0);
  const conModalidad = contratos.filter(c => c.modalidad);

  const directos = conModalidad.filter(c => esDirecta(c.modalidad));
  const valorDirecto = directos.reduce((suma, c) => suma + c.valorCop, 0);

  const adicionados = contratos.filter(c => c.diasAdicionados > 0);

  const proveedores = new Map();
  for (const contrato of contratos) {
    const nombre = clave(contrato.proveedor);
    if (!nombre || nombre === "NO DEFINIDO") continue;
    const actual = proveedores.get(nombre) ?? { nombre: contrato.proveedor.trim(), cantidad: 0, valor: 0 };
    actual.cantidad += 1;
    actual.valor += contrato.valorCop;
    proveedores.set(nombre, actual);
  }
  const masContratados = [...proveedores.values()]
    .filter(p => p.cantidad > 1)
    .sort((a, b) => b.valor - a.valor || b.cantidad - a.cantidad)
    .slice(0, topProveedores)
    .map(p => ({ ...p, porcentajeValor: porcentaje(p.valor, valorTotal) }));

  return {
    disponible: conModalidad.length > 0,
    total,
    valorTotal,
    directa: {
      cantidad: directos.length,
      valor: valorDirecto,
      porcentajeCantidad: porcentaje(directos.length, conModalidad.length),
      porcentajeValor: porcentaje(valorDirecto, valorTotal),
    },
    adiciones: {
      cantidad: adicionados.length,
      porcentaje: porcentaje(adicionados.length, total),
    },
    proveedores: masContratados,
  };
}

export function distribucionModalidades(contratos) {
  const grupos = new Map();
  for (const contrato of contratos) {
    if (!contrato.modalidad) continue;
    const actual = grupos.get(contrato.modalidad) ?? { modalidad: contrato.modalidad, cantidad: 0, valor: 0 };
    actual.cantidad += 1;
    actual.valor += contrato.valorCop;
    grupos.set(contrato.modalidad, actual);
  }
  const total = [...grupos.values()].reduce((suma, g) => suma + g.cantidad, 0);
  return [...grupos.values()]
    .map(g => ({ ...g, porcentaje: porcentaje(g.cantidad, total) }))
    .sort((a, b) => b.cantidad - a.cantidad);
}

// Una o dos frases que cualquier persona pueda leer en voz alta.
export function resumenSencillo(senales, { lugar, periodo, formatoMoneda, formatoNumero = String, formatoPorcentaje = v => `${v} %` }) {
  if (!senales.total) return "";
  const partes = [
    `En ${lugar}, ${periodo}, hay ${formatoNumero(senales.total)} ${senales.total === 1 ? "contrato" : "contratos"} por ${formatoMoneda(senales.valorTotal)}.`,
  ];
  const deCadaDiez = Math.round(senales.directa.porcentajeCantidad / 10);
  if (senales.disponible && deCadaDiez > 0) {
    partes.push(`Cerca de ${deCadaDiez} de cada 10 se firmaron por contratación directa, sin competencia entre oferentes.`);
  }
  const principal = senales.proveedores[0];
  if (principal) {
    partes.push(`El proveedor con más valor es ${principal.nombre}, con ${formatoNumero(principal.cantidad)} contratos y el ${formatoPorcentaje(principal.porcentajeValor)} del dinero.`);
  }
  return partes.join(" ");
}
