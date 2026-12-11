/**
 * CUENTAS PÚBLICAS DE CORRIENTES — cargador de datos para /cuentas-publicas/
 * =======================================================================
 * Lee los archivos versionados de /datos/cuentas-de-corrientes/, verifica que las
 * cifras cierren y arma el modelo que usan la página, la entrada de Inicio y el
 * archivo público datos.json.
 *
 * Si un dato cargado no cumple las identidades contables del cuadro oficial
 * (por ejemplo VI = I + IV o XIII = IX + X − XI), el build se detiene con un
 * mensaje que indica el archivo y la fila. Así un error de carga no llega a la web.
 *
 * Cómo actualizar: ver docs/CUENTAS_DE_CORRIENTES.md
 */
const fs = require('fs');
const path = require('path');
const render = require('../assets/js/cp-render.js');

const DIR = path.join(__dirname, '..', '..', 'datos', 'cuentas-de-corrientes');
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const CORTE_MES = ['marzo', 'junio', 'septiembre', 'diciembre'];
const CORTE_CORTO = ['Ene–Mar', 'Ene–Jun', 'Ene–Sep', 'Ene–Dic'];

// --------------------------------------------------------------------------
// Utilidades
// --------------------------------------------------------------------------
function leer(rel) {
  return JSON.parse(fs.readFileSync(path.join(DIR, rel), 'utf8'));
}

function leerCarpeta(rel) {
  const dir = path.join(DIR, rel);
  return fs.readdirSync(dir)
    .filter((f) => /^\d{4}-t[1-4]\.json$/.test(f))
    .sort()
    .map((f) => ({ archivo: `${rel}/${f}`, ...JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) }));
}

function fallar(msg) {
  throw new Error(`[cuentas-de-corrientes] ${msg}`);
}

/** 1234567.891 -> "1.234.567,89" (sin depender de Intl). */
function num(v, dec = 2) {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  const neg = v < 0;
  const [ent, frac] = Math.abs(v).toFixed(dec).split('.');
  const miles = ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '−' : '') + miles + (dec > 0 ? ',' + frac : '');
}

/** Con signo explícito: +73.454,62 / −77.342,06 */
function conSigno(v, dec = 2) {
  if (v === 0) return num(0, dec);
  return (v > 0 ? '+' : '') + num(v, dec);
}

function pct(v, dec = 1) {
  const x = v * 100;
  // Valores muy chicos (por ejemplo 2024: 0,04 %) con dos decimales para no mostrar «0,0 %».
  const d = Math.abs(x) > 0 && Math.abs(x) < 0.1 ? 2 : dec;
  return conSigno(x, d) + ' %';
}

function fechaLarga(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} de ${MESES[m - 1]} de ${y}`;
}

function fechaCorta(iso) {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function signo(v) {
  if (v > 0) return { clase: 'pos', palabra: 'Superávit', minuscula: 'superávit' };
  if (v < 0) return { clase: 'neg', palabra: 'Déficit', minuscula: 'déficit' };
  return { clase: 'cero', palabra: 'Equilibrio', minuscula: 'equilibrio' };
}

function corte(anio, t) {
  return {
    anio,
    trimestre: t,
    clave: `${anio}-t${t}`,
    texto: `enero–${CORTE_MES[t - 1]} ${anio}`,
    largo: `enero a ${CORTE_MES[t - 1]} de ${anio}`,
    corto: CORTE_CORTO[t - 1],
    mes: CORTE_MES[t - 1],
    cierre: t === 4,
  };
}

function cerca(a, b, tol) {
  return Math.abs(a - b) <= tol;
}

// --------------------------------------------------------------------------
// Nación · APNF: esquema fijo de la planilla (fila -> concepto)
// --------------------------------------------------------------------------
const APNF_ESQUEMA = [
  { c: 'F50', id: 'ingresos', l: 'Ingresos totales', r: 'VI', p: null, t: 'total' },
  { c: 'F11', l: 'Ingresos corrientes', r: 'I', p: 'F50', t: 'agregado' },
  { c: 'F12', l: 'Tributarios', p: 'F11' },
  { c: 'F13', l: 'De origen provincial', p: 'F12' },
  { c: 'F14', l: 'De origen nacional', p: 'F12' },
  { c: 'F15', l: 'Coparticipación neta (distribución secundaria)', p: 'F14', eq: 'Distribución secundaria neta de la Ley 26.075' },
  { c: 'F16', l: 'Ley de Financiamiento Educativo N.º 26.075', p: 'F14' },
  { c: 'F18', l: 'Otros de origen nacional', p: 'F14' },
  { c: 'F19', l: 'Contribuciones a la seguridad social', p: 'F11' },
  { c: 'F20', l: 'No tributarios', p: 'F11' },
  { c: 'F21', l: 'Regalías', p: 'F20' },
  { c: 'F22', l: 'Otros no tributarios', p: 'F20' },
  { c: 'F23', l: 'Venta de bienes y servicios', p: 'F11' },
  { c: 'F24', l: 'Rentas de la propiedad', p: 'F11' },
  { c: 'F25', l: 'Transferencias corrientes', p: 'F11' },
  { c: 'F39', l: 'Ingresos de capital', r: 'IV', p: 'F50', t: 'agregado' },
  { c: 'F40', l: 'Recursos propios de capital', p: 'F39' },
  { c: 'F41', l: 'Transferencias de capital', p: 'F39' },
  { c: 'F42', l: 'Disminución de la inversión financiera', p: 'F39' },
  { c: 'F51', id: 'gastos', l: 'Gastos totales', r: 'VII', p: null, t: 'total' },
  { c: 'F26', l: 'Gastos corrientes', r: 'II', p: 'F51', t: 'agregado' },
  { c: 'F27', l: 'Gastos de consumo', p: 'F26' },
  { c: 'F28', l: 'Personal', p: 'F27' },
  { c: 'F29', l: 'Bienes de consumo', p: 'F27' },
  { c: 'F30', l: 'Servicios', p: 'F27' },
  { c: 'F31', l: 'Intereses de la deuda', p: 'F26', eq: 'Rentas de la propiedad (el resultado primario las excluye)' },
  { c: 'F32', l: 'Prestaciones de la seguridad social', p: 'F26' },
  { c: 'F33', l: 'Transferencias corrientes', p: 'F26' },
  { c: 'F34', l: 'Al sector privado', p: 'F33' },
  { c: 'F35', l: 'Al sector público', p: 'F33' },
  { c: 'F36', l: 'Al sector externo', p: 'F33' },
  { c: 'F43', l: 'Gastos de capital', r: 'V', p: 'F51', t: 'agregado' },
  { c: 'F44', l: 'Inversión real directa', p: 'F43' },
  { c: 'F45', l: 'Transferencias de capital', p: 'F43' },
  { c: 'F46', l: 'Al sector privado', p: 'F45' },
  { c: 'F47', l: 'Al sector público', p: 'F45' },
  { c: 'F48', l: 'Al sector externo', p: 'F45' },
  { c: 'F49', l: 'Inversión financiera', p: 'F43' },
];
const APNF_RESULTADOS = [
  { c: 'F37', l: 'Resultado económico', r: 'III', ayuda: 'Ingresos corrientes menos gastos corrientes.' },
  { c: 'F55', l: 'Resultado primario', r: 'X', ayuda: 'Ingresos totales menos gastos sin intereses de la deuda.' },
  { c: 'F53', l: 'Resultado financiero', r: 'IX', ayuda: 'Ingresos totales menos gastos totales.' },
];
const APNF_RELACIONES = {
  F11: ['F12', 'F19', 'F20', 'F23', 'F24', 'F25'], F12: ['F13', 'F14'], F14: ['F15', 'F16', 'F18'], F17: ['F15', 'F16'],
  F20: ['F21', 'F22'], F26: ['F27', 'F31', 'F32', 'F33'], F27: ['F28', 'F29', 'F30'], F33: ['F34', 'F35', 'F36'],
  F39: ['F40', 'F41', 'F42'], F43: ['F44', 'F45', 'F49'], F45: ['F46', 'F47', 'F48'], F50: ['F11', 'F39'], F51: ['F26', 'F43'],
};

function validarApnf(p) {
  const v = {};
  for (const f of p.filas) v[f.celda] = f.valor;
  const faltan = [...APNF_ESQUEMA, ...APNF_RESULTADOS, { c: 'F17' }, { c: 'F52' }].map((x) => x.c).filter((c) => typeof v[c] !== 'number');
  if (faltan.length) fallar(`${p.archivo}: faltan las celdas ${faltan.join(', ')}`);
  const tol = 0.06;
  for (const [padre, hijos] of Object.entries(APNF_RELACIONES)) {
    const s = hijos.reduce((a, c) => a + v[c], 0);
    if (!cerca(s, v[padre], tol)) fallar(`${p.archivo}: ${padre} (${v[padre]}) no es la suma de ${hijos.join('+')} (${s.toFixed(2)})`);
  }
  const ids = [
    ['IX = VI − VII', v.F53, v.F50 - v.F51],
    ['III = I − II', v.F37, v.F11 - v.F26],
    ['VIII = VII − rentas de la propiedad', v.F52, v.F51 - v.F31],
    ['X = VI − VIII', v.F55, v.F50 - v.F52],
  ];
  for (const [n, a, b] of ids) if (!cerca(a, b, tol)) fallar(`${p.archivo}: no se cumple ${n} (${a} vs ${b.toFixed(2)})`);
  return v;
}

// --------------------------------------------------------------------------
// Contaduría · AIF: árbol por sangría tal como lo publica el PDF
// --------------------------------------------------------------------------
const ROMANO = /^(XVI|XV|XIV|XIII|XII|XI|X|IX|VIII|VII|VI|V|IV|III|II|I)\.\s/;

function limpiarEtiqueta(e) {
  return e.replace(/^-\s*=?\s*/, '').replace(ROMANO, '').trim();
}

function arbolAif(p) {
  const raiz = [];
  const pila = [];
  const nodos = [];
  let seccion = null;
  p.filas.forEach((f, i) => {
    const m = f.etiqueta.match(ROMANO);
    if (m) seccion = m[1];
    const nodo = { i, f, seccion, romano: m ? m[1] : null, hijos: [] };
    while (pila.length && pila[pila.length - 1].f.nivel >= f.nivel) pila.pop();
    if (pila.length && !m) pila[pila.length - 1].hijos.push(nodo);
    else raiz.push(nodo);
    pila.push(nodo);
    nodos.push(nodo);
  });
  return { raiz, nodos };
}

function validarAif(p) {
  const r = {};
  for (const f of p.filas) {
    const m = f.etiqueta.match(ROMANO);
    if (m) r[m[1]] = f.valor;
  }
  for (const k of ['I', 'II', 'IV', 'V', 'VI', 'VII', 'IX', 'X', 'XI', 'XIII', 'XIV', 'XV']) {
    if (typeof r[k] !== 'number') fallar(`${p.archivo}: falta la fila ${k}`);
  }
  const tol = 0.15; // los cuadros publicados redondean cada fila a centavos de millón
  const ids = [
    ['VI = I + IV', r.VI, r.I + r.IV],
    ['VII = II + V', r.VII, r.II + r.V],
    ['IX = VI − VII', r.IX, r.VI - r.VII],
    ['XIII = IX + X − XI', r.XIII, r.IX + r.X - r.XI],
  ];
  for (const [n, a, b] of ids) if (!cerca(a, b, tol)) fallar(`${p.archivo}: no se cumple ${n} (${a} vs ${b.toFixed(2)})`);
  // Los componentes de ingresos y gastos (I a V) deben sumar su rubro, salvo
  // diferencias del original documentadas en el propio archivo.
  const { nodos } = arbolAif(p);
  const permitidas = new Set((p.diferencias_de_origen || []).map((d) => `${d.etiqueta}|${d.pagina}`));
  const vistas = new Set();
  for (const n of nodos) {
    if (!['I', 'II', 'IV', 'V'].includes(n.seccion)) continue;
    const hijos = n.hijos.filter((h) => !/sub\s*-\s*total/i.test(h.f.etiqueta));
    if (!hijos.length) continue;
    const s = hijos.reduce((a, h) => a + h.f.valor, 0);
    if (!cerca(s, n.f.valor, tol)) {
      const clave = `${n.f.etiqueta}|${n.f.pagina}`;
      if (!permitidas.has(clave)) fallar(`${p.archivo}: «${n.f.etiqueta}» (${n.f.valor}) no es la suma de sus componentes (${s.toFixed(2)}). Si la diferencia está en el PDF, documentala en diferencias_de_origen.`);
      vistas.add(clave);
    }
  }
  for (const k of permitidas) if (!vistas.has(k)) fallar(`${p.archivo}: diferencias_de_origen menciona «${k}» pero esa fila ya cierra`);
  return r;
}

// --------------------------------------------------------------------------
// IPC del INDEC: llevar pesos de cada año a pesos de hoy
// --------------------------------------------------------------------------
function armarIpc(ipc) {
  const m = ipc.mensual;
  const meses = Object.keys(m).sort();
  const base = meses[meses.length - 1];
  const [by, bm] = base.split('-').map(Number);
  const mes = (y, mm) => m[`${y}-${String(mm).padStart(2, '0')}`];
  const prom = (y, desde = 1, hasta = 12) => {
    let s = 0;
    for (let k = desde; k <= hasta; k++) {
      const v = mes(y, k);
      if (typeof v !== 'number') return null;
      s += v;
    }
    return s / (hasta - desde + 1);
  };
  const factor = {};
  for (let y = Number(meses[0].slice(0, 4)); y <= by; y++) {
    const p = prom(y);
    if (p) factor[y] = m[base] / p;
  }
  return {
    base, baseTxt: `${MESES[bm - 1]} de ${by}`, valorBase: m[base], mes, prom, factor,
    fuente: ipc.fuente, url: ipc.url, tramos: ipc.tramos || [],
  };
}

// --------------------------------------------------------------------------
// Transferencias a municipios (cuadro AIF de la Contaduría)
// Por ley (Ley 6311): «Coparticipacion a Municipios» (gastos corrientes) y
// «Ley 6311 - 1% A Municipios» (gastos de capital). Fuera de ese régimen:
// «Subsidios a Municipios» (corrientes) y «Subsidios a Municipios (F. F. Des.
// Rural y otros)» (capital). El nivel de sangría cambia entre cuadros, así que
// se busca por rótulo dentro de cada bloque y se controla que sumen su total.
// --------------------------------------------------------------------------
function municipiosAif(p) {
  const F = p.filas;
  const rot = (f) => f.etiqueta.replace(/^\s*-\s*/, '').trim();
  const donde = (re, desde = 0, hasta = F.length) => {
    for (let i = desde; i < hasta; i++) if (re.test(rot(F[i]))) return i;
    return -1;
  };
  const archivo = `contaduria-aif/${p.anio}-t${p.trimestre}.json`;
  const gc = donde(/^II\. GASTOS CORRIENTES/i);
  const ik = donde(/^IV\. INGRESOS DE CAPITAL/i, gc + 1);
  const gk = donde(/^V\. GASTOS DE CAPITAL/i, ik + 1);
  const it = donde(/^VI\. INGRESOS TOTALES/i, gk + 1);
  if ([gc, ik, gk, it].some((i) => i < 0)) fallar(`${archivo}: no encontré los bloques de gastos corrientes y de capital`);
  const bloque = (desde, hasta, hijos, que) => {
    const i = donde(/^Municipios$/i, desde, hasta);
    if (i < 0) fallar(`${archivo}: falta la fila «Municipios» en ${que}`);
    const nivel = F[i].nivel;
    let fin = i + 1;
    while (fin < hasta && F[fin].nivel > nivel) fin++;
    const out = { total: F[i].valor, pagina: F[i].pagina };
    for (const [clave, re] of hijos) {
      const k = donde(re, i + 1, fin);
      if (k < 0) fallar(`${archivo}: falta «${re.source}» dentro de «Municipios» (${que})`);
      out[clave] = F[k].valor;
    }
    const suma = hijos.reduce((a, [clave]) => a + out[clave], 0);
    if (!cerca(suma, out.total, 0.05)) fallar(`${archivo}: las transferencias a municipios de ${que} no suman su total (${suma.toFixed(2)} contra ${out.total})`);
    return out;
  };
  const cor = bloque(gc, ik, [['copa', /^Coparticipaci[oó]n a Municipios$/i], ['subCor', /^Subsidios a Municipios$/i]], 'gastos corrientes');
  const cap = bloque(gk, it, [['uno', /^Ley 6311 /i], ['subCap', /^Subsidios a Municipios \(/i]], 'gastos de capital');
  const iProv = donde(/^De Origen Provincial$/i);
  const iDS = donde(/^Distribuci[oó]n Secundaria/i);
  if (iProv < 0 || iDS < 0) fallar(`${archivo}: faltan «De Origen Provincial» o «Distribucion Secundaria» para calcular la base de la Ley 6311`);
  const base = F[iProv].valor + F[iDS].valor;
  return { copa: cor.copa, uno: cap.uno, subCor: cor.subCor, subCap: cap.subCap, base, paginaCor: cor.pagina, paginaCap: cap.pagina };
}

// --------------------------------------------------------------------------
// Series anuales del MECON (2005 en adelante)
// --------------------------------------------------------------------------
function filaSerie(serie, fila, patron) {
  const r = serie.rubros.find((x) => x.fila === fila);
  if (!r || !patron.test(r.rotulo)) fallar(`${serie._archivo}: la fila ${fila} no es «${patron}» (es «${r ? r.rotulo : 'nada'}»). ¿Cambió el formato de la planilla?`);
  return r.valores;
}

const GRUPOS_FUNCION = [
  { id: 'educacion', nombre: 'Educación y cultura', filas: [[16, /^educaci/i]], color: '#2a78d6' },
  { id: 'adm', nombre: 'Administración del Estado', ayuda: 'Gobierno, Justicia, Legislatura, Hacienda y coparticipación a municipios', filas: [[10, /^administraci/i]], color: '#6250d6' },
  { id: 'jubilaciones', nombre: 'Jubilaciones y pensiones', ayuda: 'Seguridad social', filas: [[15, /^seguridad social/i]], color: '#eb6834' },
  { id: 'salud', nombre: 'Salud', filas: [[13, /^salud/i]], color: '#1baf7a' },
  { id: 'seguridad', nombre: 'Seguridad', ayuda: 'Policía y servicio penitenciario', filas: [[11, /^servicios de seguridad/i]], color: '#c98500' },
  { id: 'social', nombre: 'Asistencia social', ayuda: 'Promoción y asistencia social', filas: [[14, /^promoci/i]], color: '#d55181' },
  { id: 'economia', nombre: 'Servicios económicos', ayuda: 'Rutas, energía, producción, turismo', filas: [[22, /^servicios econ/i]], color: '#008300' },
  { id: 'urbano', nombre: 'Vivienda, agua y servicios urbanos', filas: [[19, /^vivienda/i], [20, /^agua/i], [21, /^otros servicios urbanos/i]], color: '#e34948' },
  { id: 'otros', nombre: 'Otros', ayuda: 'Ciencia y técnica, trabajo e intereses de la deuda', filas: [[17, /^ciencia/i], [18, /^trabajo/i], [23, /^deuda/i]], color: '#8b8a99' },
];

function armarFunciones(ff, apnfCierres, ipc) {
  const total = filaSerie(ff, 24, /^total$/i);
  const sociales = filaSerie(ff, 12, /^servicios sociales/i);
  const socialesSuma = [13, 14, 15, 16, 17, 18, 19, 20, 21].map((f) => ff.rubros.find((x) => x.fila === f).valores);
  const grupos = GRUPOS_FUNCION.map((g) => {
    const v = ff.anios.map((_, i) => g.filas.reduce((a, [f, re]) => a + filaSerie(ff, f, re)[i], 0));
    return { id: g.id, nombre: g.nombre, ayuda: g.ayuda || null, color: g.color, v: v.map((x) => Math.round(x * 100) / 100) };
  });
  const difs = new Map((ff.diferencias_con_aif || []).map((d) => [d.anio, d.nota]));
  ff.anios.forEach((y, i) => {
    const s = grupos.reduce((a, g) => a + g.v[i], 0);
    if (!cerca(s, total[i], 1)) fallar(`${ff._archivo}: en ${y} los grupos suman ${s.toFixed(2)} y el total es ${total[i]}`);
    const ss = socialesSuma.reduce((a, r) => a + r[i], 0);
    if (!cerca(ss, sociales[i], 1)) fallar(`${ff._archivo}: en ${y} las funciones sociales suman ${ss.toFixed(2)} y su finalidad ${sociales[i]}`);
    const ap = apnfCierres.get(y);
    if (ap && !cerca(ap.v.F51, total[i], 1) && !difs.has(y)) {
      fallar(`${ff._archivo}: en ${y} el total por funciones (${total[i]}) no coincide con el gasto de la ejecución APNF (${ap.v.F51}). Si la diferencia está en la planilla, documentala en diferencias_con_aif.`);
    }
  });
  const factor = {};
  ff.anios.forEach((y) => { if (ipc.factor[y]) factor[y] = ipc.factor[y]; });
  return {
    anios: ff.anios, grupos, total, factor, baseTxt: ipc.baseTxt,
    url: ff.url, notas: ff.notas, diferencias: [...difs].map(([anio, nota]) => ({ anio, nota })),
  };
}

function armarHistoria(ec, ipc) {
  const f = (fila, re) => filaSerie(ec, fila, re);
  const datos = {
    ingresos: f(49, /^VI\. INGRESOS TOTALES/i),
    gastos: f(50, /^VII\. GASTOS TOTALES/i),
    personal: f(27, /^personal$/i),
    ird: f(43, /^inversi.n real directa/i),
    prestaciones: f(31, /^prestaciones de la seguridad social/i),
    copa: f(16, /^sub\s*-\s*total/i),
    copa_ds: f(14, /^distribuci.n secundaria/i),
    copa_fe: f(15, /^ley de financiamiento educativo/i),
    trib_prov: f(12, /^de or.gen provincial/i),
  };
  const comp = [
    { id: 'personal', nombre: 'Sueldos', color: '#2a78d6', v: datos.personal },
    { id: 'jub', nombre: 'Jubilaciones y pensiones', color: '#eb6834', v: datos.prestaciones },
    { id: 'transf', nombre: 'Transferencias', ayuda: 'A municipios, escuelas privadas, subsidios', color: '#1baf7a', v: f(32, /^transferencias corrientes/i) },
    { id: 'bys', nombre: 'Bienes y servicios', color: '#c98500', v: f(28, /^bienes de consumo/i).map((x, i) => x + f(29, /^servicios$/i)[i]) },
    { id: 'obra', nombre: 'Obra pública', ayuda: 'Inversión real directa', color: '#d55181', v: datos.ird },
    { id: 'otros', nombre: 'Otros', ayuda: 'Intereses, transferencias de capital e inversión financiera', color: '#8b8a99',
      v: f(30, /^rentas de la propiedad/i).map((x, i) => x + f(44, /^transferencias de capital/i)[i] + f(48, /^inversi.n financiera/i)[i]) },
  ];
  ec.anios.forEach((y, i) => {
    const s = comp.reduce((a, c) => a + c.v[i], 0);
    if (!cerca(s, datos.gastos[i], 1)) fallar(`${ec._archivo}: en ${y} los componentes del gasto suman ${s.toFixed(2)} y el total es ${datos.gastos[i]}`);
  });
  const factor = {};
  ec.anios.forEach((y) => { if (ipc.factor[y]) factor[y] = ipc.factor[y]; });
  const series = [
    { id: 'total', nombre: 'Ingresos y gastos', lineas: [{ id: 'ingresos', nombre: 'Ingresos totales', clase: 'ing' }, { id: 'gastos', nombre: 'Gastos totales', clase: 'gas' }] },
    { id: 'personal', nombre: 'Sueldos', lineas: [{ id: 'personal', nombre: 'Gasto en personal', clase: 'c1' }] },
    { id: 'obra', nombre: 'Obra pública', lineas: [{ id: 'ird', nombre: 'Obra pública y equipamiento', clase: 'c5' }] },
    { id: 'jub', nombre: 'Jubilaciones', lineas: [{ id: 'prestaciones', nombre: 'Jubilaciones y pensiones', clase: 'c2' }] },
    { id: 'copa', nombre: 'Coparticipación', lineas: [{ id: 'copa', nombre: 'Coparticipación federal recibida', clase: 'c3' }] },
    { id: 'propios', nombre: 'Impuestos provinciales', lineas: [{ id: 'trib_prov', nombre: 'Impuestos provinciales recaudados', clase: 'c4' }] },
  ];
  const r2 = (a) => a.map((x) => Math.round(x * 100) / 100);
  Object.keys(datos).forEach((k) => { datos[k] = r2(datos[k]); });
  comp.forEach((c) => { c.v = r2(c.v); });
  return { anios: ec.anios, cortos: ec.anios.map((y) => `'${String(y).slice(2)}`), datos, comp, series, factor, baseTxt: ipc.baseTxt, url: ec.url };
}

// --------------------------------------------------------------------------
// Salario docente (Ministerio de Educación): maestro de grado, sin las sumas
// extraordinarias (bonos), trimestre por trimestre desde el primer año con IPC
// --------------------------------------------------------------------------
function armarSalario(sd, planta, ipc) {
  const primerAnio = Number(Object.keys(ipc.factor)[0]);
  const r2 = (x) => Math.round(x * 100) / 100;
  const tri = [];
  let previo = '';
  for (const t of sd.trimestres) {
    if (t.mes <= previo) fallar(`salario-docente.json: los trimestres no están en orden (${previo} y ${t.mes})`);
    previo = t.mes;
    const [y, m] = t.mes.split('-').map(Number);
    if (![3, 6, 9, 12].includes(m)) fallar(`salario-docente.json: ${t.mes} no es un fin de trimestre`);
    if (!(t.bruto >= t.bolsillo && t.bolsillo > t.sumas && t.sumas >= 0)) fallar(`salario-docente.json: ${t.mes} no cierra (bruto ${t.bruto}, bolsillo ${t.bolsillo}, sumas ${t.sumas})`);
    const im = ipc.mes(y, m);
    if (y < primerAnio || !im) continue;
    tri.push([y, m, r2(t.bruto - t.sumas), r2(t.bolsillo - t.sumas), t.sumas, Math.round((ipc.valorBase / im) * 1e6) / 1e6]);
  }
  if (!tri.length) fallar('salario-docente.json: no hay trimestres con IPC');
  for (let i = 1; i < tri.length; i++) {
    const [ya, ma] = tri[i - 1];
    const [yb, mb] = tri[i];
    if ((yb - ya) * 12 + mb - ma !== 3) fallar(`salario-docente.json: falta un trimestre entre ${ya}-${ma} y ${yb}-${mb}`);
  }
  const p = planta.cortes[planta.cortes.length - 1];
  if (p.docentes + p.no_docentes !== p.total) fallar(`planta-personal.json: en ${p.corte} docentes + no docentes no da el total`);
  const [py, pm] = p.corte.split('-').map(Number);
  const u = tri[tri.length - 1];
  return {
    tri,
    baseTxt: ipc.baseTxt,
    desde: tri[0][0],
    hasta: u[0],
    hastaTxt: `${MESES[u[1] - 1]} de ${u[0]}`,
    pagina: sd.pagina,
    archivos: sd.archivos,
    planta: { docentes: p.docentes, total: p.total, pctTxt: `${num((p.docentes / p.total) * 100, 0)} %`, corteTxt: `${MESES[pm - 1]} de ${py}`, url: p.url },
  };
}

// --------------------------------------------------------------------------
// Obra pública (inversión real directa): años completos de la serie de Nación,
// el mismo período de cada año con las planillas trimestrales y el último corte
// de la Contaduría
// --------------------------------------------------------------------------
function armarObra(historia, apnfPorClave, ipc, filaObra, ult, comp) {
  const r6 = (x) => Math.round(x * 1e6) / 1e6;
  const anual = historia.anios.map((y, i) => ({ anio: y, v: historia.datos.ird[i], g: historia.datos.gastos[i], f: historia.factor[y] || null }));
  const planillas = [...apnfPorClave.values()].sort((a, b) => a.anio - b.anio || a.trimestre - b.trimestre);
  for (const x of planillas.filter((z) => z.cierre && z.anio > historia.anios[historia.anios.length - 1])) {
    anual.push({ anio: x.anio, v: x.v.F44, g: x.v.F51, f: ipc.factor[x.anio] || null });
  }
  anual.forEach((x, i) => {
    if (i && x.anio !== anual[i - 1].anio + 1) fallar(`obra pública: falta el año ${anual[i - 1].anio + 1}`);
    if (!(x.v >= 0 && x.g > x.v)) fallar(`obra pública: ${x.anio} no cierra (inversión ${x.v}, gasto ${x.g})`);
  });
  const ultima = planillas[planillas.length - 1];
  let periodo = null;
  if (ultima && !ultima.cierre) {
    const q = ultima.trimestre;
    const anios = planillas.filter((z) => z.trimestre === q).map((z) => {
      const pr = ipc.prom(z.anio, 1, q * 3);
      return { anio: z.anio, v: z.v.F44, g: z.v.F51, f: pr ? r6(ipc.valorBase / pr) : null };
    });
    anios.forEach((x, i) => { if (i && x.anio !== anios[i - 1].anio + 1) fallar(`obra pública: falta la planilla de Nación ${anios[i - 1].anio + 1}-t${q}`); });
    periodo = { trimestre: q, texto: `Enero–${CORTE_MES[q - 1]}`, anios, url: ultima.p.url };
  }
  const ultimo = filaObra && filaObra.real !== null ? {
    largo: ult.largo, anioA: comp.anio, anioB: ult.anio, mes: ult.mes, real: filaObra.real,
    realTxt: render.pct(filaObra.real), bTxt: render.corto(filaObra.b), url: ult.p.url, urlA: comp.p.url,
  } : null;
  return { anual, periodo, ultimo, baseTxt: ipc.baseTxt, url: historia.url };
}

// --------------------------------------------------------------------------
// Ejecución contra el presupuesto aprobado (crédito original)
// --------------------------------------------------------------------------
// El cuadro de la Contaduría (Consolidado APNF) suma la Administración Central y
// los organismos no autofinanciados (arts. 1 y 2 de la ley), el INVICO y el IPS,
// que la ley aprueba por separado. Se arma el presupuesto con ese mismo universo y,
// si la Contaduría publicó su cuadro de crédito original, se exige que coincidan.
function armarPresupuestos(pa) {
  const mapa = new Map();
  for (const y of pa.anios) {
    const a = y.ac_odna;
    for (const k of ['recursos_corrientes', 'recursos_capital', 'erogaciones_corrientes', 'erogaciones_capital']) {
      if (typeof a[k] !== 'number' || !(a[k] >= 0)) fallar(`presupuesto-aprobado.json: ${y.anio} no tiene ac_odna.${k}`);
    }
    const ids = y.por_separado.map((x) => x.id);
    if (!ids.includes('invico') || !ids.includes('ips')) fallar(`presupuesto-aprobado.json: ${y.anio} tiene que sumar el INVICO y el IPS (el cuadro de la Contaduría los incluye)`);
    const aparte = y.por_separado.reduce((s, x) => s + x.monto, 0);
    const ingresos = a.recursos_corrientes + a.recursos_capital + aparte;
    const gastos = a.erogaciones_corrientes + a.erogaciones_capital + aparte;
    const c = y.control_contaduria;
    if (c && (!cerca(ingresos, c.ingresos_totales, 0.5) || !cerca(gastos, c.gastos_totales, 0.5))) {
      fallar(`presupuesto-aprobado.json: ${y.anio} no coincide con el crédito original de la Contaduría (ingresos ${ingresos.toFixed(2)} vs ${c.ingresos_totales}; gastos ${gastos.toFixed(2)} vs ${c.gastos_totales})`);
    }
    mapa.set(y.anio, { ...y, ingresos, gastos, resultado: ingresos - gastos });
  }
  return mapa;
}

// Una vista por ejercicio: el último corte (parcial o no) y cada año cerrado que
// tenga su presupuesto cargado. La portada las muestra con un selector de año.
function armarEjecucion(presupuestos, aifPorClave, ult, cifrasAif) {
  const vista = (x) => {
    const P = presupuestos.get(x.anio);
    if (!P) return null; // sin la ley de ese año no hay contra qué comparar
    const aparte = (id) => P.por_separado.find((s) => s.id === id);
    // Anillo: el círculo entero es el presupuesto del año (100 %); lo que lo supera da una segunda vuelta
    const fila = (id) => {
      const e = id === 'ing' ? x.r.VI : x.r.VII;
      const b = id === 'ing' ? P.ingresos : P.gastos;
      const v = e / b;
      return {
        id, nombre: id === 'ing' ? 'Ingresos' : 'Gastos',
        verbo: id === 'ing' ? 'recaudado' : 'ejecutado',
        etqPrev: id === 'ing' ? 'Previsto' : 'Aprobado',
        v, ancho: (Math.min(v, 1) * 100).toFixed(2), vuelta: v > 1 ? (Math.min(v - 1, 1) * 100).toFixed(2) : null,
        pctCorto: render.pctSin(v, 0), pctTxt: render.pctSin(v),
        ejecCorto: render.corto(e), prevCorto: render.corto(b),
        excesoPct: render.pctSin(v - 1, 0), excesoCorto: render.corto(Math.abs(e - b)),
      };
    };
    const filas = [fila('ing'), fila('gas')];
    const c = cifrasAif(x);
    const r = x.r;
    const sp = signo(P.resultado);
    const avance = (x.trimestre * 3) / 12;
    // La misma altura del año anterior, contra su propio presupuesto (solo en cortes parciales)
    const P0 = presupuestos.get(x.anio - 1);
    const x0 = aifPorClave.get(`${x.anio - 1}-t${x.trimestre}`);
    const antes = !x.cierre && P0 && x0 ? { anio: x.anio - 1, ingTxt: render.pctSin(x0.r.VI / P0.ingresos), gasTxt: render.pctSin(x0.r.VII / P0.gastos) } : null;
    if (antes) antes.iguales = antes.ingTxt === antes.gasTxt;
    const control = (B) => (B && B.control_contaduria ? { anio: B.anio, ley: B.ley, url: B.url, doc: B.control_contaduria.url, pagina: B.control_contaduria.pagina } : null);
    return {
      id: String(x.anio), anio: x.anio, parcial: !x.cierre,
      periodo: x.cierre ? `Enero a diciembre de ${x.anio}` : `Enero a ${x.mes} de ${x.anio}`,
      opcion: x.cierre ? `${x.anio} · año completo` : `${x.anio} · enero a ${x.mes}`,
      corteTexto: x.texto, mes: x.mes, meses: x.trimestre * 3,
      conMarca: avance < 1, giro: (avance * 360).toFixed(2),
      filas, conVuelta: filas.some((f) => f.vuelta), ingTxt: filas[0].pctTxt, gasTxt: filas[1].pctTxt,
      excede: filas[1].v > 1 ? { pct: filas[1].excesoPct, monto: filas[1].excesoCorto } : null,
      resultado: {
        valor: c.resultado, clase: c.clase, palabra: c.palabra, minuscula: c.minuscula, corto: c.resultadoCorto, ratioTxt: render.pctSin(Math.abs(c.ratio)),
      },
      previsto: { clase: sp.clase, palabra: sp.palabra, minuscula: sp.minuscula, corto: render.corto(Math.abs(P.resultado)) },
      ley: P.ley, url: P.url, articulos: P.ac_odna.articulos,
      componentes: {
        acIng: num(P.ac_odna.recursos_corrientes + P.ac_odna.recursos_capital), acGas: num(P.ac_odna.erogaciones_corrientes + P.ac_odna.erogaciones_capital),
        invico: num(aparte('invico').monto), invicoArt: aparte('invico').articulo,
        ips: num(aparte('ips').monto), ipsArt: aparte('ips').articulo,
        ing: num(P.ingresos), gas: num(P.gastos),
      },
      control: control(P), controlAnterior: control(P0),
      notaIps: Boolean(P.nota_aporte_ips),
      antes,
      calculo: {
        VI: num(r.VI), VII: num(r.VII), IX: conSigno(r.IX), X: num(r.X), XI: num(r.XI), XIII: conSigno(r.XIII),
        IXcalc: conSigno(r.VI - r.VII), XIIIcalc: conSigno(r.IX + r.X - r.XI),
        redondeoIX: !cerca(r.IX, Math.round((r.VI - r.VII) * 100) / 100, 0.005),
        redondeoXIII: !cerca(r.XIII, Math.round((r.IX + r.X - r.XI) * 100) / 100, 0.005),
        url: x.p.url, pagina: x.p.pagina_resultado, publicado: c.publicado,
      },
    };
  };
  const cerrados = [...aifPorClave.values()].filter((x) => x.cierre && x !== ult).sort((a, b) => b.anio - a.anio);
  const primera = vista(ult);
  if (!primera) return null; // sin presupuesto cargado para el año del último corte: la portada vuelve al formato simple
  const vistas = [primera, ...cerrados.map(vista).filter(Boolean)];
  return { anio: ult.anio, vistas, inicial: primera.id };
}

// --------------------------------------------------------------------------
// Modelo
// --------------------------------------------------------------------------
function construir() {
  const meta = leer('meta.json');
  const apnf = leerCarpeta('nacion-apnf');
  const aif = leerCarpeta('contaduria-aif');
  const deuda = leer('deuda.json');
  const inst = leer('institucional.json');
  const catalogo = leer('documentos.json');
  const ipc = armarIpc(leer('ipc-indec.json'));
  const presupuestoAprobado = leer('presupuesto-aprobado.json');
  const presupuestos = armarPresupuestos(presupuestoAprobado);
  // Los artículos 1 y 2 tienen que coincidir con el esquema AIF cargado en la página del presupuesto
  const dirPres = path.join(DIR, '..', 'presupuestos');
  for (const f of fs.existsSync(dirPres) ? fs.readdirSync(dirPres).filter((x) => /^\d{4}\.json$/.test(x)) : []) {
    const d = JSON.parse(fs.readFileSync(path.join(dirPres, f), 'utf8'));
    const y = d.comparado_con && d.comparado_con.anio;
    const a = d.aif && d.aif[y];
    const P = presupuestos.get(y);
    if (!a || !P) continue;
    const pares = [['ingresos_corrientes', 'recursos_corrientes'], ['ingresos_capital', 'recursos_capital'], ['gastos_corrientes', 'erogaciones_corrientes'], ['gastos_capital', 'erogaciones_capital']];
    for (const [k1, k2] of pares) if (!cerca(a[k1], P.ac_odna[k2], 0.2)) fallar(`presupuesto-aprobado.json: ${y} ${k2} (${P.ac_odna[k2]}) no coincide con presupuestos/${f} aif.${y}.${k1} (${a[k1]})`);
  }
  const ec = { ...leer('serie-mecon/clasificacion-economica.json'), _archivo: 'serie-mecon/clasificacion-economica.json' };
  const ff = { ...leer('serie-mecon/finalidad-funcion.json'), _archivo: 'serie-mecon/finalidad-funcion.json' };

  const docs = new Map(catalogo.documentos.map((d) => [d.id, d]));

  // ---- Cortes ------------------------------------------------------------
  const apnfPorClave = new Map();
  for (const p of apnf) {
    const v = validarApnf(p);
    const c = corte(p.anio, p.trimestre);
    apnfPorClave.set(c.clave, { ...c, v, p, doc: docs.get(`apnf-${c.clave}`) });
    if (!docs.get(`apnf-${c.clave}`)) fallar(`documentos.json no tiene la planilla apnf-${c.clave}`);
  }
  const aifPorClave = new Map();
  for (const p of aif) {
    const r = validarAif(p);
    const c = corte(p.anio, p.trimestre);
    aifPorClave.set(c.clave, { ...c, r, p, doc: docs.get(`aif-${c.clave}`) });
    if (!docs.get(`aif-${c.clave}`)) fallar(`documentos.json no tiene el PDF aif-${c.clave}`);
  }
  const apnfCierres = new Map([...apnfPorClave.values()].filter((x) => x.cierre).map((x) => [x.anio, x]));

  // La serie anual del MECON tiene que coincidir con las planillas trimestrales ya cargadas
  for (const [y, x] of apnfCierres) {
    const i = ec.anios.indexOf(y);
    if (i < 0) continue;
    const ing = filaSerie(ec, 49, /^VI\. INGRESOS TOTALES/i)[i];
    const gas = filaSerie(ec, 50, /^VII\. GASTOS TOTALES/i)[i];
    if (!cerca(ing, x.v.F50, 0.06) || !cerca(gas, x.v.F51, 0.06)) fallar(`serie-mecon/clasificacion-economica.json: ${y} no coincide con nacion-apnf/${y}-t4.json (ingresos ${ing} vs ${x.v.F50}; gastos ${gas} vs ${x.v.F51})`);
  }

  // ---- Portada: último corte de Contaduría ------------------------------
  const aifOrden = [...aifPorClave.values()].sort((a, b) => a.anio - b.anio || a.trimestre - b.trimestre);
  const ult = aifOrden[aifOrden.length - 1];
  const comp = aifPorClave.get(`${ult.anio - 1}-t${ult.trimestre}`);
  const cierreAnt = ult.cierre ? null : aifPorClave.get(`${ult.anio - 1}-t4`);
  if (!comp) fallar(`falta el corte de Contaduría ${ult.anio - 1}-t${ult.trimestre} para comparar con ${ult.clave}`);

  const cifrasAif = (x) => {
    const s = signo(x.r.XIII);
    return {
      corte: { anio: x.anio, trimestre: x.trimestre, texto: x.texto, largo: x.largo, corto: x.corto, cierre: x.cierre, mes: x.mes },
      ingresos: x.r.VI, gastos: x.r.VII, resultado: x.r.XIII, ratio: x.r.XIII / x.r.VI,
      ingresosCorto: render.corto(x.r.VI), gastosCorto: render.corto(x.r.VII), resultadoCorto: render.corto(Math.abs(x.r.XIII)),
      ingresosTxt: num(x.r.VI), gastosTxt: num(x.r.VII), resultadoTxt: conSigno(x.r.XIII), resultadoAbsTxt: num(Math.abs(x.r.XIII)),
      ...s,
      url: x.p.url, paginaResultado: x.p.pagina_resultado, publicado: x.p.publicado_portal ? fechaCorta(x.p.publicado_portal) : null,
    };
  };
  const p0 = cifrasAif(ult);
  const p1 = cifrasAif(comp);
  const r = ult.r;
  const maxIG = Math.max(p0.ingresos, p0.gastos);
  const portada = {
    ...p0,
    parcial: !ult.cierre,
    titulo: ult.cierre ? `Año ${ult.anio}` : `Enero a ${ult.mes} de ${ult.anio}`,
    descripcion: `${ult.cierre ? `En ${ult.anio}` : `De enero a ${ult.mes} de ${ult.anio}`} la Provincia de Corrientes ingresó ${p0.ingresosCorto} y gastó ${p0.gastosCorto}.`,
    anchoIng: ((p0.ingresos / maxIG) * 100).toFixed(2),
    anchoGas: ((p0.gastos / maxIG) * 100).toFixed(2),
    ratioTxt: render.pctSin(Math.abs(p0.ratio)),
    ejecucion: armarEjecucion(presupuestos, aifPorClave, ult, cifrasAif),
    comparacion: p1,
    cierreAnterior: cierreAnt ? cifrasAif(cierreAnt) : null,
    calculo: {
      VI: num(r.VI), VII: num(r.VII), IX: conSigno(r.IX), X: num(r.X), XI: num(r.XI), XIII: conSigno(r.XIII),
      IXcalc: conSigno(r.VI - r.VII), XIIIcalc: conSigno(r.IX + r.X - r.XI),
      redondeoIX: !cerca(r.IX, Math.round((r.VI - r.VII) * 100) / 100, 0.005),
      redondeoXIII: !cerca(r.XIII, Math.round((r.IX + r.X - r.XI) * 100) / 100, 0.005),
      url: ult.p.url, pagina: ult.p.pagina_resultado,
    },
  };

  // ---- Qué cambió contra el mismo período del año anterior --------------
  const nodoAif = (x, seccion, re) => {
    const { nodos } = arbolAif(x.p);
    const n = nodos.find((k) => k.seccion === seccion && re.test(k.f.etiqueta));
    return n ? n.f.valor : null;
  };
  const mesesCorte = ult.trimestre * 3;
  const pA = ipc.prom(comp.anio, 1, mesesCorte);
  const pB = ipc.prom(ult.anio, 1, mesesCorte);
  const inflacion = pA && pB ? pB / pA - 1 : null;
  const RUBROS_CAMBIO = [
    { id: 'ingresos', nombre: 'Ingresos totales', s: 'VI' },
    { id: 'copa', nombre: 'Coparticipación federal', ayuda: 'Incluye Financiamiento Educativo y compensación del Consenso Fiscal', s: 'I', re: /sub\s*-\s*total/i },
    { id: 'propios', nombre: 'Impuestos provinciales', ayuda: 'Ingresos Brutos, Sellos, Inmobiliario', s: 'I', re: /de origen provincial/i },
    { id: 'gastos', nombre: 'Gastos totales', s: 'VII' },
    { id: 'personal', nombre: 'Sueldos', ayuda: 'Gasto en personal', s: 'II', re: /^-\s*personal/i },
    { id: 'jub', nombre: 'Jubilaciones y pensiones', ayuda: 'Prestaciones de la seguridad social', s: 'II', re: /prestaciones de la seguridad social/i },
    { id: 'municipios', nombre: 'Coparticipación a municipios', s: 'II', re: /coparticipacion a municipios/i },
    { id: 'obra', nombre: 'Obra pública y equipamiento', ayuda: 'Inversión real directa', s: 'V', re: /inversi.n real directa/i },
  ];
  const filasCambio = RUBROS_CAMBIO.map((k) => {
    const a = k.re ? nodoAif(comp, k.s, k.re) : comp.r[k.s];
    const b = k.re ? nodoAif(ult, k.s, k.re) : ult.r[k.s];
    if (typeof a !== 'number' || typeof b !== 'number') fallar(`no encontré «${k.nombre}» en los cuadros ${comp.clave} y ${ult.clave}`);
    const nom = b / a - 1;
    const real = inflacion !== null ? (1 + nom) / (1 + inflacion) - 1 : null;
    return { ...k, re: undefined, a, b, nom, real, aTxt: render.corto(a, { abrev: true }), bTxt: render.corto(b, { abrev: true }), nomTxt: render.pct(nom), realTxt: real !== null ? render.pct(real) : null };
  });
  const maxCambio = Math.max(...filasCambio.map((f) => Math.abs(f.real !== null ? f.real : f.nom)), ...filasCambio.map((f) => Math.abs(f.nom)));
  filasCambio.forEach((f) => {
    f.wReal = f.real !== null ? ((Math.abs(f.real) / maxCambio) * 100).toFixed(2) : '0';
    f.wNom = ((Math.abs(f.nom) / maxCambio) * 100).toFixed(2);
  });
  // Variación neta de la deuda flotante: aumento (fuente financiera) menos disminución (aplicación financiera)
  const flotNeta = (x) => {
    const au = nodoAif(x, 'XIV', /aumento.*deuda flotante/i);
    const di = nodoAif(x, 'XV', /disminuci.n de deuda flotante/i);
    return au === null ? null : au - (di || 0);
  };
  const flotA = flotNeta(comp);
  const flotB = flotNeta(ult);
  const cambios = {
    corte: ult.texto, largo: ult.largo, anioA: comp.anio, anioB: ult.anio, mes: ult.mes,
    inflacion, inflacionTxt: inflacion !== null ? render.pctSin(inflacion) : null,
    filas: filasCambio,
    resultadoA: p1, resultadoB: p0,
    flotante: flotA !== null && flotB !== null ? { a: flotA, b: flotB, aTxt: render.corto(flotA), bTxt: render.corto(flotB), veces: num(flotB / flotA, 1) } : null,
    urlA: comp.p.url, urlB: ult.p.url,
  };

  // ---- Serie de cierres (Nación) y año en curso (Contaduría) -------------
  const cierres = [...apnfCierres.values()].sort((a, b) => a.anio - b.anio);
  const serie = cierres.map((x) => {
    const s = signo(x.v.F53);
    const ratio = x.v.F53 / x.v.F50;
    const real = ipc.factor[x.anio] ? x.v.F53 * ipc.factor[x.anio] : null;
    return {
      anio: x.anio, resultado: x.v.F53, ratio, real, parcial: false,
      ratioTxt: render.pct(ratio), realTxt: real !== null ? render.corto(real, { signo: true, abrev: true }) : '—',
      ...s,
    };
  });
  const anioCurso = Math.max(...[...apnfPorClave.values(), ...aifPorClave.values()].map((x) => x.anio));
  if (!apnfCierres.has(anioCurso) && ult.anio === anioCurso && !ult.cierre) {
    const pr = ipc.prom(ult.anio, 1, ult.trimestre * 3);
    const real = pr ? ult.r.XIII * (ipc.valorBase / pr) : null;
    serie.push({
      anio: ult.anio, resultado: ult.r.XIII, ratio: ult.r.XIII / ult.r.VI, real, parcial: true, corto: ult.corto,
      ratioTxt: render.pct(ult.r.XIII / ult.r.VI), realTxt: real !== null ? render.corto(real, { signo: true, abrev: true }) : '—',
      ...signo(ult.r.XIII),
    });
  }
  const maxR = Math.max(...serie.map((s) => Math.abs(s.ratio)));
  const maxReal = Math.max(...serie.filter((s) => s.real !== null).map((s) => Math.abs(s.real)));
  for (const s of serie) {
    s.wR = ((Math.abs(s.ratio) / maxR) * 100).toFixed(2);
    s.wReal = s.real !== null ? ((Math.abs(s.real) / maxReal) * 100).toFixed(2) : '0';
    s.aria = `${s.anio}${s.parcial ? ` (${s.corto}, parcial)` : ''}: ${s.min} de ${num(Math.abs(s.resultado), 0)} millones de pesos, ${render.pctSin(Math.abs(s.ratio))} de los ingresos`;
  }
  const ultimoCierre = serie.filter((s) => !s.parcial).pop();

  // ---- Deuda ---------------------------------------------------------------
  for (const s of deuda.stocks) {
    const suma = s.consolidada + s.flotante + s.otras_largo_plazo;
    if (!cerca(suma, s.total, 0.05)) fallar(`deuda.json ${s.anio}: el total ${s.total} no es la suma de sus componentes (${suma.toFixed(2)})`);
  }
  const comp25 = deuda.composicion;
  const totFinal = comp25.cuentas.reduce((a, c) => a + c.saldo_final, 0);
  const stockComp = deuda.stocks.find((s) => s.anio === comp25.anio);
  const stockAnt = deuda.stocks.find((s) => s.anio === comp25.anio - 1);
  const totInicial = comp25.cuentas.reduce((a, c) => a + c.saldo_inicial, 0);
  if (!cerca(totFinal, stockComp.flotante, 0.1)) fallar(`deuda.json: la composición ${comp25.anio} suma ${totFinal.toFixed(2)} y el saldo es ${stockComp.flotante}`);
  if (stockAnt && !cerca(totInicial, stockAnt.flotante, 0.1)) fallar(`deuda.json: el saldo inicial de la composición (${totInicial.toFixed(2)}) no coincide con el cierre anterior (${stockAnt.flotante})`);
  const stocks = deuda.stocks.map((s) => {
    const fDic = ipc.mes(s.anio, 12) ? ipc.valorBase / ipc.mes(s.anio, 12) : null;
    return {
      ...s,
      flotanteReal: fDic ? s.flotante * fDic : null, consolidadaReal: fDic ? s.consolidada * fDic : null, totalReal: fDic ? s.total * fDic : null,
      flotanteTxt: num(s.flotante), consolidadaTxt: num(s.consolidada), totalTxt: num(s.total),
    };
  });
  const maxNom = Math.max(...stocks.map((s) => Math.max(s.flotante, s.consolidada)));
  const maxRealD = Math.max(...stocks.map((s) => Math.max(s.flotanteReal || 0, s.consolidadaReal || 0)));
  for (const s of stocks) {
    s.hFN = ((s.flotante / maxNom) * 100).toFixed(2); s.hCN = ((s.consolidada / maxNom) * 100).toFixed(2);
    s.hFR = s.flotanteReal ? ((s.flotanteReal / maxRealD) * 100).toFixed(2) : '0'; s.hCR = s.consolidadaReal ? ((s.consolidadaReal / maxRealD) * 100).toFixed(2) : '0';
    s.fNC = render.corto(s.flotante, { abrev: true }); s.cNC = render.corto(s.consolidada, { abrev: true });
    s.fRC = s.flotanteReal ? render.corto(s.flotanteReal, { abrev: true }) : '—'; s.cRC = s.consolidadaReal ? render.corto(s.consolidadaReal, { abrev: true }) : '—';
  }
  const dPrim = stocks[0];
  const dUlt = stocks[stocks.length - 1];
  const nombreCuenta = (n) => {
    const t = n.toLowerCase()
      .replace(/\ba c\.p\./g, 'a corto plazo').replace(/\bp\//g, 'para ').replace(/\bterc\./g, 'terceros')
      .replace(/\bf\.g\.d\.s\b/g, 'F.G.D.S.').replace(/\borg\.descent\./g, 'organismos descentralizados')
      .replace(/\btransf\./g, 'transferencias').replace(/yacireta/g, 'Yacyretá').replace(/regalias/g, 'regalías')
      .replace(/\s+/g, ' ').trim();
    return t.charAt(0).toUpperCase() + t.slice(1);
  };
  const cuentasOrd = [...comp25.cuentas].sort((a, b) => b.saldo_final - a.saldo_final);
  const principales = cuentasOrd.slice(0, 7);
  const resto = cuentasOrd.slice(7);
  const restoFinal = resto.reduce((a, c) => a + c.saldo_final, 0);
  const composicion = {
    anio: comp25.anio, url: comp25.url, paginas: comp25.paginas,
    filas: [
      ...principales.map((c) => ({ nombre: nombreCuenta(c.cuenta), valor: c.saldo_final, txt: render.corto(c.saldo_final), w: ((c.saldo_final / principales[0].saldo_final) * 100).toFixed(2), share: render.pctSin(c.saldo_final / totFinal) })),
      { nombre: `Otras ${resto.length} cuentas`, valor: restoFinal, txt: render.corto(restoFinal), w: ((restoFinal / principales[0].saldo_final) * 100).toFixed(2), share: render.pctSin(restoFinal / totFinal), resto: true },
    ],
    totalTxt: render.corto(stockComp.flotante),
  };
  const deudaModelo = {
    stocks, composicion, fuente: deuda.fuente || null,
    primero: dPrim, ultimo: dUlt,
    vecesNom: num(dUlt.flotante / dPrim.flotante, 1),
    vecesReal: dUlt.flotanteReal && dPrim.flotanteReal ? num(dUlt.flotanteReal / dPrim.flotanteReal, 1) : null,
    ultimoTotalCorto: render.corto(dUlt.total), ultimoFlotanteCorto: render.corto(dUlt.flotante), ultimoConsolidadaCorto: render.corto(dUlt.consolidada),
  };

  // ---- Cuentas de Inversión y Legislatura --------------------------------
  const sinConstancia = inst.ejercicios.filter((e) => e.estado === 'sin_constancia').map((e) => e.ejercicio).sort();
  const listaAnios = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}` : String(xs[0] || ''));
  const institucional = {
    cita: inst.cita,
    revisado: inst.revisado,
    revisadoTxt: fechaCorta(inst.revisado),
    sinConstancia,
    sinConstanciaTxt: listaAnios(sinConstancia),
    desde: sinConstancia[0],
    cuantosTxt: ['ningún', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'][sinConstancia.length] || String(sinConstancia.length),
    cuantos: sinConstancia.length,
    ejercicios: inst.ejercicios.map((e) => ({
      ejercicio: e.ejercicio, estado: e.estado, plazo: e.plazo,
      legislatura: e.legislatura || null,
    })),
  };

  // ---- Fuentes y descargas -------------------------------------------------
  const tam = (b) => (b ? (b >= 1048576 ? `${num(b / 1048576, 1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`) : null);
  const docVista = (d) => d && ({ ...d, tamano: tam(d.bytes) });
  const anios = [...new Set(catalogo.documentos.map((d) => d.anio))].sort((a, b) => b - a);
  const ejecuciones = anios
    .filter((y) => catalogo.documentos.some((d) => d.grupo === 'ejecucion' && d.anio === y))
    .map((y, i) => ({
      anio: y,
      abierto: i === 0,
      cortes: [4, 3, 2, 1].map((t) => ({
        ...corte(y, t),
        apnf: docVista(docs.get(`apnf-${y}-t${t}`)),
        aif: docVista(docs.get(`aif-${y}-t${t}`)),
      })).filter((c) => (c.aif && c.aif.estado === 'disponible') || (c.apnf && c.apnf.estado === 'disponible')),
    }));
  const cuentasBib = anios
    .filter((y) => catalogo.documentos.some((d) => d.grupo === 'cuenta' && d.anio === y))
    .map((y) => ({ anio: y, cuenta: docVista(docs.get(`cuenta-${y}`)), dictamen: docVista(docs.get(`dictamen-${y}`)) }));

  // ---- Datos para el navegador ------------------------------------------
  const CELDAS = [...APNF_ESQUEMA.map((x) => x.c), ...APNF_RESULTADOS.map((x) => x.c), 'F17', 'F52'];
  const funciones = armarFunciones(ff, apnfCierres, ipc);
  const historia = armarHistoria(ec, ipc);
  const cliente = {
    revisado: meta.revisado,
    celdas: CELDAS,
    esquema: APNF_ESQUEMA.map((x) => ({ c: x.c, l: x.l, p: x.p })),
    apnf: [...apnfPorClave.values()].sort((a, b) => a.anio - b.anio || a.trimestre - b.trimestre).map((x) => ({
      k: x.clave, a: x.anio, t: x.trimestre, corte: x.texto, v: CELDAS.map((c) => x.v[c]), url: x.doc.url, formato: x.doc.formato,
    })),
    aif: aifOrden.map((x) => ({
      k: x.clave, a: x.anio, t: x.trimestre, corte: x.texto, url: x.p.url, pag: x.p.pagina_resultado,
      filas: x.p.filas.map((f) => [f.nivel, f.etiqueta, f.valor]),
    })),
    anios: serie.map((x) => x.anio),
    enCurso: serie.some((s) => s.parcial) ? anioCurso : null,
    funciones,
    historia,
  };
  const anioInicial = ultimoCierre.anio;

  // Coparticipación mensual (DNAP): validada contra la serie anual del MECON
  const cm = leer('coparticipacion-mensual.json');
  const copaAnual = historia.datos.copa;
  const aniosM = [...new Set(Object.keys(cm.mensual).map((k) => Number(k.slice(0, 4))))].sort((a, b) => a - b);
  const copaMensual = { anios: aniosM, v: {}, f: {}, baseTxt: ipc.baseTxt, hasta: cm.hasta, pagina: cm.pagina, archivos: cm.archivos };
  for (const y of aniosM) {
    copaMensual.v[y] = [];
    copaMensual.f[y] = [];
    for (let m = 1; m <= 12; m++) {
      const x = cm.mensual[`${y}-${String(m).padStart(2, '0')}`];
      copaMensual.v[y].push(x ? x.total : null);
      const im = ipc.mes(y, m);
      copaMensual.f[y].push(x && im ? Math.round((ipc.valorBase / im) * 1e6) / 1e6 : null);
    }
    const completos = copaMensual.v[y].filter((x) => x !== null).length === 12;
    const i = historia.anios.indexOf(y);
    if (completos && i >= 0) {
      const suma = copaMensual.v[y].reduce((a, b) => a + b, 0);
      const r = suma / copaAnual[i];
      if (r < 0.9 || r > 1.1) fallar(`coparticipacion-mensual.json: ${y} suma ${suma.toFixed(1)} y la serie anual del MECON ${copaAnual[i]} (¿cambió la unidad de la planilla?)`);
    }
  }
  const [hy, hm] = cm.hasta.split('-').map(Number);
  copaMensual.hastaTxt = `${MESES[hm - 1]} de ${hy}`;
  cliente.copaMensual = copaMensual;
  const fc = filasCambio.find((f) => f.id === 'copa');
  const copaParcial = fc ? { mes: ult.mes, anioA: comp.anio, anioB: ult.anio, real: fc.real, nom: fc.nom } : null;
  cliente.copaParcial = copaParcial;

  // Transferencias a municipios: años completos y el último corte contra el mismo período del año anterior
  const muniCorte = (x) => {
    const m = municipiosAif(x.p);
    const meses = x.trimestre * 3;
    const pr = ipc.prom(x.anio, 1, meses);
    return {
      anio: x.anio, t: x.trimestre, cierre: x.cierre, texto: x.texto, mes: x.mes,
      ...m, ley: m.copa + m.uno, disc: m.subCor + m.subCap,
      f: pr ? Math.round((ipc.valorBase / pr) * 1e6) / 1e6 : null,
      url: x.p.url,
    };
  };
  // Solo la racha de años seguidos que termina en el último cierre: un año sin cuadro (2021) no deja un hueco en la serie
  const cierresAif = aifOrden.filter((x) => x.cierre);
  let desdeMuni = cierresAif.length - 1;
  while (desdeMuni > 0 && cierresAif[desdeMuni - 1].anio === cierresAif[desdeMuni].anio - 1) desdeMuni--;
  const muniAnios = cierresAif.slice(Math.max(desdeMuni, 0)).map(muniCorte);
  const muniB = muniCorte(ult);
  const muniA = ult.cierre ? null : muniCorte(comp);
  if (!muniAnios.length) fallar('contaduria-aif: no hay ningún cierre anual para las transferencias a municipios');
  const municipios = {
    anios: muniAnios,
    periodo: muniA ? { a: muniA, b: muniB, texto: `enero–${ult.mes}` } : null,
    ultimo: muniB,
    baseTxt: ipc.baseTxt,
  };
  cliente.municipios = municipios;

  // Salario docente y obra pública
  const salario = armarSalario(leer('salario-docente.json'), leer('planta-personal.json'), ipc);
  cliente.salario = salario;
  const obra = armarObra(historia, apnfPorClave, ipc, filasCambio.find((f) => f.id === 'obra'), ult, comp);
  cliente.obra = obra;

  return {
    meta,
    revisado: { iso: meta.revisado, texto: fechaLarga(meta.revisado), corto: fechaCorta(meta.revisado) },
    ipc: { base: ipc.base, baseTxt: ipc.baseTxt, url: ipc.url, tramos: ipc.tramos, desde: Object.keys(ipc.factor)[0] },
    portada,
    cambios,
    serie,
    ultimoCierre,
    anioInicial,
    deuda: deudaModelo,
    institucional,
    biblioteca: { verificado: fechaCorta(catalogo.verificado), portales: catalogo.portales, ejecuciones, cuentas: cuentasBib },
    funciones,
    historia,
    cliente,
    clienteJson: JSON.stringify(cliente).replace(/</g, '\\u003c'),
    fichaInicial: render.renderFicha(cliente, { anio: anioInicial }),
    funcionesInicial: render.renderFunciones(funciones, { anio: funciones.anios[funciones.anios.length - 1], modo: 'pct', grupo: 'educacion' }).html,
    historiaInicial: render.renderHistoria(historia, { serie: 'total' }),
    composicionInicial: render.renderComposicion(historia, { modo: 'pct' }),
    copaInicial: render.renderCopa(historia, copaParcial, { modo: 'real' }),
    copaMensual,
    copaMensualInicial: render.renderCopaMensual(copaMensual, { modo: 'real' }).html,
    municipios,
    municipiosInicial: render.renderMunicipios(municipios, { modo: 'real' }),
    salario,
    salarioInicial: render.renderSalario(salario, { medida: 'bolsillo' }),
    obra,
    obraInicial: render.renderObra(obra, { vista: 'anual', medida: 'real' }),
    publico: JSON.stringify({
      titulo: 'Cuentas públicas de Corrientes · datos de ceciliagortari.com.ar/cuentas-publicas/',
      revisado: meta.revisado,
      unidad: meta.unidad,
      nota: 'Cifras tomadas de los originales oficiales. Cada período indica su fuente, su archivo y la celda o página de origen.',
      nacion_apnf: apnf.map(({ archivo, ...x }) => x),
      contaduria_aif: aif.map(({ archivo, ...x }) => x),
      presupuesto_aprobado: presupuestoAprobado,
      serie_mecon_clasificacion_economica: (({ _archivo, ...x }) => x)(ec),
      serie_mecon_finalidad_funcion: (({ _archivo, ...x }) => x)(ff),
      ipc_indec: leer('ipc-indec.json'),
      salario_docente: leer('salario-docente.json'),
      planta_personal: leer('planta-personal.json'),
      deuda,
      control_institucional: inst,
      documentos: catalogo,
    }),
    fmt: { num, conSigno, pct, pesos: render.pesos, corto: render.corto },
  };
}

module.exports = construir;
