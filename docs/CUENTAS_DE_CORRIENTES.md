# Cuentas de Corrientes · cómo se actualiza

Sección pública: <https://ceciliagortari.com.ar/cuentas-de-corrientes/> (`src/cuentas-de-corrientes/index.njk`).
Entrada en Inicio: bloque `#cuentas-de-corrientes` de `src/index.njk`. Menús: `src/_includes/partials/navbar.njk`.

El diseño no se toca para actualizar. Todo sale de los archivos de `datos/cuentas-de-corrientes/`:

| Archivo | Qué guarda |
| --- | --- |
| `nacion-apnf/AAAA-tN.json` | Una planilla trimestral de la Secretaría de Hacienda de la Nación (ejecución APNF), columna Corrientes, filas 11 a 55 con celda, rótulo y valor. Serie histórica y cortes trimestrales. |
| `contaduria-aif/AAAA-tN.json` | Un cuadro Ahorro–Inversión–Financiamiento de la Contaduría (PDF), columna total, con nivel, rótulo, valor y página. Portada, año en curso y movimientos de deuda flotante. |
| `deuda.json` | Stock de deuda al 31/12 (flotante, consolidada, otras) y composición de la deuda flotante, con página de la Cuenta de Inversión. |
| `institucional.json` | Estado de cada ejercicio (Contaduría, Tribunal de Cuentas, Legislatura), pedidos, cronología, alcance de la revisión y planteo en sesión. |
| `documentos.json` | Catálogo de originales para «Fuentes y descargas», con estado verificado (`disponible`, `pendiente`, `error`) y alternativa oficial. |
| `meta.json` | Fecha editorial de revisión (`revisado`) y unidad. |

`src/_data/cuentas.js` lee esos archivos y **frena el build** si algo no cierra: identidades de la planilla nacional (VI = I + IV, IX = VI − VII, etc.), identidades del cuadro AIF (VI = I + IV, VII = II + V, IX = VI − VII, XIII = IX + X − XI), sumas de rubros, totales de deuda y documentos faltantes en el catálogo. La portada usa automáticamente el último corte de Contaduría, el mismo corte del año anterior y el cierre del año anterior.

Comprobación rápida sin build completo: `npm run cuentas:verificar`.

Las planillas y los PDF no se copian al repositorio: se enlazan los originales oficiales.

## Herramientas (fuera del build)

- Python 3 con `pymupdf` (PDF) y `xlrd` / `openpyxl` (Excel): `pip install pymupdf xlrd openpyxl`.
- `scripts/cuentas/extraer_apnf.py`: lee la planilla, busca la columna «Corrientes» y falla si cambió el formato.
- `scripts/cuentas/extraer_aif.py`: toma la columna total del PDF por su posición, exige las 5 columnas y avisa si no se cumplen las identidades.

## Nuevo trimestre de Nación (planilla APNF)

1. Descargar el Excel desde [Ejecuciones presupuestarias provinciales](https://www.argentina.gob.ar/economia/sechacienda/coordinacion-fiscal-provincial/ejecucion-presupuestaria-provincial/ejecuciones).
2. Extraer (ejemplo, tercer trimestre de 2026):
   ```
   python scripts/cuentas/extraer_apnf.py planilla.xls --anio 2026 --trimestre 3 --url "URL_OFICIAL_DEL_XLS" > /tmp/apnf.json
   ```
3. Crear `datos/cuentas-de-corrientes/nacion-apnf/2026-t3.json` copiando el formato de un archivo vecino (`anio`, `trimestre`, `corte`, `url`, `archivo`, `formato`, `bytes`, `hoja`, `titulo`, `notas`, `verificado`, `filas`). Las `filas` salen tal cual del extractor, con valores redondeados a 2 decimales.
4. En `documentos.json`, reemplazar el registro `apnf-2026-t3` (estado `pendiente`) por uno `disponible` con la URL, el formato y el tamaño.
5. Si es el cuarto trimestre, el año pasa solo al gráfico de cierres y sale de la tarjeta «año en curso».

## Nuevo corte de Contaduría (cuadro AIF)

1. Bajar el PDF desde el [portal de la Contaduría](https://www.cgpcorrientes.gob.ar/informacion-component) (sección Responsabilidad Fiscal, «Cuenta Ahorro – Inversión – Financiamiento a …»). Copiar la URL `https://nportal.cgpc.gob.ar/documentos/apiweb/filecontroller/buscardocumento/...`.
2. Extraer:
   ```
   python scripts/cuentas/extraer_aif.py cuadro.pdf --anio 2026 --trimestre 4 --url "URL_OFICIAL" > /tmp/aif.json
   ```
   Si aparece `AVISO identidad`, abrir el PDF y comparar a mano la fila indicada.
3. Crear `datos/cuentas-de-corrientes/contaduria-aif/2026-t4.json` con el formato de `2026-t3.json`: `filas` del extractor, `url`, `paginas_pdf`, `bytes`, `publicado_portal` (fecha que muestra el portal), `pagina_resultado` (página de la fila XIII), `verificado` y `diferencias_de_origen` (vacío salvo que el PDF publique un rubro cuyos componentes no suman; en ese caso se documenta la fila y el build lo acepta).
4. Cotejar con el PDF las filas VI, VII, IX, X, XI y XIII de la columna total.
5. Actualizar en `documentos.json` el registro `aif-2026-t4`.
6. Cambiar `revisado` en `meta.json`. La portada se actualiza sola: con un cuarto trimestre dice «AAAA cerró con…» y deja de mostrar «Dato parcial».

## Nueva Cuenta de Inversión

1. Agregar en `documentos.json` el registro `cuenta-AAAA` (y `dictamen-AAAA` cuando el Tribunal de Cuentas publique su acordada), con `paginas_clave` para «Situación de la deuda provincial» y «Estado de la deuda flotante».
2. En `deuda.json`, sumar el stock al 31/12 (punto 4 del breve análisis: consolidada, flotante, otras a largo plazo y total) y, si corresponde, reemplazar la `composicion` con el Estado de la Deuda Flotante del año (el build comprueba que la composición sume el saldo y que el saldo inicial sea el cierre anterior).
3. En `institucional.json`, actualizar el ejercicio: publicación de Contaduría, acordada del Tribunal y, cuando exista, la remisión a la Legislatura.

## Remisión de una Cuenta a la Legislatura

Solo con constancia oficial (expediente de ingreso, versión taquigráfica, nota de Mesa de Entradas o de la Comisión Parlamentaria Mixta Revisora de Cuentas):

1. En `institucional.json`, para ese ejercicio: `"estado": "remitida"`, `"estado_texto": "Remisión documentada"` y el objeto `legislatura` con `texto`, `url` y `fuente`.
2. Sumar el hecho a `cronologia` y actualizar `alcance.texto` y `revisado`.
3. Revisar el título del bloque (`titulo`): hoy dice «desde el ejercicio 2023». Si se remite 2023, el título debe cambiar.

## Verificación antes de publicar

```
npm run cuentas:verificar
npm run build
```

Luego abrir `/cuentas-de-corrientes/` y revisar portada, un año con déficit, un año con superávit, el año en curso, los cortes trimestrales y los enlaces nuevos. Publicar con un PR a `main`: Cloudflare Pages despliega al mergear.

## Criterios que no hay que cambiar sin decisión editorial

- Serie histórica: siempre la planilla APNF de Nación; portada y año en curso: siempre el cuadro AIF de Contaduría, fila XIII, comparado con el mismo corte del año anterior en el mismo cuadro.
- No se calculan trimestres aislados: cada planilla nacional es provisoria e informa solo su acumulado.
- No se concilian cuadros de distinto alcance; si difieren, se muestran los dos con su definición.
- Las previsiones o declaraciones sobre el cierre no se mezclan con el resultado observado.
