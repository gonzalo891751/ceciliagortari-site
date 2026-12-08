# Datos de «Cuentas públicas de Corrientes»

Datos versionados de <https://ceciliagortari.com.ar/cuentas-publicas/>. Unidad: millones de pesos corrientes.

- `nacion-apnf/`: planillas trimestrales de la Secretaría de Hacienda de la Nación, columna Corrientes (celda, rótulo y valor).
- `contaduria-aif/`: cuadros Ahorro–Inversión–Financiamiento de la Contaduría General de la Provincia, columna total (nivel, rótulo, valor y página).
- `serie-mecon/`: series anuales 2005 en adelante de Nación (clasificación económica y finalidad y función).
- `coparticipacion-mensual.json`: coparticipación federal mes a mes desde 2005 (Dirección Nacional de Asuntos Provinciales).
- `ipc-indec.json`: IPC nacional del INDEC para los «pesos de hoy».
- `deuda.json`, `institucional.json`, `documentos.json`, `meta.json`.
- Los presupuestos de cada año están en `../presupuestos/`.

Cómo se cargan los próximos trimestres y Cuentas de Inversión: `docs/CUENTAS_DE_CORRIENTES.md`.
El build verifica estas cifras (`src/_data/cuentas.js`) y se detiene si algo no cierra.
