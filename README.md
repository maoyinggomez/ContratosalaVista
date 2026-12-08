# Contratos a la Vista

Explora contratos públicos de Colombia y comparte la consulta exacta que produjo un resultado. Cada ficha conserva su identificador de SECOP II y ofrece un enlace al proceso y otro al registro oficial por ID.

## Probar la demo

Desde la raíz del repositorio, ejecuta `python3 -m http.server 8000` y abre [la demo local](http://localhost:8000/demo/). La demo funciona con la muestra incluida y sin credenciales.

1. Selecciona **Sevilla** y **2025**. Aplica los filtros y prueba un rango de valores.
2. Pulsa **Copiar enlace de consulta** y abre el enlace en otra pestaña. Se conservan los filtros aplicados.
3. Abre **Ver registro oficial por ID** y comprueba el identificador y el valor. **Abrir proceso en SECOP** lleva al proceso de compra asociado.

## Datos y alcance

La demo usa 18 registros del conjunto [SECOP II - Contratos Electrónicos](https://www.datos.gov.co/Gastos-Gubernamentales/SECOP-II-Contratos-Electr-nicos/jbjy-vk9h). Se tomaron tres registros por cada combinación de Sevilla, Caicedonia y Tuluá con los años de firma 2024 y 2025, ordenados por fecha de firma descendente y con valor positivo y URL oficial de proceso. Se extrajeron el 7 de diciembre de 2026, hora de Colombia. Es una muestra ilustrativa. El municipio corresponde a la entidad contratante y el valor corresponde al campo valor del contrato. Los resultados y su conteo solo cubren la muestra.

Los campos de datos son `id`, `municipio`, `departamento`, `anio`, `entidad`, `objeto`, `valorCop` y `urlFuente`. La demo de integración usa `demo/muestra.json`. El archivo `data/contratos.json` queda disponible para el flujo de datos del equipo.

## Consulta en vivo con Croma

Como extensión opcional, el script de terminal consulta el [detalle de un contrato SECOP II en Croma](https://docs.usecroma.com/guides/colombia/secop) y muestra cuántas adiciones o modificaciones, garantías y elementos del plan de ejecución devuelve la fuente. Requiere una clave de Croma en la variable de entorno `CROMA_API_KEY` y consume créditos. La clave se usa solo desde el entorno local.

```bash
python3 scripts/consultar_croma.py CO1.PCCNTR.7433684
```

## Equipo

| Persona | Responsabilidad |
| --- | --- |
| Yangli | Datos y trazabilidad |
| Guiller | Interfaz |
| Yeison | Filtros y pruebas |
| Mao Ying | Integración, demo y postulación |
