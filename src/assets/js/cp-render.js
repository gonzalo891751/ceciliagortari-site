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
    h += par('Funcionamiento del Estado', 'Sueldos, jubilaciones, servicios, transferencias a municipios', c.ingCorr, c.gasCorr, escala,
      ['Ingresos corrientes', 'Gastos corrientes'], c.economico, function (v) { return v >= 0 ? 'Sobraron' : 'Faltaron'; });
    h += par('Obras e inversiones', 'Obra pública, equipamiento, préstamos y aportes de capital', c.ingCap, c.gasCap, escala,
      ['Ingresos de capital', 'Gastos de capital'], c.ingCap - c.gasCap, function (v) { return v >= 0 ? 'Sobraron' : 'Faltaron'; });
    h += par('Total', 'Todo lo que entró contra todo lo que se gastó', c.ingresos, c.gastos, escala,
      ['Ingresos totales', 'Gastos totales'], c.resultado, function (v) { return v >= 0 ? 'Superávit:' : 'Déficit:'; });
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
    h += '<details class="cp-detalle cp-detalle--ing"><summary><span>De dónde vino la plata</span><small>Ingresos por rubro</small></summary><ul class="cp-rubros">' +
      ingNodos.map(function (n) { return nodoHtml(n, ingTot, 1); }).join('') + '</ul></details>';
    h += '<details class="cp-detalle cp-detalle--gas"><summary><span>En qué se gastó</span><small>Gastos por rubro</small></summary><ul class="cp-rubros">' +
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
  // ¿En qué se gasta? (finalidad y función, serie del MECON)
  // ------------------------------------------------------------------------
  function renderFunciones(F, estado) {
    var i = F.anios.indexOf(estado.anio);
    if (i < 0) i = F.anios.length - 1;
    var anio = F.anios[i];
    var modo = estado.modo === 'real' && F.factor[anio] ? 'real' : 'pct';
    var total = F.total[i];
    var filas = F.grupos.map(function (g) {
      var v = g.v[i];
      var share = v / total;
      var prev = i > 0 ? g.v[i - 1] / F.total[i - 1] : null;
      var real = F.factor[anio] ? v * F.factor[anio] : null;
      var realPrev = i > 0 && F.factor[F.anios[i - 1]] ? g.v[i - 1] * F.factor[F.anios[i - 1]] : null;
      return {
        g: g, v: v, share: share,
        dShare: prev !== null ? share - prev : null,
        real: real,
        dReal: real !== null && realPrev ? real / realPrev - 1 : null,
      };
    }).sort(function (a, b) { return b.v - a.v; });
    var max = filas[0][modo === 'real' ? 'real' : 'share'];
    var h = '<ol class="cp-fun__lista">';
    filas.forEach(function (f) {
      var val = modo === 'real' ? f.real : f.share;
      var w = Math.max(0.6, (val / max) * 100);
      var etiqueta = modo === 'real' ? corto(f.real, { abrev: true }) : pctSin(f.share);
      var delta = '';
      if (modo === 'real' && f.dReal !== null) {
        delta = '<span class="cp-delta cp-delta--' + (f.dReal >= 0 ? 'up' : 'down') + '">' + flecha(f.dReal) + ' ' + pct(f.dReal) + '</span>';
      } else if (modo === 'pct' && f.dShare !== null) {
        var pts = Math.round(f.dShare * 1000) / 10;
        delta = pts === 0 ? '<span class="cp-delta">= igual</span>'
          : '<span class="cp-delta cp-delta--' + (pts > 0 ? 'up' : 'down') + '">' + flecha(pts) + ' ' + conSigno(pts, 1) + ' pts</span>';
      }
      var sel = estado.grupo === f.g.id;
      h += '<li><button type="button" class="cp-fun__fila" data-cp-grupo="' + f.g.id + '" aria-pressed="' + sel + '" style="--c:' + f.g.color + '">' +
        '<span class="cp-fun__nombre">' + esc(f.g.nombre) + (f.g.ayuda ? '<small>' + esc(f.g.ayuda) + '</small>' : '') + '</span>' +
        '<span class="cp-fun__pista" aria-hidden="true"><i style="width:' + w.toFixed(2) + '%"></i></span>' +
        '<span class="cp-fun__valor">' + etiqueta + delta + '</span>' +
        '</button></li>';
    });
    h += '</ol>';

    // Evolución del grupo elegido
    var g = F.grupos.filter(function (x) { return x.id === estado.grupo; })[0] || F.grupos[0];
    var serie = F.anios.map(function (a, k) {
      return { a: a, v: modo === 'real' ? (F.factor[a] ? g.v[k] * F.factor[a] : null) : g.v[k] / F.total[k] };
    }).filter(function (x) { return x.v !== null; });
    var mx = Math.max.apply(null, serie.map(function (x) { return x.v; }));
    h += '<div class="cp-fun__evol" style="--c:' + g.color + '">';
    h += '<p class="cp-fun__evol-tit"><strong>' + esc(g.nombre) + '</strong> · ' + (modo === 'real' ? 'en pesos de ' + esc(F.baseTxt) + ', ' + serie[0].a + '–' + serie[serie.length - 1].a : 'porcentaje del gasto total, ' + serie[0].a + '–' + serie[serie.length - 1].a) + '</p>';
    h += '<div class="cp-columnas" role="img" aria-label="' + esc(g.nombre + ': ' + serie.map(function (x) { return x.a + ' ' + (modo === 'real' ? corto(x.v) : pctSin(x.v)); }).join('; ')) + '">';
    serie.forEach(function (x) {
      h += '<span class="cp-columnas__col' + (x.a === anio ? ' is-sel' : '') + '" data-cp-anio-fun="' + x.a + '" title="' + x.a + ': ' + (modo === 'real' ? corto(x.v) : pctSin(x.v)) + '">' +
        '<i style="height:' + Math.max(1.5, (x.v / mx) * 100).toFixed(2) + '%"></i><span>' + (x.a % 5 === 0 || x.a === serie[serie.length - 1].a || x.a === serie[0].a ? "'" + String(x.a).slice(2) : '') + '</span></span>';
    });
    h += '</div>';
    var ini = serie[0], fin = serie[serie.length - 1];
    if (modo === 'real') {
      h += '<p class="cp-fun__evol-dato">De ' + ini.a + ' a ' + fin.a + ': <strong>' + pct(fin.v / ini.v - 1) + '</strong> descontada la inflación.</p>';
    } else {
      h += '<p class="cp-fun__evol-dato">En ' + ini.a + ' era el ' + pctSin(ini.v) + ' del gasto; en ' + fin.a + ', el <strong>' + pctSin(fin.v) + '</strong>.</p>';
    }
    h += '</div>';
    return { html: h, anio: anio, modo: modo };
  }

  // ------------------------------------------------------------------------
  // La Provincia en el tiempo (pesos de hoy)
  // ------------------------------------------------------------------------
  function renderHistoria(H, estado) {
    var s = H.series.filter(function (x) { return x.id === estado.serie; })[0] || H.series[0];
    var anios = H.anios.filter(function (a) { return H.factor[a]; });
    var lineas = s.lineas.map(function (l) {
      return { nombre: l.nombre, clase: l.clase, v: anios.map(function (a) { return H.datos[l.id][H.anios.indexOf(a)] * H.factor[a]; }) };
    });
    var mx = 0;
    lineas.forEach(function (l) { l.v.forEach(function (v) { if (v > mx) mx = v; }); });
    var h = '<div class="cp-hist__graf" role="img" aria-label="' + esc(s.nombre + ' en pesos de ' + H.baseTxt + ': ' + anios.map(function (a, k) { return a + ' ' + lineas.map(function (l) { return l.nombre + ' ' + corto(l.v[k]); }).join(', '); }).join('; ')) + '">';
    anios.forEach(function (a, k) {
      h += '<div class="cp-hist__grupo' + (estado.anio === a ? ' is-sel' : '') + '" data-cp-anio-hist="' + a + '">';
      h += '<div class="cp-hist__cols">';
      lineas.forEach(function (l) {
        h += '<i class="cp-hist__col cp-hist__col--' + l.clase + '" style="height:' + Math.max(1, (l.v[k] / mx) * 100).toFixed(2) + '%"></i>';
      });
      h += '</div><span class="cp-hist__anio">' + a + '</span></div>';
    });
    h += '</div>';
    var sel = estado.anio && anios.indexOf(estado.anio) >= 0 ? estado.anio : anios[anios.length - 1];
    var k = anios.indexOf(sel);
    h += '<div class="cp-hist__lectura" aria-live="polite"><p class="cp-hist__lectura-anio">' + sel + '</p><dl>';
    lineas.forEach(function (l) {
      var base = l.v[0];
      h += '<div class="cp-hist__lectura-fila cp-hist__lectura-fila--' + l.clase + '"><dt>' + esc(l.nombre) + '</dt><dd>' + corto(l.v[k]) +
        (k > 0 ? '<small>' + pct(l.v[k] / base - 1) + ' contra ' + anios[0] + '</small>' : '') + '</dd></div>';
    });
    h += '</dl></div>';
    return h;
  }


  // ------------------------------------------------------------------------
  // Presupuesto: rankings y tarjetas (cambian con la inflación elegida)
  // ------------------------------------------------------------------------
  function prValor(x, vista, esc) {
    if (vista === 'real') {
      var r = x.real[esc];
      return '<strong class="cp-tono--' + (r >= 0 ? 'pos' : 'neg') + '">' + (r === null ? '—' : pct(r)) + '</strong><small>en pesos ' + (x.nom === null ? '—' : pct(x.nom)) + '</small>';
    }
    if (vista === 'pesos') return corto(x.p1, { abrev: true }) + '<small>' + corto(x.p0, { abrev: true }) + ' en ' + 'el año anterior</small>';
    return pctSin(x.s1) + '<small>' + pctSin(x.s0) + ' antes</small>';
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
      '<span class="pr-fila__barra pr-fila__barra--antes"><i style="width:' + Math.max(0.4, a / escala * 100).toFixed(2) + '%"></i></span>' +
      '<span class="pr-fila__barra pr-fila__barra--ahora"><i style="width:' + Math.max(0.4, b / escala * 100).toFixed(2) + '%"></i></span></span>';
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

  function renderRanking(C, estado) {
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

  function renderDestacadas(C, estado) {
    return C.destacadas.map(function (x) {
      var r = x.real[estado.esc];
      return '<article class="pr-dest" style="--c:' + x.color + '">' +
        '<h3>' + esc_(x.nombre) + '</h3>' +
        '<p class="pr-dest__monto">' + corto(x.p1) + '</p>' +
        '<p class="pr-dest__peso">De cada $100 del presupuesto: <strong>$' + num(x.s1 * 100, 1) + '</strong> <span>(antes $' + num(x.s0 * 100, 1) + ')</span></p>' +
        '<p class="pr-dest__var">Contra el presupuesto anterior: <strong class="cp-tono--' + (r >= 0 ? 'pos' : 'neg') + '">' + pct(r) + '</strong> descontada la inflación · ' + pct(x.nom) + ' en pesos</p>' +
        '</article>';
    }).join('');
  }

  function renderPartidas(lista, estado) {
    return lista.map(function (x) {
      var r = x.real[estado.esc];
      return '<li class="pr-item"><span class="pr-item__nombre">' + esc_(x.nombre) + '<small>' + esc_(x.jurisdiccion) + ' · ' + corto(x.p0, { abrev: true }) + ' → ' + corto(x.p1, { abrev: true }) + '</small></span>' +
        '<span class="pr-item__valor cp-tono--' + (x.nom >= 0 ? 'pos' : 'neg') + '">' + pct(x.nom) + '<small>' + (r === null ? '' : pct(r) + ' descontada la inflación') + '</small></span></li>';
    }).join('');
  }

  return {
    renderFicha: renderFicha, normalizar: normalizar, resumenAnuncio: resumenAnuncio,
    renderFunciones: renderFunciones, renderHistoria: renderHistoria,
    renderRanking: renderRanking, renderFuncionesPr: renderFuncionesPr, renderDestacadas: renderDestacadas, renderPartidas: renderPartidas,
    num: num, conSigno: conSigno, pesos: pesos, pct: pct, pctSin: pctSin, corto: corto, signo: signo, esc: esc, flecha: flecha,
  };
}));
