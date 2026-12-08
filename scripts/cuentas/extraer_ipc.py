"""
Extrae el IPC nacional (nivel general, base diciembre 2016 = 100) de la serie del INDEC.

Uso:
  python scripts/cuentas/extraer_ipc.py serie_ipc_divisiones.csv > datos/cuentas-de-corrientes/ipc-indec.json

La planilla oficial está en https://www.indec.gob.ar/ftp/cuadros/economia/serie_ipc_divisiones.csv
(separador «;», decimales con coma). Se usa la región «Nacional», código 0 (nivel general).
"""
import csv
import json
import sys

sys.stdout.reconfigure(encoding="utf-8")
URL = "https://www.indec.gob.ar/ftp/cuadros/economia/serie_ipc_divisiones.csv"


def main():
    ruta = sys.argv[1]
    with open(ruta, encoding="latin-1", newline="") as f:
        filas = list(csv.DictReader(f, delimiter=";"))
    serie = {}
    for r in filas:
        if r["Codigo"] == "0" and r["Region"] == "Nacional":
            p = r["Periodo"]
            serie[f"{p[:4]}-{p[4:]}"] = round(float(r["Indice_IPC"].replace(",", ".")), 4)
    if not serie:
        sys.exit("No encontré la serie Nacional / código 0")
    meses = sorted(serie)
    print(json.dumps({
        "fuente": "INDEC · Índice de precios al consumidor, total nacional, nivel general",
        "base": "diciembre 2016 = 100",
        "url": URL,
        "desde": meses[0],
        "hasta": meses[-1],
        "mensual": {m: serie[m] for m in meses},
    }, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
