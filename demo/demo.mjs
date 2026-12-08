const campos = ["municipio", "anio", "min", "max"];

export function filtrar(contratos, filtros) {
  const minimo = filtros.min === "" ? 0 : Number(filtros.min);
  const maximo = filtros.max === "" ? Infinity : Number(filtros.max);
  if (minimo > maximo) throw new RangeError("El mínimo debe ser menor o igual al máximo.");

  return contratos.filter(contrato =>
    (!filtros.municipio || contrato.municipio === filtros.municipio) &&
    (!filtros.anio || String(contrato.anio) === filtros.anio) &&
    contrato.valorCop >= minimo && contrato.valorCop <= maximo
  );
}

async function montar() {
  const form = document.querySelector("#filtros");
  const estado = document.querySelector("#estado");
  const resultados = document.querySelector("#resultados");
  const moneda = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP" });
  const respuesta = await fetch("./muestra.json");
  if (!respuesta.ok) throw new Error("No pudimos cargar la muestra.");
  const contratos = await respuesta.json();

  for (const campo of ["municipio", "anio"]) {
    const valores = [...new Set(contratos.map(contrato => contrato[campo]))].sort();
    for (const valor of valores) form.elements[campo].add(new Option(valor, valor));
  }

  const parametros = new URLSearchParams(location.search);
  for (const campo of campos) {
    form.elements[campo].value = parametros.get(campo) ?? "";
  }

  function dibujar(actualizarUrl = false) {
    const filtros = Object.fromEntries(campos.map(campo => [campo, form.elements[campo].value]));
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

      estado.textContent = visibles.length
        ? `${visibles.length} de ${contratos.length} contratos en la muestra`
        : "Ningún contrato de la muestra coincide con estos filtros.";

      for (const contrato of visibles) {
        const ficha = document.createElement("article");
        ficha.id = contrato.id;
        const titulo = document.createElement("h2");
        titulo.textContent = contrato.objeto;
        const detalle = document.createElement("p");
        detalle.textContent = `${contrato.entidad} · ${contrato.municipio}, ${contrato.departamento} · ${contrato.anio} · ${moneda.format(contrato.valorCop)} · ${contrato.id}`;
        const evidencia = document.createElement("a");
        evidencia.href = contrato.urlFuente;
        evidencia.textContent = "Abrir proceso en SECOP";
        const fichaFuente = document.createElement("a");
        fichaFuente.href = `https://www.datos.gov.co/resource/jbjy-vk9h.json?id_contrato=${encodeURIComponent(contrato.id)}`;
        fichaFuente.textContent = "Ver registro oficial por ID";
        const compartir = document.createElement("a");
        compartir.href = `#${encodeURIComponent(contrato.id)}`;
        compartir.textContent = "Enlace a este resultado";
        ficha.append(titulo, detalle, evidencia, " · ", fichaFuente, " · ", compartir);
        resultados.append(ficha);
      }
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      estado.textContent = error.message;
    }
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    dibujar(true);
  });
  form.addEventListener("reset", () => setTimeout(() => dibujar(true), 0));
  document.querySelector("#copiar").addEventListener("click", async () => {
    const url = new URL(location.href);
    url.hash = "";
    try {
      await navigator.clipboard.writeText(url.href);
      estado.textContent = "Enlace de consulta copiado.";
    } catch {
      estado.textContent = "Puedes copiar el enlace de la barra de direcciones.";
    }
  });

  dibujar();
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

if (typeof document !== "undefined") {
  montar().catch(() => {
    document.querySelector("#estado").textContent = "No pudimos cargar la muestra. Vuelve a intentar desde el servidor local.";
  });
}
