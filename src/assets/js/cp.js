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

  // ---- Evolución (líneas): botones, pellizcar, estirar y deslizar ----------
  var hist = document.querySelector('[data-cp-historia]');
  if (hist && D.historia) {
    var Hd = D.historia;
    var aniosH = Hd.anios.filter(function (a) { return Hd.factor[a]; });
    var marco = hist.querySelector('[data-cp-linea-marco]');
    var lect = hist.querySelector('[data-cp-hist-lectura]');
    var rangoEl = hist.querySelector('[data-cp-hist-rango]');
    var hLeyenda = hist.querySelector('[data-cp-hist-leyenda]');
    var hBotones = todos('[data-cp-hist-serie]', hist);
    var acciones = {};
    todos('[data-cp-hist-acc]', hist).forEach(function (b) { acciones[b.getAttribute('data-cp-hist-acc')] = b; });
    var N_INICIAL = 11;
    var eh = { serie: 'total', anio: null, n: N_INICIAL, fin: null, alto: window.innerWidth < 720 ? 330 : 380 };
    var ultimo = null;
    var pintarHist = function () {
      eh.ancho = marco.clientWidth;
      var r = R.renderHistoria(Hd, eh);
      marco.innerHTML = r.grafico;
      lect.innerHTML = r.lectura;
      rangoEl.textContent = r.rango + (r.completo ? ' · serie completa' : ' · ' + r.n + ' de ' + r.total + ' años');
      eh.n = r.n; eh.fin = r.fin; ultimo = r;
      acciones.atras.disabled = !r.puedeAtras;
      acciones.adelante.disabled = !r.puedeAdelante;
      acciones.alejar.disabled = r.completo;
      acciones.acercar.disabled = r.n <= 4;
      acciones.todo.textContent = r.completo ? 'Últimos ' + N_INICIAL + ' años' : 'Toda la serie';
      if (hLeyenda) hLeyenda.hidden = eh.serie !== 'total';
    };
    var pendiente = false;
    var programar = function () {
      if (pendiente) return;
      pendiente = true;
      requestAnimationFrame(function () { pendiente = false; pintarHist(); });
    };
    var mover = function (pasos) {
      var i = aniosH.indexOf(eh.fin) + pasos;
      eh.fin = aniosH[Math.max(eh.n - 1, Math.min(aniosH.length - 1, i))];
    };
    hBotones.forEach(function (b) {
      b.addEventListener('click', function () { eh.serie = b.getAttribute('data-cp-hist-serie'); presionar(hBotones, b); pintarHist(); });
    });
    acciones.atras.addEventListener('click', function () { mover(-Math.max(1, Math.round(eh.n / 2))); pintarHist(); });
    acciones.adelante.addEventListener('click', function () { mover(Math.max(1, Math.round(eh.n / 2))); pintarHist(); });
    acciones.alejar.addEventListener('click', function () { eh.n = Math.min(aniosH.length, eh.n + 3); pintarHist(); });
    acciones.acercar.addEventListener('click', function () { eh.n = Math.max(4, eh.n - 3); pintarHist(); });
    acciones.todo.addEventListener('click', function () {
      if (ultimo && ultimo.completo) { eh.n = N_INICIAL; eh.fin = aniosH[aniosH.length - 1]; } else { eh.n = aniosH.length; }
      pintarHist();
    });

    // Gestos con uno o dos dedos (o el mouse)
    var punteros = {};
    var gesto = null;
    var lista = function () { return Object.keys(punteros).map(function (k) { return punteros[k]; }); };
    marco.addEventListener('pointerdown', function (e) {
      punteros[e.pointerId] = { x: e.clientX, y: e.clientY };
      try { marco.setPointerCapture(e.pointerId); } catch (err) { /* sin captura */ }
      var ps = lista();
      if (ps.length === 2) {
        gesto = { tipo: 'pinza', dx0: Math.abs(ps[0].x - ps[1].x), dy0: Math.abs(ps[0].y - ps[1].y), n0: eh.n, alto0: eh.alto };
      } else if (ps.length === 1) {
        gesto = { tipo: 'arrastre', x0: e.clientX, i0: aniosH.indexOf(eh.fin), movio: false };
      }
    });
    marco.addEventListener('pointermove', function (e) {
      if (!punteros[e.pointerId] || !gesto) return;
      punteros[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ps = lista();
      if (gesto.tipo === 'pinza' && ps.length === 2) {
        var dx = Math.abs(ps[0].x - ps[1].x), dy = Math.abs(ps[0].y - ps[1].y);
        if (gesto.dx0 > 30) eh.n = Math.max(4, Math.min(aniosH.length, Math.round(gesto.n0 * gesto.dx0 / Math.max(dx, 1))));
        if (gesto.dy0 > 30) eh.alto = Math.max(220, Math.min(720, Math.round(gesto.alto0 * dy / gesto.dy0)));
        programar();
      } else if (gesto.tipo === 'arrastre') {
        var d = e.clientX - gesto.x0;
        if (Math.abs(d) > 8) gesto.movio = true;
        if (!gesto.movio) return;
        var ancho = Math.max(1, (marco.clientWidth - 100) / Math.max(1, eh.n - 1));
        var i = Math.max(eh.n - 1, Math.min(aniosH.length - 1, gesto.i0 - Math.round(d / ancho)));
        if (aniosH[i] !== eh.fin) { eh.fin = aniosH[i]; programar(); }
      }
    });
    var soltar = function (e) {
      var g = gesto;
      delete punteros[e.pointerId];
      if (g && g.tipo === 'arrastre' && !g.movio && e.type === 'pointerup') {
        var el = document.elementFromPoint(e.clientX, e.clientY);
        var z = el && el.closest && el.closest('[data-cp-anio-hist]');
        if (z) { eh.anio = Number(z.getAttribute('data-cp-anio-hist')); pintarHist(); }
      }
      if (!lista().length || (g && g.tipo === 'pinza')) gesto = null;
    };
    marco.addEventListener('pointerup', soltar);
    marco.addEventListener('pointercancel', soltar);
    var esperaResize = null;
    window.addEventListener('resize', function () { clearTimeout(esperaResize); esperaResize = setTimeout(pintarHist, 150); });
    pintarHist();
  }

  // ---- Coparticipación federal -------------------------------------------------
  var copa = document.querySelector('[data-cp-copa]');
  if (copa && D.historia) {
    var eco = { modo: 'real', anio: null };
    var coCuerpo = copa.querySelector('[data-cp-copa-cuerpo]');
    var coModos = todos('[data-cp-copa-modo]', copa);
    var pintarCopa = function () { coCuerpo.innerHTML = R.renderCopa(D.historia, D.copaParcial, eco); };
    coModos.forEach(function (b) {
      b.addEventListener('click', function () { eco.modo = b.getAttribute('data-cp-copa-modo'); presionar(coModos, b); pintarCopa(); });
    });
    coCuerpo.addEventListener('click', function (ev) {
      var c = ev.target.closest('[data-cp-copa-anio]');
      if (c) { eco.anio = Number(c.getAttribute('data-cp-copa-anio')); pintarCopa(); }
    });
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
