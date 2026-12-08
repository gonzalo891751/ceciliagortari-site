"""
Extrae el salario docente de una provincia de las series de la CGECSE / CECE (Ministerio de Educación).

Cargo testigo: maestro de grado de educación primaria, jornada simple, 10 años de antigüedad (MG10).
Valores trimestrales (marzo, junio, septiembre y diciembre) desde 2003, en pesos corrientes.

Uso:
  python scripts/cuentas/extraer_salario_docente.py 1._salario_bruto_mg10_0.xlsx 2._salario_de_bolsillo_mg10_2.xlsx 5._sumas_adicionales_1.xlsx \
      --url-bruto URL --url-bolsillo URL --url-sumas URL > datos/cuentas-de-corrientes/salario-docente.json

Página de las series: https://www.argentina.gob.ar/educacion/evaluacion-e-informacion-educativa/series-salario-docente
Toma la fila de la provincia en cada planilla y la fila de años y meses. Falla si cambió el formato
o si los tres archivos no tienen los mismos trimestres. Requiere openpyxl.
"""
import argparse
import json
import re
import sys

import openpyxl

sys.stdout.reconfigure(encoding="utf-8")

MESES = {"marzo": 3, "junio": 6, "septiembre": 9, "diciembre": 12}


def leer(xlsx, provincia):
    ws = openpyxl.load_workbook(xlsx, read_only=True, data_only=True).worksheets[0]
    filas = list(ws.iter_rows(values_only=True))
    fila_anios = next((i for i, f in enumerate(filas) if f and len(f) > 1 and str(f[1] or "").strip().lower().startswith("jurisdicci")), None)
    if fila_anios is None:
        sys.exit(f"{xlsx}: no encontré la fila «Jurisdicción»")
    anios, meses = filas[fila_anios], filas[fila_anios + 1]
    cols, y = [], None
    for j in range(2, len(meses)):
        if anios[j] is not None:
            y = int(anios[j])
        if meses[j] is None:
            continue
        m = MESES.get(str(meses[j]).strip().lower())
        if m is None or y is None:
            sys.exit(f"{xlsx}: columna {j} con mes inesperado «{meses[j]}»")
        cols.append((j, f"{y}-{m:02d}"))
    titulo = " · ".join(str(filas[i][1]).strip() for i in range(fila_anios) if filas[i] and len(filas[i]) > 1 and filas[i][1])
    for f in filas[fila_anios + 2:]:
        nombre = str(f[1] or "").strip()
        if re.sub(r"\s*\(.*$", "", nombre).lower() == provincia.lower():
            valores = {}
            for j, k in cols:
                v = f[j]
                if isinstance(v, (int, float)):
                    valores[k] = round(float(v), 2)
                elif v in (None, "-", "", "s/d"):
                    valores[k] = None
                else:
                    sys.exit(f"{xlsx}: valor no numérico en {k}: «{v}»")
            notas = [str(x[1]).strip() for x in filas if x and len(x) > 1 and isinstance(x[1], str) and re.match(r"^\(\d\)|^\(\*\)|^Fuente", x[1].strip())]
            return {"titulo": titulo, "fila": nombre, "valores": valores, "notas": notas}
    sys.exit(f"{xlsx}: no está la fila de {provincia}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("bruto")
    ap.add_argument("bolsillo")
    ap.add_argument("sumas")
    ap.add_argument("--provincia", default="Corrientes")
    ap.add_argument("--url-bruto", required=True)
    ap.add_argument("--url-bolsillo", required=True)
    ap.add_argument("--url-sumas", required=True)
    a = ap.parse_args()

    br = leer(a.bruto, a.provincia)
    bo = leer(a.bolsillo, a.provincia)
    su = leer(a.sumas, a.provincia)
    claves = list(br["valores"].keys())
    if list(bo["valores"].keys()) != claves:
        sys.exit("Las planillas de salario bruto y de bolsillo no tienen los mismos trimestres")
    faltan = [k for k in claves if k not in su["valores"]]
    if faltan:
        sys.exit(f"La planilla de sumas adicionales no tiene {faltan}")

    trimestres = []
    for k in claves:
        b, s, x = br["valores"][k], bo["valores"][k], su["valores"][k] or 0
        if b is None or s is None:
            continue
        if x > s or s > b:
            sys.exit(f"{k}: los valores no cierran (bruto {b}, bolsillo {s}, sumas {x})")
        trimestres.append({"mes": k, "bruto": b, "bolsillo": s, "sumas": x})

    out = {
        "fuente": "Ministerio de Educación · Coordinación de Evaluación de Costos Educativos (ex CGECSE), en base a información de las jurisdicciones",
        "pagina": "https://www.argentina.gob.ar/educacion/evaluacion-e-informacion-educativa/series-salario-docente",
        "provincia": a.provincia,
        "cargo": "Maestro de grado de educación primaria, jornada simple, 10 años de antigüedad (MG10)",
        "unidad": "pesos corrientes por mes",
        "financiamiento": "Jurisdiccional y nacional (incluye el FONID mientras existió)",
        "archivos": {"bruto": a.url_bruto, "bolsillo": a.url_bolsillo, "sumas": a.url_sumas},
        "titulos": {"bruto": br["titulo"], "bolsillo": bo["titulo"], "sumas": su["titulo"]},
        "notas": sorted(set(br["notas"] + bo["notas"] + su["notas"])),
        "desde": trimestres[0]["mes"],
        "hasta": trimestres[-1]["mes"],
        "trimestres": trimestres,
    }
    print(json.dumps(out, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
