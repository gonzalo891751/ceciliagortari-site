/**
 * CUENTAS DE CORRIENTES — cargador de datos para /cuentas-de-corrientes/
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
const render = require('../assets/js/cuentas-render.js');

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
// Modelo
// --------------------------------------------------------------------------
function construir() {
  const meta = leer('meta.json');
  const apnf = leerCarpeta('nacion-apnf');
  const aif = leerCarpeta('contaduria-aif');
  const deuda = leer('deuda.json');
  const inst = leer('institucional.json');
  const catalogo = leer('documentos.json');

  const docs = new Map(catalogo.documentos.map((d) => [d.id, d]));

  // ---- Series ----------------------------------------------------------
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

  // ---- Portada: último corte de Contaduría ----------------------------
  const aifOrden = [...aifPorClave.values()].sort((a, b) => a.anio - b.anio || a.trimestre - b.trimestre);
  const ult = aifOrden[aifOrden.length - 1];
  const comp = aifPorClave.get(`${ult.anio - 1}-t${ult.trimestre}`);
  const cierreAnt = ult.cierre ? null : aifPorClave.get(`${ult.anio - 1}-t4`);
  if (!comp) fallar(`falta el corte de Contaduría ${ult.anio - 1}-t${ult.trimestre} para comparar con ${ult.clave}`);

  const cifras = (x) => {
    const s = signo(x.r.XIII);
    return {
      corte: { anio: x.anio, trimestre: x.trimestre, texto: x.texto, largo: x.largo, corto: x.corto, cierre: x.cierre },
      ingresos: x.r.VI, gastos: x.r.VII, resultado: x.r.XIII,
      ingresosTxt: num(x.r.VI), gastosTxt: num(x.r.VII), resultadoTxt: conSigno(x.r.XIII),
      resultadoAbsTxt: num(Math.abs(x.r.XIII)),
      ...s,
      url: x.p.url, paginaResultado: x.p.pagina_resultado, publicado: x.p.publicado_portal ? fechaCorta(x.p.publicado_portal) : null,
    };
  };
  const p0 = cifras(ult);
  const p1 = cifras(comp);
  const mesUlt = ult.mes;
  const frase = (x, tiempo) => {
    if (x.clase === 'cero') return tiempo === 'pres' ? 'hubo equilibrio' : 'había equilibrio';
    return tiempo === 'pres' ? `hubo ${x.minuscula}` : `había ${x.minuscula}`;
  };
  const titular = ult.cierre
    ? `${ult.anio} cerró con ${p0.minuscula}. ${comp.anio} había cerrado con ${p1.minuscula}.`
    : `A ${mesUlt} de ${ult.anio} ${frase(p0, 'pres')}. Al mismo corte de ${comp.anio} ${frase(p1, 'pas')}.`;

  const r = ult.r;
  const portada = {
    ...p0,
    titular,
    parcial: !ult.cierre,
    comparacion: p1,
    cierreAnterior: cierreAnt ? { ...cifras(cierreAnt), texto: `${cierreAnt.anio} cerró con ${signo(cierreAnt.r.XIII).minuscula} de $${num(Math.abs(cierreAnt.r.XIII))} millones` } : null,
    calculo: {
      VI: num(r.VI), VII: num(r.VII), IX: conSigno(r.IX), X: num(r.X), XI: num(r.XI), XIII: conSigno(r.XIII),
      IXcalc: conSigno(r.VI - r.VII), XIIIcalc: conSigno(r.IX + r.X - r.XI),
      redondeoIX: !cerca(r.IX, Math.round((r.VI - r.VII) * 100) / 100, 0.005),
      redondeoXIII: !cerca(r.XIII, Math.round((r.IX + r.X - r.XI) * 100) / 100, 0.005),
      url: ult.p.url, pagina: ult.p.pagina_resultado,
    },
    escala: Math.max(Math.abs(p0.resultado), Math.abs(p1.resultado)),
  };
  portada.barras = [p1, p0].map((x) => ({ ...x, alto: Math.abs(x.resultado) / portada.escala }));

  // ---- Serie histórica: cierres APNF -----------------------------------
  const cierres = [...apnfPorClave.values()].filter((x) => x.cierre).sort((a, b) => a.anio - b.anio);
  const serie = cierres.map((x) => {
    const s = signo(x.v.F53);
    const ratio = x.v.F53 / x.v.F50;
    return {
      anio: x.anio, ingresos: x.v.F50, gastos: x.v.F51, resultado: x.v.F53, ratio,
      primario: x.v.F55, economico: x.v.F37,
      ingresosTxt: num(x.v.F50), gastosTxt: num(x.v.F51), resultadoTxt: conSigno(x.v.F53), resultadoAbsTxt: num(Math.abs(x.v.F53)),
      primarioTxt: conSigno(x.v.F55), economicoTxt: conSigno(x.v.F37),
      ratioTxt: pct(ratio), ...s,
      doc: x.doc.url, hoja: x.p.hoja,
    };
  });
  const maxRatio = Math.max(...serie.map((s) => Math.abs(s.ratio)));
  const maxNominal = Math.max(...serie.map((s) => Math.abs(s.resultado)));
  const posMaxR = Math.max(0, ...serie.map((s) => s.ratio));
  const negMaxR = Math.max(0, ...serie.map((s) => -s.ratio));
  const posMaxN = Math.max(0, ...serie.map((s) => s.resultado));
  const negMaxN = Math.max(0, ...serie.map((s) => -s.resultado));
  for (const s of serie) {
    // Alto de cada barra como fracción de su mitad del gráfico (arriba o abajo del cero)
    s.hR = (Math.abs(s.ratio) / (s.ratio >= 0 ? posMaxR || 1 : negMaxR || 1)).toFixed(4);
    s.hN = (Math.abs(s.resultado) / (s.resultado >= 0 ? posMaxN || 1 : negMaxN || 1)).toFixed(4);
    s.ariaLabel = `${s.anio}: ${s.minuscula} de ${num(Math.abs(s.resultado))} millones de pesos, ${pct(s.ratio)} de los ingresos`;
  }
  const ultimoCierre = serie[serie.length - 1];

  // ---- Año en curso ------------------------------------------------------
  const anioCurso = Math.max(...[...apnfPorClave.values(), ...aifPorClave.values()].map((x) => x.anio));
  const enCurso = (() => {
    if (cierres.some((c) => c.anio === anioCurso)) return null;
    const ap = [...apnfPorClave.values()].filter((x) => x.anio === anioCurso).sort((a, b) => b.trimestre - a.trimestre)[0];
    const ai = [...aifPorClave.values()].filter((x) => x.anio === anioCurso).sort((a, b) => b.trimestre - a.trimestre)[0];
    return {
      anio: anioCurso,
      apnf: ap ? { corte: ap.texto, corto: ap.corto, resultado: ap.v.F53, resultadoTxt: conSigno(ap.v.F53), ratioTxt: pct(ap.v.F53 / ap.v.F50), ...signo(ap.v.F53) } : null,
      aif: ai ? { corte: ai.texto, corto: ai.corto, resultado: ai.r.XIII, resultadoTxt: conSigno(ai.r.XIII), ...signo(ai.r.XIII) } : null,
    };
  })();

  // ---- Deuda ---------------------------------------------------------------
  for (const s of deuda.stocks) {
    const suma = s.consolidada + s.flotante + s.otras_largo_plazo;
    if (!cerca(suma, s.total, 0.05)) fallar(`deuda.json ${s.anio}: el total ${s.total} no es la suma de sus componentes (${suma.toFixed(2)})`);
  }
  const comp25 = deuda.composicion;
  const totFinal = comp25.cuentas.reduce((a, c) => a + c.saldo_final, 0);
  const totInicial = comp25.cuentas.reduce((a, c) => a + c.saldo_inicial, 0);
  const stockComp = deuda.stocks.find((s) => s.anio === comp25.anio);
  const stockAnt = deuda.stocks.find((s) => s.anio === comp25.anio - 1);
  if (!cerca(totFinal, stockComp.flotante, 0.1)) fallar(`deuda.json: la composición ${comp25.anio} suma ${totFinal.toFixed(2)} y el saldo es ${stockComp.flotante}`);
  if (stockAnt && !cerca(totInicial, stockAnt.flotante, 0.1)) fallar(`deuda.json: el saldo inicial de la composición (${totInicial.toFixed(2)}) no coincide con el cierre anterior (${stockAnt.flotante})`);
  const maxFlot = Math.max(...deuda.stocks.map((s) => Math.max(s.flotante, s.consolidada)));
  const stocks = deuda.stocks.map((s) => ({
    ...s,
    flotanteTxt: num(s.flotante), consolidadaTxt: num(s.consolidada), otrasTxt: num(s.otras_largo_plazo), totalTxt: num(s.total),
    altoFlotante: s.flotante / maxFlot, altoConsolidada: s.consolidada / maxFlot,
  }));
  const nombreCuenta = (n) => {
    const t = n.toLowerCase()
      .replace(/\ba c\.p\./g, 'a corto plazo')
      .replace(/\bp\//g, 'para ')
      .replace(/\bterc\./g, 'terceros')
      .replace(/\bf\.g\.d\.s\b/g, 'F.G.D.S.')
      .replace(/\borg\.descent\./g, 'organismos descentralizados')
      .replace(/\btransf\./g, 'transferencias')
      .replace(/yacireta/g, 'Yacyretá')
      .replace(/regalias/g, 'regalías')
      .replace(/\s+/g, ' ')
      .trim();
    return t.charAt(0).toUpperCase() + t.slice(1);
  };
  const cuentasOrd = [...comp25.cuentas].sort((a, b) => b.saldo_final - a.saldo_final);
  const principales = cuentasOrd.slice(0, 8);
  const resto = cuentasOrd.slice(8);
  const maxCta = principales[0].saldo_final;
  const composicion = {
    ...comp25,
    principales: principales.map((c) => ({
      ...c, nombre: nombreCuenta(c.cuenta), finalTxt: num(c.saldo_final), inicialTxt: num(c.saldo_inicial),
      variacionTxt: conSigno(c.saldo_final - c.saldo_inicial), alto: c.saldo_final / maxCta, participacion: num((c.saldo_final / totFinal) * 100, 1),
    })),
    resto: {
      cantidad: resto.length,
      final: resto.reduce((a, c) => a + c.saldo_final, 0),
      inicial: resto.reduce((a, c) => a + c.saldo_inicial, 0),
      detalle: resto.map((c) => ({ ...c, nombre: nombreCuenta(c.cuenta), finalTxt: num(c.saldo_final), inicialTxt: num(c.saldo_inicial) })),
    },
    // Totales tal como los publica el cuadro (la suma de filas redondeadas puede diferir en centavos)
    totalFinalTxt: num(stockComp.flotante), totalInicialTxt: num(stockAnt ? stockAnt.flotante : totInicial),
  };
  composicion.resto.finalTxt = num(composicion.resto.final);
  composicion.resto.inicialTxt = num(composicion.resto.inicial);

  // Flujos de deuda flotante en el AIF (financiamiento del período)
  const flujos = [];
  for (const x of aifOrden) {
    if (!(x.cierre || x.anio === ult.anio)) continue;
    const { nodos } = arbolAif(x.p);
    const aum = nodos.find((n) => n.seccion === 'XIV' && /aumento.*deuda flotante/i.test(n.f.etiqueta));
    const dis = nodos.find((n) => n.seccion === 'XV' && /disminuci.n de deuda flotante/i.test(n.f.etiqueta));
    if (!aum || !dis) continue;
    flujos.push({
      clave: x.clave, corte: x.texto, corto: x.corto, anio: x.anio, cierre: x.cierre,
      aumento: aum.f.valor, disminucion: dis.f.valor,
      aumentoTxt: num(aum.f.valor), disminucionTxt: num(dis.f.valor), netoTxt: conSigno(aum.f.valor - dis.f.valor),
      etiquetaAumento: limpiarEtiqueta(aum.f.etiqueta), etiquetaDisminucion: limpiarEtiqueta(dis.f.etiqueta),
      url: x.p.url, pagina: aum.f.pagina,
    });
  }

  // ---- Institucional ------------------------------------------------------
  const institucional = {
    ...inst,
    revisadoTxt: fechaLarga(inst.revisado),
    ejercicios: inst.ejercicios.map((e) => ({
      ...e,
      pedidos: e.pedidos.map((p) => ({ ...p, fechaTxt: fechaCorta(p.fecha) })),
    })),
    cronologia: inst.cronologia.map((c) => ({ ...c, fechaTxt: fechaCorta(c.fecha), anio: c.fecha.slice(0, 4) })),
    planteo: { ...inst.planteo, fechaTxt: fechaCorta(inst.planteo.fecha) },
    sinConstancia: inst.ejercicios.filter((e) => e.estado === 'sin_constancia').map((e) => e.ejercicio),
  };

  // ---- Biblioteca -----------------------------------------------------------
  const tam = (b) => (b ? (b >= 1048576 ? `${num(b / 1048576, 1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`) : null);
  const docVista = (d) => d && ({
    ...d,
    tamano: tam(d.bytes),
    detalle: [d.formato, d.paginas ? `${d.paginas} págs.` : null, tam(d.bytes)].filter(Boolean).join(' · '),
    origen: d.url ? new URL(d.url).host.replace(/^www\./, '') + (/nportal\.cgpc\.gob\.ar/.test(d.url) ? ' · se descarga' : '') : null,
  });
  const anios = [...new Set(catalogo.documentos.map((d) => d.anio))].sort((a, b) => b - a);
  const ejecuciones = anios
    .filter((y) => catalogo.documentos.some((d) => d.grupo === 'ejecucion' && d.anio === y))
    .map((y, i) => ({
      anio: y,
      abierto: i < 2,
      cortes: [1, 2, 3, 4].map((t) => ({
        ...corte(y, t),
        apnf: docVista(docs.get(`apnf-${y}-t${t}`)),
        aif: docVista(docs.get(`aif-${y}-t${t}`)),
      })).filter((c) => c.apnf || c.aif),
    }));
  const cuentasBib = anios
    .filter((y) => catalogo.documentos.some((d) => d.grupo === 'cuenta' && d.anio === y))
    .map((y, i) => ({
      anio: y,
      abierto: i < 2,
      cuenta: docVista(docs.get(`cuenta-${y}`)),
      otros: catalogo.documentos.filter((d) => d.grupo === 'cuenta' && d.anio === y && d.tipo !== 'cuenta').map(docVista),
    }));

  // ---- Datos para el navegador (explorador) -------------------------------
  // Compactos: los valores APNF van en el orden de CELDAS y los rótulos de la
  // planilla se toman de la última publicada (son los mismos en todas, cambia la caja).
  const CELDAS = [...APNF_ESQUEMA.map((x) => x.c), ...APNF_RESULTADOS.map((x) => x.c), 'F17', 'F52'];
  const ultApnf = [...apnfPorClave.values()].sort((a, b) => a.anio - b.anio || a.trimestre - b.trimestre).pop();
  const rotulos = Object.fromEntries(ultApnf.p.filas.map((f) => [f.celda, f.etiqueta.trim()]));
  const cliente = {
    revisado: meta.revisado,
    celdas: CELDAS,
    esquema: APNF_ESQUEMA.map((x) => ({ c: x.c, l: x.l, r: x.r || null, p: x.p, eq: x.eq || null })),
    resultados: APNF_RESULTADOS,
    rotulos,
    apnf: [...apnfPorClave.values()].sort((a, b) => a.anio - b.anio || a.trimestre - b.trimestre).map((x) => ({
      k: x.clave, a: x.anio, t: x.trimestre, corte: x.texto, corto: x.corto,
      v: CELDAS.map((c) => x.v[c]),
      url: x.doc.url, hoja: x.p.hoja, formato: x.doc.formato,
    })),
    // Detalle de Contaduría solo para los años que muestra el explorador (último cierre y año en curso)
    aif: aifOrden.filter((x) => x.anio >= ultimoCierre.anio).map((x) => ({
      k: x.clave, a: x.anio, t: x.trimestre, corte: x.texto, corto: x.corto,
      url: x.p.url, publicado: x.p.publicado_portal, pag: x.p.pagina_resultado,
      filas: x.p.filas.map((f) => [f.nivel, f.etiqueta, f.valor, f.pagina]),
      dif: (x.p.diferencias_de_origen || []).map((d) => ({ e: d.etiqueta, p: d.pagina, n: d.nota })),
    })),
    anios: serie.map((x) => x.anio),
    enCurso: enCurso ? enCurso.anio : null,
  };

  // Dos resultados para el último cierre: APNF de Nación y AIF de Contaduría
  const dosResultados = (() => {
    const y = ultimoCierre.anio;
    const a = apnfPorClave.get(`${y}-t4`);
    const c = aifPorClave.get(`${y}-t4`);
    if (!a || !c) return null;
    return {
      anio: y,
      apnf: conSigno(a.v.F53), apnfIng: num(a.v.F50), apnfGas: num(a.v.F51),
      aifIX: conSigno(c.r.IX), aifXIII: conSigno(c.r.XIII), aifIng: num(c.r.VI), aifGas: num(c.r.VII),
      nota: ((a.p.notas || []).find((n) => /^Nota 2/i.test(n)) || '').replace(/^Nota 2:\s*/i, '').replace(/\s+/g, ' ').trim() || null,
      urlApnf: a.doc.url, urlAif: c.p.url, paginaAif: c.p.pagina_resultado, hoja: a.p.hoja,
    };
  })();
  cliente.dosResultados = dosResultados;
  delete cliente.nota2025;

  return {
    meta,
    revisado: { iso: meta.revisado, texto: fechaLarga(meta.revisado), corto: fechaCorta(meta.revisado) },
    portada,
    serie,
    ultimoCierre,
    escala: {
      posR: (posMaxR / (posMaxR + negMaxR)).toFixed(4), negR: (negMaxR / (posMaxR + negMaxR)).toFixed(4),
      posN: (posMaxN / (posMaxN + negMaxN)).toFixed(4), negN: (negMaxN / (posMaxN + negMaxN)).toFixed(4),
    },
    enCurso,
    deuda: { ...deuda, stocks, composicion, movimientos: flujos, ultimo: stocks[stocks.length - 1] },
    institucional,
    biblioteca: { verificado: fechaCorta(catalogo.verificado), portales: catalogo.portales, ejecuciones, cuentas: cuentasBib },
    dosResultados,
    cliente,
    clienteJson: JSON.stringify(cliente).replace(/</g, '\\u003c'),
    fichaInicial: render.renderFicha(cliente, { anio: ultimoCierre.anio }),
    // Archivo público /cuentas-de-corrientes/datos.json: los datos tal como están versionados
    publico: JSON.stringify({
      titulo: 'Cuentas de Corrientes · datos de ceciliagortari.com.ar/cuentas-de-corrientes/',
      revisado: meta.revisado,
      unidad: meta.unidad,
      nota: 'Cifras tomadas de los originales oficiales. Cada período indica su fuente, su archivo y la celda o página de origen.',
      nacion_apnf: apnf.map(({ archivo, ...x }) => x),
      contaduria_aif: aif.map(({ archivo, ...x }) => x),
      deuda,
      control_institucional: inst,
      documentos: catalogo,
    }),
    fmt: { num, conSigno, pct, pesos: render.pesos },
  };
}

module.exports = construir;
