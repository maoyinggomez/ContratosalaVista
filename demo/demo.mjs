import { crearCsv, urlRegistroOficial } from "./evidencia.mjs";

const campos = ["texto", "municipio", "anio", "min", "max"];
const ordenamientos = {
  mayor: (a, b) => b.valorCop - a.valorCop,
  menor: (a, b) => a.valorCop - b.valorCop,
  reciente: (a, b) => b.anio - a.anio,
};

function normalizar(valor) {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function filtrar(contratos, filtros = {}) {
  const minRaw = filtros.min ?? "";
  const maxRaw = filtros.max ?? "";
  const minimo = minRaw === "" ? 0 : Number(minRaw);
  const maximo = maxRaw === "" ? Infinity : Number(maxRaw);

  if (Number.isNaN(minimo) || Number.isNaN(maximo)) {
    throw new RangeError("Los valores mínimo y máximo deben ser numéricos.");
  }
  if (minimo < 0 || maximo < 0) {
    throw new RangeError("Los valores mínimo y máximo deben ser mayores o iguales a cero.");
  }
  if (minimo > maximo) {
    throw new RangeError("El mínimo debe ser menor o igual al máximo.");
  }

  const texto = normalizar(filtros.texto);

  return contratos.filter(contrato => {
    const coincideMunicipio = !filtros.municipio || contrato.municipio === filtros.municipio;
    const coincideAnio = !filtros.anio || String(contrato.anio) === String(filtros.anio);
    const coincideValor = contrato.valorCop >= minimo && contrato.valorCop <= maximo;
    const coincideTexto = !texto || [contrato.objeto, contrato.entidad, contrato.id, contrato.municipio]
      .some(campo => normalizar(campo).includes(texto));

    return coincideMunicipio && coincideAnio && coincideValor && coincideTexto;
  });
}

export function resumir(contratos) {
  const montoTotal = contratos.reduce((acumulado, contrato) => acumulado + Number(contrato.valorCop || 0), 0);
  const municipios = new Set(contratos.map(contrato => contrato.municipio)).size;
  return {
    cantidad: contratos.length,
    montoTotal,
    municipios,
  };
}

export function compararAnios(contratos, filtros, anios) {
  const universo = filtrar(contratos, { ...filtros, anio: "" });
  return anios.map(anio => ({
    anio,
    ...resumir(universo.filter(contrato => contrato.anio === anio)),
  }));
}

function crearEnlaceExterno(href, texto) {
  const enlace = document.createElement("a");
  enlace.href = href;
  enlace.textContent = texto;
  enlace.target = "_blank";
  enlace.rel = "noopener noreferrer";
  return enlace;
}

async function montar() {
  const form = document.querySelector("#filtros");
  const panelFiltros = document.querySelector("#panel-filtros");
  if (matchMedia("(max-width: 760px)").matches) panelFiltros.open = false;
  const estado = document.querySelector("#estado");
  const resultados = document.querySelector("#resultados");
  const orden = document.querySelector("#orden");
  const descargar = document.querySelector("#descargar");
  const listaMunicipios = document.querySelector("#municipios");
  const comparaciones = document.querySelector("#comparaciones");
  const variacion = document.querySelector("#variacion");
  const alcance = document.querySelector("#alcance-comparador");
  const casoSevilla = document.querySelector("#caso-sevilla");
  const kpiTotal = document.querySelector("#kpi-total");
  const kpiMonto = document.querySelector("#kpi-monto");
  const kpiMunicipios = document.querySelector("#kpi-municipios");
  const moneda = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

  const respuesta = await fetch("./muestra.json");
  if (!respuesta.ok) throw new Error("No pudimos cargar la muestra.");
  const contratos = await respuesta.json();

  const anios = [...new Set(contratos.map(contrato => contrato.anio))].sort((a, b) => a - b);
  casoSevilla.hidden = !contratos.some(contrato => contrato.municipio === "Sevilla");
  for (const campo of ["municipio", "anio"]) {
    const valores = [...new Set(contratos.map(contrato => contrato[campo]))].sort();
    for (const valor of valores) form.elements[campo].add(new Option(valor, valor));
  }

  const parametros = new URLSearchParams(location.search);
  for (const campo of campos) {
    if (form.elements[campo]) {
      form.elements[campo].value = parametros.get(campo) ?? "";
    }
  }

  const ordenInicial = parametros.get("orden");
  if (Object.hasOwn(ordenamientos, ordenInicial)) orden.value = ordenInicial;

  const montosMunicipales = new Map();
  for (const { municipio, valorCop } of contratos) {
    montosMunicipales.set(municipio, (montosMunicipales.get(municipio) ?? 0) + valorCop);
  }
  const mayorMonto = Math.max(1, ...montosMunicipales.values());
  for (const [municipio, monto] of [...montosMunicipales].sort((a, b) => a[0].localeCompare(b[0], "es"))) {
    const boton = document.createElement("button");
    boton.className = "municipio";
    boton.type = "button";
    boton.dataset.municipio = municipio;
    boton.textContent = municipio;
    const total = document.createElement("span");
    total.textContent = moneda.format(monto);
    const barra = document.createElement("span");
    barra.className = "track";
    barra.setAttribute("aria-hidden", "true");
    const relleno = document.createElement("span");
    relleno.style.width = `${monto / mayorMonto * 100}%`;
    barra.append(relleno);
    boton.append(total, barra);
    boton.addEventListener("click", () => {
      const selector = form.elements.municipio;
      selector.value = selector.value === municipio ? "" : municipio;
      dibujar(true);
    });
    listaMunicipios.append(boton);
  }

  function actualizarKpis(visibles) {
    const resumen = resumir(visibles);
    kpiTotal.textContent = `${resumen.cantidad} / ${contratos.length}`;
    kpiMonto.textContent = moneda.format(resumen.montoTotal);
    kpiMunicipios.textContent = String(resumen.municipios);
  }

  function dibujarComparacion(filtros) {
    alcance.textContent = `${filtros.municipio || "Todos los municipios"} · Los filtros de texto y valor se mantienen. El año del listado se puede cambiar desde cada barra.`;
    const filas = compararAnios(contratos, filtros, anios);
    const mayor = Math.max(1, ...filas.map(fila => fila.montoTotal));
    const primero = filas.at(0);
    const ultimo = filas.at(-1);
    variacion.textContent = "";
    if (primero && ultimo && primero !== ultimo && primero.cantidad && ultimo.cantidad) {
      const delta = ultimo.montoTotal - primero.montoTotal;
      variacion.textContent = delta === 0
        ? `${ultimo.anio} y ${primero.anio} suman el mismo valor en la muestra.`
        : `${ultimo.anio} suma ${moneda.format(Math.abs(delta))} ${delta > 0 ? "más" : "menos"} que ${primero.anio} en la muestra.`;
    }

    for (const fila of filas) {
      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = "anio-comparado";
      boton.disabled = fila.cantidad === 0;
      boton.setAttribute("aria-pressed", String(filtros.anio === String(fila.anio)));

      const etiqueta = document.createElement("span");
      etiqueta.textContent = String(fila.anio);
      if (filtros.anio === String(fila.anio)) {
        const seleccion = document.createElement("span");
        seleccion.className = "anio-activo";
        seleccion.textContent = "En el listado";
        seleccion.setAttribute("aria-hidden", "true");
        etiqueta.append(seleccion);
      }
      const detalle = document.createElement("span");
      detalle.textContent = `${fila.cantidad} ${fila.cantidad === 1 ? "contrato" : "contratos"} · ${moneda.format(fila.montoTotal)}`;
      const barra = document.createElement("span");
      barra.className = "track";
      barra.setAttribute("aria-hidden", "true");
      const relleno = document.createElement("span");
      relleno.style.width = `${fila.montoTotal / mayor * 100}%`;
      barra.append(relleno);

      boton.append(etiqueta, detalle, barra);
      boton.addEventListener("click", () => {
        form.elements.anio.value = String(fila.anio);
        dibujar(true);
        const primerResultado = resultados.querySelector("article h2");
        if (primerResultado) {
          primerResultado.tabIndex = -1;
          primerResultado.focus();
        }
      });
      comparaciones.append(boton);
    }
  }

  function dibujar(actualizarUrl = false) {
    const filtros = Object.fromEntries(campos.map(campo => [campo, form.elements[campo]?.value ?? ""]));
    resultados.replaceChildren();
    comparaciones.replaceChildren();
    variacion.textContent = "";
    for (const boton of listaMunicipios.children) {
      boton.setAttribute("aria-pressed", String(boton.dataset.municipio === filtros.municipio));
    }

    try {
      const visibles = filtrar(contratos, filtros);
      if (orden.value) visibles.sort(ordenamientos[orden.value]);
      if (actualizarUrl) {
        const url = new URL(location.href);
        url.hash = "";
        for (const [campo, valor] of Object.entries({ ...filtros, orden: orden.value })) {
          if (valor) url.searchParams.set(campo, valor);
          else url.searchParams.delete(campo);
        }
        history.replaceState(null, "", url);
      }

      descargar.disabled = visibles.length === 0;
      actualizarKpis(visibles);
      dibujarComparacion(filtros);
      estado.textContent = visibles.length
        ? `Mostrando ${visibles.length} de ${contratos.length} contratos en la muestra.`
        : "Ningún contrato de la muestra coincide con estos filtros.";

      if (!visibles.length) {
        const vacio = document.createElement("div");
        vacio.className = "empty";
        vacio.textContent = "No encontramos contratos con esa combinación de filtros. Prueba limpiando algún campo.";
        resultados.append(vacio);
        return visibles;
      }

      for (const contrato of visibles) {
        const ficha = document.createElement("article");
        ficha.id = contrato.id;

        const meta = document.createElement("div");
        meta.className = "meta-row";

        const badgeMunicipio = document.createElement("span");
        badgeMunicipio.className = "badge";
        badgeMunicipio.textContent = `${contrato.municipio}, ${contrato.departamento}`;

        const badgeAnio = document.createElement("span");
        badgeAnio.className = "badge";
        badgeAnio.textContent = String(contrato.anio);

        const badgeValor = document.createElement("span");
        badgeValor.className = "badge valor";
        badgeValor.textContent = moneda.format(contrato.valorCop);

        const badgeId = document.createElement("span");
        badgeId.className = "badge id";
        badgeId.textContent = contrato.id;

        meta.append(badgeMunicipio, badgeAnio, badgeValor, badgeId);

        const titulo = document.createElement("h2");
        titulo.textContent = contrato.objeto;

        const entidad = document.createElement("p");
        entidad.className = "entidad";
        entidad.textContent = contrato.entidad;

        const enlaces = document.createElement("div");
        enlaces.className = "links";

        const evidencia = crearEnlaceExterno(contrato.urlFuente, "Abrir proceso en SECOP ↗");
        evidencia.className = "fuente-principal";
        const fichaFuente = crearEnlaceExterno(
          urlRegistroOficial(contrato.id),
          "Ver registro oficial por ID ↗"
        );
        const compartir = document.createElement("a");
        compartir.href = `#${encodeURIComponent(contrato.id)}`;
        compartir.textContent = "Enlace a este resultado";

        enlaces.append(evidencia, fichaFuente, compartir);
        ficha.append(meta, titulo, entidad, enlaces);
        resultados.append(ficha);
      }
      return visibles;
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      descargar.disabled = true;
      actualizarKpis([]);
      estado.textContent = error.message;
      alcance.textContent = "Corrige el rango de valor para comparar.";
      return false;
    }
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    dibujar(true);
  });
  let actualizacion;
  form.addEventListener("input", () => {
    clearTimeout(actualizacion);
    actualizacion = setTimeout(() => dibujar(true), 140);
  });
  form.addEventListener("reset", () => {
    clearTimeout(actualizacion);
    orden.value = "";
    setTimeout(() => dibujar(true), 0);
  });
  orden.addEventListener("change", () => dibujar(true));
  casoSevilla.addEventListener("click", () => {
    clearTimeout(actualizacion);
    for (const campo of campos) form.elements[campo].value = "";
    form.elements.municipio.value = "Sevilla";
    orden.value = "";
    dibujar(true);
  });
  descargar.addEventListener("click", () => {
    clearTimeout(actualizacion);
    const visibles = dibujar(true);
    if (!visibles?.length) return;

    const url = URL.createObjectURL(new Blob([crearCsv(visibles)], { type: "text/csv;charset=utf-8" }));
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = "contratos-a-la-vista-evidencia.csv";
    document.body.append(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    estado.textContent = `CSV preparado con ${visibles.length} ${visibles.length === 1 ? "contrato" : "contratos"} y sus fuentes oficiales.`;
  });
  document.querySelector("#copiar").addEventListener("click", async () => {
    clearTimeout(actualizacion);
    if (!dibujar(true)) return;
    const url = new URL(location.href);
    url.hash = "";
    try {
      await navigator.clipboard.writeText(url.href);
      estado.textContent = "Enlace de consulta copiado al portapapeles.";
    } catch {
      estado.textContent = "Puedes copiar el enlace directamente de la barra de direcciones.";
    }
  });

  dibujar();
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

if (typeof document !== "undefined") {
  montar().catch(() => {
    document.querySelector("#estado").textContent = "No pudimos cargar la muestra. Vuelve a intentar desde un servidor web.";
  });
}
