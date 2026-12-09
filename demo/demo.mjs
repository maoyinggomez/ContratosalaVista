import { crearCsv, urlRegistroOficial } from "./evidencia.mjs";
import { DEPARTAMENTOS, LIMITE_CONTRATOS, MINIMO_CONTRATOS_COMPARACION, cargarContratos, cargarMunicipios, cargarResumenDepartamento } from "./envivo.mjs";
import { calcularSenales, distribucionModalidades, resumenSencillo } from "./senales.mjs";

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
    const coincideTexto = !texto || [contrato.objeto, contrato.entidad, contrato.id, contrato.municipio, contrato.proveedor]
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

const POR_PAGINA = 60;
const PRIMER_ANIO = 2020;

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
  const errorRango = document.querySelector("#error-rango");
  if (matchMedia("(max-width: 760px)").matches) panelFiltros.open = false;
  const estado = document.querySelector("#estado");
  const resultados = document.querySelector("#resultados");
  const orden = document.querySelector("#orden");
  const descargar = document.querySelector("#descargar");
  const verMas = document.querySelector("#ver-mas");
  const listaMunicipios = document.querySelector("#municipios");
  const comparaciones = document.querySelector("#comparaciones");
  const variacion = document.querySelector("#variacion");
  const alcance = document.querySelector("#alcance-comparador");
  const casoSevilla = document.querySelector("#caso-sevilla");
  const kpiTotal = document.querySelector("#kpi-total");
  const kpiMonto = document.querySelector("#kpi-monto");
  const kpiMunicipios = document.querySelector("#kpi-municipios");
  const consulta = document.querySelector("#consulta-vivo");
  const fuenteActual = document.querySelector("#fuente-actual");
  const volverMuestra = document.querySelector("#volver-muestra");
  const seccionSenales = document.querySelector("#senales");
  const gridSenales = document.querySelector("#senales-grid");
  const listaProveedores = document.querySelector("#proveedores");
  const resumenTexto = document.querySelector("#resumen-sencillo");
  const barrasModalidad = document.querySelector("#modalidades");
  const bloqueDepartamento = document.querySelector("#bloque-departamento");
  const tituloDepartamento = document.querySelector("#titulo-departamento");
  const notaDepartamento = document.querySelector("#nota-departamento");
  const barrasDepartamento = document.querySelector("#departamento");
  const moneda = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
  const entero = new Intl.NumberFormat("es-CO");
  const pct = valor => `${new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 }).format(valor)} %`;

  let contratos = [];
  let anios = [];
  let fuente = "muestra";
  let mostrar = POR_PAGINA;
  let consultaActiva;
  let solicitudMunicipios = 0;
  let ultimaConsulta = null;
  let resumenDepartamento = null;

  function millones(valor) {
    if (valor < 1e9) return moneda.format(valor);
    return `$ ${entero.format(Math.round(valor / 1e6))} millones`;
  }

  function barra(etiqueta, detalle, proporcion, destacada = false) {
    const fila = document.createElement("div");
    fila.className = destacada ? "fila-barra destacada" : "fila-barra";
    const nombre = document.createElement("span");
    nombre.textContent = etiqueta;
    const dato = document.createElement("span");
    dato.textContent = detalle;
    const pista = document.createElement("span");
    pista.className = "track";
    pista.setAttribute("aria-hidden", "true");
    const relleno = document.createElement("span");
    relleno.style.width = `${Math.max(0, Math.min(100, proporcion))}%`;
    pista.append(relleno);
    fila.append(nombre, dato, pista);
    return fila;
  }

  function describirPeriodo(filtros) {
    if (filtros.anio) return `en ${filtros.anio}`;
    if (!ultimaConsulta) return "en la muestra";
    return ultimaConsulta.desde === ultimaConsulta.hasta
      ? `en ${ultimaConsulta.desde}`
      : `entre ${ultimaConsulta.desde} y ${ultimaConsulta.hasta}`;
  }

  function dibujarDepartamento() {
    bloqueDepartamento.hidden = !(fuente === "vivo" && ultimaConsulta);
    if (bloqueDepartamento.hidden) return;
    barrasDepartamento.replaceChildren();
    tituloDepartamento.textContent = `Contratación directa en ${ultimaConsulta.departamento}`;
    if (!resumenDepartamento) {
      notaDepartamento.textContent = "Calculando la comparación con los demás municipios…";
      return;
    }
    const lista = resumenDepartamento.municipios;
    const posicion = lista.findIndex(m => m.municipio === ultimaConsulta.municipio) + 1;
    const propio = lista[posicion - 1];
    notaDepartamento.textContent = propio
      ? `${ultimaConsulta.municipio}: ${pct(propio.porcentajeDirecta)} de sus contratos (puesto ${posicion} de ${lista.length}, de mayor a menor). La mitad de los municipios está por encima de ${pct(resumenDepartamento.medianaDirecta)}. Incluye municipios con al menos ${MINIMO_CONTRATOS_COMPARACION} contratos en el periodo de la consulta, sin los filtros del listado.`
      : `${ultimaConsulta.municipio} tiene menos de ${MINIMO_CONTRATOS_COMPARACION} contratos en el periodo y no entra en la comparación. La mitad de los municipios está por encima de ${pct(resumenDepartamento.medianaDirecta)}.`;
    for (const municipio of lista) {
      barrasDepartamento.append(barra(
        municipio.municipio,
        `${pct(municipio.porcentajeDirecta)} · ${entero.format(municipio.cantidad)}`,
        municipio.porcentajeDirecta,
        municipio.municipio === ultimaConsulta.municipio,
      ));
    }
    // Centra el municipio consultado dentro de la lista, sin mover la página.
    const destacada = barrasDepartamento.querySelector(".destacada");
    if (destacada) {
      barrasDepartamento.scrollTop = destacada.offsetTop - barrasDepartamento.offsetTop
        - barrasDepartamento.clientHeight / 2 + destacada.clientHeight / 2;
    }
  }

  const respuesta = await fetch("./muestra.json");
  if (!respuesta.ok) throw new Error("No pudimos cargar la muestra.");
  const muestra = await respuesta.json();

  function nombreFuente() {
    return fuente === "muestra" ? "la muestra" : "la consulta";
  }

  function reiniciarSelect(select, primera) {
    select.replaceChildren(new Option(primera, ""));
  }

  function dibujarMunicipios() {
    listaMunicipios.replaceChildren();
    const montos = new Map();
    for (const { municipio, valorCop } of contratos) {
      montos.set(municipio, (montos.get(municipio) ?? 0) + valorCop);
    }
    const mayorMonto = Math.max(1, ...montos.values());
    for (const [municipio, monto] of [...montos].sort((a, b) => a[0].localeCompare(b[0], "es"))) {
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
  }

  function tarjetaSenal(cifra, texto) {
    const tarjeta = document.createElement("div");
    tarjeta.className = "senal";
    const fuerte = document.createElement("strong");
    fuerte.textContent = cifra;
    const detalle = document.createElement("span");
    detalle.textContent = texto;
    tarjeta.append(fuerte, detalle);
    return tarjeta;
  }

  function dibujarSenales(visibles, filtros = {}) {
    const senales = calcularSenales(visibles);
    seccionSenales.hidden = !senales.disponible || senales.total === 0;
    if (seccionSenales.hidden) return;
    resumenTexto.textContent = resumenSencillo(senales, {
      lugar: (filtros.municipio || ultimaConsulta?.municipio || "estos datos")
        + (fuente === "vivo" && contratos.length >= LIMITE_CONTRATOS ? ` (solo los ${entero.format(LIMITE_CONTRATOS)} contratos más recientes)` : ""),
      periodo: describirPeriodo(filtros),
      formatoMoneda: millones,
      formatoNumero: valor => entero.format(valor),
      formatoPorcentaje: pct,
    });
    barrasModalidad.replaceChildren();
    for (const grupo of distribucionModalidades(visibles).slice(0, 6)) {
      barrasModalidad.append(barra(grupo.modalidad, `${pct(grupo.porcentaje)} · ${entero.format(grupo.cantidad)}`, grupo.porcentaje));
    }
    dibujarDepartamento();
    gridSenales.replaceChildren(
      tarjetaSenal(
        pct(senales.directa.porcentajeCantidad),
        `de los contratos fueron por contratación directa (${entero.format(senales.directa.cantidad)} de ${entero.format(senales.total)}), el ${pct(senales.directa.porcentajeValor)} del valor.`,
      ),
      tarjetaSenal(
        entero.format(senales.adiciones.cantidad),
        `contratos tuvieron días adicionados a su plazo (${pct(senales.adiciones.porcentaje)}).`,
      ),
      tarjetaSenal(
        millones(senales.proveedores[0]?.valor ?? 0),
        senales.proveedores[0]
          ? `es el valor contratado con el proveedor que más recibe (${pct(senales.proveedores[0].porcentajeValor)} del total).`
          : "Ningún proveedor tiene más de un contrato con estos filtros.",
      ),
    );
    listaProveedores.replaceChildren();
    if (!senales.proveedores.length) {
      const item = document.createElement("li");
      item.textContent = "Ningún proveedor tiene más de un contrato con estos filtros.";
      listaProveedores.append(item);
    }
    for (const proveedor of senales.proveedores) {
      const item = document.createElement("li");
      const nombre = document.createElement("button");
      nombre.type = "button";
      nombre.className = "enlace-proveedor";
      nombre.textContent = proveedor.nombre;
      nombre.title = "Ver sus contratos en el listado";
      nombre.addEventListener("click", () => {
        form.elements.texto.value = proveedor.nombre;
        dibujar(true);
        document.querySelector("#contratos").scrollIntoView();
      });
      const datos = document.createElement("span");
      datos.textContent = ` · ${proveedor.cantidad} contratos · ${moneda.format(proveedor.valor)} (${pct(proveedor.porcentajeValor)} del valor)`;
      item.append(nombre, datos);
      listaProveedores.append(item);
    }
  }

  function aplicarDatos(nuevos, nuevaFuente, descripcion) {
    contratos = nuevos;
    fuente = nuevaFuente;
    anios = [...new Set(contratos.map(contrato => contrato.anio))].sort((a, b) => a - b);
    reiniciarSelect(form.elements.municipio, "Todos");
    reiniciarSelect(form.elements.anio, "Todos");
    for (const campo of ["municipio", "anio"]) {
      const valores = [...new Set(contratos.map(contrato => contrato[campo]))].sort();
      for (const valor of valores) form.elements[campo].add(new Option(valor, valor));
    }
    casoSevilla.hidden = !contratos.some(contrato => contrato.municipio === "Sevilla");
    volverMuestra.hidden = fuente === "muestra";
    fuenteActual.textContent = `Viendo: ${descripcion}`;
    dibujarMunicipios();
  }

  function actualizarKpis(visibles) {
    const resumen = resumir(visibles);
    kpiTotal.textContent = `${entero.format(resumen.cantidad)} / ${entero.format(contratos.length)}`;
    kpiMonto.textContent = millones(resumen.montoTotal);
    kpiMonto.title = moneda.format(resumen.montoTotal);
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
        ? `${ultimo.anio} y ${primero.anio} suman el mismo valor en ${nombreFuente()}.`
        : `${ultimo.anio} suma ${moneda.format(Math.abs(delta))} ${delta > 0 ? "más" : "menos"} que ${primero.anio} en ${nombreFuente()}.`;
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
      detalle.textContent = `${entero.format(fila.cantidad)} ${fila.cantidad === 1 ? "contrato" : "contratos"} · ${moneda.format(fila.montoTotal)}`;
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

  function crearFicha(contrato) {
    const ficha = document.createElement("article");
    ficha.id = contrato.id;

    const meta = document.createElement("div");
    meta.className = "meta-row";
    const badges = [
      [`${contrato.municipio}, ${contrato.departamento}`, "badge"],
      [String(contrato.anio), "badge"],
    ];
    if (contrato.modalidad) badges.push([contrato.modalidad, "badge modalidad"]);
    if (contrato.diasAdicionados > 0) badges.push([`+${contrato.diasAdicionados} días adicionados`, "badge alerta"]);
    badges.push([moneda.format(contrato.valorCop), "badge valor"], [contrato.id, "badge id"]);
    for (const [texto, clase] of badges) {
      const badge = document.createElement("span");
      badge.className = clase;
      badge.textContent = texto;
      meta.append(badge);
    }

    const titulo = document.createElement("h2");
    titulo.textContent = contrato.objeto;

    const entidad = document.createElement("p");
    entidad.className = "entidad";
    entidad.textContent = contrato.proveedor
      ? `${contrato.entidad} → ${contrato.proveedor}`
      : contrato.entidad;

    const enlaces = document.createElement("div");
    enlaces.className = "links";
    if (contrato.urlFuente) {
      const evidencia = crearEnlaceExterno(contrato.urlFuente, "Abrir proceso en SECOP ↗");
      evidencia.className = "fuente-principal";
      enlaces.append(evidencia);
    }
    const fichaFuente = crearEnlaceExterno(urlRegistroOficial(contrato.id), "Ver registro oficial por ID ↗");
    const compartir = document.createElement("a");
    compartir.href = `#${encodeURIComponent(contrato.id)}`;
    compartir.textContent = "Enlace a este resultado";
    enlaces.append(fichaFuente, compartir);

    ficha.append(meta, titulo, entidad, enlaces);
    return ficha;
  }

  function guardarEnUrl(filtros) {
    const url = new URL(location.href);
    url.hash = "";
    for (const [campo, valor] of Object.entries({ ...filtros, orden: orden.value })) {
      if (valor) url.searchParams.set(campo, valor);
      else url.searchParams.delete(campo);
    }
    for (const campo of ["dep", "mun", "desde", "hasta"]) url.searchParams.delete(campo);
    if (fuente === "vivo") {
      url.searchParams.set("dep", consulta.elements.departamento.value);
      url.searchParams.set("mun", consulta.elements.municipio.value);
      url.searchParams.set("desde", consulta.elements.desde.value);
      url.searchParams.set("hasta", consulta.elements.hasta.value);
    }
    history.replaceState(null, "", url);
  }

  function dibujar(actualizarUrl = false, reiniciarPaginas = true) {
    const filtros = Object.fromEntries(campos.map(campo => [campo, form.elements[campo]?.value ?? ""]));
    const camposRango = [form.elements.min, form.elements.max];
    if (reiniciarPaginas) mostrar = POR_PAGINA;
    resultados.replaceChildren();
    comparaciones.replaceChildren();
    variacion.textContent = "";
    verMas.hidden = true;
    for (const boton of listaMunicipios.children) {
      boton.setAttribute("aria-pressed", String(boton.dataset.municipio === filtros.municipio));
    }

    try {
      if (camposRango.some(campo => campo.validity.badInput)) {
        throw new RangeError("Los valores mínimo y máximo deben ser numéricos.");
      }
      const visibles = filtrar(contratos, filtros);
      errorRango.hidden = true;
      errorRango.textContent = "";
      for (const campo of camposRango) campo.removeAttribute("aria-invalid");
      if (orden.value) visibles.sort(ordenamientos[orden.value]);
      if (actualizarUrl) guardarEnUrl(filtros);

      descargar.disabled = visibles.length === 0;
      actualizarKpis(visibles);
      dibujarSenales(visibles, filtros);
      dibujarComparacion(filtros);
      const mostrados = Math.min(mostrar, visibles.length);
      estado.textContent = visibles.length
        ? `Mostrando ${entero.format(mostrados)} de ${entero.format(visibles.length)} contratos que coinciden (${entero.format(contratos.length)} en ${nombreFuente()}).`
        : `Ningún contrato de ${nombreFuente()} coincide con estos filtros.`;

      if (!visibles.length) {
        const vacio = document.createElement("div");
        vacio.className = "empty";
        const mensaje = document.createElement("p");
        mensaje.textContent = "Para ampliar la búsqueda, ajusta los filtros o límpialos.";
        vacio.append(mensaje);

        if (Object.values(filtros).some(Boolean)) {
          const limpiar = document.createElement("button");
          limpiar.type = "button";
          limpiar.className = "secondary";
          limpiar.textContent = "Limpiar filtros";
          limpiar.addEventListener("click", () => {
            form.reset();
            panelFiltros.open = true;
            form.elements.texto.focus();
          });
          vacio.append(limpiar);
        }

        resultados.append(vacio);
        return visibles;
      }

      for (const contrato of visibles.slice(0, mostrar)) resultados.append(crearFicha(contrato));
      verMas.hidden = visibles.length <= mostrar;
      return visibles;
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      errorRango.textContent = error.message;
      errorRango.hidden = false;
      panelFiltros.open = true;
      for (const campo of camposRango) campo.setAttribute("aria-invalid", "true");
      descargar.disabled = true;
      actualizarKpis([]);
      seccionSenales.hidden = true;
      estado.textContent = error.message;
      alcance.textContent = "Corrige el rango de valor para comparar.";
      return false;
    }
  }

  // Consulta en vivo
  const anioActual = new Date().getFullYear();
  for (const departamento of DEPARTAMENTOS) consulta.elements.departamento.add(new Option(departamento, departamento));
  for (let anio = anioActual; anio >= PRIMER_ANIO; anio--) {
    consulta.elements.desde.add(new Option(anio, anio));
    consulta.elements.hasta.add(new Option(anio, anio));
  }
  consulta.elements.desde.value = String(anioActual - 1);
  consulta.elements.hasta.value = String(anioActual);

  async function llenarMunicipios(departamento, seleccionado = "") {
    const solicitud = ++solicitudMunicipios;
    const selector = consulta.elements.municipio;
    reiniciarSelect(selector, departamento ? "Cargando municipios…" : "Primero elige el departamento");
    selector.disabled = true;
    if (!departamento) return false;
    try {
      const municipios = await cargarMunicipios(departamento);
      if (solicitud !== solicitudMunicipios) return false;
      reiniciarSelect(selector, "Elige…");
      for (const municipio of municipios) selector.add(new Option(municipio, municipio));
      selector.disabled = false;
      if (seleccionado) selector.value = seleccionado;
      return true;
    } catch {
      if (solicitud === solicitudMunicipios) reiniciarSelect(selector, "No pudimos cargar los municipios");
      return false;
    }
  }

  async function consultarVivo(filtrosIniciales = {}) {
    const parametros = Object.fromEntries(new FormData(consulta));
    consultaActiva?.abort();
    const controlador = new AbortController();
    consultaActiva = controlador;
    const boton = consulta.querySelector("button[type=submit]");
    boton.disabled = true;
    boton.textContent = "Consultando…";
    consulta.setAttribute("aria-busy", "true");
    fuenteActual.textContent = `Consultando ${parametros.municipio} en Datos Abiertos…`;
    try {
      const señal = controlador.signal;
      const nuevos = await cargarContratos(parametros, señal);
      if (señal.aborted) return;
      ultimaConsulta = parametros;
      resumenDepartamento = null;
      cargarResumenDepartamento(parametros, señal)
        .then(resumen => {
          if (ultimaConsulta !== parametros) return;
          resumenDepartamento = resumen;
          dibujarDepartamento();
        })
        .catch(error => {
          if (error.name !== "AbortError" && ultimaConsulta === parametros) {
            notaDepartamento.textContent = "No pudimos calcular la comparación con el departamento.";
          }
        });
      const tope = nuevos.length >= LIMITE_CONTRATOS ? ` (los ${entero.format(LIMITE_CONTRATOS)} más recientes)` : "";
      const periodo = parametros.desde === parametros.hasta ? parametros.desde : `${parametros.desde}–${parametros.hasta}`;
      aplicarDatos(nuevos, "vivo", `${entero.format(nuevos.length)} contratos de ${parametros.municipio}, ${parametros.departamento}, firmados en ${periodo}${tope}. Fuente: SECOP II en vivo.`);
      for (const campo of campos) form.elements[campo].value = filtrosIniciales[campo] ?? "";
      orden.value = filtrosIniciales.orden ?? "";
      dibujar(true);
    } catch (error) {
      if (controlador.signal.aborted || error.name === "AbortError") return;
      fuenteActual.textContent = error instanceof RangeError
        ? error.message
        : "No pudimos consultar Datos Abiertos en este momento. Intenta de nuevo en unos segundos.";
    } finally {
      if (consultaActiva === controlador) {
        boton.disabled = false;
        boton.textContent = "Consultar";
        consulta.removeAttribute("aria-busy");
      }
    }
  }

  consulta.elements.departamento.addEventListener("change", event => llenarMunicipios(event.target.value));
  consulta.addEventListener("submit", event => {
    event.preventDefault();
    consultarVivo();
  });
  async function consultarAtajo(departamento, municipio) {
    consulta.elements.departamento.value = departamento;
    const cargados = await llenarMunicipios(departamento, municipio);
    if (!cargados || consulta.elements.municipio.value !== municipio) return;
    const reducirMovimiento = matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.querySelector("#fuente").scrollIntoView({
      behavior: reducirMovimiento ? "instant" : "smooth",
      block: "start",
    });
    await consultarVivo();
  }
  for (const atajo of document.querySelectorAll("#atajos button")) {
    atajo.addEventListener("click", () => consultarAtajo(atajo.dataset.dep, atajo.dataset.mun));
  }

  volverMuestra.addEventListener("click", () => {
    consultaActiva?.abort();
    ultimaConsulta = null;
    resumenDepartamento = null;
    aplicarDatos(muestra, "muestra", "muestra verificada de 18 contratos.");
    for (const campo of campos) form.elements[campo].value = "";
    orden.value = "";
    dibujar(true);
  });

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
  verMas.addEventListener("click", () => {
    mostrar += POR_PAGINA;
    dibujar(false, false);
  });
  casoSevilla.addEventListener("click", () => {
    clearTimeout(actualizacion);
    for (const campo of campos) form.elements[campo].value = "";
    form.elements.municipio.value = "Sevilla";
    orden.value = "";
    dibujar(true);
  });
  descargar.addEventListener("click", () => {
    clearTimeout(actualizacion);
    const visibles = dibujar(true, false);
    if (!visibles?.length) return;

    const url = URL.createObjectURL(new Blob([crearCsv(visibles)], { type: "text/csv;charset=utf-8" }));
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = "contratos-a-la-vista-evidencia.csv";
    document.body.append(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    estado.textContent = `CSV preparado con ${entero.format(visibles.length)} ${visibles.length === 1 ? "contrato" : "contratos"} y sus fuentes oficiales.`;
  });
  document.querySelector("#copiar").addEventListener("click", async () => {
    clearTimeout(actualizacion);
    if (!dibujar(true, false)) return;
    const url = new URL(location.href);
    url.hash = "";
    try {
      await navigator.clipboard.writeText(url.href);
      estado.textContent = "Enlace de consulta copiado al portapapeles.";
    } catch {
      estado.textContent = "Puedes copiar el enlace directamente de la barra de direcciones.";
    }
  });

  function irAlAncla() {
    if (!location.hash) return;
    let id;
    try {
      id = decodeURIComponent(location.hash.slice(1));
    } catch (error) {
      if (!(error instanceof URIError)) throw error;
      return;
    }
    document.getElementById(id)?.scrollIntoView();
  }

  // Estado inicial: la muestra, o la consulta en vivo guardada en el enlace.
  const parametros = new URLSearchParams(location.search);
  const filtrosIniciales = Object.fromEntries([...campos, "orden"].map(campo => [campo, parametros.get(campo) ?? ""]));
  if (!Object.hasOwn(ordenamientos, filtrosIniciales.orden)) filtrosIniciales.orden = "";
  aplicarDatos(muestra, "muestra", "muestra verificada de 18 contratos.");

  const dep = parametros.get("dep");
  const mun = parametros.get("mun");
  if (dep && mun && DEPARTAMENTOS.includes(dep)) {
    consulta.elements.departamento.value = dep;
    for (const campo of ["desde", "hasta"]) {
      const valor = parametros.get(campo);
      if (valor && [...consulta.elements[campo].options].some(opcion => opcion.value === valor)) consulta.elements[campo].value = valor;
    }
    const cargados = await llenarMunicipios(dep, mun);
    if (cargados && consulta.elements.municipio.value === mun) {
      await consultarVivo(filtrosIniciales);
      irAlAncla();
      return;
    }
  }

  for (const campo of campos) form.elements[campo].value = filtrosIniciales[campo];
  orden.value = filtrosIniciales.orden;
  dibujar();
  // Sin consulta en el enlace, mostramos Sevilla en vivo; si la API falla, queda la muestra.
  if (!location.search && !location.hash) {
    consulta.elements.departamento.value = "Valle del Cauca";
    const cargados = await llenarMunicipios("Valle del Cauca", "Sevilla");
    if (cargados && consulta.elements.municipio.value === "Sevilla") {
      await consultarVivo();
      if (fuente === "muestra") fuenteActual.textContent = "Viendo: muestra verificada de 18 contratos. La consulta en vivo no respondió; puedes intentarlo de nuevo.";
    }
    return;
  }
  irAlAncla();
}

if (typeof document !== "undefined") {
  montar().catch(() => {
    document.querySelector("#estado").textContent = "No pudimos cargar la muestra. Vuelve a intentar desde un servidor web.";
  });
}
