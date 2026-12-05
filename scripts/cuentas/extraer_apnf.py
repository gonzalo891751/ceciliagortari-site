"""
Extrae la columna Corrientes de la planilla «Ejecución presupuestaria – Consolidado
Administración Pública No Financiera» que publica la Secretaría de Hacienda de la Nación
(Subsecretaría de Coordinación Fiscal Provincial), una por trimestre acumulado.

Uso:
    python scripts/cuentas/extraer_apnf.py RUTA.xls --anio 2026 --trimestre 3 \
        --url "https://www.argentina.gob.ar/sites/default/files/....xls" > periodo.json

Requiere xlrd (para .xls) u openpyxl (para .xlsx). No forma parte del build del sitio.

Lee la primera hoja, busca en la fila de encabezados la columna cuyo título es
«Corrientes» y toma las filas 11 a 55 (I. Ingresos corrientes ... X. Resultado
primario). Falla si la columna no está o si alguna etiqueta no coincide con el
esquema esperado, para que un cambio de formato no pase inadvertido.
"""
import argparse, json, re, sys, unicodedata

ESQUEMA = {  # fila de la planilla -> etiqueta normalizada esperada
    11: 'i ingresos corrientes', 12: 'tributarios', 13: 'de origen provincial',
    14: 'de origen nacional', 15: 'distribucion secundaria neta de la ley 26075',
    16: 'ley de financiamiento educativo no 26075', 17: 'sub total',
    18: 'otros de origen nacional', 19: 'contribuciones a la seguridad social',
    20: 'no tributarios', 21: 'regalias', 22: 'otros no tributarios',
    23: 'vta bienes y serv de la adm publ', 24: 'rentas de la propiedad',
    25: 'transferencias corrientes', 26: 'ii gastos corrientes', 27: 'gastos de consumo',
    28: 'personal', 29: 'bienes de consumo', 30: 'servicios', 31: 'rentas de la propiedad',
    32: 'prestaciones de la seguridad social', 33: 'transferencias corrientes',
    34: 'al sector privado', 35: 'al sector publico', 36: 'al sector externo',
    37: 'iii resultado economico', 39: 'iv ingresos de capital',
    40: 'recursos propios de capital', 41: 'transferencias de capital',
    42: 'disminucion de la inversion financiera', 43: 'v gastos de capital',
    44: 'inversion real directa', 45: 'transferencias de capital', 46: 'al sector privado',
    47: 'al sector publico', 48: 'al sector externo', 49: 'inversion financiera',
    50: 'vi ingresos totales i iv', 51: 'vii gastos totales ii v',
    52: 'viii gastos primarios vii rentas de la propiedad',
    53: 'ix resultado financiero', 55: 'x resultado primario vi viii',
}


def norm(s):
    s = unicodedata.normalize('NFKD', str(s)).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()


def leer(path):
    if path.lower().endswith('.xls'):
        import xlrd
        sh = xlrd.open_workbook(path).sheet_by_index(0)
        get = lambda r, c: sh.cell_value(r - 1, c - 1) if r - 1 < sh.nrows and c - 1 < sh.ncols else ''
        ncols, hoja = sh.ncols, sh.name
    else:
        import openpyxl
        sh = openpyxl.load_workbook(path, data_only=True, read_only=True).worksheets[0]
        cache = {(c.row, c.column): c.value for row in sh.iter_rows() for c in row if c.value is not None}
        get = lambda r, c: cache.get((r, c), '')
        ncols, hoja = sh.max_column, sh.title
    titulo = ' '.join(str(get(r, 1)).strip() for r in (4, 5, 6) if str(get(r, 1)).strip())
    col = None
    for r in range(7, 11):
        for c in range(1, ncols + 1):
            if norm(get(r, c)) == 'corrientes':
                col, fila_enc = c, r
    if col is None:
        raise SystemExit('No se encontró la columna «Corrientes» en el encabezado')
    filas = []
    for r, esperado in ESQUEMA.items():
        etiqueta = str(get(r, 1)).strip()
        if not norm(etiqueta).startswith(esperado):
            raise SystemExit(f'Fila {r}: se esperaba «{esperado}» y la planilla dice «{etiqueta}»')
        valor = get(r, col)
        if valor in ('', None):
            raise SystemExit(f'Fila {r} sin valor en la columna Corrientes')
        letra = ''
        n = col
        while n:
            n, rem = divmod(n - 1, 26)
            letra = chr(65 + rem) + letra
        filas.append({'celda': f'{letra}{r}', 'etiqueta': etiqueta, 'valor': round(float(valor), 4)})
    notas = [str(get(r, 1)).strip() for r in range(56, 62) if str(get(r, 1)).strip().lower().startswith('nota')]
    return {'hoja': hoja, 'titulo': titulo, 'columna': col, 'filas': filas, 'notas': notas}


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser()
    ap.add_argument('archivo')
    ap.add_argument('--anio', type=int, required=True)
    ap.add_argument('--trimestre', type=int, required=True)
    ap.add_argument('--url', default=None)
    a = ap.parse_args()
    d = leer(a.archivo)
    d.update({'anio': a.anio, 'trimestre': a.trimestre, 'url': a.url})
    json.dump(d, sys.stdout, ensure_ascii=False, indent=1)
