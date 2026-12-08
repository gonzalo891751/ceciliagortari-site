/**
 * Cuentas públicas de Corrientes — dibujo de fichas y gráficos.
 * Lo usan el build (para que cada gráfico llegue armado en el HTML) y el navegador
 * (para cambiar de año, de corte, de fuente o de escala). Solo arma texto HTML.
 */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.CPRender = fabrica();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MES = ['marzo', 'junio', 'septiembre', 'diciembre'];
  var CORTO = ['Ene–Mar', 'Ene–Jun', 'Ene–Sep', 'Ene–Dic'];
  var ROMANO = /^(XVI|XV|XIV|XIII|XII|XI|X|IX|VIII|VII|VI|V|IV|III|II|I)\.\s/;

  // ------------------------------------------------------------------------
  // Formato
  // ------------------------------------------------------------------------
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function num(v, dec) {
    dec = dec === undefined ? 2 : dec;
    if (v === null || v === undefined || isNaN(v)) return '—';
    var neg = v < 0;
    var partes = Math.abs(v).toFixed(dec).split('.');
    var ent = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '−' : '') + ent + (dec > 0 ? ',' + partes[1] : '');
  }

  function conSigno(v, dec) {
    if (v > 0) return '+' + num(v, dec);
    return num(v, dec);
  }

  function pesos(v) {
    return (v > 0 ? '+' : v < 0 ? '−' : '') + '$' + num(Math.abs(v));
  }

  /** Millones -> texto corto: «$3,04 billones», «$73.455 millones», «$586 millones». */
  function corto(v, opciones) {
    opciones = opciones || {};
    if (v === null || v === undefined || isNaN(v)) return '—';
    var a = Math.abs(v);
    if (a === 0) return (opciones.sinPesos ? '' : '$') + '0';
    var s = opciones.signo ? (v > 0 ? '+' : v < 0 ? '−' : '') : (v < 0 ? '−' : '');
    var pre = opciones.sinPesos ? '' : '$';
    if (a >= 1e6) return s + pre + num(a / 1e6, 2) + (opciones.abrev ? ' bill.' : ' billones');
    if (a >= 100) return s + pre + num(a, 0) + (opciones.abrev ? ' M' : ' millones');
    return s + pre + num(a, 1) + (opciones.abrev ? ' M' : ' millones');
  }

  function pct(x, dec) {
    // x en proporción (0,052 = 5,2 %)
    var v = x * 100;
    var d = dec !== undefined ? dec : (Math.abs(v) > 0 && Math.abs(v) < 0.1 ? 2 : 1);
    return conSigno(v, d) + ' %';
  }

  function pctSin(x, dec) {
    return num(x * 100, dec === undefined ? 1 : dec) + ' %';
  }

  function signo(v) {
    if (v > 0) return { clase: 'pos', palabra: 'Superávit', min: 'superávit' };
    if (v < 0) return { clase: 'neg', palabra: 'Déficit', min: 'déficit' };
    return { clase: 'cero', palabra: 'Equilibrio', min: 'equilibrio' };
  }

  function limpiar(e) {
    return e.replace(/^-\s*=?\s*/, '').replace(ROMANO, '').trim();
  }

  function capital(t) {
    t = t.toLowerCase();
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  function flecha(v) {
    return v > 0 ? '▲' : v < 0 ? '▼' : '•';
  }

  // ------------------------------------------------------------------------
  // Ficha de un ejercicio
  // ------------------------------------------------------------------------
  function periodos(D, anio, fuente) {
    var lista = fuente === 'aif' ? D.aif : D.apnf;
    return lista.filter(function (p) { return p.a === anio; }).sort(function (a, b) { return a.t - b.t; });
  }

  function fuentesDe(D, anio) {
    var f = [];
    if (periodos(D, anio, 'apnf').length) f.push('apnf');
    if (periodos(D, anio, 'aif').length) f.push('aif');
    return f;
  }

  function normalizar(D, pedido) {
    var anio = pedido.anio;
    var fuentes = fuentesDe(D, anio);
    if (!fuentes.length) return null;
    var fuente = pedido.fuente && fuentes.indexOf(pedido.fuente) >= 0 ? pedido.fuente
      : (anio === D.enCurso && fuentes.indexOf('aif') >= 0 ? 'aif' : fuentes[0]);
    var ps = periodos(D, anio, fuente);
    var t = pedido.t && ps.some(function (p) { return p.t === pedido.t; }) ? pedido.t : ps[ps.length - 1].t;
    return { anio: anio, fuente: fuente, t: t };
  }

  function valorApnf(D, p, celda) {
    return p.v[D.celdas.indexOf(celda)];
  }

  function romanos(p) {
    var r = {};
    p.filas.forEach(function (f) {
      var m = f[1].match(ROMANO);
      if (m && r[m[1]] === undefined) r[m[1]] = f[2];
    });
    return r;
  }

  function cifras(D, fuente, p) {
    if (fuente === 'apnf') {
      var v = function (c) { return valorApnf(D, p, c); };
      return {
        ingCorr: v('F11'), gasCorr: v('F26'), ingCap: v('F39'), gasCap: v('F43'),
        ingresos: v('F50'), gastos: v('F51'), resultado: v('F53'), primario: v('F55'), economico: v('F37'),
      };
    }
    var r = romanos(p);
    return {
      ingCorr: r.I, gasCorr: r.II, ingCap: r.IV, gasCap: r.V,
      ingresos: r.VI, gastos: r.VII, resultado: r.XIII, previo: r.IX, primario: r.XII, economico: r.III, figC: r.X, figG: r.XI,
    };
  }

  function arbolApnf(D, p) {
    var porPadre = {};
    D.esquema.forEach(function (x) { (porPadre[x.p || 'raiz'] = porPadre[x.p || 'raiz'] || []).push(x); });
    function armar(x) {
      return { nombre: x.l, valor: valorApnf(D, p, x.c), celda: x.c, hijos: (porPadre[x.c] || []).map(armar) };
    }
    return (porPadre.raiz || []).map(armar);
  }

  function arbolAif(p) {
    var raiz = [];
    var pila = [];
    p.filas.forEach(function (f) {
      var m = f[1].match(ROMANO);
      var n = { nivel: f[0], nombre: limpiar(f[1]), valor: f[2], romano: m ? m[1] : null, subtotal: /sub\s*-\s*total/i.test(f[1]), hijos: [] };
      while (pila.length && pila[pila.length - 1].nivel >= n.nivel) pila.pop();
      if (pila.length && !m) pila[pila.length - 1].hijos.push(n);
      else raiz.push(n);
      pila.push(n);
    });
    var por = {};
    raiz.forEach(function (n) { if (n.romano && !por[n.romano]) por[n.romano] = n; });
    return por;
  }

  function nodoHtml(n, total, nivel) {
    if (n.subtotal) return '';
    var hijos = (n.hijos || []).filter(function (h) { return !h.subtotal; });
    var share = total ? Math.max(0, Math.min(1, (n.valor || 0) / total)) : 0;
    var nombre = n.nombre.length > 2 && n.nombre === n.nombre.toUpperCase() ? capital(n.nombre) : n.nombre;
    var fila = '<span class="cp-rubro__nombre">' + esc(nombre) + '</span>' +
      '<span class="cp-rubro__valor">' + corto(n.valor, { abrev: true }) + '<small>' + pctSin(share) + '</small></span>' +
      '<span class="cp-rubro__barra" aria-hidden="true"><i style="width:' + (share * 100).toFixed(2) + '%"></i></span>';
    if (!hijos.length || nivel >= 3) return '<li class="cp-rubro cp-rubro--n' + nivel + '"><div class="cp-rubro__fila">' + fila + '</div></li>';
    return '<li class="cp-rubro cp-rubro--n' + nivel + '"><details><summary class="cp-rubro__fila">' + fila + '</summary><ul>' +
      hijos.map(function (h) { return nodoHtml(h, total, nivel + 1); }).join('') + '</ul></details></li>';
  }

  function par(titulo, ayuda, a, b, escala, etiquetas, resultado, textoRes) {
    var wa = escala ? Math.max(0.4, (a / escala) * 100) : 0;
    var wb = escala ? Math.max(0.4, (b / escala) * 100) : 0;
    var s = signo(resultado);
    return '<div class="cp-par">' +
      '<div class="cp-par__cabeza"><h4>' + esc(titulo) + '</h4><p>' + esc(ayuda) + '</p></div>' +
      '<div class="cp-par__barras">' +
      '<div class="cp-par__fila cp-par__fila--ing"><span class="cp-par__etq">' + esc(etiquetas[0]) + '</span><span class="cp-par__pista"><i style="width:' + wa.toFixed(2) + '%"></i></span><span class="cp-par__num">' + corto(a, { abrev: true }) + '</span></div>' +
      '<div class="cp-par__fila cp-par__fila--gas"><span class="cp-par__etq">' + esc(etiquetas[1]) + '</span><span class="cp-par__pista"><i style="width:' + wb.toFixed(2) + '%"></i></span><span class="cp-par__num">' + corto(b, { abrev: true }) + '</span></div>' +
      '</div>' +
      '<p class="cp-par__res cp-tono--' + s.clase + '"><span>' + esc(textoRes(resultado)) + '</span> <strong>' + corto(Math.abs(resultado)) + '</strong></p>' +
      '</div>';
  }

  function renderFicha(D, pedido) {
    var e = normalizar(D, pedido);
    if (!e) return '<p>No hay datos para ese año.</p>';
    var fuentes = fuentesDe(D, e.anio);
    var ps = periodos(D, e.anio, e.fuente);
    var p = ps.filter(function (x) { return x.t === e.t; })[0];
    var c = cifras(D, e.fuente, p);
    var s = signo(c.resultado);
    var parcial = e.t < 4;
    var h = '';

    h += '<header class="cp-ficha__cabeza">';
    h += '<p class="cp-ficha__kicker">' + (parcial ? 'Enero a ' + MES[e.t - 1] + ' de ' + e.anio + ' · dato parcial' : 'Año ' + e.anio + ' completo') + '</p>';
    h += '<h3 class="cp-ficha__titulo" id="cp-ficha-titulo" tabindex="-1">' +
      (parcial ? 'Hasta ' + MES[e.t - 1] + ', ' : e.anio + ' cerró con ') +
      '<span class="cp-tono--' + s.clase + '">' + (parcial ? s.min + ' de ' : s.min + ' de ') + corto(Math.abs(c.resultado)) + '</span></h3>';
    h += '<p class="cp-ficha__sub">Equivale al ' + pctSin(Math.abs(c.resultado / c.ingresos)) + ' de lo que ingresó en el período.</p>';
    h += '</header>';

    h += '<div class="cp-ficha__controles">';
    h += '<div class="cp-seg cp-seg--cortes" role="group" aria-label="Período del año ' + e.anio + '">';
    for (var t = 1; t <= 4; t++) {
      var hay = ps.some(function (x) { return x.t === t; });
      if (hay) h += '<button type="button" class="cp-seg__btn" data-cp-corte="' + t + '" aria-pressed="' + (t === e.t) + '">' + CORTO[t - 1] + '</button>';
      else h += '<span class="cp-seg__btn cp-seg__btn--off" title="Sin publicar">' + CORTO[t - 1] + '</span>';
    }
    h += '</div>';
    if (fuentes.length > 1) {
      h += '<div class="cp-fuente-switch" role="group" aria-label="Fuente de los datos"><span class="cp-fuente-switch__lbl">Según</span>';
      fuentes.forEach(function (f) {
        h += '<button type="button" class="cp-fuente-switch__btn" data-cp-fuente="' + f + '" aria-pressed="' + (f === e.fuente) + '">' +
          (f === 'apnf' ? 'Nación' : 'Contaduría de Corrientes') + '</button>';
      });
      h += '</div>';
    }
    h += '</div>';

    var escala = Math.max(c.ingresos, c.gastos);
    h += '<div class="cp-pares">';
    h += par('Cuenta corriente', 'Funcionamiento del Estado: sueldos, jubilaciones, servicios, transferencias a municipios', c.ingCorr, c.gasCorr, escala,
      ['Ingresos corrientes', 'Gastos corrientes'], c.economico, function (v) { return v >= 0 ? 'Resultado económico: superávit de' : 'Resultado económico: déficit de'; });
    h += par('Cuenta de capital', 'Obra pública, equipamiento, préstamos y aportes de capital', c.ingCap, c.gasCap, escala,
      ['Ingresos de capital', 'Gastos de capital'], c.ingCap - c.gasCap, function (v) { return v >= 0 ? 'Resultado de capital: superávit de' : 'Resultado de capital: déficit de'; });
    h += par('Total', 'Ingresos totales contra gastos totales', c.ingresos, c.gastos, escala,
      ['Ingresos totales', 'Gastos totales'], c.resultado, function (v) { return v >= 0 ? 'Resultado financiero: superávit de' : 'Resultado financiero: déficit de'; });
    h += '</div>';

    h += '<dl class="cp-mini-res">';
    if (c.primario !== undefined) {
      h += '<div><dt>Resultado primario <span>(sin contar los intereses de la deuda)</span></dt><dd class="cp-tono--' + signo(c.primario).clase + '">' + pesos(c.primario) + ' M</dd></div>';
    }
    if (e.fuente === 'aif' && c.previo !== undefined) {
      h += '<div><dt>Antes de los movimientos entre organismos <span>(fila IX; el total publicado es la fila XIII)</span></dt><dd class="cp-tono--' + signo(c.previo).clase + '">' + pesos(c.previo) + ' M</dd></div>';
    }
    h += '</dl>';

    // Detalle plegado
    var ingNodos, gasNodos, ingTot, gasTot;
    if (e.fuente === 'apnf') {
      var arbol = arbolApnf(D, p);
      var ing = arbol.filter(function (n) { return n.celda === 'F50'; })[0];
      var gas = arbol.filter(function (n) { return n.celda === 'F51'; })[0];
      ingNodos = ing.hijos; gasNodos = gas.hijos; ingTot = ing.valor; gasTot = gas.valor;
    } else {
      var por = arbolAif(p);
      ingNodos = [por.I, por.IV].filter(Boolean); gasNodos = [por.II, por.V].filter(Boolean);
      ingTot = por.VI.valor; gasTot = por.VII.valor;
    }
    h += '<div class="cp-detalles">';
    h += '<details class="cp-detalle cp-detalle--ing"><summary><span>Ingresos por rubro</span><small>Ver detalle</small></summary><ul class="cp-rubros">' +
      ingNodos.map(function (n) { return nodoHtml(n, ingTot, 1); }).join('') + '</ul></details>';
    h += '<details class="cp-detalle cp-detalle--gas"><summary><span>Gastos por rubro</span><small>Ver detalle</small></summary><ul class="cp-rubros">' +
      gasNodos.map(function (n) { return nodoHtml(n, gasTot, 1); }).join('') + '</ul></details>';
    h += '</div>';

    if (e.fuente === 'apnf') {
      h += '<p class="cp-ficha__fuente">Fuente: Secretaría de Hacienda de la Nación, ejecución de la Administración Pública No Financiera de Corrientes, ' + esc(p.corte) + '. Millones de pesos de cada año. ' +
        '<a href="' + esc(p.url) + '" rel="noopener" target="_blank">Descargar planilla (' + esc(p.formato) + ')</a></p>';
    } else {
      h += '<p class="cp-ficha__fuente">Fuente: Contaduría General de la Provincia, cuadro Ahorro–Inversión–Financiamiento consolidado, ' + esc(p.corte) + '. Millones de pesos de cada año. ' +
        '<a href="' + esc(p.url) + '" rel="noopener" target="_blank">Descargar PDF (resultado en la pág. ' + p.pag + ')</a></p>';
    }
    return h;
  }

  function resumenAnuncio(D, pedido) {
    var e = normalizar(D, pedido);
    if (!e) return '';
    var p = periodos(D, e.anio, e.fuente).filter(function (x) { return x.t === e.t; })[0];
    var c = cifras(D, e.fuente, p);
    return p.corte + ': ' + signo(c.resultado).min + ' de ' + num(Math.abs(c.resultado), 0) + ' millones de pesos.';
  }

  // ------------------------------------------------------------------------
  // Gasto por finalidad y función (serie del MECON): torta + detalle
  // ------------------------------------------------------------------------
  function arco(cx, cy, R, r, a0, a1) {
    var g = Math.PI / 180;
    var x = function (rad, a) { return (cx + rad * Math.cos(a * g)).toFixed(2); };
    var y = function (rad, a) { return (cy + rad * Math.sin(a * g)).toFixed(2); };
    var grande = a1 - a0 > 180 ? 1 : 0;
    return 'M' + x(R, a0) + ' ' + y(R, a0) + ' A' + R + ' ' + R + ' 0 ' + grande + ' 1 ' + x(R, a1) + ' ' + y(R, a1) +
      ' L' + x(r, a1) + ' ' + y(r, a1) + ' A' + r + ' ' + r + ' 0 ' + grande + ' 0 ' + x(r, a0) + ' ' + y(r, a0) + ' Z';
  }

  function partirNombre(t, max) {
    var palabras = t.split(' '), lineas = [''];
    palabras.forEach(function (p) {
      var l = lineas[lineas.length - 1];
      if ((l + ' ' + p).trim().length > max && l) lineas.push(p);
      else lineas[lineas.length - 1] = (l + ' ' + p).trim();
    });
    return lineas.slice(0, 3);
  }

  function renderFunciones(F, estado) {
    var i = F.anios.indexOf(estado.anio);
    if (i < 0) i = F.anios.length - 1;
    var anio = F.anios[i];
    var modo = estado.modo === 'real' ? 'real' : 'pct';
    var total = F.total[i];
    var filas = F.grupos.map(function (g) {
      var v = g.v[i];
      var real = F.factor[anio] ? v * F.factor[anio] : null;
      var realPrev = i > 0 && F.factor[F.anios[i - 1]] ? g.v[i - 1] * F.factor[F.anios[i - 1]] : null;
      return {
        g: g, v: v, share: v / total,
        dShare: i > 0 ? v / total - g.v[i - 1] / F.total[i - 1] : null,
        real: real, dReal: real !== null && realPrev ? real / realPrev - 1 : null,
      };
    }).sort(function (a, b) { return b.v - a.v; });
    var sel = filas.filter(function (f) { return f.g.id === estado.grupo; })[0] || filas[0];

    // Torta
    var h = '<div class="cp-torta">';
    h += '<div class="cp-torta__graf"><svg viewBox="0 0 220 220" role="group" aria-label="Distribución del gasto ' + anio + ' por finalidad y función">';
    var a = -90;
    filas.forEach(function (f) {
      var ang = f.share * 360;
      var a0 = a, a1 = a + Math.max(ang, 0.6);
      var mid = (a0 + a1) / 2 * Math.PI / 180;
      var esSel = f === sel;
      var dx = esSel ? (7 * Math.cos(mid)).toFixed(2) : 0;
      var dy = esSel ? (7 * Math.sin(mid)).toFixed(2) : 0;
      h += '<path class="cp-torta__tajada' + (esSel ? ' is-sel' : '') + '" d="' + arco(110, 110, esSel ? 104 : 98, 58, a0, a1) + '" fill="' + f.g.color + '" transform="translate(' + dx + ' ' + dy + ')" data-cp-grupo="' + f.g.id + '" tabindex="0" role="button" aria-pressed="' + esSel + '" aria-label="' + esc(f.g.nombre + ': ' + pctSin(f.share) + ' del gasto. Ver el detalle.') + '"></path>';
      if (f.share >= 0.06) {
        var rl = 78;
        h += '<text class="cp-torta__pct" x="' + (110 + rl * Math.cos(mid) + Number(dx)).toFixed(1) + '" y="' + (110 + rl * Math.sin(mid) + Number(dy) + 3.5).toFixed(1) + '" aria-hidden="true">' + num(f.share * 100, 0) + '%</text>';
      }
      a += ang;
    });
    var lineas = partirNombre(sel.g.nombre, 15);
    h += '<text class="cp-torta__centro-pct" x="110" y="' + (104 - (lineas.length - 1) * 5) + '" aria-hidden="true">' + num(sel.share * 100, 1) + '%</text>';
    lineas.forEach(function (l, k) {
      h += '<text class="cp-torta__centro-txt" x="110" y="' + (122 - (lineas.length - 1) * 5 + k * 11) + '" aria-hidden="true">' + esc(l) + '</text>';
    });
    h += '</svg></div>';

    // Leyenda: cada fila lleva al detalle
    h += '<ol class="cp-torta__leyenda">';
    filas.forEach(function (f) {
      var d = f.dShare === null ? '' : (Math.round(f.dShare * 1000) / 10 === 0 ? '<small class="cp-delta">= igual que ' + (anio - 1) + '</small>'
        : '<small class="cp-delta cp-delta--' + (f.dShare > 0 ? 'up' : 'down') + '">' + flecha(f.dShare) + ' ' + conSigno(Math.round(f.dShare * 1000) / 10, 1) + ' pts</small>');
      h += '<li><button type="button" class="cp-torta__item" data-cp-grupo="' + f.g.id + '" aria-pressed="' + (f === sel) + '" style="--c:' + f.g.color + '">' +
        '<i aria-hidden="true"></i><span class="cp-torta__nombre">' + esc(f.g.nombre) + '</span><span class="cp-torta__valor">' + pctSin(f.share) + d + '</span>' +
        '<span class="cp-torta__ir" aria-hidden="true">›</span></button></li>';
    });
    h += '</ol></div>';

    // Detalle del área elegida
    var g = sel.g;
    var serie = F.anios.map(function (y, k) {
      return { a: y, v: modo === 'real' ? (F.factor[y] ? g.v[k] * F.factor[y] : null) : g.v[k] / F.total[k] };
    }).filter(function (x) { return x.v !== null; });
    var mx = Math.max.apply(null, serie.map(function (x) { return x.v; }));
    h += '<section class="cp-fun__detalle" id="cp-fun-detalle" style="--c:' + g.color + '" aria-labelledby="cp-fun-detalle-tit" tabindex="-1">';
    h += '<p class="cp-fun__detalle-kicker">Detalle · ' + anio + '</p>';
    h += '<h3 id="cp-fun-detalle-tit">' + esc(g.nombre) + '</h3>' + (g.ayuda ? '<p class="cp-fun__detalle-ayuda">' + esc(g.ayuda) + '</p>' : '');
    h += '<dl class="cp-fun__nums">';
    h += '<div><dt>Del gasto total</dt><dd>' + pctSin(sel.share) + '</dd>' + (sel.dShare !== null ? '<small>' + conSigno(Math.round(sel.dShare * 1000) / 10, 1) + ' pts contra ' + (anio - 1) + '</small>' : '') + '</div>';
    h += '<div><dt>Pesos corrientes</dt><dd>' + corto(sel.v, { abrev: true }) + '</dd><small>millones de pesos de ' + anio + '</small></div>';
    if (sel.real !== null) h += '<div><dt>Ajustado por inflación</dt><dd>' + corto(sel.real, { abrev: true }) + '</dd>' + (sel.dReal !== null ? '<small class="cp-tono--' + (sel.dReal >= 0 ? 'pos' : 'neg') + '">' + pct(sel.dReal) + ' contra ' + (anio - 1) + '</small>' : '<small>a precios de ' + esc(F.baseTxt) + '</small>') + '</div>';
    h += '</dl>';
    h += '<div class="cp-seg" role="group" aria-label="Medida de la evolución">' +
      '<button type="button" class="cp-seg__btn" data-cp-fun-modo="pct" aria-pressed="' + (modo === 'pct') + '">Proporción del gasto</button>' +
      '<button type="button" class="cp-seg__btn" data-cp-fun-modo="real" aria-pressed="' + (modo === 'real') + '">Ajustado por inflación</button></div>';
    h += '<div class="cp-columnas" role="img" aria-label="' + esc(g.nombre + ', ' + serie.map(function (x) { return x.a + ' ' + (modo === 'real' ? corto(x.v) : pctSin(x.v)); }).join('; ')) + '">';
    serie.forEach(function (x) {
      h += '<span class="cp-columnas__col' + (x.a === anio ? ' is-sel' : '') + '" data-cp-anio-fun="' + x.a + '" title="' + x.a + ': ' + (modo === 'real' ? corto(x.v) : pctSin(x.v)) + '">' +
        '<i style="height:' + Math.max(1.5, (x.v / mx) * 100).toFixed(2) + '%"></i><span>' + (x.a % 5 === 0 || x.a === serie[serie.length - 1].a ? "'" + String(x.a).slice(2) : '') + '</span></span>';
    });
    h += '</div>';
    var ini = serie[0], fin = serie[serie.length - 1];
    h += modo === 'real'
      ? '<p class="cp-fun__evol-dato">Ajustado por inflación, de ' + ini.a + ' a ' + fin.a + ': <strong>' + pct(fin.v / ini.v - 1) + '</strong>.</p>'
      : '<p class="cp-fun__evol-dato">En ' + ini.a + ' era el ' + pctSin(ini.v) + ' del gasto; en ' + fin.a + ', el <strong>' + pctSin(fin.v) + '</strong>.</p>';
    h += '</section>';
    return { html: h, anio: anio, modo: modo };
  }

  // ------------------------------------------------------------------------
  // Evolución en el tiempo (ajustado por inflación): líneas
  // ------------------------------------------------------------------------
  function pasoLindo(x) {
    var e = Math.pow(10, Math.floor(Math.log(x) / Math.LN10));
    var f = x / e;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e;
  }

  function ejeTxt(v) {
    if (v >= 1e6) {
      var b = v / 1e6;
      var d = Math.abs(b - Math.round(b)) < 1e-9 ? 0 : Math.abs(b * 10 - Math.round(b * 10)) < 1e-9 ? 1 : 2;
      return '$' + num(b, d) + ' bill.';
    }
    return '$' + num(v / 1000, 0) + ' mil M';
  }

  // ------------------------------------------------------------------------
  // Evolución en el tiempo (ajustado por inflación): líneas + franja de resultado
  // ------------------------------------------------------------------------
  function renderHistoria(H, estado) {
    var s = H.series.filter(function (x) { return x.id === estado.serie; })[0] || H.series[0];
    var anios = H.anios.filter(function (a) { return H.factor[a]; });
    var lineas = s.lineas.map(function (l) {
      return { nombre: l.nombre, clase: l.clase, v: anios.map(function (a) { return H.datos[l.id][H.anios.indexOf(a)] * H.factor[a]; }) };
    });
    var dos = lineas.length === 2;
    var vals = [];
    lineas.forEach(function (l) { vals = vals.concat(l.v); });
    var vmax = Math.max.apply(null, vals), vmin = Math.min.apply(null, vals);
    var paso = pasoLindo((vmax - vmin) / 5);
    var y0 = dos ? Math.max(0, Math.floor(vmin * 0.96 / paso) * paso) : 0;
    var y1 = Math.ceil(vmax * 1.03 / paso) * paso;
    var W = Math.max(760, anios.length * 46 + 40), ml = 10, mr = 12;
    var altoL = 360, mt = 14, gapEje = 26, altoR = dos ? 96 : 0, sep = dos ? 18 : 0;
    var Hh = mt + altoL + gapEje + sep + altoR + (dos ? 8 : 0);
    var X = function (k) { return ml + 18 + (k / (anios.length - 1)) * (W - ml - mr - 90); };
    var Y = function (v) { return mt + (1 - (v - y0) / (y1 - y0)) * altoL; };
    var sel = estado.anio && anios.indexOf(estado.anio) >= 0 ? estado.anio : anios[anios.length - 1];
    var ks = anios.indexOf(sel);

    var h = '<div class="cp-linea__scroll" data-cp-linea-scroll><svg class="cp-linea" viewBox="0 0 ' + W + ' ' + Hh + '" style="min-width:' + Math.min(W, 880) + 'px" role="img" aria-label="' +
      esc(s.nombre + ', ajustado por inflación: ' + anios.map(function (a, k) { return a + ' ' + lineas.map(function (l) { return l.nombre + ' ' + corto(l.v[k]); }).join(', '); }).join('; ')) + '">';
    for (var gy = y0; gy <= y1 + paso / 1000; gy += paso) {
      var yy = Y(gy).toFixed(1);
      h += '<line class="cp-linea__grilla" x1="' + ml + '" x2="' + (W - mr) + '" y1="' + yy + '" y2="' + yy + '"></line>';
      if (gy > 0) h += '<text class="cp-linea__eje" x="' + (W - mr) + '" y="' + (Number(yy) - 5) + '" text-anchor="end">' + ejeTxt(gy) + '</text>';
    }
    var pts = function (v) { return v.map(function (x, k) { return X(k).toFixed(1) + ',' + Y(x).toFixed(1); }).join(' '); };
    if (dos) {
      var A = lineas[0].v, B = lineas[1].v;
      var poly = function (p, clase) { return '<polygon class="cp-linea__franja cp-linea__franja--' + clase + '" points="' + p.map(function (q) { return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(' ') + '"></polygon>'; };
      for (var k = 0; k < anios.length - 1; k++) {
        var d0 = A[k] - B[k], d1 = A[k + 1] - B[k + 1];
        if ((d0 >= 0) === (d1 >= 0)) {
          h += poly([[X(k), Y(A[k])], [X(k + 1), Y(A[k + 1])], [X(k + 1), Y(B[k + 1])], [X(k), Y(B[k])]], d0 + d1 >= 0 ? 'pos' : 'neg');
        } else {
          var t = d0 / (d0 - d1);
          var xc = X(k) + t * (X(k + 1) - X(k));
          var yc = Y(A[k] + t * (A[k + 1] - A[k]));
          h += poly([[X(k), Y(A[k])], [xc, yc], [X(k), Y(B[k])]], d0 >= 0 ? 'pos' : 'neg');
          h += poly([[xc, yc], [X(k + 1), Y(A[k + 1])], [X(k + 1), Y(B[k + 1])]], d1 >= 0 ? 'pos' : 'neg');
        }
      }
    } else {
      var l0 = lineas[0];
      h += '<polygon class="cp-linea__area cp-linea__area--' + l0.clase + '" points="' + X(0).toFixed(1) + ',' + Y(y0).toFixed(1) + ' ' + pts(l0.v) + ' ' + X(anios.length - 1).toFixed(1) + ',' + Y(y0).toFixed(1) + '"></polygon>';
    }
    h += '<line class="cp-linea__guia" x1="' + X(ks).toFixed(1) + '" x2="' + X(ks).toFixed(1) + '" y1="' + mt + '" y2="' + (mt + altoL) + '"></line>';
    lineas.forEach(function (l) {
      h += '<polyline class="cp-linea__trazo cp-linea__trazo--' + l.clase + '" points="' + pts(l.v) + '"></polyline>';
      l.v.forEach(function (v, k2) {
        h += '<circle class="cp-linea__punto cp-linea__punto--' + l.clase + (k2 === ks ? ' is-sel' : '') + '" cx="' + X(k2).toFixed(1) + '" cy="' + Y(v).toFixed(1) + '" r="' + (k2 === ks ? 6 : 3.5) + '"></circle>';
      });
    });
    // Años
    var yAnio = mt + altoL + 18;
    anios.forEach(function (a, k2) {
      h += '<text class="cp-linea__anio' + (k2 === ks ? ' is-sel' : '') + '" x="' + X(k2).toFixed(1) + '" y="' + yAnio + '" text-anchor="middle">' + "'" + String(a).slice(2) + '</text>';
    });
    // Franja de resultado: superávit hacia arriba, déficit hacia abajo
    if (dos) {
      var r0 = mt + altoL + gapEje + sep;
      var res = anios.map(function (a, k3) { return lineas[0].v[k3] - lineas[1].v[k3]; });
      var mxr = Math.max.apply(null, res.map(Math.abs));
      var cero = r0 + altoR / 2;
      var ancho = Math.min(26, (W - ml - mr - 90) / anios.length * 0.6);
      h += '<text class="cp-linea__titres" x="' + ml + '" y="' + (r0 - 6) + '">Resultado de cada año</text>';
      h += '<line class="cp-linea__cero" x1="' + ml + '" x2="' + (W - mr) + '" y1="' + cero + '" y2="' + cero + '"></line>';
      res.forEach(function (r, k4) {
        var hgt = Math.max(1.5, Math.abs(r) / mxr * (altoR / 2 - 4));
        h += '<rect class="cp-linea__res cp-linea__res--' + (r >= 0 ? 'pos' : 'neg') + (k4 === ks ? ' is-sel' : '') + '" x="' + (X(k4) - ancho / 2).toFixed(1) + '" y="' + (r >= 0 ? cero - hgt : cero).toFixed(1) + '" width="' + ancho.toFixed(1) + '" height="' + hgt.toFixed(1) + '" rx="3"></rect>';
      });
    }
    // Zonas para tocar
    anios.forEach(function (a, k2) {
      var x0 = k2 === 0 ? 0 : (X(k2 - 1) + X(k2)) / 2;
      var x1 = k2 === anios.length - 1 ? W : (X(k2) + X(k2 + 1)) / 2;
      h += '<rect class="cp-linea__zona" x="' + x0.toFixed(1) + '" y="0" width="' + (x1 - x0).toFixed(1) + '" height="' + Hh + '" data-cp-anio-hist="' + a + '"><title>' + a + '</title></rect>';
    });
    h += '</svg></div>';

    h += '<div class="cp-hist__lectura" aria-live="polite"><p class="cp-hist__lectura-anio">' + sel + '</p><dl>';
    lineas.forEach(function (l) {
      h += '<div class="cp-hist__lectura-fila cp-hist__lectura-fila--' + l.clase + '"><dt>' + esc(l.nombre) + '</dt><dd>' + corto(l.v[ks]) +
        (ks > 0 ? '<small>' + pct(l.v[ks] / l.v[ks - 1] - 1) + ' contra ' + anios[ks - 1] + ' · ' + pct(l.v[ks] / l.v[0] - 1) + ' contra ' + anios[0] + '</small>' : '') + '</dd></div>';
    });
    if (dos) {
      var rr = lineas[0].v[ks] - lineas[1].v[ks];
      h += '<div class="cp-hist__lectura-res cp-tono--' + (rr >= 0 ? 'pos' : 'neg') + '"><dt>' + (rr >= 0 ? 'Superávit' : 'Déficit') + '</dt><dd>' + corto(Math.abs(rr)) + '</dd></div>';
    }
    h += '</dl><p class="cp-hist__lectura-nota">Ajustado por inflación, a precios de ' + esc(H.baseTxt) + '.</p></div>';
    return h;
  }

  // ------------------------------------------------------------------------
  // Coparticipación federal (serie anual, pesos corrientes o ajustada)
  // ------------------------------------------------------------------------
  function renderCopa(H, P, estado) {
    var modo = estado.modo === 'nom' ? 'nom' : 'real';
    var anios = H.anios.filter(function (a) { return modo === 'nom' || H.factor[a]; });
    var val = function (serie, a) {
      var x = H.datos[serie][H.anios.indexOf(a)];
      return modo === 'real' ? x * H.factor[a] : x;
    };
    var v = anios.map(function (a) { return val('copa', a); });
    var sel = estado.anio && anios.indexOf(estado.anio) >= 0 ? estado.anio : anios[anios.length - 1];
    var ks = anios.indexOf(sel);
    var mx = Math.max.apply(null, v);
    var paso = pasoLindo(mx / 4);
    var tope = Math.ceil(mx / paso) * paso;

    // Datos fijos (siempre ajustados por inflación)
    var reales = H.anios.filter(function (a) { return H.factor[a]; }).map(function (a) { return { a: a, v: H.datos.copa[H.anios.indexOf(a)] * H.factor[a] }; });
    var maxR = reales.reduce(function (m, x) { return x.v > m.v ? x : m; }, reales[0]);
    var ultR = reales[reales.length - 1];
    var iU = H.anios.indexOf(ultR.a);
    var peso = H.datos.copa[iU] / H.datos.ingresos[iU];

    var h = '<div class="cp-copa__datos">';
    h += '<div class="cp-copa__dato"><p>Peso en los ingresos ' + ultR.a + '</p><strong>' + pctSin(peso, 0) + '</strong><small>De cada $100 que ingresaron a la Provincia, $' + num(peso * 100, 0) + ' fueron coparticipación.</small></div>';
    if (P) h += '<div class="cp-copa__dato"><p>Enero–' + esc(P.mes) + ' ' + P.anioB + ' contra ' + P.anioA + '</p><strong class="cp-tono--' + (P.real >= 0 ? 'pos' : 'neg') + '">' + pct(P.real) + '</strong><small>Ajustado por inflación (' + pct(P.nom) + ' en pesos corrientes). Contaduría de la Provincia.</small></div>';
    h += '<div class="cp-copa__dato"><p>' + ultR.a + ' frente al máximo</p><strong class="cp-tono--' + (ultR.v >= maxR.v ? 'pos' : 'neg') + '">' + (ultR.a === maxR.a ? 'Máximo' : pct(ultR.v / maxR.v - 1)) + '</strong><small>El año más alto de la serie, ajustado por inflación, fue ' + maxR.a + ' (' + corto(maxR.v) + ').</small></div>';
    h += '</div>';

    h += '<div class="cp-copa__caja"><div class="cp-copa__graf" role="group" aria-label="Coparticipación federal por año, ' + (modo === 'real' ? 'ajustada por inflación' : 'en pesos corrientes') + '. Tocá un año para ver su detalle.">';
    h += '<div class="cp-copa__grillas" aria-hidden="true">';
    for (var g = paso; g <= tope + paso / 1000; g += paso) {
      h += '<span class="cp-copa__grilla" style="bottom:' + (g / tope * 100).toFixed(2) + '%"><b>' + ejeTxt(g) + '</b></span>';
    }
    h += '</div>';
    anios.forEach(function (a, k) {
      var etiqueta = k === ks || k === 0 || k === anios.length - 1 || a % 5 === 0;
      h += '<button type="button" class="cp-copa__col' + (k === ks ? ' is-sel' : '') + '" data-cp-copa-anio="' + a + '" aria-pressed="' + (k === ks) + '" aria-label="' + a + ': ' + corto(v[k]) + '">' +
        '<span class="cp-copa__pista" aria-hidden="true"><span class="cp-copa__barra" style="height:' + Math.max(0.6, v[k] / tope * 100).toFixed(2) + '%">' + (k === ks ? '<b>' + corto(v[k], { abrev: true }) + '</b>' : '') + '</span></span>' +
        '<span class="cp-copa__anio" aria-hidden="true">' + (etiqueta ? "'" + String(a).slice(2) : '') + '</span></button>';
    });
    h += '</div>';

    var prev = ks > 0 ? v[ks - 1] : null;
    var iS = H.anios.indexOf(sel);
    h += '<div class="cp-copa__lectura" aria-live="polite"><p class="cp-copa__lectura-anio">' + sel + '</p>';
    h += '<p class="cp-copa__lectura-valor">' + corto(v[ks]) + '</p>';
    h += '<p class="cp-copa__lectura-sub">' + (modo === 'real' ? 'Ajustado por inflación, a precios de ' + esc(H.baseTxt) : 'Pesos corrientes de ' + sel) + '</p>';
    if (prev) h += '<p class="cp-copa__lectura-var cp-tono--' + (v[ks] >= prev ? 'pos' : 'neg') + '">' + pct(v[ks] / prev - 1) + ' contra ' + anios[ks - 1] + (modo === 'real' ? ' (ajustado por inflación)' : ' (pesos corrientes)') + '</p>';
    h += '<dl class="cp-copa__comp">';
    h += '<div><dt>Distribución secundaria</dt><dd>' + corto(val('copa_ds', sel), { abrev: true }) + '</dd></div>';
    h += '<div><dt>Financiamiento Educativo</dt><dd>' + corto(val('copa_fe', sel), { abrev: true }) + '</dd></div>';
    h += '<div><dt>Peso en los ingresos</dt><dd>' + pctSin(H.datos.copa[iS] / H.datos.ingresos[iS], 0) + '</dd></div>';
    h += '</dl></div></div>';
    return h;
  }

  // ------------------------------------------------------------------------
  // Coparticipación mes a mes (DNAP): cada mes contra el mismo mes del año anterior
  // ------------------------------------------------------------------------
  var MES_L = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  var MES_N = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  function renderCopaMensual(M, estado) {
    var modo = estado.modo === 'nom' ? 'nom' : 'real';
    var anio = estado.anio && M.v[estado.anio] ? estado.anio : M.anios[M.anios.length - 1];
    var ant = M.v[anio - 1] ? anio - 1 : null;
    var dato = function (y, m) {
      var x = M.v[y] ? M.v[y][m] : null;
      if (x === null || x === undefined) return null;
      if (modo === 'nom') return x;
      var f = M.f[y][m];
      return f ? x * f : null;
    };
    var actual = [], previo = [];
    for (var m = 0; m < 12; m++) { actual.push(dato(anio, m)); previo.push(ant ? dato(ant, m) : null); }
    // Promedio de cada mes en los años anteriores (por defecto, los últimos cinco), ajustado por inflación.
    // En pesos corrientes no se calcula: los pesos de 2005 y los de hoy no se pueden promediar.
    // Con todos los años desde 2005 casi todo queda «por encima» (la coparticipación real creció unas seis veces),
    // por eso el corte por defecto es de cinco años.
    var promModo = ['5', '10', 'todos', 'no'].indexOf(String(estado.prom)) >= 0 ? String(estado.prom) : '5';
    var promN = promModo === 'todos' ? 999 : promModo === '10' ? 10 : 5;
    var promH = null, promDesde = null, promHasta = null;
    var hayAnteriores = M.anios[0] < anio;
    if (modo === 'real' && promModo !== 'no') {
      promH = [];
      for (var mh = 0; mh < 12; mh++) {
        var sh = 0, nh = 0;
        M.anios.forEach(function (y) {
          if (y >= anio || y < anio - promN || !M.v[y]) return;
          var xv = M.v[y][mh], fv = M.f[y][mh];
          if (xv === null || xv === undefined || !fv) return;
          sh += xv * fv; nh++;
          if (promDesde === null || y < promDesde) promDesde = y;
          if (promHasta === null || y > promHasta) promHasta = y;
        });
        promH.push(nh ? sh / nh : null);
      }
      if (!promH.some(function (x) { return x !== null; })) promH = null;
    }
    var promVer = promH !== null;
    var promRango = promH ? (promDesde === promHasta ? String(promDesde) : promDesde + '–' + promHasta) : '';
    var hayNom = M.v[anio].map(function (x) { return x !== null && x !== undefined; });
    var ultimoMes = hayNom.lastIndexOf(true);
    var ultimoReal = actual.map(function (x) { return x !== null; }).lastIndexOf(true);
    var porDefecto = modo === 'real' && ultimoReal >= 0 ? ultimoReal : ultimoMes;
    var sel = estado.mes !== undefined && estado.mes !== null && hayNom[estado.mes] ? estado.mes : porDefecto;
    var mx = Math.max.apply(null, actual.concat(previo, promH || []).filter(function (x) { return x !== null; }));
    var paso = pasoLindo(mx / 3);
    var tope = Math.ceil(mx * 1.04 / paso) * paso;
    var varDe = function (k) {
      if (!ant) return null;
      var a = M.v[anio][k], b = M.v[ant][k];
      if (a === null || a === undefined || !b) return null;
      if (modo === 'nom') return a / b - 1;
      var fa = M.f[anio][k], fb = M.f[ant][k];
      return fa && fb ? (a * fa) / (b * fb) - 1 : null;
    };
    // Coordenadas: cada mes en el centro de su columna; el área llega hasta el eje (base cero)
    var X = function (k) { return ((k + 0.5) / 12) * 1200; };
    var Y = function (v) { return 1000 - (v / tope) * 1000; };
    var tramos = function (serie) {
      var out = [], cur = [];
      serie.forEach(function (v, k) {
        if (v === null) { if (cur.length) out.push(cur); cur = []; } else cur.push([X(k), Y(v)]);
      });
      if (cur.length) out.push(cur);
      return out;
    };
    var linea = function (t) { return t.map(function (p, n) { return (n ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(''); };

    var h = '<div class="cp-copa-mes__izq">';
    h += '<p class="cp-copa-mes__medida cp-copa-mes__medida--' + modo + '">' + (modo === 'real'
      ? '<b>Ajustado por inflación:</b> cada mes está llevado a precios de ' + esc(M.baseTxt) + ' con el IPC del INDEC, para que se puedan comparar meses y años entre sí.'
      : '<b>Pesos corrientes:</b> lo que se transfirió cada mes, tal cual, sin descontar la inflación.') + '</p>';
    h += '<ul class="cp-leyenda cp-copa-mes__ley"><li><i class="cp-copa-mes__i-act"></i>' + anio + '</li>' + (ant ? '<li><i class="cp-copa-mes__i-ant"></i>' + ant + ', de referencia</li>' : '') +
      (modo === 'real' && hayAnteriores ? '<li class="cp-copa-mes__prom-grupo" role="group" aria-label="Promedio de cada mes en los años anteriores"><span class="cp-copa-mes__prom-etq"><i class="cp-copa-mes__i-prom" aria-hidden="true"></i>Promedio' + (promVer ? ' ' + promRango : '') + ':</span>' +
        [['5', '5 años'], ['10', '10 años'], ['todos', 'Desde ' + M.anios[0]], ['no', 'Ocultar']].map(function (o) {
          return '<button type="button" class="cp-copa-mes__prom-btn" data-cp-copa-mes-prom="' + o[0] + '" aria-pressed="' + (promModo === o[0]) + '">' + o[1] + '</button>';
        }).join('') + '</li>'
        : modo === 'nom' && hayAnteriores ? '<li class="cp-copa-mes__prom-nota">El promedio de años anteriores se ve en «Ajustado por inflación»</li>' : '') + '</ul>';
    h += '<div class="cp-copa-mes__graf" role="group" aria-label="Coparticipación mensual ' + anio + (ant ? ' contra ' + ant : '') + '. Tocá un mes para ver su detalle.">';
    h += '<div class="cp-copa-mes__plano" aria-hidden="true">';
    // La etiqueta de cada línea guía va a la izquierda; si ahí la tapa un punto, a la derecha; si no entra en ningún lado, se omite
    var choca = function (g, vals, abajo) {
      var lo = abajo ? -0.14 : -0.05, hi = abajo ? 0.04 : 0.13;
      return vals.some(function (v) { return v !== null && v / tope > g / tope + lo && v / tope < g / tope + hi; });
    };
    var izq = [actual[0], previo[0], actual[1], previo[1]], der = [actual[11], previo[11], actual[10], previo[10]];
    for (var g = paso; g <= tope + paso / 1000; g += paso) {
      var lado = !choca(g, izq) ? '' : !choca(g, der) ? ' cp-copa-mes__grilla--der' : !choca(g, izq, true) ? ' cp-copa-mes__grilla--abajo' : !choca(g, der, true) ? ' cp-copa-mes__grilla--der cp-copa-mes__grilla--abajo' : null;
      h += '<span class="cp-copa-mes__grilla' + (lado || '') + '" style="bottom:' + (g / tope * 100).toFixed(2) + '%">' + (lado === null ? '' : '<b>' + ejeTxt(g) + '</b>') + '</span>';
    }
    h += '<svg class="cp-copa-mes__svg" viewBox="0 0 1200 1000" preserveAspectRatio="none" focusable="false">' +
      '<defs><linearGradient id="cp-copa-mes-relleno" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1FA36A" stop-opacity=".42"/><stop offset="1" stop-color="#1FA36A" stop-opacity=".06"/></linearGradient></defs>';
    if (ant) tramos(previo).forEach(function (t) { h += '<path class="cp-copa-mes__ant" d="' + linea(t) + '" vector-effect="non-scaling-stroke"/>'; });
    var tAct = tramos(actual);
    tAct.forEach(function (t) { h += '<path class="cp-copa-mes__area" d="' + linea(t) + 'L' + t[t.length - 1][0].toFixed(1) + ' 1000L' + t[0][0].toFixed(1) + ' 1000Z"/>'; });
    if (promVer) tramos(promH).forEach(function (t) { h += '<path class="cp-copa-mes__prom" d="' + linea(t) + '" vector-effect="non-scaling-stroke"/>'; });
    tAct.forEach(function (t) { h += '<path class="cp-copa-mes__linea" d="' + linea(t) + '" vector-effect="non-scaling-stroke"/>'; });
    h += '</svg>';
    if (actual[sel] !== null) h += '<span class="cp-copa-mes__guia" style="left:' + ((sel + 0.5) / 12 * 100).toFixed(3) + '%;height:' + (actual[sel] / tope * 100).toFixed(2) + '%"></span>';
    for (var d = 0; d < 12; d++) {
      if (actual[d] === null) continue;
      var vd = varDe(d), r = vd === null ? 0 : Math.round(vd * 100);
      h += '<i class="cp-copa-mes__punto' + (r > 0 ? ' cp-copa-mes__punto--pos' : r < 0 ? ' cp-copa-mes__punto--neg' : '') + (d === sel ? ' is-sel' : '') + '" style="left:' + ((d + 0.5) / 12 * 100).toFixed(3) + '%;bottom:' + (actual[d] / tope * 100).toFixed(2) + '%"></i>';
    }
    h += '</div>';
    for (var k = 0; k < 12; k++) {
      var a = actual[k], vr = varDe(k);
      var pendiente = hayNom[k] && a === null;
      h += '<button type="button" class="cp-copa-mes__mes' + (k === sel ? ' is-sel' : '') + '"' + (hayNom[k] ? ' data-cp-copa-mes="' + k + '"' : ' disabled') + ' aria-pressed="' + (k === sel) + '" aria-label="' + MES_N[k] + ' ' + anio + (a !== null ? ': ' + corto(a) : pendiente ? ': falta el índice de precios de ese mes' : '') + (vr !== null ? ', ' + pct(vr) + ' contra ' + MES_N[k] + ' ' + ant : '') + '">' +
        '<span class="cp-copa-mes__pista" aria-hidden="true"></span>' +
        '<span class="cp-copa-mes__letra" aria-hidden="true">' + MES_L[k] + '</span>' +
        '<span class="cp-copa-mes__var' + (vr === null || Math.round(vr * 100) === 0 ? '' : vr > 0 ? ' cp-tono--pos' : ' cp-tono--neg') + '" aria-hidden="true">' + (vr === null ? (pendiente ? '…' : '') : Math.round(vr * 100) === 0 ? '0%' : (vr > 0 ? '+' : '−') + num(Math.abs(vr) * 100, 0) + '%') + '</span></button>';
    }
    h += '</div></div>';

    // Lectura del mes elegido y acumulado del año
    var a1 = actual[sel], b1 = previo[sel], v1 = varDe(sel);
    var vNom = ant && M.v[ant][sel] ? M.v[anio][sel] / M.v[ant][sel] - 1 : null;
    var acA = 0, acB = 0, acAR = 0, acBR = 0, ok = true, okR = true, hasta = -1;
    for (var j = 0; j <= sel; j++) {
      var na = M.v[anio][j], nb = ant ? M.v[ant][j] : null;
      if (na === null || na === undefined || !nb) { ok = false; break; }
      acA += na; acB += nb; hasta = j;
      if (M.f[anio][j] && M.f[ant][j]) { acAR += na * M.f[anio][j]; acBR += nb * M.f[ant][j]; } else okR = false;
    }
    h += '<div class="cp-copa__lectura cp-copa-mes__lectura" aria-live="polite">';
    h += '<p class="cp-copa__lectura-anio">' + MES_N[sel].charAt(0).toUpperCase() + MES_N[sel].slice(1) + ' ' + anio + '</p>';
    h += '<p class="cp-copa__lectura-valor">' + (a1 !== null ? corto(a1) : corto(M.v[anio][sel])) + '</p>';
    h += '<p class="cp-copa__lectura-sub">' + (modo === 'real' && a1 !== null ? 'Ajustado por inflación, a precios de ' + esc(M.baseTxt) : 'Pesos corrientes') + (modo === 'real' && a1 === null ? ' · el IPC de ese mes todavía no se publicó' : '') + '</p>';
    var vsP = promH && promH[sel] && a1 !== null ? a1 / promH[sel] - 1 : null;
    if (ant || vsP !== null) {
      h += '<dl class="cp-copa__comp">';
      if (vsP !== null) {
        h += '<div class="cp-copa-mes__vsprom"><dt><i class="cp-copa-mes__i-prom" aria-hidden="true"></i>Contra el promedio de ' + MES_N[sel] + ' ' + promRango + '</dt><dd class="' + (vsP >= 0 ? 'cp-tono--pos' : 'cp-tono--neg') + '">' + pct(vsP) + '</dd></div>';
      }
    }
    if (ant) {
      h += '<div><dt>' + MES_N[sel].charAt(0).toUpperCase() + MES_N[sel].slice(1) + ' ' + ant + '</dt><dd>' + (b1 !== null ? corto(b1, { abrev: true }) : corto(M.v[ant][sel], { abrev: true })) + '</dd></div>';
      var vReal = M.f[anio][sel] && M.f[ant][sel] && M.v[ant][sel] ? (M.v[anio][sel] * M.f[anio][sel]) / (M.v[ant][sel] * M.f[ant][sel]) - 1 : null;
      h += '<div><dt>Variación ajustada por inflación</dt><dd class="' + (vReal === null ? '' : vReal >= 0 ? 'cp-tono--pos' : 'cp-tono--neg') + '">' + (vReal === null ? 'IPC pendiente' : pct(vReal)) + '</dd></div>';
      h += '<div><dt>Variación en pesos corrientes</dt><dd>' + (vNom === null ? '—' : pct(vNom)) + '</dd></div>';
      if (ok && hasta > 0) {
        h += '<div class="cp-copa-mes__acum"><dt>Acumulado enero–' + MES_N[hasta] + ' contra ' + ant + '</dt><dd class="' + (okR ? (acAR >= acBR ? 'cp-tono--pos' : 'cp-tono--neg') : '') + '">' + (okR ? pct(acAR / acBR - 1) + ' <small>ajustado</small>' : pct(acA / acB - 1) + ' <small>en pesos</small>') + '</dd></div>';
      }
    }
    if (ant || vsP !== null) h += '</dl>';
    h += '</div>';
    return { html: h, anio: anio };
  }

  // ------------------------------------------------------------------------
  // Transferencias a municipios: por ley (Ley 6311) y no automáticas
  // ------------------------------------------------------------------------
  function renderMunicipios(MU, estado) {
    var modo = estado.modo === 'nom' ? 'nom' : 'real';
    var v = function (x, campo) { return modo === 'real' ? (x.f ? x[campo] * x.f : null) : x[campo]; };
    var real = function (x, campo) { return x.f ? x[campo] * x.f : null; };
    var P = MU.periodo, U = MU.ultimo;
    var titulo = function (x) { return String(x.anio); };
    var unidad = modo === 'real' ? 'Ajustado por inflación, a precios de ' + esc(MU.baseTxt) : 'Pesos corrientes';
    var variacion = function (campo) {
      if (!P) return '';
      var a = real(P.a, campo), b = real(P.b, campo);
      var vr = a && b ? b / a - 1 : null, vn = P.a[campo] ? P.b[campo] / P.a[campo] - 1 : null;
      return '<span class="cp-muni__var">' + (vr === null ? '' : '<b class="' + (vr >= 0 ? 'cp-tono--pos' : 'cp-tono--neg') + '">' + pct(vr) + '</b> ajustado por inflación') +
        (vn === null ? '' : ' · ' + pct(vn) + ' en pesos corrientes') + ' contra ' + P.texto + ' ' + P.a.anio + '</span>';
    };
    var barras = function (campos, clases, etiqueta) {
      var filas = MU.anios.map(function (x) { return { x: x, grupo: 'Años completos' }; });
      if (P) { filas.push({ x: P.a, grupo: P.texto.charAt(0).toUpperCase() + P.texto.slice(1) }); filas.push({ x: P.b, grupo: P.texto.charAt(0).toUpperCase() + P.texto.slice(1) }); }
      var tot = function (x) { return campos.reduce(function (a, c) { var y = v(x, c); return a === null || y === null ? null : a + y; }, 0); };
      var mx = Math.max.apply(null, filas.map(function (f) { return tot(f.x) || 0; })) || 1;
      var h = '<div class="cp-muni__barras">', grupo = null;
      filas.forEach(function (f) {
        if (f.grupo !== grupo) { grupo = f.grupo; h += '<p class="cp-muni__grupo">' + grupo + '</p>'; }
        var t = tot(f.x);
        h += '<div class="cp-muni__fila' + (f.x === U ? ' is-ultimo' : '') + '"><span class="cp-muni__anio">' + titulo(f.x) + '</span><span class="cp-muni__pista" aria-hidden="true">';
        campos.forEach(function (c, n) { var y = v(f.x, c); if (y) h += '<i class="' + clases[n] + '" style="width:' + (y / mx * 100).toFixed(2) + '%"></i>'; });
        h += '</span><b class="cp-muni__valor">' + (t === null ? '—' : corto(t, { abrev: true })) + (etiqueta ? ' <small>' + etiqueta(f.x) + '</small>' : '') + '</b></div>';
      });
      return h + '</div>';
    };
    var cortes = MU.anios.concat(P ? [P.a] : []).concat([U]);
    var rango = function (campo) {
      var xs = cortes.map(function (x) { return x[campo] / x.base; });
      return [Math.min.apply(null, xs), Math.max.apply(null, xs)];
    };
    var rc = rango('copa');

    var h = '<p class="cp-muni__unidad">' + unidad + '</p>';
    // Por ley
    h += '<section class="cp-muni__bloque cp-muni__bloque--ley" aria-labelledby="cp-muni-ley">';
    h += '<h3 class="cp-muni__titulo" id="cp-muni-ley"><i class="cp-muni__marca cp-muni__marca--ley" aria-hidden="true"></i>Coparticipación a municipios, por ley</h3>';
    h += '<div class="cp-muni__izq"><p class="cp-muni__texto">La <a href="https://www.senadoctes.gov.ar/normativas/leyes/6311.pdf" target="_blank" rel="noopener">Ley 6311</a> (2014) les asigna el 18 % de los impuestos nacionales y provinciales que recibe la Provincia, más un 1 % de fondos provinciales para obras de infraestructura. Se reparte en forma automática.</p>';
    h += '<p class="cp-muni__cifra"><span class="cp-muni__cifra-etq">' + (U.cierre ? 'Año ' + U.anio : U.texto.charAt(0).toUpperCase() + U.texto.slice(1)) + '</span><b class="cp-muni__cifra-valor">' + corto(v(U, 'ley')) + '</b>' + variacion('ley') + '</p></div><div class="cp-muni__der">';
    h += barras(['copa', 'uno'], ['cp-muni__s-copa', 'cp-muni__s-uno']);
    h += '<ul class="cp-leyenda cp-muni__ley"><li><i class="cp-muni__s-copa"></i>Coparticipación (18 %)</li><li><i class="cp-muni__s-uno"></i>Fondo para obras (1 %)</li></ul>';
    h += '<p class="cp-muni__chequeo">Cálculo propio con el mismo cuadro: en ' + U.texto + ' la coparticipación a municipios equivale al <b>' + pctSin(U.copa / U.base) + '</b> de la distribución secundaria de la coparticipación federal más los impuestos provinciales, y el fondo para obras al <b>' + pctSin(U.uno / U.base) + '</b>. Desde ' + MU.anios[0].anio + ' la coparticipación osciló entre ' + pctSin(rc[0]) + ' y ' + pctSin(rc[1]) + '.</p>';
    h += '</div></section>';

    // No automáticas
    var parte = function (x) { return pctSin(x.disc / (x.ley + x.disc)) + ' del total'; };
    h += '<section class="cp-muni__bloque cp-muni__bloque--disc" aria-labelledby="cp-muni-disc">';
    h += '<h3 class="cp-muni__titulo" id="cp-muni-disc"><i class="cp-muni__marca cp-muni__marca--disc" aria-hidden="true"></i>Transferencias no automáticas (discrecionales)</h3>';
    h += '<div class="cp-muni__izq"><p class="cp-muni__texto">No surgen del reparto automático de la Ley 6311. Son los subsidios a municipios y el <a href="https://faolex.fao.org/docs/pdf/arg86588.pdf" target="_blank" rel="noopener">Fondo de Desarrollo Rural</a> (Ley 5552), que financia los proyectos que aprueban las áreas del Estado provincial. La Contaduría publica el total; no informa a qué municipio fue cada aporte.</p>';
    h += '<p class="cp-muni__cifra"><span class="cp-muni__cifra-etq">' + (U.cierre ? 'Año ' + U.anio : U.texto.charAt(0).toUpperCase() + U.texto.slice(1)) + '</span><b class="cp-muni__cifra-valor">' + corto(v(U, 'disc')) + '</b><span class="cp-muni__parte">' + pctSin(U.disc / (U.ley + U.disc)) + ' de todo lo transferido a municipios</span>' + variacion('disc') + '</p></div><div class="cp-muni__der">';
    h += barras(['subCor', 'subCap'], ['cp-muni__s-sub', 'cp-muni__s-rural'], parte);
    h += '<ul class="cp-leyenda cp-muni__ley"><li><i class="cp-muni__s-sub"></i>Subsidios a municipios (gastos corrientes)</li><li><i class="cp-muni__s-rural"></i>Fondo de Desarrollo Rural y otros (obras)</li></ul>';
    h += '</div></section>';
    return h;
  }

  // ------------------------------------------------------------------------
  // Composición del gasto (proporción o ajustada por inflación)
  // ------------------------------------------------------------------------
  function renderComposicion(H, estado) {
    var modo = estado.modo === 'real' ? 'real' : 'pct';
    var anio = estado.anio || H.anios[H.anios.length - 1];
    var totReal = H.anios.map(function (a, k) { return H.factor[a] ? H.datos.gastos[k] * H.factor[a] : null; });
    var maxReal = Math.max.apply(null, totReal.filter(function (x) { return x !== null; }));
    var h = '<div class="cp-comp__graf" role="group" aria-label="Composición del gasto por año. Tocá un año para ver su detalle.">';
    H.anios.forEach(function (a, k) {
      var tot = H.datos.gastos[k];
      var alto = modo === 'real' ? (totReal[k] / maxReal) * 100 : 100;
      h += '<button type="button" class="cp-comp__col' + (a === anio ? ' is-sel' : '') + '" data-cp-comp-anio="' + a + '" aria-pressed="' + (a === anio) + '" aria-label="' + a + '">' +
        '<span class="cp-comp__marco"><span class="cp-comp__pila" style="height:' + alto.toFixed(2) + '%" aria-hidden="true">';
      H.comp.forEach(function (g) { h += '<i style="height:' + (g.v[k] / tot * 100).toFixed(2) + '%;background:' + g.color + '"></i>'; });
      h += '</span></span><span class="cp-comp__anio" aria-hidden="true">' + H.cortos[k] + '</span></button>';
    });
    h += '</div>';
    var i = H.anios.indexOf(anio);
    var tot = H.datos.gastos[i];
    h += '<div class="cp-comp__detalle" aria-live="polite"><h4>' + anio + ': cómo se repartió el gasto' + (modo === 'real' ? ' · total ' + corto(totReal[i]) : '') + '</h4><ul>';
    H.comp.forEach(function (g) {
      h += '<li><i style="background:' + g.color + '"></i><span>' + esc(g.nombre) + '</span><b>' + (modo === 'real' ? corto(g.v[i] * H.factor[anio], { abrev: true }) + ' <small>' + pctSin(g.v[i] / tot) + '</small>' : pctSin(g.v[i] / tot)) + '</b></li>';
    });
    h += '</ul></div>';
    return h;
  }

  // ------------------------------------------------------------------------
  // Salario real docente: trimestres ajustados por inflación y variación de cada año
  // S.tri: [año, mes, bruto, bolsillo, bono, factor]; bruto y bolsillo ya sin el bono
  // ------------------------------------------------------------------------
  function enPesos(v) { return '$' + num(v, 0); }

  function salarioAnios(S, medida) {
    var col = medida === 'bruto' ? 2 : 3;
    var pts = S.tri.map(function (t) { return { y: t[0], m: t[1], nom: t[col], v: t[col] * t[5], bono: t[4] }; });
    var anios = [];
    pts.forEach(function (p, k) {
      var a = anios[anios.length - 1];
      if (!a || a.anio !== p.y) { a = { anio: p.y, ks: [] }; anios.push(a); }
      a.ks.push(k);
    });
    var prom = function (lista) { return lista.reduce(function (s, p) { return s + p.v; }, 0) / lista.length; };
    anios.forEach(function (a, i) {
      a.pts = a.ks.map(function (k) { return pts[k]; });
      a.prom = prom(a.pts);
      a.parcial = a.pts.length < 4;
      a.bono = a.pts.reduce(function (s, p) { return s + p.bono; }, 0);
      a.v = null;
      var ant = anios[i - 1];
      if (ant) {
        var meses = a.pts.map(function (p) { return p.m; });
        var mismos = ant.pts.filter(function (p) { return meses.indexOf(p.m) >= 0; });
        if (mismos.length === a.pts.length) a.v = a.prom / prom(mismos) - 1;
      }
    });
    return { pts: pts, anios: anios };
  }

  function renderSalario(S, estado) {
    var medida = estado.medida === 'bruto' ? 'bruto' : 'bolsillo';
    var D = salarioAnios(S, medida);
    var pts = D.pts, anios = D.anios, n = pts.length;
    var vmax = Math.max.apply(null, pts.map(function (p) { return p.v; }));
    var paso = pasoLindo(vmax / 5);
    var y1 = Math.ceil(vmax * 1.04 / paso) * paso;
    var W = Math.max(760, n * 11 + 120), ml = 10, mr = 12;
    var altoL = 300, mt = 14, gapEje = 26, sep = 24, altoR = 120;
    var Hh = mt + altoL + gapEje + sep + altoR + 6;
    var X = function (k) { return ml + 14 + (k / (n - 1)) * (W - ml - mr - 104); };
    var Y = function (v) { return mt + (1 - v / y1) * altoL; };
    var paso1 = X(1) - X(0);
    var A = anios.filter(function (a) { return a.anio === estado.anio; })[0] || anios[anios.length - 1];
    var k0 = A.ks[0], k1 = A.ks[A.ks.length - 1];
    var centro = function (a) { return (X(a.ks[0]) + X(a.ks[a.ks.length - 1])) / 2; };
    var nombre = medida === 'bruto' ? 'Salario bruto' : 'Salario de bolsillo';

    var h = '<div class="cp-linea__scroll" data-cp-linea-scroll><svg class="cp-linea" viewBox="0 0 ' + W + ' ' + Hh + '" style="min-width:' + Math.min(W, 900) + 'px" role="img" aria-label="' +
      esc(nombre + ' de un maestro de grado de Corrientes, promedio de cada año en pesos de ' + S.baseTxt + ': ' + anios.map(function (a) { return a.anio + ' ' + enPesos(a.prom); }).join('; ')) + '">';
    h += '<rect class="cp-sal__banda" x="' + (X(k0) - paso1 / 2).toFixed(1) + '" y="' + mt + '" width="' + (X(k1) - X(k0) + paso1).toFixed(1) + '" height="' + altoL + '" rx="6"></rect>';
    for (var gy = 0; gy <= y1 + paso / 1000; gy += paso) {
      var yy = Y(gy).toFixed(1);
      h += '<line class="cp-linea__grilla" x1="' + ml + '" x2="' + (W - mr) + '" y1="' + yy + '" y2="' + yy + '"></line>';
      if (gy > 0) h += '<text class="cp-linea__eje" x="' + (W - mr) + '" y="' + (Number(yy) - 5) + '" text-anchor="end">' + enPesos(gy) + '</text>';
    }
    var linea = pts.map(function (p, k) { return X(k).toFixed(1) + ',' + Y(p.v).toFixed(1); }).join(' ');
    h += '<polygon class="cp-linea__area cp-linea__area--c1" points="' + X(0).toFixed(1) + ',' + Y(0).toFixed(1) + ' ' + linea + ' ' + X(n - 1).toFixed(1) + ',' + Y(0).toFixed(1) + '"></polygon>';
    h += '<polyline class="cp-linea__trazo cp-linea__trazo--c1 cp-sal__trazo" points="' + linea + '"></polyline>';
    for (var k = k0; k <= k1; k++) {
      h += '<circle class="cp-linea__punto cp-linea__punto--c1 is-sel" cx="' + X(k).toFixed(1) + '" cy="' + Y(pts[k].v).toFixed(1) + '" r="5"></circle>';
    }
    var yAnio = mt + altoL + 18;
    anios.forEach(function (a) {
      h += '<text class="cp-linea__anio' + (a === A ? ' is-sel' : '') + '" x="' + centro(a).toFixed(1) + '" y="' + yAnio + '" text-anchor="middle">' + "'" + String(a.anio).slice(2) + '</text>';
    });
    // Variación real de cada año (promedio del año contra el anterior)
    var r0 = mt + altoL + gapEje + sep;
    var conVar = anios.filter(function (a) { return a.v !== null; });
    var mxr = Math.max.apply(null, conVar.map(function (a) { return Math.abs(a.v); }));
    var cero = r0 + altoR / 2;
    var ancho = Math.min(26, paso1 * 4 * 0.55);
    h += '<text class="cp-linea__titres" x="' + ml + '" y="' + (r0 - 8) + '">Variación real de cada año</text>';
    h += '<line class="cp-linea__cero" x1="' + ml + '" x2="' + (W - mr) + '" y1="' + cero + '" y2="' + cero + '"></line>';
    conVar.forEach(function (a) {
      var hgt = Math.max(1.5, Math.abs(a.v) / mxr * (altoR / 2 - 16));
      var xc = centro(a);
      h += '<rect class="cp-linea__res cp-linea__res--' + (a.v >= 0 ? 'pos' : 'neg') + (a === A ? ' is-sel' : '') + (a.parcial ? ' cp-sal__res--parcial' : '') + '" x="' + (xc - ancho / 2).toFixed(1) + '" y="' + (a.v >= 0 ? cero - hgt : cero).toFixed(1) + '" width="' + ancho.toFixed(1) + '" height="' + hgt.toFixed(1) + '" rx="3"></rect>';
      h += '<text class="cp-sal__res-txt' + (a === A ? ' is-sel' : '') + '" x="' + xc.toFixed(1) + '" y="' + (a.v >= 0 ? cero - hgt - 4 : cero + hgt + 11).toFixed(1) + '" text-anchor="middle">' + conSigno(Math.round(a.v * 100), 0) + '%</text>';
    });
    // Zonas para tocar: un año entero
    anios.forEach(function (a) {
      var x0 = X(a.ks[0]) - paso1 / 2, x1 = X(a.ks[a.ks.length - 1]) + paso1 / 2;
      h += '<rect class="cp-linea__zona" x="' + x0.toFixed(1) + '" y="0" width="' + (x1 - x0).toFixed(1) + '" height="' + Hh + '" data-cp-sal-anio="' + a.anio + '"><title>' + a.anio + '</title></rect>';
    });
    h += '</svg></div>';

    var ult = A.pts[A.pts.length - 1];
    var max = pts.reduce(function (b, p) { return p.v > b.v ? p : b; }, pts[0]);
    var pri = pts[0];
    var fecha = function (p) { return MES_N[p.m - 1] + ' de ' + p.y; };
    var fila = function (dt, dd, nota, tono) {
      return '<div class="cp-sal__fila"><dt>' + dt + '</dt><dd' + (tono ? ' class="cp-tono--' + tono + '"' : '') + '>' + dd + (nota ? '<small>' + nota + '</small>' : '') + '</dd></div>';
    };
    h += '<div class="cp-hist__lectura cp-sal__lectura" aria-live="polite"><p class="cp-hist__lectura-anio">' + A.anio + (A.parcial ? ' <small>enero–' + MES_N[ult.m - 1] + '</small>' : '') + '</p><dl>';
    h += fila(A.parcial ? 'Promedio enero–' + MES_N[ult.m - 1] : 'Promedio del año', enPesos(A.prom));
    if (A.v !== null) h += fila('Contra ' + (A.parcial ? 'los mismos meses de ' : '') + (A.anio - 1), pct(A.v), 'ajustado por inflación', A.v >= 0 ? 'pos' : 'neg');
    h += fila(capital(MES_N[ult.m - 1]) + ' de ' + ult.y, enPesos(ult.v), enPesos(ult.nom) + ' en pesos de ese momento');
    var mismo = pts.filter(function (p) { return p.y === ult.y - 1 && p.m === ult.m; })[0];
    if (mismo) h += fila('Contra ' + fecha(mismo), pct(ult.v / mismo.v - 1), enPesos(mismo.v), ult.v >= mismo.v ? 'pos' : 'neg');
    if (ult !== max) h += fila('Contra el máximo', pct(ult.v / max.v - 1), fecha(max) + ': ' + enPesos(max.v), 'neg');
    else h += fila('Máximo de la serie', fecha(max));
    if (ult !== pri) h += fila('Contra ' + fecha(pri), pct(ult.v / pri.v - 1), enPesos(pri.v), ult.v >= pri.v ? 'pos' : 'neg');
    h += '</dl>';
    if (A.bono) h += '<p class="cp-sal__bono">Aparte, en diciembre de ' + A.anio + ' se pagó un bono extraordinario de ' + enPesos(A.bono) + ' (no incluido).</p>';
    h += '<p class="cp-hist__lectura-nota">' + nombre + ' mensual, en pesos de ' + esc(S.baseTxt) + '.</p></div>';
    return h;
  }

  // ------------------------------------------------------------------------
  // Obra pública (inversión real directa): años completos o el mismo período
  // ------------------------------------------------------------------------
  function renderObra(O, estado) {
    var vista = estado.vista === 'periodo' && O.periodo ? 'periodo' : 'anual';
    var medida = estado.medida === 'pct' ? 'pct' : 'real';
    var lista = (vista === 'periodo' ? O.periodo.anios : O.anual).filter(function (x) { return x.f; });
    var real = lista.map(function (x) { return x.v * x.f; });
    var vals = medida === 'pct' ? lista.map(function (x) { return x.v / x.g; }) : real;
    var max = Math.max.apply(null, vals);
    var maxReal = Math.max.apply(null, real);
    var kMax = real.indexOf(maxReal);
    var i = lista.length - 1;
    lista.forEach(function (x, k) { if (x.anio === estado.anio) i = k; });
    var per = vista === 'periodo' ? O.periodo.texto : '';
    var h = '<div class="cp-obra__graf" role="group" aria-label="' + esc('Obra pública ' + (per ? per.toLowerCase() + ' ' : '') + 'de cada año. Tocá un año para ver su detalle.') + '">';
    lista.forEach(function (x, k) {
      var etq = x.anio + ': ' + (medida === 'pct' ? pctSin(vals[k]) + ' del gasto total' : corto(vals[k]));
      h += '<button type="button" class="cp-obra__col' + (k === i ? ' is-sel' : '') + '" data-cp-obra-anio="' + x.anio + '" aria-pressed="' + (k === i) + '" aria-label="' + esc(etq) + '" title="' + esc(etq) + '">' +
        '<span class="cp-obra__marco"><span class="cp-obra__barra" style="height:' + (vals[k] / max * 100).toFixed(2) + '%"></span></span>' +
        '<span class="cp-obra__anio" aria-hidden="true">' + "'" + String(x.anio).slice(2) + '</span></button>';
    });
    h += '</div>';
    var x = lista[i], ant = lista[i - 1];
    var fila = function (dt, dd, nota, tono) {
      return '<div class="cp-sal__fila"><dt>' + dt + '</dt><dd' + (tono ? ' class="cp-tono--' + tono + '"' : '') + '>' + dd + (nota ? '<small>' + nota + '</small>' : '') + '</dd></div>';
    };
    h += '<div class="cp-obra__detalle" aria-live="polite"><h4>' + (per ? per + ' de ' : '') + x.anio + '</h4><dl>';
    h += fila(per ? 'Total ' + per.toLowerCase() : 'Total del año', corto(real[i]), 'en pesos de ' + esc(O.baseTxt));
    if (ant) {
      var vr = real[i] / real[i - 1] - 1;
      h += fila('Contra ' + (per ? 'el mismo período de ' : '') + ant.anio, pct(vr), 'ajustado por inflación', vr >= 0 ? 'pos' : 'neg');
    }
    if (i !== kMax) h += fila('Contra el máximo', pct(real[i] / maxReal - 1), lista[kMax].anio + ': ' + corto(maxReal), 'neg');
    else h += fila('Máximo de la serie', String(x.anio));
    h += fila('Proporción del gasto total', pctSin(x.v / x.g), ant ? 'en ' + ant.anio + ': ' + pctSin(ant.v / ant.g) : '');
    h += fila('En pesos de ese año', corto(x.v));
    h += '</dl></div>';
    return h;
  }

  // ------------------------------------------------------------------------
  // Presupuesto: rankings y tarjetas (cambian con la inflación elegida)
  // ------------------------------------------------------------------------
  function prValor(x, vista, esc) {
    if (vista === 'real') {
      var r = x.real[esc];
      return '<strong class="cp-tono--' + (r >= 0 ? 'pos' : 'neg') + '">' + (r === null ? '—' : pct(r)) + '</strong><small>' + (x.nom === null ? '—' : pct(x.nom)) + ' en pesos corrientes</small>';
    }
    if (vista === 'pesos') return corto(x.p1, { abrev: true }) + '<small>' + corto(x.p0, { abrev: true }) + ' el año anterior</small>';
    var d = Math.round(x.s1 * 1000) - Math.round(x.s0 * 1000);
    return '<strong class="' + (d > 0 ? 'cp-tono--pos' : d < 0 ? 'cp-tono--neg' : '') + '">' + pctSin(x.s1) + '</strong><small>' + pctSin(x.s0) + ' el año anterior</small>';
  }

  function prGraf(x, vista, esc, escala) {
    if (vista === 'real') {
      var r = x.real[esc] || 0;
      var w = Math.min(100, Math.abs(r) / escala * 100).toFixed(2);
      return '<span class="pr-fila__div" aria-hidden="true"><span>' + (r < 0 ? '<i style="width:' + w + '%"></i>' : '') + '</span><span>' + (r >= 0 ? '<i style="width:' + w + '%"></i>' : '') + '</span></span>';
    }
    var a = vista === 'pesos' ? x.p0 : x.s0;
    var b = vista === 'pesos' ? x.p1 : x.s1;
    return '<span class="pr-fila__graf" aria-hidden="true">' +
      '<span class="pr-fila__linea"><b class="pr-fila__anio pr-fila__anio--antes">' + ANIOS[0] + '</b><span class="pr-fila__barra pr-fila__barra--antes"><i style="width:' + Math.max(0.4, a / escala * 100).toFixed(2) + '%"></i></span></span>' +
      '<span class="pr-fila__linea"><b class="pr-fila__anio pr-fila__anio--ahora">' + ANIOS[1] + '</b><span class="pr-fila__barra pr-fila__barra--ahora"><i style="width:' + Math.max(0.4, b / escala * 100).toFixed(2) + '%"></i></span></span></span>';
  }

  function prEscala(lista, vista, esc) {
    var m = 0;
    lista.forEach(function (x) {
      var v = vista === 'real' ? Math.abs(x.real[esc] || 0) : vista === 'pesos' ? Math.max(x.p0, x.p1) : Math.max(x.s0, x.s1);
      if (v > m) m = v;
    });
    return m || 1;
  }

  function prFila(x, vista, esc, escala, extra) {
    extra = extra || {};
    return '<li class="pr-fila' + (x.sub ? ' pr-fila--sub' : '') + '">' +
      '<span class="pr-fila__nombre">' + (x.color ? '<i style="background:' + x.color + '"></i>' : '') + '<span>' + esc_(x.nombre) + (extra.nota ? '<small>' + esc_(extra.nota) + '</small>' : '') + '</span></span>' +
      '<span class="pr-fila__valor">' + prValor(x, vista, esc) + '</span>' + prGraf(x, vista, esc, escala) + '</li>';
  }
  var esc_ = esc;

  var ANIOS = ['', ''];
  function fijarAnios(C) { ANIOS = [C.base, C.anio]; }

  function renderRanking(C, estado) {
    fijarAnios(C);
    var vista = estado.vista, e = estado.esc;
    var lista = [];
    C.jur.forEach(function (j) {
      lista.push(j);
      if (j.esHacienda && estado.abrirHac) {
        C.compHac.forEach(function (c) { lista.push(c); });
        lista.push(C.restoHac);
      }
    });
    var escala = prEscala(lista, vista, e);
    var tope = estado.todas ? lista.length : lista.indexOf(C.jur[Math.min(7, C.jur.length - 1)]) + 1;
    var ocultas = C.jur.length - 8;
    if (vista === 'real') {
      // En «cuánto crece» se ordena de la que más crece a la que más cae, y se muestran todas
      lista = lista.slice().sort(function (a, b) { return (b.real[e] || 0) - (a.real[e] || 0); })
        .map(function (x) { return x.sub ? { nombre: x.nombre + ' (Hacienda)', p0: x.p0, p1: x.p1, s0: x.s0, s1: x.s1, nom: x.nom, real: x.real, sub: true } : x; });
      tope = lista.length;
      ocultas = 0;
    }
    var h = '<ol class="pr-ranking">' + lista.slice(0, tope).map(function (x) {
      return prFila(x, vista, e, escala, { nota: x.esHacienda && !estado.abrirHac ? 'Incluye la coparticipación a municipios, una reserva sin destino y obras sin listado' : null });
    }).join('') + '</ol>';
    if (ocultas > 0) {
      h += '<p class="pr-mas"><button type="button" class="cp-chips__btn" data-pr-todas aria-expanded="' + !!estado.todas + '">' +
        (estado.todas ? 'Ver menos' : 'Ver las otras ' + ocultas + ' áreas') + '</button></p>';
    }
    return h;
  }

  function renderFuncionesPr(C, estado) {
    fijarAnios(C);
    var vista = estado.vista, e = estado.esc;
    var todas = [];
    C.funciones.forEach(function (f) { todas.push(f); f.hijos.forEach(function (h) { todas.push(h); }); });
    var escala = prEscala(C.funciones, vista, e);
    var h = '<ol class="pr-ranking">';
    C.funciones.forEach(function (f) {
      h += prFila(f, vista, e, escala);
      if (estado.abiertas && estado.abiertas[f.id]) {
        var esc2 = prEscala(f.hijos, vista, e);
        f.hijos.forEach(function (x) {
          h += prFila({ nombre: x.nombre + (x.reclasificada ? ' *' : ''), p0: x.p0, p1: x.p1, s0: x.s0, s1: x.s1, nom: x.nom, real: x.real, sub: true }, vista, e, esc2);
        });
      }
      if (f.hijos.length > 1) h += '<li class="pr-abrir"><button type="button" class="pr-abrir__btn" data-pr-abrir="' + f.id + '" aria-expanded="' + (!!(estado.abiertas && estado.abiertas[f.id])) + '">' +
        (estado.abiertas && estado.abiertas[f.id] ? 'Cerrar' : 'Ver las ' + f.hijos.length + ' funciones de ' + esc_(f.nombre.toLowerCase())) + '</button></li>';
    });
    return h + '</ol>';
  }

  function tortaSvg(T, clave, sel, anio, etiqueta) {
    var h = '<svg viewBox="0 0 220 220" role="group" aria-label="' + esc(etiqueta || 'Distribución por ministerio') + ' ' + anio + '">';
    var a = -90;
    T.forEach(function (t) {
      var share = t[clave];
      var a0 = a, a1 = a + Math.max(share * 360, 0.6);
      var mid = (a0 + a1) / 2 * Math.PI / 180;
      var esSel = t.id === sel;
      var dx = esSel ? (7 * Math.cos(mid)).toFixed(2) : 0, dy = esSel ? (7 * Math.sin(mid)).toFixed(2) : 0;
      h += '<path class="cp-torta__tajada' + (esSel ? ' is-sel' : '') + '" d="' + arco(110, 110, esSel ? 104 : 98, 60, a0, a1) + '" fill="' + t.color + '" transform="translate(' + dx + ' ' + dy + ')" data-pr-tajada="' + t.id + '" tabindex="0" role="button" aria-pressed="' + esSel + '" aria-label="' + esc(t.nombre + ', ' + anio + ': ' + pctSin(share)) + '"></path>';
      if (share >= 0.07) h += '<text class="cp-torta__pct" x="' + (110 + 79 * Math.cos(mid) + Number(dx)).toFixed(1) + '" y="' + (110 + 79 * Math.sin(mid) + Number(dy) + 3.5).toFixed(1) + '" aria-hidden="true">' + num(share * 100, 0) + '%</text>';
      a += share * 360;
    });
    var t = T.filter(function (x) { return x.id === sel; })[0] || T[0];
    h += '<text class="cp-torta__centro-anio" x="110" y="92" aria-hidden="true">' + anio + '</text>';
    h += '<text class="cp-torta__centro-pct" x="110" y="122" aria-hidden="true">' + num(t[clave] * 100, 1) + '%</text>';
    return h + '</svg>';
  }

  function renderTortasPr(C, estado) {
    var T = C.torta;
    var sel = estado.sel || T[0].id;
    var t = T.filter(function (x) { return x.id === sel; })[0] || T[0];
    var d = Math.round(t.s1 * 1000) - Math.round(t.s0 * 1000);
    var h = '<div class="pr-tortas">';
    h += '<p class="pr-tortas__lectura"><i style="background:' + t.color + '"></i><strong>' + esc(t.nombre) + '</strong>: ' + pctSin(t.s0) + ' en ' + C.base + ' → <strong class="' + (d > 0 ? 'cp-tono--pos' : d < 0 ? 'cp-tono--neg' : '') + '">' + pctSin(t.s1) + '</strong> en ' + C.anio + ' <span>(' + conSigno(d / 10, 1) + ' puntos)</span></p>';
    h += '<div class="pr-tortas__par"><figure class="pr-tortas__una">' + tortaSvg(T, 's0', sel, C.base, C.etiqueta) + '<figcaption>' + C.base + '</figcaption></figure>';
    h += '<figure class="pr-tortas__una">' + tortaSvg(T, 's1', sel, C.anio, C.etiqueta) + '<figcaption>' + C.anio + '</figcaption></figure></div>';
    h += '<ol class="pr-tortas__leyenda">';
    T.forEach(function (x) {
      var dd = Math.round(x.s1 * 1000) - Math.round(x.s0 * 1000);
      h += '<li><button type="button" class="cp-torta__item" data-pr-tajada="' + x.id + '" aria-pressed="' + (x.id === sel) + '" style="--c:' + x.color + '"' + (x.detalle ? ' title="' + esc(x.detalle.join(', ')) + '"' : '') + '>' +
        '<i aria-hidden="true"></i><span class="cp-torta__nombre">' + esc(x.nombre) + '</span>' +
        '<span class="cp-torta__valor"><small class="pr-tortas__antes">' + pctSin(x.s0) + ' → </small><span class="' + (dd > 0 ? 'cp-tono--pos' : dd < 0 ? 'cp-tono--neg' : '') + '">' + pctSin(x.s1) + '</span></span>' +
        '<span class="cp-torta__ir" aria-hidden="true">' + (dd > 0 ? '▲' : dd < 0 ? '▼' : '•') + '</span></button></li>';
    });
    return h + '</ol></div>';
  }

  function renderDestacadas(C, estado) {
    return C.destacadas.map(function (x) {
      var r = x.real[estado.esc];
      var d = Math.round(x.s1 * 1000) - Math.round(x.s0 * 1000);
      return '<article class="pr-dest" style="--c:' + x.color + '">' +
        '<h3>' + esc(x.nombre) + '</h3>' +
        '<p class="pr-dest__monto">' + corto(x.p1) + '</p>' +
        '<p class="pr-dest__fila"><span>Participación</span><strong class="' + (d > 0 ? 'cp-tono--pos' : d < 0 ? 'cp-tono--neg' : '') + '">' + pctSin(x.s1) + '</strong><small>' + pctSin(x.s0) + ' en ' + C.base + '</small></p>' +
        '<p class="pr-dest__fila"><span>Variación real</span><strong class="cp-tono--' + (r >= 0 ? 'pos' : 'neg') + '">' + pct(r) + '</strong><small>' + pct(x.nom) + ' en pesos corrientes</small></p>' +
        '</article>';
    }).join('');
  }

  function renderPartidas(lista, estado) {
    return lista.map(function (x) {
      var r = x.real[estado.esc];
      return '<li class="pr-item"><span class="pr-item__nombre">' + esc_(x.nombre) + '<small>' + esc_(x.jurisdiccion) + ' · ' + corto(x.p0, { abrev: true }) + ' → ' + corto(x.p1, { abrev: true }) + '</small></span>' +
        '<span class="pr-item__valor cp-tono--' + (r >= 0 ? 'pos' : 'neg') + '">' + pct(r) + '<small>' + pct(x.nom) + ' en pesos corrientes</small></span></li>';
    }).join('');
  }

  return {
    renderFicha: renderFicha, normalizar: normalizar, resumenAnuncio: resumenAnuncio,
    renderFunciones: renderFunciones, renderHistoria: renderHistoria, renderComposicion: renderComposicion, renderCopa: renderCopa, renderCopaMensual: renderCopaMensual, renderMunicipios: renderMunicipios, renderSalario: renderSalario, renderObra: renderObra,
    renderRanking: renderRanking, renderTortasPr: renderTortasPr, renderFuncionesPr: renderFuncionesPr, renderDestacadas: renderDestacadas, renderPartidas: renderPartidas,
    num: num, conSigno: conSigno, pesos: pesos, pct: pct, pctSin: pctSin, corto: corto, signo: signo, esc: esc, flecha: flecha,
  };
}));
