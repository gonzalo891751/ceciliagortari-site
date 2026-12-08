"""
Arma el índice de precios al consumidor para llevar pesos de cada año a pesos de hoy.

Uso:
  python scripts/cuentas/extraer_ipc.py serie_ipc_divisiones.csv --bcra inflacion_mensual_bcra.json > datos/cuentas-de-corrientes/ipc-indec.json

- Desde diciembre de 2016: IPC nacional del INDEC, nivel general, base diciembre 2016 = 100
  (https://www.indec.gob.ar/ftp/cuadros/economia/serie_ipc_divisiones.csv; separador «;», decimales con coma).
- Antes de diciembre de 2016 (opcional, --bcra): variación mensual del IPC según la serie «Inflación mensual»
  del Banco Central (variable 27 de https://api.bcra.gob.ar/estadisticas/v4.0/monetarias/27), que encadena el
  IPC del INDEC (Gran Buenos Aires hasta 2016). Se encadena hacia atrás desde diciembre 2016 = 100.
"""
import argparse
import csv
import json
import sys

sys.stdout.reconfigure(encoding="utf-8")
URL = "https://www.indec.gob.ar/ftp/cuadros/economia/serie_ipc_divisiones.csv"
URL_BCRA = "https://api.bcra.gob.ar/estadisticas/v4.0/monetarias/27"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("csv")
    ap.add_argument("--bcra", help="JSON de la API del BCRA, variable 27 (inflación mensual)")
    ap.add_argument("--desde", default="2004-12", help="primer mes del empalme")
    a = ap.parse_args()

    with open(a.csv, encoding="latin-1", newline="") as f:
        filas = list(csv.DictReader(f, delimiter=";"))
    serie = {}
    for r in filas:
        if r["Codigo"] == "0" and r["Region"] == "Nacional":
            p = r["Periodo"]
            serie[f"{p[:4]}-{p[4:]}"] = round(float(r["Indice_IPC"].replace(",", ".")), 4)
    if not serie or serie.get("2016-12") != 100:
        sys.exit("No encontré la serie Nacional / código 0 con diciembre 2016 = 100")

    tramos = [{"desde": "2016-12", "hasta": max(serie), "fuente": "INDEC, IPC nacional, nivel general (base diciembre 2016 = 100)", "url": URL}]
    if a.bcra:
        d = json.load(open(a.bcra, encoding="utf-8"))["results"][0]["detalle"]
        var = {x["fecha"][:7]: x["valor"] for x in d}
        mes = "2016-12"
        valor = 100.0
        while mes > a.desde:
            if mes not in var:
                sys.exit(f"Falta la variación de {mes} en la serie del BCRA")
            valor = valor / (1 + var[mes] / 100)
            y, m = map(int, mes.split("-"))
            y, m = (y - 1, 12) if m == 1 else (y, m - 1)
            mes = f"{y}-{m:02d}"
            serie[mes] = round(valor, 4)
        tramos.insert(0, {"desde": a.desde, "hasta": "2016-11",
                          "fuente": "IPC del INDEC (Gran Buenos Aires) encadenado con la variación mensual publicada por el BCRA, serie «Inflación mensual»",
                          "url": URL_BCRA})

    meses = sorted(serie)
    print(json.dumps({
        "fuente": "INDEC · Índice de precios al consumidor, nivel general",
        "base": "diciembre 2016 = 100",
        "url": URL,
        "desde": meses[0],
        "hasta": meses[-1],
        "tramos": tramos,
        "mensual": {m: serie[m] for m in meses},
    }, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
