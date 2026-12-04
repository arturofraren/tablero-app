/* App del dueño · Sushi & Go / Daruma
 * Aquí solo vive la "cáscara". El tablero (pantallas) y los datos se piden al servidor privado de Google
 * con un token que se obtiene al vincular el celular con un código de 6 dígitos. */
(function () {
  'use strict';
  var NEG = window.NEG, API = window.APP_API, KTOK = 'tablero_token', KHTML = 'tablero_html_' + NEG;
  var $ = function (id) { return document.getElementById(id); };
  var tok = function () { try { return localStorage.getItem(KTOK); } catch (e) { return null; } };

  function post(body) {
    return fetch(API, { method: 'POST', body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (r) {
        if (!r.ok) {
          if (r.error === 'SIN_ACCESO') { try { localStorage.removeItem(KTOK); localStorage.removeItem(KHTML); } catch (e) { /* nada */ } location.reload(); }
          throw new Error(r.error || 'Error');
        }
        return r.d;
      });
  }

  // ── Vincular
  function mostrarVincular() { $('pair').classList.remove('hidden'); $('cargando').classList.add('hidden'); }
  $('pairBtn').addEventListener('click', function () {
    var c = $('pairCode').value.replace(/\D/g, '');
    if (c.length !== 6) { $('pairErr').textContent = 'Escribe los 6 números.'; return; }
    $('pairBtn').disabled = true; $('pairErr').textContent = 'Vinculando…';
    post({ app: 1, accion: 'vincular', codigo: c, nombre: 'iPhone ' + new Date().toLocaleDateString('es-MX') })
      .then(function (d) { localStorage.setItem(KTOK, d.token); location.reload(); })
      .catch(function (e) { $('pairBtn').disabled = false; $('pairErr').textContent = e.message === 'Failed to fetch' ? 'Sin conexión. Intenta de nuevo.' : e.message; });
  });

  // ── El tablero corre dentro de la app: lo que normalmente pide a Google (google.script.run) se manda al servidor con el token
  var PUENTE = '(' + function (API, NEG, TOK) {
    function llamar(fn, args) {
      return fetch(API, { method: 'POST', body: JSON.stringify({ app: 1, accion: 'run', neg: NEG, token: TOK, fn: fn, args: args }) })
        .then(function (r) { return r.json(); })
        .then(function (r) { if (!r.ok) throw new Error(r.error || 'Error'); return r.d; });
    }
    function corredor(ok, mal, obj) {
      return new Proxy({}, { get: function (_, k) {
        if (k === 'withSuccessHandler') return function (h) { return corredor(h, mal, obj); };
        if (k === 'withFailureHandler') return function (h) { return corredor(ok, h, obj); };
        if (k === 'withUserObject') return function (o) { return corredor(ok, mal, o); };
        return function () {
          var args = [].slice.call(arguments);
          llamar(k, args).then(function (d) { if (ok) ok(d, obj); }, function (e) {
            if (mal) mal(e, obj); else console.error(e);
          });
        };
      } });
    }
    window.google = { script: { run: corredor(null, null, undefined), host: { close: function () {} }, url: { getLocation: function (cb) { cb({ parameter: {}, parameters: {}, hash: '' }); } } } };
  } + ')(' + JSON.stringify(API) + ',' + JSON.stringify(NEG) + ',' + JSON.stringify(tok()) + ');';
  var EXTRA = '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">' +
    '<style>body{padding-top:env(safe-area-inset-top)!important;padding-bottom:env(safe-area-inset-bottom)!important}</style>';

  function abrir(html) {
    var h = html.replace('<head>', '<head>' + EXTRA + '<script>' + PUENTE + '<\/script>');
    document.open(); document.write(h); document.close();
  }

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () { /* nada */ });
  if (!tok()) { mostrarVincular(); return; }

  // Abre al instante con la versión guardada del tablero y descarga la nueva para la próxima vez
  var guardado = null;
  try { guardado = localStorage.getItem(KHTML); } catch (e) { /* nada */ }
  var nuevo = post({ app: 1, accion: 'html', neg: NEG, token: tok() })
    .then(function (h) { try { localStorage.setItem(KHTML, h); } catch (e) { /* lleno */ } return h; });
  if (guardado) abrir(guardado);
  else nuevo.then(abrir).catch(function (e) { $('cargando').textContent = 'No se pudo abrir: ' + e.message + '. Revisa tu conexión y vuelve a abrir la app.'; });
})();
