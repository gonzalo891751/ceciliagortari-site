# Cuentas públicas de Corrientes · cómo se actualiza

Sección pública: <https://ceciliagortari.com.ar/cuentas-publicas/> (`src/cuentas-publicas/index.njk`). La dirección vieja `/cuentas-de-corrientes/` redirige (ver `src/_redirects`).
Presupuesto de cada año: <https://ceciliagortari.com.ar/cuentas-publicas/presupuesto-2027/> (`src/cuentas-publicas/presupuesto.njk`, una página por cada `datos/presupuestos/AAAA.json`).
Entrada en Inicio: bloque `#cuentas-publicas` de `src/index.njk`. Menús: `src/_includes/partials/navbar.njk`.
Estilos: `src/assets/css/cp.css`. Gráficos: `src/assets/js/cp-render.js` (los usan el build y el navegador). Interacción: `cp.js` y `presupuesto.js`.

El diseño no se toca para actualizar. Todo sale de los archivos de `datos/cuentas-de-corrientes/`:

| Archivo | Qué guarda |
| --- | --- |
| `nacion-apnf/AAAA-tN.json` | Una planilla trimestral de la Secretaría de Hacienda de la Nación (ejecución APNF), columna Corrientes, filas 11 a 55 con celda, rótulo y valor. Serie histórica y cortes trimestrales. |
| `contaduria-aif/AAAA-tN.json` | Un cuadro Ahorro–Inversión–Financiamiento de la Contaduría (PDF), columna total, con nivel, rótulo, valor y página. Portada, año en curso y movimientos de deuda flotante. |
| `deuda.json` | Stock de deuda al 31/12 (flotante, consolidada, otras) y composición de la deuda flotante, con página de la Cuenta de Inversión. |
| `institucional.json` | Estado de cada ejercicio (Contaduría, Tribunal de Cuentas, Legislatura), pedidos, cronología, alcance de la revisión y planteo en sesión. |
| `documentos.json` | Catálogo de originales para «Fuentes y descargas», con estado verificado (`disponible`, `pendiente`, `error`) y alternativa oficial. |
| `meta.json` | Fecha editorial de revisión (`revisado`) y unidad. |
| `serie-mecon/clasificacion-economica.json` | Serie anual 2005–AAAA de Nación (ingresos, gastos, sueldos, obra pública, coparticipación…). Gráficos «¿La Provincia tiene más o menos plata que antes?» y «De cada $100». |
| `serie-mecon/finalidad-funcion.json` | Serie anual 2005–AAAA de Nación del gasto por finalidad y función. Gráfico «¿En qué se gasta la plata?». |
| `coparticipacion-mensual.json` | Coparticipación federal mes a mes (DNAP, desde 2005): «Mes a mes» de la sección 06. |
| `ipc-indec.json` | IPC nacional mensual del INDEC (base dic-2016). Pasa todo a «pesos de hoy». |
| `salario-docente.json` | Salario de un maestro de grado de Corrientes (jornada simple, 10 años de antigüedad), bruto, de bolsillo y sumas extraordinarias, trimestre por trimestre desde 2003 (Ministerio de Educación). Sección **09 Salario real docente**. |
| `planta-personal.json` | Cargos ocupados de la planta provincial (Contaduría, Anexo III de la Ley 25.917): docentes, no docentes y total. Da el «% de la planta» de la sección 09. |
| `../presupuestos/AAAA.json` | Un presupuesto por año, con cada cifra y su página de las planillas. Genera `/cuentas-publicas/presupuesto-AAAA/`. |

`src/_data/cuentas.js` y `src/_data/presupuestos.js` leen esos archivos y **frenan el build** si algo no cierra: identidades de la planilla nacional (VI = I + IV, IX = VI − VII, etc.), identidades del cuadro AIF (VI = I + IV, VII = II + V, IX = VI − VII, XIII = IX + X − XI), sumas de rubros, totales de deuda, documentos faltantes en el catálogo, que la serie anual del MECON coincida con las planillas trimestrales, que los grupos de funciones sumen el total y, en el presupuesto, el esquema AIF, la suma de finalidades y funciones y los componentes de Hacienda. La portada usa automáticamente el último corte de Contaduría, el mismo corte del año anterior y el cierre del año anterior.

Comprobación rápida sin build completo: `npm run cuentas:verificar`.

Las planillas y los PDF no se copian al repositorio: se enlazan los originales oficiales.

## Herramientas (fuera del build)

- Python 3 con `pymupdf` (PDF) y `xlrd` / `openpyxl` (Excel): `pip install pymupdf xlrd openpyxl`.
- `scripts/cuentas/extraer_apnf.py`: lee la planilla, busca la columna «Corrientes» y falla si cambió el formato.
- `scripts/cuentas/extraer_aif.py`: toma la columna total del PDF por su posición, exige las 5 columnas y avisa si no se cumplen las identidades.
- `scripts/cuentas/extraer_series_mecon.py`: lee las series anuales 2005–AAAA del MECON (hoja «Corrientes»).
- `scripts/cuentas/extraer_ipc.py`: lee el IPC del INDEC (`serie_ipc_divisiones.csv`).
- `scripts/cuentas/extraer_salario_docente.py`: lee las tres planillas del salario docente (bruto, de bolsillo y sumas adicionales) y toma la fila de Corrientes.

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
7. La sección **07 Transferencias a municipios** sale del mismo cuadro, sin pasos extra. El build busca, dentro de «Municipios» de gastos corrientes y de gastos de capital, cuatro filas:
   - por ley (Ley 6311): «Coparticipacion a Municipios» y «Ley 6311 - 1% A Municipios»;
   - fuera del régimen automático: «Subsidios a Municipios» y «Subsidios a Municipios (F. F. Des. Rural y otros)».

   Si falta una fila o no suman su «Municipios», el build se frena con el nombre del archivo. Si la Contaduría cambia un rótulo, ajustar `municipiosAif()` en `src/_data/cuentas.js`. La serie empieza en el primer cierre anual cargado (hoy 2022): para sumar años anteriores alcanza con cargar sus cuadros de diciembre.

## Ejecución contra el presupuesto (portada)

La tarjeta «Ejecución presupuestaria» de la portada muestra, con dos anillos, qué parte del presupuesto aprobado se recaudó (ingresos) y se ejecutó (gastos). Tiene un selector de año: el último corte de la Contaduría y cada año cerrado que tenga **a la vez** su cuadro AIF de diciembre (`contaduria-aif/AAAA-t4.json`) y su ley en `datos/cuentas-de-corrientes/presupuesto-aprobado.json`. En un corte parcial, una marca indica el avance del año a la fecha del corte («a septiembre»); en un año cerrado, el tramo oscuro del anillo es lo que superó el presupuesto.

- **Por qué se suman tres cosas:** el cuadro AIF de la Contaduría (Consolidado APNF) incluye la Administración Central y los organismos no autofinanciados (arts. 1 y 2 de la ley de presupuesto), el **INVICO** y el **IPS**. La ley aprueba a estos dos aparte, con un monto único (en la Ley 6745, arts. 26 y 28). Si se compara la ejecución solo contra los arts. 1 y 2, el porcentaje sale inflado (con enero–septiembre 2026 daría 98 % de ingresos en lugar de 78,5 %). Los demás organismos que la ley aprueba aparte (Lotería, IOSCOR, DPEC, Obras Sanitarias) no se suman: los controles de 2018 y 2025 muestran que no forman parte del cuadro.
- **Control:** en 2018 (Ley 6432) y en 2025 (Ley 6708) la suma coincide al peso con el cuadro «crédito original» que publicó la Contaduría (`A_I_F_CREDITO_ORIGINAL_AAAA.pdf`). Para los otros años ese cuadro no está en línea. Si un año tiene `control_contaduria`, el build frena cuando no coincide. También frena si los arts. 1 y 2 no coinciden con el esquema AIF de `datos/presupuestos/AAAA.json`.
- **Años cargados:** 2018 a 2020 y 2022 a 2026 (leyes 6432, 6492, 6525, 6594, 6626, 6660, 6708 y 6745, texto del Senado o de Diputados). Faltan **2017**, porque no se encontró la ley de presupuesto de ese año (no está en la numeración del Senado entre la 6355 y la 6431 ni la cita la Cuenta de Inversión 2017), y **2021**, porque el cuadro AIF de diciembre de 2021 no está en el portal de la Contaduría (el enlace está caído y la Cuenta de Inversión trae otro alcance). No reemplazar con la planilla de Nación ni con la Cuenta de Inversión: son otro alcance.
- **Año nuevo (por ejemplo, 2027):** con la ley sancionada, agregar un bloque en `anios` con los montos de los arts. 1 y 2 (recursos y erogaciones corrientes y de capital, sin fuentes ni aplicaciones financieras) y los artículos del INVICO y del IPS, en millones con todos los decimales de la ley. Si la Contaduría publica el «Cuenta Ahorro–Inversión–Financiamiento, crédito original» de ese año (Responsabilidad Fiscal), cargar sus filas VI y VII (columna 5) en `control_contaduria`. `nota_aporte_ips` muestra la aclaración sobre el aporte al IPS (comprobada solo en 2025 y 2026). Si falta el año del último corte, la portada vuelve al formato simple, sin porcentaje.
- **Criterio:** se compara con el presupuesto original. El ampliado por decreto recién se conoce con la Cuenta de Inversión. No se usa «subejecución» ni «sobreejecución»: los meses no pesan igual (el aguinaldo cae en junio y en diciembre). Redacción: los ingresos se «recaudan» (no «cobran») y los gastos se «ejecutan».
- **Municipios:** la sección 07 usa solo la racha de cierres AIF seguidos que termina en el último (hoy 2022–2025), para que el año sin cuadro (2021) no deje un hueco.

## Nueva Cuenta de Inversión

1. Agregar en `documentos.json` el registro `cuenta-AAAA` (y `dictamen-AAAA` cuando el Tribunal de Cuentas publique su acordada), con `paginas_clave` para «Situación de la deuda provincial» y «Estado de la deuda flotante».
2. En `deuda.json`, sumar el stock al 31/12 (punto 4 del breve análisis: consolidada, flotante, otras a largo plazo y total) y, si corresponde, reemplazar la `composicion` con el Estado de la Deuda Flotante del año (el build comprueba que la composición sume el saldo y que el saldo inicial sea el cierre anterior).
3. En `institucional.json`, actualizar el ejercicio: publicación de Contaduría, acordada del Tribunal y, cuando exista, la remisión a la Legislatura.

## Salario real docente (cada trimestre)

1. Bajar las tres planillas de [Series - Salario Docente](https://www.argentina.gob.ar/educacion/evaluacion-e-informacion-educativa/series-salario-docente): «Salario Bruto», «Salario de Bolsillo» y «Sumas adicionales» (copiar las URL de los `.xlsx`, que cambian de nombre al republicarse).
2. Extraer:
   ```
   python scripts/cuentas/extraer_salario_docente.py bruto.xlsx bolsillo.xlsx sumas.xlsx --url-bruto URL --url-bolsillo URL --url-sumas URL > datos/cuentas-de-corrientes/salario-docente.json
   ```
   El script falla si cambió el formato o si las planillas no tienen los mismos trimestres.
3. El gráfico muestra el salario sin las sumas extraordinarias (los bonos de fin de año), ajustado con el IPC del INDEC al mes de cada trimestre. Un trimestre posterior al último IPC cargado se omite hasta que se actualice la inflación.
4. Con cada nueva «Planta de Personal Ocupada Anexo III» de la Contaduría (Responsabilidad Fiscal), agregar el corte en `planta-personal.json`: total docente (columna «TOTAL DOCENTE»), subtotal no docente y total. El build comprueba que sumen.

## Obra pública

No lleva archivos propios. La sección **10 Obra pública** usa la inversión real directa:
- **Año completo:** la serie anual del MECON (`serie-mecon/clasificacion-economica.json`). Si se carga el cuarto trimestre de un año que la serie todavía no tiene, se suma solo.
- **Mismo período:** si la última planilla trimestral de Nación no es un cuarto trimestre, aparece el botón «Enero–junio» o «Enero–septiembre» con ese período de cada año desde 2017 (celda F44 de cada planilla).
- **Último dato de la Contaduría:** el último cuadro AIF contra el mismo período del año anterior (la misma fila «Obra pública y equipamiento» de la sección 01).

## Inflación (cada mes, o al menos con cada actualización)

```
python scripts/cuentas/extraer_ipc.py serie_ipc_divisiones.csv --bcra inflacion_mensual_bcra.json > datos/cuentas-de-corrientes/ipc-indec.json
```
- `serie_ipc_divisiones.csv`: <https://www.indec.gob.ar/ftp/cuadros/economia/serie_ipc_divisiones.csv> (IPC nacional desde diciembre de 2016).
- `inflacion_mensual_bcra.json`: <https://api.bcra.gob.ar/estadisticas/v4.0/monetarias/27?desde=2004-01-01&hasta=2016-12-31&limit=3000> (variación mensual del IPC del INDEC, Gran Buenos Aires hasta 2016). Se usa para encadenar 2005–2016 hacia atrás desde diciembre de 2016 = 100.

Lo «ajustado por inflación» pasa solo al último mes publicado.

## Coparticipación mensual (cada mes, cuando la DNAP publica el mes anterior)

1. Bajar la «Información consolidada» del año en curso desde [Recursos de Origen Nacional](https://www.argentina.gob.ar/economia/sechacienda/asuntosprovinciales/ron) (una hoja por mes).
2. Extraer solo ese año y conservar el resto:
   ```
   python scripts/cuentas/extraer_copa_mensual.py 2026=informacion_consolidada_2026_9.xlsx --existente datos/cuentas-de-corrientes/coparticipacion-mensual.json > /tmp/copa.json
   ```
   y reemplazar `datos/cuentas-de-corrientes/coparticipacion-mensual.json` por `/tmp/copa.json`.
3. Las planillas hasta 2022 vienen en miles de pesos y desde 2023 en millones: el extractor lo convierte. El build compara cada año completo con la serie anual del MECON y frena si difiere más de 10 % (señal de que cambió la unidad o la columna).
4. Actualizar también el IPC (ver arriba): un mes sin IPC se muestra en pesos corrientes y con la barra rayada.

## Nuevo año en las series del MECON (una vez por año, cuando Nación publica el cuarto trimestre)

1. Bajar `serie_aif-apnf-AAAA.xlsx` desde [Ejecuciones](https://www.argentina.gob.ar/economia/sechacienda/coordinacion-fiscal-provincial/ejecucion-presupuestaria-provincial/ejecuciones) y `serie_ff-apnf*.xlsx` desde [Gastos por finalidad y función](https://www.argentina.gob.ar/economia/sechacienda/coordinacion-fiscal-provincial/ejecucion-presupuestaria-provincial/gastos-por).
2. Extraer:
   ```
   python scripts/cuentas/extraer_series_mecon.py aif serie_aif-apnf-AAAA.xlsx --url "URL" > datos/cuentas-de-corrientes/serie-mecon/clasificacion-economica.json
   python scripts/cuentas/extraer_series_mecon.py funciones serie_ff-apnf.xlsx --url "URL" > datos/cuentas-de-corrientes/serie-mecon/finalidad-funcion.json
   ```
3. Volver a agregar en `finalidad-funcion.json` el bloque `diferencias_con_aif` (hoy documenta 2024). El build compara cada año con `nacion-apnf/AAAA-t4.json` y frena si no coinciden.

## Presupuesto de un año nuevo (por ejemplo, 2028)

1. Copiar `datos/presupuestos/2027.json` como `2028.json` y reemplazar las cifras con las planillas del proyecto 2028 y el presupuesto 2027 aprobado. Las claves `p2027`/`p2028` y `pagina_2027`/`pagina_2028` siguen al año. Cada cifra lleva su página.
2. Subir los PDF del expediente a `src/assets/docs/presupuesto-2028/` si no tienen enlace oficial estable, y listarlos en `documentos`.
3. Generar la imagen para redes `src/assets/img/og-presupuesto-2028.jpg` (1200 × 630).
4. Actualizar el botón de la portada y la fila «Presupuestos» de Descargas en `src/cuentas-publicas/index.njk`, y el enlace de Inicio.
5. `npm run build`: la página `/cuentas-publicas/presupuesto-2028/` se crea sola. Si una suma no cierra, el build dice qué fila revisar.

Criterio de comparación: proyecto contra el presupuesto aprobado del año anterior (mismo tipo de documento y clasificación). Para descontar inflación se usa el promedio anual: la pauta oficial del Mensaje convertida a promedio y un escenario alternativo con el ritmo mensual reciente. La vista principal es el **peso en el total**, que no depende de la inflación.

## Remisión de una Cuenta a la Legislatura

Solo con constancia oficial (expediente de ingreso, versión taquigráfica, nota de Mesa de Entradas o de la Comisión Parlamentaria Mixta Revisora de Cuentas):

1. En `institucional.json`, para ese ejercicio: `"estado": "remitida"`, `"estado_texto": "Remisión documentada"` y el objeto `legislatura` con `texto`, `url` y `fuente`.
2. Sumar el hecho a `cronologia` y actualizar `alcance.texto` y `revisado`.
3. El título del bloque se arma solo con los ejercicios en estado `sin_constancia` («Hace tres años que…» y «Faltan las de 2023, 2024 y 2025»).

## Verificación antes de publicar

```
npm run cuentas:verificar
npm run build
```

Luego abrir `/cuentas-publicas/` y revisar portada, un año con déficit, un año con superávit, el año en curso, los cortes trimestrales y los enlaces nuevos. Publicar con un PR a `main`: Cloudflare Pages despliega al mergear.

## Criterios que no hay que cambiar sin decisión editorial

- Serie histórica: siempre la planilla APNF de Nación; portada y año en curso: siempre el cuadro AIF de Contaduría, fila XIII, comparado con el mismo corte del año anterior en el mismo cuadro.
- No se calculan trimestres aislados: cada planilla nacional es provisoria e informa solo su acumulado.
- No se concilian cuadros de distinto alcance; si difieren, se muestran los dos con su definición.
- Las previsiones o declaraciones sobre el cierre no se mezclan con el resultado observado.
- Municipios: el porcentaje «por ley» que se muestra es un cálculo propio (coparticipación a municipios ÷ distribución secundaria más impuestos provinciales, del mismo cuadro). Se presenta como aproximación, no como control de cumplimiento. Un período parcial se compara solo con el mismo período del año anterior, nunca con años completos.
- Coparticipación mes a mes: gráfico de área con base cero; el año anterior va como línea gris de referencia. Un mes sin IPC publicado no se dibuja en «Ajustado por inflación».
