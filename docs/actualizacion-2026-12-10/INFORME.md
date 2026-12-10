# Presupuesto 2027 y proyectos legislativos al 9 de diciembre de 2026

La ficha del Presupuesto 2027 registra la sanción del 9 de diciembre como Ley 6771, expedientes 8502 (Senado) y 20683 (Diputados). La página muestra ese estado y conserva como fuente de las cifras las planillas del proyecto. [Ficha de Diputados](https://hcdcorrientes.gov.ar/expedientes/20683/).

## Sesiones revisadas

El corte de `origin/main` y del listado público coincidía en el 28 de octubre de 2026. La API pública devolvía 242 proyectos y ninguno de los 18 expedientes que se incorporan.

| Fecha y sesión | Resultado | Fuentes de Diputados |
| --- | --- | --- |
| 18/11, 19.ª ordinaria | 18 altas con firma de Cecilia Gortari. Se revisaron también los expedientes incorporados durante la sesión. | [Orden](https://hcdcorrientes.gov.ar/wp-content/uploads/2026/11/Ordinaria-18-11-26.pdf) · [Informe](https://hcdcorrientes.gov.ar/wp-content/uploads/2026/11/Informe-18-11-26-1.pdf) |
| 01/12, Asamblea Legislativa | Apertura del período extraordinario. | [Orden](https://hcdcorrientes.gov.ar/wp-content/uploads/2026/11/Orden-Asamblea-2.pdf) · [Crónica oficial](https://hcdcorrientes.gov.ar/asamblea-legislativa-quedo-inaugurado-el-periodo-extraordinario-de-sesiones-2026/) |
| 01/12, 1.ª extraordinaria | Los tres proyectos ingresados eran del Ejecutivo (20681, 20682 y 20683). La Resolución 18 fija el día y la hora de sesiones. | [Orden](https://hcdcorrientes.gov.ar/wp-content/uploads/2026/11/Extraordinaria-01-12-26.pdf) · [Informe](https://hcdcorrientes.gov.ar/wp-content/uploads/2026/12/Informe-Ext.-01-12-26-1.pdf) |
| 09/12, 2.ª extraordinaria | Se sancionaron los mismos tres proyectos del Ejecutivo. | [Orden](https://hcdcorrientes.gov.ar/wp-content/uploads/2026/12/Extraordinaria-09-12-26.pdf) · [Informe](https://hcdcorrientes.gov.ar/wp-content/uploads/2026/12/Informe-Ext.-09-12-26.pdf) |

El corte del filtro de presentación pasa a la 19.ª ordinaria del 18/11. Las altas tienen fecha de cotejo individual. El encabezado muestra la última sesión con proyectos registrados.

## Altas del 18/11

Las fichas registran a Canteros, Fernández Recalde y Gortari en los 18 casos. El vínculo de descarga de cada proyecto usa el PDF que enlaza su ficha oficial.

| Expediente | Tipo y trámite |
| --- | --- |
| [20590](https://hcdcorrientes.gov.ar/expedientes/20590/) | Declaración 468/26 |
| [20591](https://hcdcorrientes.gov.ar/expedientes/20591/) | Declaración 469/26 |
| [20592](https://hcdcorrientes.gov.ar/expedientes/20592/) | Resolución girada a Producción, Industria, Comercio y Turismo |
| [20593](https://hcdcorrientes.gov.ar/expedientes/20593/) | Declaración 470/26 |
| [20604](https://hcdcorrientes.gov.ar/expedientes/20604/) | Resolución girada a Educación, Cultura, Ciencia y Tecnología |
| [20605](https://hcdcorrientes.gov.ar/expedientes/20605/) | Ley girada a Educación, Cultura, Ciencia y Tecnología |
| [20606](https://hcdcorrientes.gov.ar/expedientes/20606/) | Declaración 478/26 |
| [20607](https://hcdcorrientes.gov.ar/expedientes/20607/) | Ley girada a Educación, Cultura, Ciencia y Tecnología |
| [20608](https://hcdcorrientes.gov.ar/expedientes/20608/) | Ley girada a Educación, Cultura, Ciencia y Tecnología |
| [20609](https://hcdcorrientes.gov.ar/expedientes/20609/) | Declaración 479/26 |
| [20614](https://hcdcorrientes.gov.ar/expedientes/20614/) | Declaración 484/26 |
| [20615](https://hcdcorrientes.gov.ar/expedientes/20615/) | Declaración 485/26 |
| [20617](https://hcdcorrientes.gov.ar/expedientes/20617/) | Declaración 486/26 |
| [20637](https://hcdcorrientes.gov.ar/expedientes/20637/) | Declaración 496/26 |
| [20640](https://hcdcorrientes.gov.ar/expedientes/20640/) | Declaración 498/26 |
| [20641](https://hcdcorrientes.gov.ar/expedientes/20641/) | Declaración 467/26 |
| [20642](https://hcdcorrientes.gov.ar/expedientes/20642/) | Declaración 499/26 |
| [20643](https://hcdcorrientes.gov.ar/expedientes/20643/) | Declaración 500/26 |

La Declaración 467/26 también figura en el expediente 20588, cuya firma corresponde a Benítez. El listado incorpora el 20641, firmado por Cecilia y sus dos compañeros de bloque. [Ficha 20588](https://hcdcorrientes.gov.ar/expedientes/20588/).

La clasificación de impulso político queda pendiente en los 18 expedientes. Para el Presupuesto se verificó la sanción. La promulgación, la publicación y el cotejo del articulado definitivo con el proyecto quedan fuera del alcance de esta actualización.

## Migración

`0015_altas_sesion_2026-11-18.sql` incorpora las 18 filas en D1 y conserva los registros que ya tengan el mismo identificador o número de expediente. La revisión de este PR usa una base local. La aplicación en producción queda pendiente.
