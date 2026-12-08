"""
Coparticipación federal mensual de Corrientes, según la Dirección Nacional de Asuntos Provinciales (DNAP).

Uso:
  python scripts/cuentas/extraer_copa_mensual.py 2025=informacion_consolidada2025_5.xlsx 2026=informacion_consolidada_2026_8.xlsx ... \
      > datos/cuentas-de-corrientes/coparticipacion-mensual.json

Archivos: https://www.argentina.gob.ar/economia/sechacienda/asuntosprovinciales/ron
(«Información consolidada» de cada año, una hoja por mes). Para cada mes toma la fila «Corrientes» y suma:
  C.F.I. neta de Ley 26.075 (en 2005 y 2011, «Copartic. Federal de Impuestos Ley 23.548»)
  + Financiamiento Educativo Ley 26.075
  + Compensación Consenso Fiscal (desde 2018).
Unidad: las planillas hasta 2022 vienen en miles de pesos y desde 2023 en millones; el resultado sale en millones.
Si se agrega un archivo nuevo, se puede pasar con --existente para conservar los años ya extraídos.
Requiere xlrd (para .xls) y openpyxl (para .xlsx).
"""
import argparse
import json
import re
import sys

import openpyxl
import xlrd

sys.stdout.reconfigure(encoding="utf-8")
MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
PAGINA = "https://www.argentina.gob.ar/economia/sechacienda/asuntosprovinciales/ron"


def hojas(ruta):
    if ruta.lower().endswith(".xlsx"):
        wb = openpyxl.load_workbook(ruta, read_only=True, data_only=True)
        for n in wb.sheetnames:
            yield n, [list(r) for r in wb[n].iter_rows(values_only=True)]
    else:
        wb = xlrd.open_workbook(ruta)
        for sh in wb.sheets():
            yield sh.name, [sh.row_values(i) for i in range(sh.nrows)]


def mes_de(nombre):
    n = nombre.strip().lower()
    if n.startswith("cons"):
        return None
    for i, m in enumerate(MESES):
        if n.startswith(m[:3]):
            return i + 1
    return None


def texto(c):
    return "" if c is None else str(c).strip()


def extraer(anio, ruta):
    divisor = 1000.0 if anio <= 2022 else 1.0
    meses = {}
    for nombre, filas in hojas(ruta):
        m = mes_de(nombre)
        if not m:
            continue
        ip = next((i for i, r in enumerate(filas) if r and texto(r[0]).lower().startswith("buenos aires")), None)
        ic = next((i for i, r in enumerate(filas) if r and texto(r[0]).lower().startswith("corrientes")), None)
        if ip is None or ic is None:
            sys.exit(f"{anio} {nombre}: no encontré las filas de provincias")
        ncol = max(len(r) for r in filas[: ip + 1])
        cab = [" ".join(texto(filas[i][j]) for i in range(max(0, ip - 6), ip) if j < len(filas[i]) and texto(filas[i][j]) not in ("", "None")).lower()
               for j in range(ncol)]

        def col(pred):
            return next((j for j, h in enumerate(cab) if pred(h)), None)

        jc = col(lambda h: ("c.f.i" in h or "copartic" in h) and "subtotal" not in h)
        jf = col(lambda h: "financ" in h)
        jk = col(lambda h: "consenso" in h)
        if jc is None:
            sys.exit(f"{anio} {nombre}: no encontré la columna de coparticipación")
        fila = filas[ic]

        def valor(j):
            if j is None or j >= len(fila) or fila[j] in ("", None):
                return 0.0
            return float(fila[j]) / divisor

        cfi, fe, comp = valor(jc), valor(jf), valor(jk)
        meses[f"{anio}-{m:02d}"] = {"cfi": round(cfi, 3), "fe": round(fe, 3), "comp": round(comp, 3), "total": round(cfi + fe + comp, 3)}
    return meses


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("archivos", nargs="+", help="AAAA=ruta")
    ap.add_argument("--existente", help="JSON anterior para conservar años no pasados")
    a = ap.parse_args()
    datos = {}
    archivos = {}
    if a.existente:
        prev = json.load(open(a.existente, encoding="utf-8"))
        datos.update(prev["mensual"])
        archivos.update(prev.get("archivos", {}))
    for par in a.archivos:
        anio, ruta = par.split("=", 1)
        anio = int(anio)
        datos = {k: v for k, v in datos.items() if not k.startswith(f"{anio}-")}
        datos.update(extraer(anio, ruta))
        nombre = re.split(r"[\\/]", ruta)[-1]
        archivos[str(anio)] = f"https://www.argentina.gob.ar/sites/default/files/{nombre}"
    meses = sorted(datos)
    print(json.dumps({
        "fuente": "Ministerio de Economía · Dirección Nacional de Asuntos Provinciales · Recursos de Origen Nacional, información consolidada",
        "pagina": PAGINA,
        "provincia": "Corrientes",
        "unidad": "millones de pesos corrientes",
        "definicion": "Coparticipación federal: C.F.I. neta de Ley 26.075 + Financiamiento Educativo (Ley 26.075) + compensación del Consenso Fiscal. Transferencias del mes (base caja).",
        "desde": meses[0],
        "hasta": meses[-1],
        "archivos": dict(sorted(archivos.items())),
        "mensual": {k: datos[k] for k in meses},
    }, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
