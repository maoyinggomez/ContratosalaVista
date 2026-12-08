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
