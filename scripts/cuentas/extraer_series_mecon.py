"""
Extrae las series anuales 2005-AAAA de la Secretaría de Hacienda de la Nación para una provincia.

Uso:
  python scripts/cuentas/extraer_series_mecon.py aif serie_aif-apnf-2025.xlsx --url URL > datos/cuentas-de-corrientes/serie-mecon/clasificacion-economica.json
  python scripts/cuentas/extraer_series_mecon.py funciones serie_ff-apnf_2.xlsx --url URL > datos/cuentas-de-corrientes/serie-mecon/finalidad-funcion.json

- «aif»: Ejecución presupuestaria provisoria, APNF, cuarto trimestre acumulado (esquema ahorro-inversión).
- «funciones»: Gasto por finalidad y función, APNF.
Toma la hoja «Corrientes», la fila de años y cada rubro con su fila de origen. Falla si cambió el formato.
Requiere openpyxl.
"""
import argparse
import json
import re
import sys

import openpyxl

sys.stdout.reconfigure(encoding="utf-8")


def limpiar(t):
    t = str(t).replace("\xa0", " ")
    t = re.sub(r"\s+", " ", t).strip()
    t = re.sub(r"^[.\-]+\s*", "", t).strip()
    return t


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("tipo", choices=["aif", "funciones"])
    ap.add_argument("xlsx")
    ap.add_argument("--url", required=True)
    ap.add_argument("--hoja", default="Corrientes")
    a = ap.parse_args()

    wb = openpyxl.load_workbook(a.xlsx, read_only=True, data_only=True)
    if a.hoja not in wb.sheetnames:
        sys.exit(f"No está la hoja {a.hoja}: {wb.sheetnames}")
    ws = wb[a.hoja]
    filas = list(ws.iter_rows(values_only=True))
    fila_anios = None
    for i, r in enumerate(filas):
        if r and r[0] and str(r[0]).strip().upper() in ("CONCEPTO", "FINALIDAD Y FUNCION", "FINALIDAD Y FUNCIÓN"):
            fila_anios = i
            break
    if fila_anios is None:
        sys.exit("No encontré la fila de años (CONCEPTO / FINALIDAD Y FUNCION)")
    anios = [int(x) for x in filas[fila_anios][1:] if isinstance(x, (int, float))]
    if not anios or anios != list(range(anios[0], anios[0] + len(anios))):
        sys.exit(f"Años inesperados: {anios}")

    rubros = []
    notas = []
    for i, r in enumerate(filas[fila_anios + 1:], start=fila_anios + 2):
        if not r or r[0] is None:
            continue
        rot = str(r[0])
        valores = r[1:1 + len(anios)]
        if all(v is None for v in valores):
            if rot.strip().lower().startswith("nota"):
                notas.append(limpiar(rot))
            continue
        if any(not isinstance(v, (int, float)) for v in valores):
            sys.exit(f"Fila {i} ({rot}) con celdas no numéricas")
        sangria = len(rot) - len(rot.lstrip(" "))
        rubros.append({
            "fila": i,
            "rotulo": limpiar(rot),
            "sangria": sangria,
            "valores": [round(float(v), 2) for v in valores],
        })

    titulo = " · ".join(limpiar(r[0]) for r in filas[:fila_anios] if r and r[0])
    out = {
        "fuente": "Secretaría de Hacienda de la Nación · Dirección Nacional de Asuntos Provinciales",
        "cuadro": "Ejecución presupuestaria provisoria, APNF, cuarto trimestre acumulado" if a.tipo == "aif" else "Gasto por finalidad y función, APNF",
        "titulo_planilla": titulo,
        "provincia": "Corrientes",
        "hoja": a.hoja,
        "unidad": "millones de pesos corrientes",
        "url": a.url,
        "anios": anios,
        "notas": notas,
        "rubros": rubros,
    }
    print(json.dumps(out, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
