"""Valida la integridad y trazabilidad de la muestra de contratos SECOP II."""
import json
import re
import sys
from pathlib import Path

CAMPOS_OBLIGATORIOS = (
    "id",
    "municipio",
    "departamento",
    "anio",
    "entidad",
    "objeto",
    "valorCop",
    "urlFuente",
)
PATRON_ID = re.compile(r"^CO1\.PCCNTR\.\d+$")


def validar(ruta: Path) -> int:
    if not ruta.exists():
        print(f"ERROR: No existe el archivo {ruta}", file=sys.stderr)
        return 1

    try:
        datos = json.loads(ruta.read_text(encoding="utf-8"))
    except json.JSONDecodeError as error:
        print(f"ERROR: JSON inválido en {ruta}: {error}", file=sys.stderr)
        return 1

    if not isinstance(datos, list) or not datos:
        print("ERROR: La muestra debe ser una lista JSON no vacía.", file=sys.stderr)
        return 1

    errores = []
    ids_vistos = set()
    municipios = set()
    anios = set()
    monto_total = 0.0

    for indice, registro in enumerate(datos, start=1):
        if not isinstance(registro, dict):
            errores.append(f"Registro #{indice}: debe ser un objeto JSON.")
            continue

        for campo in CAMPOS_OBLIGATORIOS:
            if campo not in registro or registro[campo] in (None, ""):
                errores.append(f"Registro #{indice}: falta el campo obligatorio '{campo}'.")

        contrato_id = str(registro.get("id", ""))
        if not PATRON_ID.match(contrato_id):
            errores.append(f"Registro #{indice}: id inválido '{contrato_id}'.")
        elif contrato_id in ids_vistos:
            errores.append(f"Registro #{indice}: id duplicado '{contrato_id}'.")
        else:
            ids_vistos.add(contrato_id)

        anio = registro.get("anio")
        if not isinstance(anio, int) or not (2015 <= anio <= 2030):
            errores.append(f"Registro #{indice} ({contrato_id}): año inválido '{anio}'.")
        else:
            anios.add(anio)

        valor = registro.get("valorCop")
        if not isinstance(valor, (int, float)) or isinstance(valor, bool) or valor <= 0:
            errores.append(f"Registro #{indice} ({contrato_id}): valorCop debe ser numérico positivo.")
        else:
            monto_total += float(valor)

        url = str(registro.get("urlFuente", ""))
        if not url.startswith("https://"):
            errores.append(f"Registro #{indice} ({contrato_id}): urlFuente debe iniciar con https://.")

        if registro.get("municipio"):
            municipios.add(str(registro["municipio"]))

    if errores:
        print("Se encontraron errores en la muestra:", file=sys.stderr)
        for error in errores:
            print(f"- {error}", file=sys.stderr)
        return 1

    print(f"OK: {len(datos)} contratos válidos en {ruta}")
    print(f"Municipios ({len(municipios)}): {', '.join(sorted(municipios))}")
    print(f"Años: {', '.join(str(a) for a in sorted(anios))}")
    print(f"Monto acumulado: COP {monto_total:,.0f}")
    return 0


def main() -> int:
    ruta_por_defecto = Path(__file__).resolve().parent.parent / "demo" / "muestra.json"
    ruta = Path(sys.argv[1]) if len(sys.argv) > 1 else ruta_por_defecto
    return validar(ruta)


if __name__ == "__main__":
    raise SystemExit(main())
