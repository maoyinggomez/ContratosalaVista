# Checklist de la demo

Desde la raíz del repositorio, ejecuta `node --test` con Node.js 20 o posterior. Inicia `python3 -m http.server 8000` y abre la página local. Cuando el despliegue esté disponible, repite el recorrido con el enlace público en una ventana privada. [Página local](http://localhost:8000/) · [GitHub Pages](https://maoyinggomez.github.io/ContratosalaVista/)

- [ ] La página inicial redirige a `/demo/`. Sin parámetros en el enlace, la demo consulta Sevilla en vivo; con **Volver a la muestra** carga la muestra, muestra el conteo y ofrece opciones de municipio y año. Anota el total inicial para comprobarlo al limpiar los filtros.
- [ ] Selecciona **Sevilla** y **2025** y espera a que el listado se actualice. Las fichas visibles corresponden a ese municipio y año, y el conteo coincide con el número de fichas.
- [ ] Con el municipio y el año anteriores, aplica un mínimo de **23000000** y un máximo de **26000000** COP. Con la muestra incluida deben aparecer dos fichas por **23.000.000** y **26.000.000** COP. El resumen muestra dos contratos, **49.000.000** COP y un municipio. Si cambia la muestra, usa como límites dos valores presentes en ese municipio y año y verifica las fichas y su suma.
- [ ] Copia el ID de una de las fichas visibles en el campo de búsqueda y espera a que cambien los resultados. Queda solo esa ficha y el valor acumulado coincide con su valor.
- [ ] Pulsa **Copiar consulta** y ábrelo en otra pestaña. Se restauran los filtros y se ven las mismas fichas.
- [ ] En la ficha filtrada, abre **Ver registro oficial por ID** y comprueba en la nueva pestaña que el ID y el valor coincidan con la ficha. Comprueba también que **Abrir proceso en SECOP** se abra en otra pestaña y lleve al proceso asociado.
- [ ] Intercambia los valores mínimo y máximo y espera la actualización. Aparece el mensaje que indica que el mínimo debe ser menor o igual al máximo y se ocultan las fichas anteriores.
- [ ] Aplica un rango válido sin coincidencias para el municipio y año elegidos. Aparece el mensaje de que ningún contrato coincide.
- [ ] Pulsa **Limpiar filtros**. El municipio y el año vuelven a **Todos**, la búsqueda y los valores quedan vacíos, la URL pierde los parámetros de filtro y se recupera el conteo inicial.

- [ ] En un ancho de 375 px, abre y cierra **Filtros**. El comparador se puede alcanzar con **Comparar años** y la página se mantiene dentro del ancho de la pantalla.
- [ ] Pulsa **Probar con Sevilla** y selecciona **2025** en el comparador. La barra muestra **En el listado**, el foco pasa a la primera ficha y **Abrir proceso en SECOP** se distingue de los otros enlaces.

- [ ] Con Sevilla y 2025 seleccionados, descarga la evidencia. El CSV contiene tres filas de datos y ambos enlaces oficiales por registro. Al buscar algo sin coincidencias, el botón de descarga queda desactivado.

## Consulta en vivo

- [ ] En **Consulta en vivo**, elige **Valle del Cauca**; el selector de municipio se llena. Elige **Sevilla**, deja 2025–2026 y pulsa **Consultar**. El texto de estado indica cuántos contratos llegaron y que la fuente es SECOP II en vivo.
- [ ] Aparece **Señales para revisar** con el porcentaje de contratación directa, los contratos con días adicionados y los proveedores con más valor. Al pulsar un proveedor, el listado se filtra por su nombre.
- [ ] Copia el enlace y ábrelo en otra pestaña: se repite la misma consulta con los mismos filtros.
- [ ] Si hay más de 60 resultados aparece **Ver más contratos**. **Volver a la muestra** recupera los 18 contratos verificados.
- [ ] Los botones **Prueba con** de la portada consultan cada municipio. En **Señales para revisar** aparecen el resumen en lenguaje sencillo, el reparto por modalidad y la comparación con el departamento, con el municipio consultado resaltado.
