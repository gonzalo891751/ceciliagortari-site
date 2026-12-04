/**
 * Cuentas de Corrientes — interacción de /cuentas-de-corrientes/
 * Elegir un año (gráfico, tabla o enlace #ejercicio-AAAA), cambiar de corte y de
 * fuente, alternar escala y tabla. Sin JavaScript la página se lee completa.
 */
(function () {
  'use strict';

  var datosEl = document.getElementById('cc-datos');
  var R = window.CCRender;
  if (!datosEl || !R) return;

  var D;
  try { D = JSON.parse(datosEl.textContent); } catch (e) { return; }

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var serie = document.querySelector('[data-cc-serie]');
  var grafico = serie && serie.querySelector('.cc-grafico');
  var tabla = serie && serie.querySelector('[data-cc-tabla]');
  var ficha = document.querySelector('[data-cc-ficha]');
  var anuncio = document.querySelector('[data-cc-anuncio]');
  var barras = grafico ? Array.prototype.slice.call(grafico.querySelectorAll('.cc-barra')) : [];

  var anios = D.anios || [];
  var estado = R.normalizar(D, { anio: anios[anios.length - 1] });

  // ----------------------------------------------------------------------
  // Vista inicial: tabla oculta detrás de su botón (sin JS se ven las dos)
  // ----------------------------------------------------------------------
  if (tabla) tabla.classList.add('is-oculta');

  // ----------------------------------------------------------------------
  // Ficha
  // ----------------------------------------------------------------------
  function hashDe(e) {
    var base = '#ejercicio-' + e.anio;
    var porDefecto = R.normalizar(D, { anio: e.anio });
    if (e.fuente !== porDefecto.fuente) base += '-' + e.fuente;
    if (e.t !== R.normalizar(D, { anio: e.anio, fuente: e.fuente }).t) base += '-t' + e.t;
    return base;
  }

  function pintar(pedido, opciones) {
    opciones = opciones || {};
    var e = R.normalizar(D, pedido);
    if (!e || !ficha) return;
    var rotulos = ficha.querySelector('[data-cc-rotulos]');
    var conRotulos = rotulos && rotulos.checked;
    estado = e;
    ficha.innerHTML = R.renderFicha(D, e);
    if (conRotulos) {
      var cb = ficha.querySelector('[data-cc-rotulos]');
      if (cb) { cb.checked = true; ficha.querySelector('.cc-rubros').classList.add('is-rotulos'); }
    }
    if (!reduce) {
      ficha.classList.remove('is-cambio');
      void ficha.offsetWidth;
      ficha.classList.add('is-cambio');
    }
    barras.forEach(function (b) {
      b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-cc-anio')) === e.anio));
    });
    if (anuncio) anuncio.textContent = R.resumenAnuncio(D, e);
    if (opciones.historial !== false && window.history && history.replaceState) {
      history.replaceState(null, '', hashDe(e));
    }
    if (opciones.foco) {
      var t = document.getElementById(opciones.foco === 'titulo' ? 'cc-ficha-titulo' : '');
      if (t) t.focus({ preventScroll: true });
    }
    if (opciones.mostrar) mostrarFicha();
  }

  function mostrarFicha() {
    var r = ficha.getBoundingClientRect();
    var alto = window.innerHeight || document.documentElement.clientHeight;
    if (r.top > alto * 0.7 || r.top < 0) {
      ficha.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }
  }

  // Gráfico: toque o Enter selecciona; flechas recorren los años
  barras.forEach(function (b, i) {
    b.addEventListener('click', function () {
      var movil = window.matchMedia('(max-width: 1023px)').matches;
      pintar({ anio: Number(b.getAttribute('data-cc-anio')) }, { mostrar: movil });
    });
    b.addEventListener('keydown', function (ev) {
      var k = ev.key;
      var destino = null;
      if (k === 'ArrowRight' || k === 'ArrowDown') destino = barras[Math.min(barras.length - 1, i + 1)];
      if (k === 'ArrowLeft' || k === 'ArrowUp') destino = barras[Math.max(0, i - 1)];
      if (k === 'Home') destino = barras[0];
      if (k === 'End') destino = barras[barras.length - 1];
      if (destino) {
        ev.preventDefault();
        destino.focus();
        pintar({ anio: Number(destino.getAttribute('data-cc-anio')) });
      }
    });
  });

  // Enlaces a un año (tabla, tarjeta del año en curso)
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('[data-cc-anio-link]');
    if (!a) return;
    ev.preventDefault();
    pintar({ anio: Number(a.getAttribute('data-cc-anio-link')) }, { mostrar: true, foco: 'titulo' });
  });

  // Dentro de la ficha: corte, fuente y rótulos
  if (ficha) {
    ficha.addEventListener('click', function (ev) {
      var corte = ev.target.closest('[data-cc-corte]');
      if (corte) {
        pintar({ anio: estado.anio, fuente: estado.fuente, t: Number(corte.getAttribute('data-cc-corte')) });
        var mismo = ficha.querySelector('[data-cc-corte="' + corte.getAttribute('data-cc-corte') + '"]');
        if (mismo) mismo.focus();
        return;
      }
      var fuente = ev.target.closest('[data-cc-fuente]');
      if (fuente) {
        pintar({ anio: estado.anio, fuente: fuente.getAttribute('data-cc-fuente'), t: estado.t });
        var igual = ficha.querySelector('[data-cc-fuente="' + fuente.getAttribute('data-cc-fuente') + '"]');
        if (igual) igual.focus();
      }
    });
    ficha.addEventListener('change', function (ev) {
      if (ev.target.matches('[data-cc-rotulos]')) {
        var r = ficha.querySelector('.cc-rubros');
        if (r) r.classList.toggle('is-rotulos', ev.target.checked);
      }
    });
  }

  // ----------------------------------------------------------------------
  // Escala y vista
  // ----------------------------------------------------------------------
  function grupoBotones(selector, atributo, alCambiar) {
    var botones = Array.prototype.slice.call(document.querySelectorAll(selector));
    botones.forEach(function (b) {
      b.addEventListener('click', function () {
        botones.forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
        alCambiar(b.getAttribute(atributo));
      });
    });
  }

  grupoBotones('[data-cc-escala]', 'data-cc-escala', function (v) {
    serie.setAttribute('data-escala', v);
    Array.prototype.forEach.call(document.querySelectorAll('[data-cc-nota-escala]'), function (n) {
      n.hidden = n.getAttribute('data-cc-nota-escala') !== v;
    });
  });

  grupoBotones('[data-cc-vista]', 'data-cc-vista', function (v) {
    serie.setAttribute('data-vista', v);
    if (tabla) tabla.classList.toggle('is-oculta', v !== 'tabla');
  });

  // ----------------------------------------------------------------------
  // Barras que crecen desde cero al entrar en pantalla
  // ----------------------------------------------------------------------
  if (grafico && !reduce && 'IntersectionObserver' in window) {
    var visto = false;
    var io = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) {
        if (en.isIntersecting && !visto) {
          visto = true;
          grafico.classList.add('is-anim');
          io.disconnect();
        }
      });
    }, { rootMargin: '0px 0px 160px 0px' });
    // Solo se anima si el gráfico todavía no está a la vista al cargar
    var r = grafico.getBoundingClientRect();
    if (r.top > (window.innerHeight || 800)) io.observe(grafico);
  }

  // ----------------------------------------------------------------------
  // Enlaces directos: #ejercicio-2019, #ejercicio-2026-apnf-t2, #fuentes-2021, #doc-...
  // ----------------------------------------------------------------------
  function aplicarHash(desplazar) {
    var h = decodeURIComponent(location.hash || '');
    var m = h.match(/^#ejercicio-(\d{4})(?:-(apnf|aif))?(?:-t([1-4]))?$/);
    if (m) {
      var anio = Number(m[1]);
      if (anios.indexOf(anio) >= 0 || anio === D.enCurso) {
        pintar({ anio: anio, fuente: m[2], t: m[3] ? Number(m[3]) : undefined }, { historial: false });
        if (desplazar) ficha.scrollIntoView({ block: 'start' });
      }
      return;
    }
    if (h.length > 1) {
      var destino = document.getElementById(h.slice(1));
      if (destino) {
        var d = destino.closest('details');
        while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); }
        if (destino.tagName === 'DETAILS') destino.open = true;
        if (desplazar) destino.scrollIntoView({ block: 'start' });
      }
    }
  }

  aplicarHash(true);
  window.addEventListener('hashchange', function () { aplicarHash(true); });
}());
