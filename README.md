# Contratos a la Vista

Explora los contratos públicos de cualquier municipio de Colombia, mira señales que vale la pena revisar y comparte la consulta exacta que produjo un resultado. Cada ficha conserva su identificador de SECOP II y ofrece un enlace al proceso y otro al registro oficial por ID.

En municipios pequeños los datos de contratación existen, pero casi nadie sabe consultarlos. Contratos a la Vista los vuelve legibles para cualquier ciudadano, veeduría o periodista.

- **Demo en vivo (GitHub Pages):** [maoyinggomez.github.io/ContratosalaVista](https://maoyinggomez.github.io/ContratosalaVista/)

![Vista previa de Contratos a la Vista](demo/preview.png)

## Por qué importa

**La información ya es pública por ley; el problema es leerla.**

- La Ley 1150 de 2007 (art. 3) y el Decreto 1082 de 2015 (art. 2.2.1.1.1.7.1) obligan a las entidades estatales a publicar en el SECOP los documentos y actos de sus procesos de contratación dentro de los tres días siguientes a su expedición.
- La Ley 1712 de 2014 (Transparencia y Acceso a la Información Pública) refuerza ese deber de publicidad.
- La Ley 850 de 2003 le da a las veedurías ciudadanas la función de vigilar que la contratación se haga conforme a la ley.

El SECOP II está en datos abiertos, pero consultarlo exige saber de APIs, filtros y miles de filas. Contratos a la Vista convierte esa obligación de publicar en información que una persona sin formación técnica puede usar.

| Quién lo usa | Qué decisión le ayuda a tomar |
| --- | --- |
| Veedurías ciudadanas | Qué contratos del municipio revisar primero y con qué evidencia oficial pedir explicaciones. |
| Concejales y personerías | Cómo se compara la contratación directa del municipio con la del resto del departamento. |
| Periodistas locales | Qué proveedores concentran el valor y dónde está el documento oficial para verificar. |
| Ciudadanía | Qué contrató su alcaldía este año, explicado en lenguaje sencillo. |

**Principio de diseño:** la herramienta señala patrones y enlaza la fuente oficial de cada dato; nunca acusa. Así se evita que una cifra fuera de contexto, o un resumen generado por IA, se presente como prueba.

## Consulta en vivo

En **Consulta en vivo** eliges departamento, municipio y rango de años. La demo pide los contratos directamente a la API pública de [SECOP II en Datos Abiertos Colombia](https://www.datos.gov.co/Gastos-Gubernamentales/SECOP-II-Contratos-Electr-nicos/jbjy-vk9h), sin servidor propio ni claves (hasta 2.000 contratos por consulta, los más recientes primero). El enlace de la página guarda la consulta, así que se puede compartir.

Al abrir la demo se consulta Sevilla en vivo; si la API no responde, queda la muestra verificada. En la portada hay accesos rápidos a Sevilla, Caicedonia, Tuluá y Zarzal.

Ejemplo: [Sevilla, Valle del Cauca, 2025–2026](https://maoyinggomez.github.io/ContratosalaVista/demo/?dep=Valle+del+Cauca&mun=Sevilla&desde=2025&hasta=2026).

## Señales para revisar

Con los datos en vivo, la demo calcula sobre los contratos filtrados:

- **Contratación directa**: qué parte de los contratos y del valor se adjudicó sin competencia.
- **Días adicionados**: cuántos contratos ampliaron su plazo.
- **Proveedores con más valor**: quiénes concentran más dinero con más de un contrato. Al pulsar un nombre se ven sus contratos.
- **Cómo se contrató**: reparto de los contratos por modalidad.
- **Comparado con el departamento**: el porcentaje de contratación directa del municipio frente a los demás municipios del departamento (con al menos 30 contratos), calculado por la API con una consulta agrupada, sin descargar cada contrato.
- **En pocas palabras**: un resumen en lenguaje sencillo que cualquier persona puede leer en voz alta.

Son patrones que vale la pena mirar en la fuente oficial, **no prueba de irregularidades**. La contratación directa, por ejemplo, es legal en muchos casos.

## Comparar con evidencia

Abre la demo y pulsa **Probar con Sevilla**. La comparación agrupa por año de firma los contratos que coinciden con el municipio, el texto y el rango de valor. Pulsa una barra anual para inspeccionar los registros que componen ese monto y abre el enlace oficial de uno de ellos. **Copiar consulta** conserva los filtros aplicados para otra persona que abra la demo publicada.

Con **Descargar evidencia (CSV)** puedes guardar los resultados visibles con sus valores en COP y ambos enlaces oficiales por fila. El archivo usa UTF-8 y punto y coma como separador. Los valores representan la muestra.

## Qué incluye

- **Consulta en vivo** de cualquier municipio de Colombia y **señales para revisar**.
- Muestra verificable con **18 contratos reales de SECOP II** de Sevilla, Caicedonia y Tuluá (2024 y 2025).
- Búsqueda por palabra clave, entidad, proveedor o identificador y filtros por municipio, año de firma y rango de valor en COP.
- Resumen dinámico de contratos visibles, valor acumulado filtrado y municipios en vista.
- Enlaces compartibles que conservan los filtros aplicados y enlaces directos en nueva pestaña hacia el proceso en SECOP y el registro oficial en Datos Abiertos Colombia.
- Script opcional para consultar el historial de un contrato en vivo con Croma.

## Probar en local

Desde la raíz del repositorio, ejecuta `python3 -m http.server 8000` y abre [http://localhost:8000](http://localhost:8000) (redirige automáticamente a `/demo/`). La demo funciona con la muestra incluida y sin credenciales.

1. Selecciona **Sevilla** y **2025**, aplica los filtros y prueba un rango de valores o una palabra clave.
2. Pulsa **Copiar consulta** y abre el enlace en otra pestaña para recuperar los filtros. Descarga el CSV para revisar las mismas filas en una hoja de cálculo.
3. Abre **Ver registro oficial por ID** y comprueba el identificador y el valor. **Abrir proceso en SECOP** lleva al proceso de compra asociado.

## Validación y pruebas

```bash
# Validar integridad y trazabilidad de la muestra SECOP II
python3 scripts/validar_muestra.py

# Ejecutar pruebas automatizadas de filtros, consulta en vivo, señales y evidencia (Node 20+)
node --test
```

## Datos y alcance

La muestra verificada usa 18 registros del conjunto [SECOP II - Contratos Electrónicos](https://www.datos.gov.co/Gastos-Gubernamentales/SECOP-II-Contratos-Electr-nicos/jbjy-vk9h). Se tomaron tres registros por cada combinación de Sevilla, Caicedonia y Tuluá con los años de firma 2024 y 2025, ordenados por fecha de firma descendente y con valor positivo y URL oficial de proceso. Se extrajeron el 7 de diciembre de 2026, hora de Colombia. Es una muestra ilustrativa. El municipio corresponde a la entidad contratante y el valor corresponde al campo valor del contrato. Los resultados y su conteo solo cubren la muestra.

Los campos de datos son `id`, `municipio`, `departamento`, `anio`, `entidad`, `objeto`, `valorCop` y `urlFuente`. La demo de integración usa `demo/muestra.json`. El archivo `data/contratos.json` queda disponible para el flujo de datos del equipo.

## Consulta en vivo con Croma

Como extensión opcional, el script de terminal consulta el [detalle de un contrato SECOP II en Croma](https://docs.usecroma.com/guides/colombia/secop) y muestra cuántas adiciones o modificaciones, garantías y elementos del plan de ejecución devuelve la fuente. Requiere una clave de Croma en la variable de entorno `CROMA_API_KEY` y consume créditos. La clave se usa solo desde el entorno local.

```bash
python3 scripts/consultar_croma.py CO1.PCCNTR.7433684
```

## Equipo

Proyecto de estudiantes de Tecnología en Desarrollo de Software, Universidad del Valle (sede Sevilla/Caicedonia).

| Persona | Responsabilidad |
| --- | --- |
| [Yang Li Gómez Uribe](https://github.com/yangligomez) | Datos y trazabilidad |
| [Guiller Sebastián Lasso Rendón](https://github.com/SebastianLasso) | Interfaz |
| [Yeison Andrés Villegas Pabón](https://github.com/yeisonpabon) | Filtros y pruebas |
| [Mao Ying Gómez Uribe](https://github.com/maoyinggomez) | Integración, consulta en vivo y demo |

## Licencia

Código abierto bajo licencia [MIT](LICENSE). Los datos provienen de fuentes públicas oficiales (SECOP II en Datos Abiertos Colombia) y conservan el enlace a su registro original.
