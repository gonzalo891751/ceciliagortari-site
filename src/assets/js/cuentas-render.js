/**
 * Cuentas de Corrientes — ficha de un ejercicio (ingresos, gastos y cortes).
 * Lo usan el build (para que la ficha inicial llegue en el HTML) y el navegador
 * (para cambiar de año, de corte o de fuente). Solo arma texto HTML.
 */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.CCRender = fabrica();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MES = ['marzo', 'junio', 'septiembre', 'diciembre'];
  var CORTO = ['Ene–Mar', 'Ene–Jun', 'Ene–Sep', 'Ene–Dic'];
  var ROMANO = /^(XVI|XV|XIV|XIII|XII|XI|X|IX|VIII|VII|VI|V|IV|III|II|I)\.\s/;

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

  function pct(v) {
    var x = v * 100;
    var d = Math.abs(x) > 0 && Math.abs(x) < 0.1 ? 2 : 1;
    return conSigno(x, d) + ' %';
  }

  function signo(v) {
    if (v > 0) return { clase: 'pos', palabra: 'Superávit', min: 'superávit' };
    if (v < 0) return { clase: 'neg', palabra: 'Déficit', min: 'déficit' };
    return { clase: 'cero', palabra: 'Equilibrio', min: 'equilibrio' };
  }

  function limpiar(e) {
    return e.replace(/^-\s*=?\s*/, '').replace(ROMANO, '').trim();
  }

  // ------------------------------------------------------------------------
  // Períodos disponibles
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

  /** Estado completo a partir de un pedido parcial ({anio, fuente?, t?}). */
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

  // ------------------------------------------------------------------------
  // Cifras de un período
  // ------------------------------------------------------------------------
  function valorApnf(D, p, celda) {
    return p.v[D.celdas.indexOf(celda)];
  }

  function romanos(p) {
    var r = {};
    p.filas.forEach(function (f) {
      var m = f[1].match(ROMANO);
      if (m) r[m[1]] = f[2];
    });
    return r;
  }

  function cifras(D, fuente, p) {
    if (fuente === 'apnf') {
      return {
        ingresos: valorApnf(D, p, 'F50'), gastos: valorApnf(D, p, 'F51'), resultado: valorApnf(D, p, 'F53'),
        primario: valorApnf(D, p, 'F55'), economico: valorApnf(D, p, 'F37'),
      };
    }
    var r = romanos(p);
    return { ingresos: r.VI, gastos: r.VII, resultado: r.XIII, previo: r.IX, primario: r.XII, economico: r.III };
  }

  // ------------------------------------------------------------------------
  // Árboles de rubros
  // ------------------------------------------------------------------------
  function fila(nombre, valor, total, opciones) {
    opciones = opciones || {};
    var share = total ? Math.max(0, Math.min(1, valor / total)) : 0;
    var extra = '';
    if (opciones.eq) extra += '<span class="cc-nodo__eq">' + esc(opciones.eq) + '</span>';
    if (opciones.rotulo) extra += '<span class="cc-nodo__rotulo">Planilla: «' + esc(opciones.rotulo) + '» · celda ' + esc(opciones.celda) + '</span>';
    if (opciones.nota) extra += '<span class="cc-nodo__nota">' + esc(opciones.nota) + '</span>';
    return '<span class="cc-nodo__nombre">' + (opciones.romano ? '<span class="cc-nodo__romano">' + esc(opciones.romano) + '</span> ' : '') + esc(nombre) + extra + '</span>' +
      '<span class="cc-nodo__cifra"><span class="cc-nodo__valor">' + num(valor) + '</span>' +
      (opciones.sinBarra ? '' : '<span class="cc-nodo__pct">' + num(share * 100, 1) + ' %</span>') + '</span>' +
      (opciones.sinBarra ? '' : '<span class="cc-nodo__barra" aria-hidden="true"><span style="--w:' + (share * 100).toFixed(2) + '%"></span></span>');
  }

  function nodoHtml(n, total, nivel, abrirHasta) {
    var tieneHijos = n.hijos && n.hijos.length;
    var cls = 'cc-nodo cc-nodo--n' + Math.min(nivel, 4) + (n.subtotal ? ' cc-nodo--subtotal' : '') + (n.dif ? ' cc-nodo--dif' : '');
    var contenido = fila(n.nombre, n.valor, total, { eq: n.eq, rotulo: n.rotulo, celda: n.celda, nota: n.dif, romano: n.romano, sinBarra: n.subtotal });
    if (!tieneHijos) return '<li class="' + cls + '"><div class="cc-nodo__fila">' + contenido + '</div></li>';
    var hijos = n.hijos.map(function (h) { return nodoHtml(h, total, nivel + 1, abrirHasta); }).join('');
    return '<li class="' + cls + '"><details' + (nivel < abrirHasta ? ' open' : '') + '><summary class="cc-nodo__fila">' + contenido +
      '</summary><ul class="cc-arbol">' + hijos + '</ul></details></li>';
  }

  function arbolApnf(D, p) {
    var porPadre = {};
    D.esquema.forEach(function (x) { (porPadre[x.p || 'raiz'] = porPadre[x.p || 'raiz'] || []).push(x); });
    function armar(x) {
      return {
        nombre: x.l, valor: valorApnf(D, p, x.c), eq: x.eq ? 'En la planilla: ' + x.eq : null,
        rotulo: D.rotulos[x.c], celda: x.c, romano: x.r,
        hijos: (porPadre[x.c] || []).map(armar),
      };
    }
    return (porPadre.raiz || []).map(armar);
  }

  function arbolAif(p) {
    var raiz = [];
    var pila = [];
    var seccion = null;
    var difs = {};
    (p.dif || []).forEach(function (d) { difs[d.e + '|' + d.p] = d.n; });
    p.filas.forEach(function (f) {
      var m = f[1].match(ROMANO);
      if (m) seccion = m[1];
      var n = {
        nivel: f[0], nombre: limpiar(f[1]), valor: f[2], pagina: f[3], seccion: seccion, romano: m ? m[1] : null,
        subtotal: /sub\s*-\s*total/i.test(f[1]), dif: difs[f[1] + '|' + f[3]] || null, hijos: [],
      };
      if (n.subtotal) n.nombre = 'Subtotal (suma de las filas anteriores; no se vuelve a sumar)';
      while (pila.length && pila[pila.length - 1].nivel >= n.nivel) pila.pop();
      if (pila.length && !m) pila[pila.length - 1].hijos.push(n);
      else raiz.push(n);
      pila.push(n);
    });
    var por = {};
    raiz.forEach(function (n) { if (n.romano) por[n.romano] = n; });
    return por;
  }

  function grupo(titulo, clase, total, nodos, abrirHasta) {
    return '<section class="cc-rubros__grupo cc-rubros__grupo--' + clase + '">' +
      '<h4 class="cc-rubros__titulo"><span>' + esc(titulo) + '</span><span class="cc-rubros__total">$' + num(total) + '</span></h4>' +
      '<ul class="cc-arbol cc-arbol--raiz">' + nodos.map(function (n) { return nodoHtml(n, total, 1, abrirHasta); }).join('') + '</ul></section>';
  }

  // ------------------------------------------------------------------------
  // Ficha
  // ------------------------------------------------------------------------
  function renderFicha(D, pedido) {
    var e = normalizar(D, pedido);
    if (!e) return '<p>No hay datos para ese ejercicio.</p>';
    var fuentes = fuentesDe(D, e.anio);
    var ps = periodos(D, e.anio, e.fuente);
    var p = ps.filter(function (x) { return x.t === e.t; })[0];
    var c = cifras(D, e.fuente, p);
    var s = signo(c.resultado);
    var enCurso = e.anio === D.enCurso;
    var nombreFuente = e.fuente === 'apnf' ? 'Secretaría de Hacienda de la Nación · ejecución APNF' : 'Contaduría General de la Provincia · cuadro Ahorro–Inversión–Financiamiento';
    var titulo = e.t === 4
      ? e.anio + ' cerró con ' + s.min + ' de $' + num(Math.abs(c.resultado)) + ' millones'
      : 'Enero–' + MES[e.t - 1] + ' de ' + e.anio + ': ' + s.min + ' de $' + num(Math.abs(c.resultado)) + ' millones';

    var h = '';
    h += '<header class="cc-ficha__head">';
    h += '<p class="cc-ficha__kicker">Ejercicio ' + e.anio + (enCurso ? ' · en curso, dato parcial' : '') + '</p>';
    h += '<h3 class="cc-ficha__titulo cc-tono--' + s.clase + '" id="cc-ficha-titulo" tabindex="-1">' + esc(titulo) + '</h3>';
    h += '<p class="cc-ficha__sub">Resultado financiero ' + esc(p.corte) + ' · ' + pct(c.resultado / c.ingresos) + ' de los ingresos del período · ' + esc(nombreFuente) + '</p>';
    h += '</header>';

    // Fuente
    if (fuentes.length > 1) {
      h += '<div class="cc-seg cc-seg--fuente" role="group" aria-label="Fuente de los datos">';
      fuentes.forEach(function (f) {
        h += '<button type="button" class="cc-seg__btn" data-cc-fuente="' + f + '" aria-pressed="' + (f === e.fuente) + '">' +
          (f === 'apnf' ? 'Nación · APNF' : 'Contaduría · AIF') + '</button>';
      });
      h += '</div>';
    }

    // Cortes acumulados
    h += '<div class="cc-cortes" role="group" aria-label="Corte acumulado del ejercicio ' + e.anio + '">';
    for (var t = 1; t <= 4; t++) {
      var pt = ps.filter(function (x) { return x.t === t; })[0];
      if (pt) {
        var ct = cifras(D, e.fuente, pt);
        var st = signo(ct.resultado);
        h += '<button type="button" class="cc-corte cc-tono--' + st.clase + '" data-cc-corte="' + t + '" aria-pressed="' + (t === e.t) + '" aria-label="' + CORTO[t - 1] + ' ' + e.anio + ': ' + st.min + ' de ' + num(Math.abs(ct.resultado)) + ' millones">' +
          '<span class="cc-corte__nombre">' + CORTO[t - 1] + '</span><span class="cc-corte__valor">' + conSigno(ct.resultado) + '</span></button>';
      } else {
        h += '<span class="cc-corte cc-corte--vacio" aria-label="' + CORTO[t - 1] + ' ' + e.anio + ': sin publicar en esta fuente"><span class="cc-corte__nombre">' + CORTO[t - 1] + '</span><span class="cc-corte__valor">sin publicar</span></span>';
      }
    }
    h += '</div>';
    h += '<p class="cc-ficha__ayuda">Cada corte acumula desde enero. Elegí uno para ver sus rubros y su documento.</p>';

    // Cifras principales
    h += '<dl class="cc-ficha__kpis">';
    h += '<div class="cc-kpi cc-kpi--ing"><dt>Ingresos totales</dt><dd>$' + num(c.ingresos) + '</dd></div>';
    h += '<div class="cc-kpi cc-kpi--gas"><dt>Gastos totales</dt><dd>$' + num(c.gastos) + '</dd></div>';
    h += '<div class="cc-kpi cc-kpi--res cc-tono--' + s.clase + '"><dt>Resultado financiero</dt><dd>' + pesos(c.resultado) + '</dd></div>';
    if (c.primario !== undefined) h += '<div class="cc-kpi"><dt>Resultado primario <span>(sin intereses)</span></dt><dd>' + pesos(c.primario) + '</dd></div>';
    h += '</dl>';

    // Rubros
    h += '<div class="cc-rubros' + (e.fuente === 'apnf' ? ' cc-rubros--apnf' : '') + '">';
    if (e.fuente === 'apnf') {
      var arbol = arbolApnf(D, p);
      var ing = arbol.filter(function (n) { return n.celda === 'F50'; })[0];
      var gas = arbol.filter(function (n) { return n.celda === 'F51'; })[0];
      h += grupo('Ingresos totales (VI)', 'ing', ing.valor, ing.hijos, 2);
      h += grupo('Gastos totales (VII)', 'gas', gas.valor, gas.hijos, 2);
      h += '<section class="cc-rubros__resultados"><h4 class="cc-rubros__titulo"><span>Resultados</span></h4><dl>';
      D.resultados.forEach(function (r) {
        var v = valorApnf(D, p, r.c);
        h += '<div class="cc-tono--' + signo(v).clase + '"><dt>' + esc(r.r) + '. ' + esc(r.l) + ' <span>' + esc(r.ayuda) + '</span></dt><dd>' + conSigno(v) + '</dd></div>';
      });
      h += '</dl></section>';
    } else {
      var por = arbolAif(p);
      var ingN = [por.I, por.IV].filter(Boolean);
      var gasN = [por.II, por.V].filter(Boolean);
      h += grupo('Ingresos totales (VI)', 'ing', por.VI.valor, ingN, 2);
      h += grupo('Gastos totales (VII)', 'gas', por.VII.valor, gasN, 2);
      h += '<section class="cc-rubros__resultados"><h4 class="cc-rubros__titulo"><span>Resultados y movimientos figurativos</span></h4><dl>';
      ['III', 'XII', 'IX', 'X', 'XI', 'XIII'].forEach(function (k) {
        var n = por[k];
        if (!n) return;
        var figurativo = k === 'X' || k === 'XI';
        h += '<div class="' + (figurativo ? 'cc-figurativo' : 'cc-tono--' + signo(n.valor).clase) + (k === 'XIII' ? ' cc-destacado' : '') + '"><dt>' + k + '. ' + esc(n.nombre.charAt(0) + n.nombre.slice(1).toLowerCase()) + '</dt><dd>' + (figurativo ? num(n.valor) : conSigno(n.valor)) + '</dd></div>';
      });
      h += '</dl><p class="cc-rubros__nota">Las contribuciones (X) y los gastos figurativos (XI) son movimientos entre organismos del propio sector público provincial. El cuadro los incorpora para llegar al resultado publicado en la fila XIII.</p></section>';
      // Financiamiento: tal como lo publica el PDF
      var fin = ['XIV', 'XV'].map(function (k) { return por[k]; }).filter(Boolean);
      if (fin.length) {
        h += '<details class="cc-financiamiento"><summary>Financiamiento del período (debajo del resultado)</summary>';
        h += '<p>Las fuentes (XIV) y aplicaciones (XV) financieras muestran cómo se cubrió el resultado: préstamos, caja, deuda flotante. No forman parte de ingresos ni gastos. Se listan como las publica el PDF.</p><ul class="cc-fin-lista">';
        fin.forEach(function (n) {
          h += '<li class="cc-fin-lista__total"><span>' + esc(n.romano + '. ' + n.nombre.charAt(0) + n.nombre.slice(1).toLowerCase()) + '</span><span>' + num(n.valor) + '</span></li>';
          (function plano(lista, prof) {
            lista.forEach(function (x) {
              h += '<li class="cc-fin-lista__fila" style="--prof:' + prof + '"><span>' + esc(x.nombre) + '</span><span>' + num(x.valor) + '</span></li>';
              plano(x.hijos, prof + 1);
            });
          }(n.hijos, 1));
        });
        h += '</ul></details>';
      }
    }
    h += '</div>';

    // Notas y fuente
    if (e.fuente === 'apnf') {
      h += '<label class="cc-rotulos"><input type="checkbox" data-cc-rotulos> Mostrar el rótulo y la celda de la planilla en cada rubro</label>';
    }
    if (D.dosResultados && e.anio === D.dosResultados.anio && e.t === 4) {
      var d2 = D.dosResultados;
      h += '<aside class="cc-dos" aria-label="Dos resultados para ' + d2.anio + '">';
      h += '<h4>Dos cuadros oficiales, dos resultados ' + d2.anio + '</h4>';
      h += '<div class="cc-dos__grid">';
      h += '<div><p class="cc-dos__fuente">Nación · ejecución APNF</p><p class="cc-dos__valor cc-tono--' + (d2.apnf.charAt(0) === '+' ? 'pos' : 'neg') + '">' + esc(d2.apnf) + '</p><p>Resultado financiero (IX = VI − VII). Ingresos percibidos y gastos devengados, con la metodología de la planilla nacional (DNAP). Ingresos ' + esc(d2.apnfIng) + ' · gastos ' + esc(d2.apnfGas) + '.</p><a href="' + esc(d2.urlApnf) + '" rel="noopener" target="_blank">Planilla XLS · hoja «' + esc(d2.hoja) + '» · celda F53</a></div>';
      h += '<div><p class="cc-dos__fuente">Contaduría · cuadro AIF</p><p class="cc-dos__valor cc-tono--' + (d2.aifXIII.charAt(0) === '+' ? 'pos' : 'neg') + '">' + esc(d2.aifXIII) + '</p><p>Resultado financiero publicado en la fila XIII (IX + X − XI); antes de los movimientos figurativos, la fila IX da ' + esc(d2.aifIX) + '. Ingresos ' + esc(d2.aifIng) + ' · gastos ' + esc(d2.aifGas) + '.</p><a href="' + esc(d2.urlAif) + '" rel="noopener" target="_blank">Descargar PDF · pág. ' + d2.paginaAif + ' · columna total</a></div>';
      h += '</div>';
      if (d2.nota) h += '<p class="cc-dos__nota">Nación advierte en la planilla: «' + esc(d2.nota) + '» Esta página no concilia las dos cifras: muestra cada una con su fuente y su definición.</p>';
      h += '</aside>';
    }
    if (e.fuente === 'apnf') {
      h += '<p class="cc-ficha__fuente">Fuente: Secretaría de Hacienda de la Nación, ejecución presupuestaria provisoria de la Administración Pública No Financiera, columna Corrientes. ' + esc(p.corte) + ', en millones de pesos corrientes. ' +
        '<a href="' + esc(p.url) + '" rel="noopener" target="_blank">Planilla ' + esc(p.formato) + ' · hoja «' + esc(p.hoja) + '» · columna F</a></p>';
    } else {
      h += '<p class="cc-ficha__fuente">Fuente: Contaduría General de la Provincia, Cuenta Ahorro–Inversión–Financiamiento, consolidado de la Administración Pública No Financiera, columna total. ' + esc(p.corte) + ', en millones de pesos corrientes' +
        (p.publicado ? '. Fecha de publicación informada por el portal: ' + p.publicado.split('-').reverse().join('/') : '') + '. ' +
        '<a href="' + esc(p.url) + '" rel="noopener" target="_blank">Descargar PDF · resultado en la pág. ' + p.pag + ' · columna total</a></p>';
    }
    return h;
  }

  function resumenAnuncio(D, pedido) {
    var e = normalizar(D, pedido);
    if (!e) return '';
    var p = periodos(D, e.anio, e.fuente).filter(function (x) { return x.t === e.t; })[0];
    var c = cifras(D, e.fuente, p);
    return 'Ficha ' + p.corte + ', ' + (e.fuente === 'apnf' ? 'Nación' : 'Contaduría') + ': ' + signo(c.resultado).min + ' de ' + num(Math.abs(c.resultado)) + ' millones de pesos.';
  }

  return { renderFicha: renderFicha, normalizar: normalizar, resumenAnuncio: resumenAnuncio, num: num, conSigno: conSigno, pesos: pesos, pct: pct, signo: signo };
}));
