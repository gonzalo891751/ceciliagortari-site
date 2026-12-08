/**
 * Presupuesto AAAA — interacción: vistas de los rankings, tortas,
 * abrir Hacienda y desplegar funciones. Todo llega armado en el HTML.
 */
(function () {
  'use strict';
  var R = window.CPRender;
  var nodo = document.getElementById('pr-datos');
  if (!R || !nodo) return;
  var C = JSON.parse(nodo.textContent);
  function todos(sel, raiz) { return Array.prototype.slice.call((raiz || document).querySelectorAll(sel)); }
  function presionar(bs, activo) { bs.forEach(function (b) { b.setAttribute('aria-pressed', String(b === activo)); }); }

  var est = {
    esc: C.escenarios[0].id,
    min: { vista: 'peso', abrirHac: false, todas: false },
    fun: { vista: 'peso', abiertas: {} },
  };

  var rk = document.querySelector('[data-pr-ranking]');
  var fn = document.querySelector('[data-pr-funciones]');
  var AYUDA = {
    peso: 'Participación en el total de cada año. En verde, las que ganan peso; en rojo, las que pierden.',
    real: 'Variación frente a ' + C.base + ', descontada la inflación de la pauta oficial (' + String(C.escenarios[0].promedio).replace('.', ',') + ' % promedio anual). Ordenado de mayor a menor.',
    pesos: 'Monto asignado, en pesos corrientes de cada año.',
  };
  function leyenda(cont, vista) {
    var l = cont.querySelector('[data-pr-ayuda]');
    if (l) l.textContent = AYUDA[vista];
  }
  function pintarMin() {
    rk.querySelector('[data-pr-ranking-cuerpo]').innerHTML = R.renderRanking(C, { vista: est.min.vista, esc: est.esc, abrirHac: est.min.abrirHac, todas: est.min.todas });
    leyenda(rk, est.min.vista);
  }
  function pintarFun() {
    fn.querySelector('[data-pr-funciones-cuerpo]').innerHTML = R.renderFuncionesPr(C, { vista: est.fun.vista, esc: est.esc, abiertas: est.fun.abiertas });
    leyenda(fn, est.fun.vista);
  }
  // Ministerios
  if (rk) {
    var vMin = todos('[data-pr-vista]', rk);
    vMin.forEach(function (b) {
      b.addEventListener('click', function () { est.min.vista = b.getAttribute('data-pr-vista'); presionar(vMin, b); pintarMin(); });
    });
    var bh = rk.querySelector('[data-pr-hacienda]');
    if (bh) bh.addEventListener('click', function () {
      est.min.abrirHac = !est.min.abrirHac;
      bh.setAttribute('aria-pressed', String(est.min.abrirHac));
      bh.textContent = est.min.abrirHac ? 'Cerrar Hacienda' : 'Abrir Hacienda';
      pintarMin();
    });
    rk.addEventListener('click', function (ev) {
      var t = ev.target.closest('[data-pr-todas]');
      if (!t) return;
      est.min.todas = !est.min.todas;
      pintarMin();
      var n = rk.querySelector('[data-pr-todas]');
      if (n) n.focus();
    });
  }

  // Tortas (por ministerio y por finalidad y función)
  todos('[data-pr-tortas]').forEach(function (caja) {
    var datos = caja.getAttribute('data-pr-tortas') === 'fun'
      ? { torta: C.tortaFun, base: C.base, anio: C.anio, etiqueta: 'Gasto por finalidad y función' }
      : C;
    var elegir = function (id) {
      caja.innerHTML = R.renderTortasPr(datos, { sel: id });
      var b = caja.querySelector('.cp-torta__item[data-pr-tajada="' + id + '"]');
      if (b) b.focus({ preventScroll: true });
    };
    caja.addEventListener('click', function (ev) {
      var t = ev.target.closest('[data-pr-tajada]');
      if (t) elegir(t.getAttribute('data-pr-tajada'));
    });
    caja.addEventListener('keydown', function (ev) {
      var t = ev.target.closest('path[data-pr-tajada]');
      if (t && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); elegir(t.getAttribute('data-pr-tajada')); }
    });
  });

  // Funciones
  if (fn) {
    var vFun = todos('[data-pr-vista]', fn);
    vFun.forEach(function (b) {
      b.addEventListener('click', function () { est.fun.vista = b.getAttribute('data-pr-vista'); presionar(vFun, b); pintarFun(); });
    });
    fn.addEventListener('click', function (ev) {
      var a = ev.target.closest('[data-pr-abrir]');
      if (!a) return;
      var id = a.getAttribute('data-pr-abrir');
      est.fun.abiertas[id] = !est.fun.abiertas[id];
      pintarFun();
      var nuevo = fn.querySelector('[data-pr-abrir="' + id + '"]');
      if (nuevo) nuevo.focus();
    });
  }
}());
