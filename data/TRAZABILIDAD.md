# Trazabilidad de datos — Contratos a la Vista

Este documento describe el origen, la estructura y los criterios de verificación de la muestra de contratos almacenada en `data/contratos.json` (sincronizada con `demo/muestra.json`).

## Fuente oficial

- **Conjunto de datos:** [SECOP II - Contratos Electrónicos](https://www.datos.gov.co/Gastos-Gubernamentales/SECOP-II-Contratos-Electr-nicos/jbjy-vk9h) (Datos Abiertos Colombia, ID de recurso `jbjy-vk9h`).
- **Fecha de corte de extracción:** 7 de diciembre de 2026 (hora de Colombia).
- **Alcance:** Muestra ilustrativa de **18 contratos** del departamento del Valle del Cauca (3 registros por cada combinación de municipio y año).

## Distribución de la muestra

| Municipio | 2024 | 2025 | Total |
| --- | :---: | :---: | :---: |
| Caicedonia | 3 | 3 | 6 |
| Sevilla | 3 | 3 | 6 |
| Tuluá | 3 | 3 | 6 |
| **Total** | **9** | **9** | **18** |

- **Entidades contratantes incluidas (8):** Alcaldía de Caicedonia, IMDERCAI, Municipio de Sevilla, Concejo Municipio de Tuluá, Departamento Administrativo de Arte y Cultura - Alcaldía de Tuluá, Hospital Departamental Tomás Uribe Uribe ESE, Secretaría Municipal del Deporte y Recreación - Alcaldía de Tuluá y Secretaría de Hábitat e Infraestructura - Alcaldía de Tuluá.
- **Rango de valores:** desde `COP 1.600.000` hasta `COP 660.146.350`.
- **Monto acumulado total:** `COP 1.870.934.788`.

## Diccionario de campos

| Campo | Tipo | Regla de validación |
| --- | --- | --- |
| `id` | `string` | Único, coincide con el patrón `^CO1\.PCCNTR\.\d+$` |
| `municipio` | `string` | Municipio de la entidad contratante (no vacío) |
| `departamento` | `string` | Departamento de la entidad contratante (no vacío) |
| `anio` | `integer` | Año de firma entre `2015` y `2030` |
| `entidad` | `string` | Nombre oficial de la entidad contratante |
| `objeto` | `string` | Descripción oficial del objeto contractual |
| `valorCop` | `number` | Valor del contrato en pesos colombianos (`> 0`) |
| `urlFuente` | `string` | Enlace `https://` al proceso asociado en SECOP II |

## Verificación independiente de cada registro

Cada contrato puede verificarse de dos formas:

1. **Registro oficial por ID en Datos Abiertos (JSON):**
   `https://www.datos.gov.co/resource/jbjy-vk9h.json?id_contrato=<ID_CONTRATO>`
2. **Proceso de compra asociado en SECOP II:**
   URL almacenada en el campo `urlFuente`.

## Validación automatizada

```bash
python3 scripts/validar_muestra.py data/contratos.json
python3 scripts/validar_muestra.py demo/muestra.json
```
