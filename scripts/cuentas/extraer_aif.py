"""
Extrae las filas de la Cuenta Ahorro-Inversión-Financiamiento (AIF) que publica la
Contaduría General de la Provincia de Corrientes en PDF.

Uso:
    python scripts/cuentas/extraer_aif.py RUTA.pdf --anio 2026 --trimestre 3 \
        --url "https://nportal.cgpc.gob.ar/.../doc_portal_XXXX.pdf" > periodo.json

Requiere PyMuPDF (pip install pymupdf). No forma parte del build del sitio.

Toma SIEMPRE la última columna del cuadro (5 = 1+2+3+4, «Subtotal»/total
consolidado). La columna se identifica por la posición horizontal de los números,
no por su orden en la línea, y el script falla si el cuadro no tiene 5 columnas o si
alguna fila no tiene valor en la columna total. Al final verifica las identidades
del cuadro (VI=I+IV, VII=II+V, IX=VI-VII, XIII=IX+X-XI, XVI=XIII+XIV-XV).
"""
import argparse, json, re, sys
import fitz  # PyMuPDF

NUM = re.compile(r'^-?\d{1,3}(?:\.\d{3})*,\d{2}$|^-?\d+,\d{2}$')
ROMAN = re.compile(r'^(XVI|XV|XIV|XIII|XII|XI|X|IX|VIII|VII|VI|V|IV|III|II|I)\.\s')


def to_float(s):
    return float(s.replace('.', '').replace(',', '.'))


def cluster(values, gap):
    values = sorted(values)
    groups = [[values[0]]]
    for v in values[1:]:
        if v - groups[-1][-1] > gap:
            groups.append([v])
        else:
            groups[-1].append(v)
    return groups


def extract(path):
    doc = fitz.open(path)
    pages = []
    all_right_edges = []
    for pi, page in enumerate(doc):
        width = page.rect.width
        words = page.get_text('words')
        nums, labels = [], []
        for x0, y0, x1, y1, text, block, line, _ in words:
            yc = (y0 + y1) / 2
            if NUM.match(text) and x0 > 0.45 * width:
                nums.append({'x1': x1, 'yc': yc, 'v': to_float(text)})
                all_right_edges.append(x1)
            elif x0 < 0.50 * width:
                labels.append({'x0': x0, 'yc': yc, 'text': text, 'key': (block, line)})
        # Agrupa las palabras de etiqueta por línea visual
        lines = []
        for w in sorted(labels, key=lambda w: (round(w['yc'], 0), w['x0'])):
            for ln in lines:
                if abs(ln['yc'] - w['yc']) <= 2.5:
                    ln['words'].append(w)
                    break
            else:
                lines.append({'yc': w['yc'], 'words': [w]})
        for ln in lines:
            ln['words'].sort(key=lambda w: w['x0'])
            ln['x0'] = ln['words'][0]['x0']
            ln['text'] = ' '.join(w['text'] for w in ln['words'])
            ln['nums'] = []
        # Une las etiquetas romanas partidas en dos renglones, por ejemplo
        # «IX. RESULTADO FINANCIERO PREVIO A FIGURATIV. (VI-» + «VII)».
        lines.sort(key=lambda ln: ln['yc'])
        merged = []
        for ln in lines:
            prev = merged[-1] if merged else None
            if (prev and ROMAN.match(prev['text']) and not ROMAN.match(ln['text'])
                    and not ln['text'].startswith('-') and ln['yc'] - prev['yc'] < 12
                    and abs(ln['x0'] - prev['x0']) < 4):
                prev['text'] += ' ' + ln['text']
                prev['yc'] = (prev['yc'] + ln['yc']) / 2
                continue
            merged.append(ln)
        pages.append({'n': pi + 1, 'lines': merged, 'nums': nums})

    cols = cluster(all_right_edges, 14)
    if len(cols) != 5:
        raise SystemExit(f'Se esperaban 5 columnas numéricas y se detectaron {len(cols)}: '
                         f'{[round(sum(c)/len(c)) for c in cols]}')
    centers = [sum(c) / len(c) for c in cols]

    def col_of(x1):
        return min(range(5), key=lambda i: abs(centers[i] - x1))

    filas, huerfanos = [], []
    for pg in pages:
        lines = pg['lines']
        for n in pg['nums']:
            cand = [ln for ln in lines if abs(ln['yc'] - n['yc']) <= 7.5]
            if not cand:
                huerfanos.append((pg['n'], n))
                continue
            ln = min(cand, key=lambda ln: abs(ln['yc'] - n['yc']))
            ln['nums'].append((col_of(n['x1']), n['v']))
        for ln in sorted(lines, key=lambda ln: ln['yc']):
            if not ln['nums']:
                continue
            totals = [v for c, v in ln['nums'] if c == 4]
            if len(totals) != 1:
                raise SystemExit(f'Fila sin valor único en la columna total (pág. {pg["n"]}): '
                                 f'{ln["text"]!r} -> {ln["nums"]}')
            filas.append({'x0': ln['x0'], 'etiqueta': ln['text'], 'valor': totals[0], 'pagina': pg['n']})
    if huerfanos:
        raise SystemExit(f'Números sin fila asignada: {huerfanos[:5]}')

    # Niveles por sangría. Algunas filas vienen sin el guion inicial («Aumento Deuda
    # Flotante»): su texto arranca donde las hermanas tienen la letra, no el guion.
    for f in filas:
        if not f['etiqueta'].startswith('-') and not ROMAN.match(f['etiqueta']):
            f['x0'] -= 5.5
    xs = cluster([f['x0'] for f in filas], 3.0)
    level_x = [sum(c) / len(c) for c in xs]
    for f in filas:
        f['nivel'] = min(range(len(level_x)), key=lambda i: abs(level_x[i] - f['x0']))
        f['etiqueta'] = re.sub(r'\s+', ' ', f['etiqueta']).strip()
        if not f['etiqueta'].startswith('-') and not ROMAN.match(f['etiqueta']):
            f['etiqueta'] = '- ' + f['etiqueta']   # algunas filas vienen sin guion
        del f['x0']
    # Las filas romanas (I., II., ...) son siempre nivel 0
    for f in filas:
        if ROMAN.match(f['etiqueta']):
            f['nivel'] = 0
    return filas


def romanos(filas):
    out = {}
    for f in filas:
        m = ROMAN.match(f['etiqueta'])
        if m:
            out[m.group(1)] = f['valor']
    return out


def verificar(filas, tol=0.15):
    r = romanos(filas)
    errores = []
    def chk(nombre, a, b, t=tol):
        if abs(a - b) > t:
            errores.append(f'{nombre}: {a:.2f} vs {b:.2f} (dif {a-b:.2f})')
    chk('VI = I + IV', r['VI'], r['I'] + r['IV'])
    chk('VII = II + V', r['VII'], r['II'] + r['V'])
    chk('IX = VI - VII', r['IX'], r['VI'] - r['VII'])
    chk('XIII = IX + X - XI', r['XIII'], r['IX'] + r['X'] - r['XI'])
    chk('XVI = XIII + XIV - XV', r.get('XVI', 0.0), r['XIII'] + r['XIV'] - r['XV'], 0.1)
    return r, errores


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    sys.stderr.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser()
    ap.add_argument('pdf')
    ap.add_argument('--anio', type=int, required=True)
    ap.add_argument('--trimestre', type=int, required=True)
    ap.add_argument('--url', default=None)
    a = ap.parse_args()
    filas = extract(a.pdf)
    r, errores = verificar(filas)
    for e in errores:
        print('AVISO identidad:', e, file=sys.stderr)
    json.dump({'anio': a.anio, 'trimestre': a.trimestre, 'url': a.url,
               'filas': filas, 'romanos': r, 'avisos': errores},
              sys.stdout, ensure_ascii=False, indent=1)
