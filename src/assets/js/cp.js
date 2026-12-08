/**
 * Cuentas públicas de Corrientes — interacción de la página.
 * Todo el contenido llega armado en el HTML; esto solo cambia vistas.
 */
(function () {
  'use strict';
  var R = window.CPRender;
  var nodoDatos = document.getElementById('cp-datos');
  if (!R || !nodoDatos) return;
  var D = JSON.parse(nodoDatos.textContent);
  var movimiento = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function todos(sel, raiz) { return Array.prototype.slice.call((raiz || document).querySelectorAll(sel)); }
  function presionar(botones, activo) {
    botones.forEach(function (b) { b.setAttribute('aria-pressed', String(b === activo)); });
  }

  // ---- Segmentados simples (atributo data-modo en el contenedor) ----------
  function segmentado(contSel, btnAttr, attrDestino) {
    var cont = document.querySelector(contSel);
    if (!cont) return;
    var botones = todos('[' + btnAttr + ']', cont);
    botones.forEach(function (b) {
      b.addEventListener('click', function () {
        cont.setAttribute(attrDestino, b.getAttribute(btnAttr));
        presionar(botones, b);
      });
    });
  }
  segmentado('[data-cp-cambios]', 'data-cp-cambios-modo', 'data-modo');
  segmentado('[data-cp-deuda]', 'data-cp-deuda-modo', 'data-modo');
  segmentado('[data-cp-explorador]', 'data-cp-escala', 'data-escala');

  // ---- Año por año -----------------------------------------------------------
  var ficha = document.querySelector('[data-cp-ficha]');
  var cuerpo = document.querySelector('[data-cp-ficha-cuerpo]');
  var anuncio = document.querySelector('[data-cp-anuncio]');
  var botonesAnio = todos('[data-cp-anio]');
  var selInicial = document.querySelector('.cp-anio[aria-pressed="true"]');
  var estado = { anio: selInicial ? Number(selInicial.getAttribute('data-cp-anio')) : D.anios[D.anios.length - 1] };

  function pintarFicha(foco) {
    var e = R.normalizar(D, estado);
    if (!e) return;
    estado = e;
    cuerpo.innerHTML = R.renderFicha(D, estado);
    botonesAnio.forEach(function (b) { b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-cp-anio')) === estado.anio)); });
    var chipSel = ficha.querySelector('.cp-ficha__chip[aria-pressed="true"]');
    if (chipSel && chipSel.scrollIntoView) {
      var cont = chipSel.parentNode;
      cont.scrollLeft = chipSel.offsetLeft - cont.clientWidth / 2 + chipSel.clientWidth / 2;
    }
    if (anuncio) anuncio.textContent = R.resumenAnuncio(D, estado);
    if (movimiento) {
      ficha.classList.remove('is-cambio');
      void ficha.offsetWidth;
      ficha.classList.add('is-cambio');
    }
    if (foco) {
      var t = document.getElementById('cp-ficha-titulo');
      if (t) t.focus({ preventScroll: true });
    }
  }

  (function centrarChip() {
    var c = ficha && ficha.querySelector('.cp-ficha__chip[aria-pressed="true"]');
    if (c) c.parentNode.scrollLeft = c.offsetLeft - c.parentNode.clientWidth / 2 + c.clientWidth / 2;
  }());

  botonesAnio.forEach(function (b) {
    b.addEventListener('click', function () {
      estado = { anio: Number(b.getAttribute('data-cp-anio')) };
      pintarFicha(false);
      if (history.replaceState) history.replaceState(null, '', '#anio-' + estado.anio);
      // En pantallas chicas la ficha queda abajo del gráfico: la acercamos para que el cambio se vea.
      if (b.classList.contains('cp-anio') && window.innerWidth < 1024) {
        var r = ficha.getBoundingClientRect();
        if (r.top > window.innerHeight * 0.55 || r.top < 0) ficha.scrollIntoView({ behavior: movimiento ? 'smooth' : 'auto', block: 'start' });
      }
    });
  });

  if (cuerpo) {
    cuerpo.addEventListener('click', function (ev) {
      var corte = ev.target.closest('[data-cp-corte]');
      var fuente = ev.target.closest('[data-cp-fuente]');
      if (corte) { estado.t = Number(corte.getAttribute('data-cp-corte')); pintarFicha(false); }
      else if (fuente) { estado = { anio: estado.anio, fuente: fuente.getAttribute('data-cp-fuente') }; pintarFicha(false); }
    });
    var m = /^#anio-(\d{4})$/.exec(location.hash);
    if (m && D.anios.indexOf(Number(m[1])) >= 0) { estado = { anio: Number(m[1]) }; pintarFicha(false); }
  }

  var suave = movimiento ? 'smooth' : 'auto';

  // ---- Gasto por finalidad y función -------------------------------------
  var fun = document.querySelector('[data-cp-funciones]');
  if (fun && D.funciones) {
    var F = D.funciones;
    var ef = { anio: F.anios[F.anios.length - 1], modo: 'pct', grupo: 'educacion' };
    var fCuerpo = fun.querySelector('[data-cp-fun-cuerpo]');
    var fSelect = fun.querySelector('[data-cp-fun-anio]');
    var pintarFun = function () {
      fCuerpo.innerHTML = R.renderFunciones(F, ef).html;
      fSelect.value = String(ef.anio);
    };
    var irAlDetalle = function () {
      var d = document.getElementById('cp-fun-detalle');
      if (!d) return;
      var r = d.getBoundingClientRect();
      if (r.top < 80 || r.top > window.innerHeight * 0.5) d.scrollIntoView({ behavior: suave, block: 'start' });
      d.focus({ preventScroll: true });
    };
    var elegirGrupo = function (id) { ef.grupo = id; pintarFun(); irAlDetalle(); };
    fSelect.addEventListener('change', function () { ef.anio = Number(fSelect.value); pintarFun(); });
    fCuerpo.addEventListener('click', function (ev) {
      var g = ev.target.closest('[data-cp-grupo]');
      var m = ev.target.closest('[data-cp-fun-modo]');
      var a = ev.target.closest('[data-cp-anio-fun]');
      if (g) elegirGrupo(g.getAttribute('data-cp-grupo'));
      else if (m) { ef.modo = m.getAttribute('data-cp-fun-modo'); pintarFun(); }
      else if (a) { ef.anio = Number(a.getAttribute('data-cp-anio-fun')); pintarFun(); }
    });
    fCuerpo.addEventListener('keydown', function (ev) {
      var g = ev.target.closest('path[data-cp-grupo]');
      if (g && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); elegirGrupo(g.getAttribute('data-cp-grupo')); }
    });
  }

  // ---- Evolución (líneas) ------------------------------------------------------
  var hist = document.querySelector('[data-cp-historia]');
  if (hist && D.historia) {
    var eh = { serie: 'total', anio: null };
    var hCuerpo = hist.querySelector('[data-cp-hist-cuerpo]');
    var hLeyenda = hist.querySelector('[data-cp-hist-leyenda]');
    var hBotones = todos('[data-cp-hist-serie]', hist);
    var alFinal = function () {
      var sc = hCuerpo.querySelector('[data-cp-linea-scroll]');
      if (sc) sc.scrollLeft = sc.scrollWidth;
    };
    var pintarHist = function (mantener) {
      var sc = hCuerpo.querySelector('[data-cp-linea-scroll]');
      var x = sc ? sc.scrollLeft : 0;
      hCuerpo.innerHTML = R.renderHistoria(D.historia, eh);
      if (hLeyenda) hLeyenda.hidden = eh.serie !== 'total';
      var nuevo = hCuerpo.querySelector('[data-cp-linea-scroll]');
      if (nuevo) { if (mantener) nuevo.scrollLeft = x; else nuevo.scrollLeft = nuevo.scrollWidth; }
    };
    hBotones.forEach(function (b) {
      b.addEventListener('click', function () { eh.serie = b.getAttribute('data-cp-hist-serie'); presionar(hBotones, b); pintarHist(true); });
    });
    hCuerpo.addEventListener('click', function (ev) {
      var g = ev.target.closest('[data-cp-anio-hist]');
      if (g) { eh.anio = Number(g.getAttribute('data-cp-anio-hist')); pintarHist(true); }
    });
    alFinal();
  }

  // ---- Composición del gasto ----------------------------------------------------
  var compo = document.querySelector('[data-cp-composicion]');
  if (compo && D.historia) {
    var ec = { modo: 'pct', anio: D.historia.anios[D.historia.anios.length - 1] };
    var cCuerpo = compo.querySelector('[data-cp-comp-cuerpo]');
    var cModos = todos('[data-cp-comp-modo]', compo);
    var pintarComp = function () { cCuerpo.innerHTML = R.renderComposicion(D.historia, ec); };
    cModos.forEach(function (b) {
      b.addEventListener('click', function () { ec.modo = b.getAttribute('data-cp-comp-modo'); presionar(cModos, b); pintarComp(); });
    });
    cCuerpo.addEventListener('click', function (ev) {
      var c = ev.target.closest('[data-cp-comp-anio]');
      if (c) { ec.anio = Number(c.getAttribute('data-cp-comp-anio')); pintarComp(); }
    });
  }
}());
