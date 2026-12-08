"""Consulta en vivo el historial de un contrato SECOP II con Croma."""
import argparse
import json
import os
import re
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("contract_id", help="Identificador CO1.PCCNTR del contrato")
    args = parser.parse_args()
    if not re.fullmatch(r"CO1\.PCCNTR\.\d+", args.contract_id):
        parser.error("Usa un identificador SECOP II como CO1.PCCNTR.6794799.")
    key = os.environ.get("CROMA_API_KEY")
    if not key:
        parser.exit(1, "Define CROMA_API_KEY en tu entorno antes de consultar.\n")

    request = Request(
        "https://api.croma.run/co/secop/contract/v1",
        data=json.dumps({"contract_id": args.contract_id}).encode(),
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urlopen(request, timeout=25) as response:
            payload = json.load(response)
    except HTTPError as error:
        parser.exit(1, f"Croma devolvió HTTP {error.code}. Revisa acceso y créditos.\n")
    except (URLError, TimeoutError, ValueError):
        parser.exit(1, "No se pudo leer la respuesta de Croma.\n")

    if not isinstance(payload, dict) or not isinstance(payload.get("found"), bool):
        parser.exit(1, "La respuesta de Croma no tiene el formato esperado.\n")
    if not payload["found"]:
        parser.exit(1, "Croma no encontró ese contrato.\n")

    print(f"Contrato SECOP II: {args.contract_id}")
    for field, label in (
        ("additions", "Adiciones o modificaciones"),
        ("guarantees", "Garantías"),
        ("execution_items", "Elementos del plan de ejecución"),
    ):
        records = payload.get(field)
        if isinstance(records, list):
            qualifier = " (lista limitada)" if payload.get(f"{field}_capped") else ""
            print(f"{label}: {len(records)}{qualifier}")
        else:
            print(f"{label}: sin datos en la respuesta")


if __name__ == "__main__":
    main()
