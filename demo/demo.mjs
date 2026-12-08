const campos = ["texto", "municipio", "anio", "min", "max"];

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
  const estado = document.querySelector("#estado");
  const resultados = document.querySelector("#resultados");
  const kpiTotal = document.querySelector("#kpi-total");
  const kpiMonto = document.querySelector("#kpi-monto");
  const kpiMunicipios = document.querySelector("#kpi-municipios");
  const moneda = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

  const respuesta = await fetch("./muestra.json");
  if (!respuesta.ok) throw new Error("No pudimos cargar la muestra.");
  const contratos = await respuesta.json();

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

  function actualizarKpis(visibles) {
    const resumen = resumir(visibles);
    kpiTotal.textContent = `${resumen.cantidad} / ${contratos.length}`;
    kpiMonto.textContent = moneda.format(resumen.montoTotal);
    kpiMunicipios.textContent = String(resumen.municipios);
  }

  function dibujar(actualizarUrl = false) {
    const filtros = Object.fromEntries(campos.map(campo => [campo, form.elements[campo]?.value ?? ""]));
    resultados.replaceChildren();

    try {
      const visibles = filtrar(contratos, filtros);
      if (actualizarUrl) {
        const url = new URL(location.href);
        url.hash = "";
        for (const [campo, valor] of Object.entries(filtros)) {
          if (valor) url.searchParams.set(campo, valor);
          else url.searchParams.delete(campo);
        }
        history.replaceState(null, "", url);
      }

      actualizarKpis(visibles);
      estado.textContent = visibles.length
        ? `Mostrando ${visibles.length} de ${contratos.length} contratos en la muestra.`
        : "Ningún contrato de la muestra coincide con estos filtros.";

      if (!visibles.length) {
        const vacio = document.createElement("div");
        vacio.className = "empty";
        vacio.textContent = "No encontramos contratos con esa combinación de filtros. Prueba limpiando algún campo.";
        resultados.append(vacio);
        return;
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
        const fichaFuente = crearEnlaceExterno(
          `https://www.datos.gov.co/resource/jbjy-vk9h.json?id_contrato=${encodeURIComponent(contrato.id)}`,
          "Ver registro oficial por ID ↗"
        );
        const compartir = document.createElement("a");
        compartir.href = `#${encodeURIComponent(contrato.id)}`;
        compartir.textContent = "Enlace a este resultado";

        enlaces.append(evidencia, fichaFuente, compartir);
        ficha.append(meta, titulo, entidad, enlaces);
        resultados.append(ficha);
      }
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      actualizarKpis([]);
      estado.textContent = error.message;
    }
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    dibujar(true);
  });
  form.addEventListener("reset", () => setTimeout(() => dibujar(true), 0));
  document.querySelector("#copiar").addEventListener("click", async () => {
    dibujar(true);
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
