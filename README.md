# ContratosalaVista
Explora contratos públicos de Colombia por municipio, año y valor. Verifica cada registro en su fuente oficial.

## Ejecutar en local

Con Python 3, ejecuta `python -m http.server 8000` desde la raíz del repositorio y abre [http://localhost:8000](http://localhost:8000).

## Datos

La muestra se guarda en `data/contratos.json`. Cada registro tendrá los campos `id`, `municipio`, `departamento`, `anio`, `entidad`, `objeto`, `valorCop` y `urlFuente`. El año y el valor en pesos colombianos se guardan como números. El enlace debe permitir verificar el contrato correspondiente.
