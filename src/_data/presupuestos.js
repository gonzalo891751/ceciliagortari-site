/**
 * PRESUPUESTOS — cargador de datos para /cuentas-publicas/presupuesto-AAAA/
 * ======================================================================
 * Lee cada archivo datos/presupuestos/AAAA.json, verifica que las cifras cierren
 * (identidades del esquema ahorro-inversión-financiamiento, suma de funciones,
 * componentes de Hacienda) y arma el modelo de la página. Cada archivo genera su
 * propia página: para el Presupuesto 2028 alcanza con agregar 2028.json.
 *
 * Cómo actualizar: docs/CUENTAS_DE_CORRIENTES.md, sección «Presupuesto de un año nuevo».
 */
const fs = require('fs');
const path = require('path');
const R = require('../assets/js/cp-render.js');

const DIR = path.join(__dirname, '..', '..', 'datos', 'presupuestos');

function fallar(msg) { throw new Error(`[presupuestos] ${msg}`); }
function cerca(a, b, tol) { return Math.abs(a - b) <= tol; }

const COLORES_JUR = {
  2: '#6250d6', 3: '#2a78d6', 1: '#c98500', 4: '#1baf7a', 9: '#eb6834', 10: '#d55181', 14: '#008300', 13: '#e34948',
};
const COLOR_OTROS = '#B4B2C9';

function variaciones(p26, p27, escenarios) {
  const nom = p26 ? p27 / p26 - 1 : null;
  const real = {};
  for (const e of escenarios) real[e.id] = nom === null ? null : (1 + nom) / (1 + e.promedio / 100) - 1;
  return { nom, real };
}

function armar(d, archivo) {
  const A = d.anio;
  const B = d.comparado_con.anio;
  const escenarios = d.inflacion.escenarios;
  const k = (x) => x[`p${A}`];
  const k0 = (x) => x[`p${B}`];

  // ---- AIF ------------------------------------------------------------------
  for (const y of [A, B]) {
    const a = d.aif[y];
    if (!a) fallar(`${archivo}: falta aif.${y}`);
    const ids = [
      ['ingresos totales', a.ingresos_totales, a.ingresos_corrientes + a.ingresos_capital],
      ['gastos totales', a.gastos_totales, a.gastos_corrientes + a.gastos_capital],
      ['resultado financiero', a.resultado_financiero, a.ingresos_totales - a.gastos_totales],
      ['crédito total', a.credito_total, a.gastos_totales + a.aplicaciones_financieras],
    ];
    for (const [n, x, y2] of ids) if (!cerca(x, y2, 0.3)) fallar(`${archivo}: en ${y} no cierra ${n} (${x} vs ${y2.toFixed(1)})`);
  }
  const a1 = d.aif[A];
  const a0 = d.aif[B];

  // ---- Funciones ---------------------------------------------------------------
  const fins = d.funciones.filter((f) => f.nivel === 'finalidad');
  for (const y of [A, B]) {
    const tot = fins.reduce((s, f) => s + f[`p${y}`], 0);
    if (!cerca(tot, d.aif[y].credito_total, 1)) fallar(`${archivo}: en ${y} las finalidades suman ${tot.toFixed(1)} y el crédito total es ${d.aif[y].credito_total}`);
    for (const f of fins) {
      const hijos = d.funciones.filter((x) => x.nivel === 'funcion' && x.finalidad === f.codigo);
      const s = hijos.reduce((acc, x) => acc + x[`p${y}`], 0);
      if (!cerca(s, f[`p${y}`], 1)) fallar(`${archivo}: en ${y} las funciones de ${f.nombre} suman ${s.toFixed(1)} y la finalidad ${f[`p${y}`]}`);
    }
  }
  const totF = { [A]: a1.credito_total, [B]: a0.credito_total };

  // ---- Jurisdicciones (Administración Central) ----------------------------------
  const ac = d.jurisdicciones.filter((j) => j.tipo === 'administracion_central');
  const totAc = { [A]: ac.reduce((s, j) => s + k(j), 0), [B]: ac.reduce((s, j) => s + k0(j), 0) };
  const hac = d.jurisdicciones.find((j) => j.codigo === d.hacienda.codigo);
  for (const y of [A, B]) {
    const s = d.hacienda.componentes.reduce((acc, c) => acc + c[`p${y}`], 0);
    if (s > hac[`p${y}`]) fallar(`${archivo}: los componentes de Hacienda (${s}) superan su total ${y} (${hac[`p${y}`]})`);
  }
  const fila = (nombre, x0, x1, extra = {}) => ({
    nombre, p0: x0, p1: x1,
    s0: x0 / totAc[B], s1: x1 / totAc[A],
    ...variaciones(x0, x1, escenarios),
    ...extra,
  });
  const jur = ac.map((j) => fila(j.corto, k0(j), k(j), {
    id: `j${j.codigo}`, codigo: j.codigo, largo: j.nombre, color: COLORES_JUR[j.codigo] || COLOR_OTROS,
    pagina0: j[`pagina_${B}`], pagina1: j[`pagina_${A}`], esHacienda: j.codigo === d.hacienda.codigo,
  })).sort((x, y) => y.p1 - x.p1);
  const compHac = d.hacienda.componentes.map((c) => fila(c.nombre, k0(c), k(c), { id: `h-${c.id}`, sub: true, pagina1: c[`pagina_${A}`] }));
  const restoHac = fila('Resto del Ministerio de Hacienda', k0(hac) - compHac.reduce((s, c) => s + c.p0, 0), k(hac) - compHac.reduce((s, c) => s + c.p1, 0), { id: 'h-resto', sub: true });
  const organismos = d.jurisdicciones.filter((j) => j.tipo === 'organismo').map((j) => fila(j.corto, k0(j), k(j), { id: `o${j.codigo}`, largo: j.nombre, pagina1: j[`pagina_${A}`] }))
    .sort((x, y) => y.p1 - x.p1);

  // Torta: las 7 más grandes y «otras»
  const top = jur.slice(0, 7);
  const otros = jur.slice(7);
  const torta = [...top.map((j) => ({ id: j.id, nombre: j.nombre, color: j.color, s0: j.s0, s1: j.s1, p0: j.p0, p1: j.p1 })),
    { id: 'otras', nombre: `Otras ${otros.length} áreas`, color: COLOR_OTROS, s0: otros.reduce((s, j) => s + j.s0, 0), s1: otros.reduce((s, j) => s + j.s1, 0),
      p0: otros.reduce((s, j) => s + j.p0, 0), p1: otros.reduce((s, j) => s + j.p1, 0), detalle: otros.map((j) => j.nombre) }];

  // ---- Funciones para mostrar ------------------------------------------------------
  const reclasificadas = new Set([104, 107]);
  const funciones = fins.map((f) => ({
    id: `f${f.codigo}`, codigo: f.codigo, nombre: f.nombre, nivel: 'finalidad',
    p0: k0(f), p1: k(f), s0: k0(f) / totF[B], s1: k(f) / totF[A], ...variaciones(k0(f), k(f), escenarios),
    hijos: d.funciones.filter((x) => x.nivel === 'funcion' && x.finalidad === f.codigo && (k(x) > 0 || k0(x) > 0)).map((x) => ({
      id: `f${x.codigo}`, codigo: x.codigo, nombre: x.nombre, nivel: 'funcion',
      p0: k0(x), p1: k(x), s0: k0(x) / totF[B], s1: k(x) / totF[A], ...variaciones(k0(x), k(x), escenarios),
      reclasificada: reclasificadas.has(x.codigo),
    })).sort((x, y) => y.p1 - x.p1),
  })).sort((x, y) => y.p1 - x.p1);
  const fn = (c) => d.funciones.find((x) => x.codigo === c);
  // Torta por finalidad y función: grupos que suman el total
  const GRUPOS_FUN = [
    { id: 'g100', nombre: 'Administración gubernamental', codigos: [100], color: '#6250d6', ayuda: 'Incluye la coparticipación a municipios y la reserva sin asignar' },
    { id: 'g304', nombre: 'Educación', codigos: [304], color: '#2a78d6' },
    { id: 'g301', nombre: 'Salud', codigos: [301], color: '#1baf7a' },
    { id: 'g200', nombre: 'Seguridad', codigos: [200], color: '#c98500' },
    { id: 'g400', nombre: 'Servicios económicos', codigos: [400], color: '#008300' },
    { id: 'g302', nombre: 'Asistencia social', codigos: [302], color: '#d55181' },
    { id: 'g3xx', nombre: 'Otros servicios sociales', codigos: [303, 305, 306, 307, 308, 309, 310], color: '#eb6834', ayuda: 'Vivienda, agua, servicios urbanos, cultura, ciencia' },
    { id: 'g500', nombre: 'Deuda pública', codigos: [500], color: '#8b8a99' },
  ];
  const tortaFun = GRUPOS_FUN.map((g) => {
    const p0 = g.codigos.reduce((acc, c) => acc + k0(fn(c)), 0);
    const p1 = g.codigos.reduce((acc, c) => acc + k(fn(c)), 0);
    return { id: g.id, nombre: g.nombre, color: g.color, detalle: g.ayuda ? [g.ayuda] : null, p0, p1, s0: p0 / totF[B], s1: p1 / totF[A] };
  });
  for (const [clave, y] of [['s0', B], ['s1', A]]) {
    const suma = tortaFun.reduce((acc, t) => acc + t[clave], 0);
    if (!cerca(suma, 1, 0.0005)) fallar(`${archivo}: los grupos de la torta por función suman ${(suma * 100).toFixed(2)} % en ${y}`);
  }
  tortaFun.sort((x, y) => y.p1 - x.p1);
  const destacadas = [
    { codigo: 304, nombre: 'Educación', color: '#2a78d6' },
    { codigo: 301, nombre: 'Salud', color: '#1baf7a' },
    { codigo: 201, nombre: 'Policía', color: '#c98500' },
    { codigo: 302, nombre: 'Asistencia social', color: '#d55181' },
  ].map((x) => { const f = fn(x.codigo); return { ...x, p0: k0(f), p1: k(f), s0: k0(f) / totF[B], s1: k(f) / totF[A], ...variaciones(k0(f), k(f), escenarios) }; });

  // ---- Partidas ----------------------------------------------------------------------
  const partidas = d.partidas.map((p) => ({ ...p, p0: k0(p), p1: k(p), ...variaciones(k0(p), k(p), escenarios) }));
  // «Sube» = le gana a la inflación oficial; el resto baja o crece menos que los precios
  const e0 = escenarios[0].id;
  const suben = partidas.filter((p) => p.real[e0] > 0).sort((x, y) => y.real[e0] - x.real[e0]);
  const bajan = partidas.filter((p) => p.real[e0] <= 0).sort((x, y) => x.real[e0] - y.real[e0]);

  // ---- Obras y préstamos -------------------------------------------------------------
  const totObras = d.obras_prestamo.reduce((s, o) => s + k(o), 0);
  const compObras = d.hacienda.componentes.find((c) => c.id === 'obras_prestamo');
  if (compObras && !cerca(totObras, k(compObras), 1)) fallar(`${archivo}: las obras con préstamo suman ${totObras} y Hacienda informa ${k(compObras)}`);
  const maxObra = Math.max(...d.obras_prestamo.map((o) => k(o)));
  const obras = d.obras_prestamo.map((o) => ({ ...o, p1: k(o), w: ((k(o) / maxObra) * 100).toFixed(2), txt: R.corto(k(o)) }));
  const totInfra = d.infraestructura_global.reduce((s, o) => s + k(o), 0);
  const compInfra = d.hacienda.componentes.find((c) => c.id === 'infra');
  if (compInfra && !cerca(totInfra, k(compInfra), 1)) fallar(`${archivo}: la infraestructura global suma ${totInfra} y Hacienda informa ${k(compInfra)}`);
  const infra = d.infraestructura_global.map((o) => ({ ...o, p1: k(o), w: ((k(o) / totInfra) * 100).toFixed(2), txt: R.corto(k(o)) }));
  const E = d.endeudamiento;
  if (!cerca(E.solicitado, a1.fuentes_financieras, 0.5)) fallar(`${archivo}: endeudamiento.solicitado (${E.solicitado}) no coincide con las fuentes financieras del AIF (${a1.fuentes_financieras})`);
  const maxHist = Math.max(...E.historial.map((h) => h.previsto), E.solicitado);
  const sumaDestino = (E.destino || []).reduce((acc, x) => acc + x.monto, 0);
  if (E.destino && !cerca(sumaDestino, E.solicitado, 0.5)) fallar(`${archivo}: el destino de los préstamos suma ${sumaDestino} y se piden ${E.solicitado}`);
  const aObras = E.destino ? E.destino.find((x) => x.id === 'obras').monto : totObras;
  const destino = (E.destino || []).map((x) => ({ ...x, txt: R.corto(x.monto) }));
  const prestamos = {
    ...E, destino,
    obras: aObras, obrasTxt: R.corto(aObras), obrasPct: R.pctSin(aObras / E.solicitado, 0),
    resto: E.solicitado - aObras, restoTxt: R.corto(E.solicitado - aObras), restoPct: R.pctSin(1 - aObras / E.solicitado, 0),
    solicitadoTxt: R.corto(E.solicitado),
    historial: [...E.historial.map((h) => ({ ...h, hPrev: ((h.previsto / maxHist) * 100).toFixed(2), hObt: Math.max(0.8, (h.obtenido / maxHist) * 100).toFixed(2), prevTxt: R.corto(h.previsto, { abrev: true }), obtTxt: R.corto(h.obtenido, { abrev: true }) })),
      { anio: A, previsto: E.solicitado, obtenido: null, hPrev: ((E.solicitado / maxHist) * 100).toFixed(2), prevTxt: R.corto(E.solicitado, { abrev: true }), pedido: true }],
    obtenidoTotal: E.historial.reduce((s, h) => s + h.obtenido, 0),
    previstoTotal: E.historial.reduce((s, h) => s + h.previsto, 0),
  };
  prestamos.obtenidoPct = R.pctSin(prestamos.obtenidoTotal / prestamos.previstoTotal, 1);

  // ---- Cascada del resultado -------------------------------------------------------------
  const pasos = [
    { nombre: 'Ingresos corrientes', v: a1.ingresos_corrientes, clase: 'ing' },
    { nombre: 'Gastos corrientes', v: -a1.gastos_corrientes, clase: 'gas' },
    { nombre: 'Ahorro del funcionamiento', sub: true, clase: 'sub' },
    { nombre: 'Ingresos de capital', v: a1.ingresos_capital, clase: 'ing' },
    { nombre: 'Gastos de capital (obras)', v: -a1.gastos_capital, clase: 'gas' },
    { nombre: 'Déficit', sub: true, clase: 'def' },
    { nombre: 'Préstamos', v: a1.fuentes_financieras, clase: 'fin' },
    { nombre: 'Pago de deudas', v: -a1.aplicaciones_financieras, clase: 'gas' },
  ];
  let acum = 0;
  const tramos = pasos.map((p) => {
    if (p.sub) return { ...p, a: 0, b: acum, v: acum };
    const a = acum; acum += p.v; return { ...p, a, b: acum };
  });
  const dmin = Math.min(0, ...tramos.map((t) => Math.min(t.a, t.b)));
  const dmax = Math.max(...tramos.map((t) => Math.max(t.a, t.b)));
  const cascada = tramos.map((t) => ({
    ...t, izq: (((Math.min(t.a, t.b) - dmin) / (dmax - dmin)) * 100).toFixed(2), ancho: Math.max(0.5, (Math.abs(t.b - t.a) / (dmax - dmin)) * 100).toFixed(2),
    txt: R.corto(t.v, { signo: !t.sub, abrev: true }),
  }));

  // ---- Inflación supuesta y real --------------------------------------------------------
  const maxInf = Math.max(...d.inflacion.historial.map((h) => Math.max(h.pauta, h.real || 0)));
  const inflacion = { ...d.inflacion, historial: d.inflacion.historial.map((h) => ({ ...h, wP: ((h.pauta / maxInf) * 100).toFixed(2), wR: h.real ? ((h.real / maxInf) * 100).toFixed(2) : null })) };

  const var1 = (x0, x1) => variaciones(x0, x1, escenarios);
  const resumen = {
    total: a1.credito_total, totalTxt: R.corto(a1.credito_total), total0Txt: R.corto(a0.credito_total), varTotal: var1(a0.credito_total, a1.credito_total),
    ingresos: a1.ingresos_totales, ingresosTxt: R.corto(a1.ingresos_totales), varIng: var1(a0.ingresos_totales, a1.ingresos_totales),
    ingresos0Txt: R.corto(a0.ingresos_totales),
    gastos: a1.gastos_totales, gastosTxt: R.corto(a1.gastos_totales),
    deficit: -a1.resultado_financiero, deficitTxt: R.corto(-a1.resultado_financiero), deficit0Txt: R.corto(-a0.resultado_financiero),
    deficitPct: R.pctSin(-a1.resultado_financiero / a1.ingresos_totales), deficit0Pct: R.pctSin(-a0.resultado_financiero / a0.ingresos_totales),
    prestamosTxt: R.corto(a1.fuentes_financieras), prestamos0Txt: R.corto(a0.fuentes_financieras),
    capital: a1.gastos_capital, capitalTxt: R.corto(a1.gastos_capital), varCapital: var1(a0.gastos_capital, a1.gastos_capital),
    corrientes: var1(a0.gastos_corrientes, a1.gastos_corrientes),
  };

  const vt = resumen.varTotal;
  resumen.varTotalTxt = { nom: R.pct(vt.nom), real: Object.fromEntries(Object.entries(vt.real).map(([k2, v]) => [k2, R.pct(v)])) };

  // Encabezado: de los gastos previstos, cuánto se cubre con ingresos y cuánto es déficit
  const encabezado = {
    gastosTxt: R.corto(a1.gastos_totales), ingresosTxt: R.corto(a1.ingresos_totales), deficitTxt: R.corto(-a1.resultado_financiero),
    ingPct: ((a1.ingresos_totales / a1.gastos_totales) * 100).toFixed(2), defPct: ((-a1.resultado_financiero / a1.gastos_totales) * 100).toFixed(2),
    ingPctTxt: R.pctSin(a1.ingresos_totales / a1.gastos_totales, 0), defPctTxt: R.pctSin(-a1.resultado_financiero / a1.gastos_totales, 0),
    prestamosVeces: R.num(a1.fuentes_financieras / a0.fuentes_financieras, 1),
  };

  // Origen y destino de los fondos (dos columnas con la misma escala)
  const recursos = [
    { id: 'ingc', nombre: 'Ingresos corrientes', ayuda: 'Coparticipación, impuestos provinciales y transferencias', v: a1.ingresos_corrientes },
    { id: 'ingk', nombre: 'Ingresos de capital', ayuda: 'Transferencias de capital y venta de activos', v: a1.ingresos_capital },
    { id: 'fin', nombre: 'Préstamos', ayuda: 'Fuentes financieras', v: a1.fuentes_financieras },
  ];
  const usos = [
    { id: 'gasc', nombre: 'Gastos corrientes', ayuda: 'Sueldos, jubilaciones, bienes, servicios y transferencias', v: a1.gastos_corrientes },
    { id: 'gask', nombre: 'Gastos de capital', ayuda: 'Obras, equipamiento e inversión financiera', v: a1.gastos_capital },
    { id: 'amort', nombre: 'Pago de deuda', ayuda: 'Amortizaciones', v: a1.aplicaciones_financieras },
  ];
  const totR = recursos.reduce((acc, x) => acc + x.v, 0);
  const totU = usos.reduce((acc, x) => acc + x.v, 0);
  if (!cerca(totR, totU, 1)) fallar(`${archivo}: los recursos (${totR}) no igualan a los usos (${totU})`);
  const escOD = Math.max(totR, totU);
  const seg = (x) => ({ ...x, h: ((x.v / escOD) * 100).toFixed(3), txt: R.corto(x.v, { abrev: true }), adentro: x.v / escOD >= 0.09 });
  const origenDestino = {
    recursos: recursos.map(seg), usos: usos.map(seg), totalTxt: R.corto(escOD),
    ahorro: { v: a1.ingresos_corrientes - a1.gastos_corrientes, txt: R.corto(a1.ingresos_corrientes - a1.gastos_corrientes, { abrev: true }),
      desde: ((a1.gastos_corrientes / escOD) * 100).toFixed(3), hasta: ((a1.ingresos_corrientes / escOD) * 100).toFixed(3) },
    deficit: { v: -a1.resultado_financiero, txt: R.corto(-a1.resultado_financiero, { abrev: true }),
      desde: ((a1.ingresos_totales / escOD) * 100).toFixed(3), hasta: ((a1.gastos_totales / escOD) * 100).toFixed(3) },
  };

  // Ampliaciones del presupuesto aprobado en años anteriores
  const amp = d.ampliaciones ? {
    ...d.ampliaciones,
    anios: d.ampliaciones.anios.map((x) => ({ ...x, pct: x.vigente / x.original - 1, pctTxt: R.pct(x.vigente / x.original - 1, 0) })),
  } : null;
  if (amp) {
    const mx = Math.max(...amp.anios.map((x) => x.pct));
    amp.anios.forEach((x) => { x.w = ((x.pct / mx) * 100).toFixed(2); });
    amp.rango = `${R.num(Math.min(...amp.anios.map((x) => x.pct)) * 100, 0)} % y ${R.num(mx * 100, 0)} %`;
  }

  const cliente = {
    anio: A, base: B, escenarios: escenarios.map((e) => ({ id: e.id, nombre: e.nombre, promedio: e.promedio })),
    jur, compHac, restoHac, organismos, funciones, destacadas, suben, bajan, torta, tortaFun,
  };

  const sancion = d.sancion ? {
    ...d.sancion,
    fechaTexto: new Intl.DateTimeFormat('es-AR', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(d.sancion.fecha)),
  } : null;

  return {
    anio: A, base: B, d, sancion, escenarios, resumen, cascada, jur, compHac, restoHac, organismos, torta, funciones, destacadas,
    suben, bajan, nuevas: d.nuevas, sinPartida: d.sin_partida, obras, totObrasTxt: R.corto(totObras), infra, totInfraTxt: R.corto(totInfra),
    prestamos, inflacion, encabezado, origenDestino, ampliaciones: amp, totAc0Txt: R.corto(totAc[B]), totAc1Txt: R.corto(totAc[A]),
    hacienda: { ...jur.find((j) => j.esHacienda), comp: compHac, resto: restoHac, nota: d.hacienda.nota },
    documentos: d.documentos,
    cliente, clienteJson: JSON.stringify(cliente).replace(/</g, '\\u003c'),
    inicial: {
      ranking: R.renderRanking(cliente, { vista: 'peso', esc: escenarios[0].id, abrirHac: false }),
      tortas: R.renderTortasPr(cliente, { sel: cliente.torta[0].id }),
      tortasFun: R.renderTortasPr({ torta: tortaFun, base: B, anio: A, etiqueta: 'Gasto por finalidad y función' }, { sel: tortaFun[0].id }),
      funciones: R.renderFuncionesPr(cliente, { vista: 'peso', esc: escenarios[0].id, abiertas: {} }),
      destacadas: R.renderDestacadas(cliente, { esc: escenarios[0].id }),
      suben: R.renderPartidas(suben, { esc: escenarios[0].id }),
      bajan: R.renderPartidas(bajan, { esc: escenarios[0].id }),
    },
  };
}

module.exports = function () {
  const archivos = fs.readdirSync(DIR).filter((f) => /^\d{4}\.json$/.test(f)).sort();
  const lista = archivos.map((f) => armar(JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')), f));
  return { lista, ultimo: lista[lista.length - 1] };
};
