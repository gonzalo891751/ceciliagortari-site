# Datos de «Cuentas de Corrientes»

Datos versionados de <https://ceciliagortari.com.ar/cuentas-de-corrientes/>. Unidad: millones de pesos corrientes.

- `nacion-apnf/`: planillas trimestrales de la Secretaría de Hacienda de la Nación, columna Corrientes (celda, rótulo y valor).
- `contaduria-aif/`: cuadros Ahorro–Inversión–Financiamiento de la Contaduría General de la Provincia, columna total (nivel, rótulo, valor y página).
- `deuda.json`, `institucional.json`, `documentos.json`, `meta.json`.

Cómo se cargan los próximos trimestres y Cuentas de Inversión: `docs/CUENTAS_DE_CORRIENTES.md`.
El build verifica estas cifras (`src/_data/cuentas.js`) y se detiene si algo no cierra.
