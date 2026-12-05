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
    window.__appApi = function (accion, extra) {
      return fetch(API, { method: 'POST', body: JSON.stringify(Object.assign({ app: 1, accion: accion, neg: NEG, token: TOK }, extra || {})) })
        .then(function (r) { return r.json(); }).then(function (r) { if (!r.ok) throw new Error(r.error || 'Error'); return r.d; });
    };
    // ── Notificaciones (OneSignal): mismo service worker de la app, una "persona" por negocio
    window.OneSignalDeferred = window.OneSignalDeferred || [];
    window.__osLog = [];
    ['error', 'warn'].forEach(function (k) { var o = console[k]; console[k] = function () { try { window.__osLog.push([].map.call(arguments, function (a) { return a && a.message ? a.message : String(a); }).join(' ').slice(0, 160)); if (window.__osLog.length > 6) window.__osLog.shift(); } catch (e) {} return o.apply(console, arguments); }; });
    window.addEventListener('unhandledrejection', function (e) { try { window.__osLog.push('Rechazo: ' + ((e.reason && e.reason.message) || e.reason)); } catch (x) {} });
    window.OneSignalDeferred.push(function (OneSignal) {
      return OneSignal.init({ appId: '51757a8c-20cc-4022-aaa8-d7e174dc5417', serviceWorkerPath: 'tablero-app/' + NEG + '/sw.js',
        serviceWorkerParam: { scope: '/tablero-app/' + NEG + '/' }, promptOptions: { slidedown: { prompts: [] } } })
        .then(function () { return OneSignal.login('dueno-' + NEG); }).catch(function (e) { console.warn('OneSignal', e); });
    });
    document.addEventListener('DOMContentLoaded', function () {
      var s = document.createElement('script'); s.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js'; s.defer = true; document.head.appendChild(s);
      var css = document.createElement('style');
      css.textContent = '#ntBtn{position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:9999;width:52px;height:52px;border-radius:50%;border:0;background:#141414;color:#fff;font-size:24px;box-shadow:0 4px 14px rgba(0,0,0,.25)}' +
        '#ntPanel{position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.45);display:none;align-items:flex-end}#ntPanel.on{display:flex}' +
        '#ntCaja{background:#fff;color:#141414;width:100%;max-height:85vh;overflow:auto;border-radius:20px 20px 0 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom));font:15px -apple-system,system-ui,sans-serif}' +
        '@media (prefers-color-scheme:dark){#ntCaja{background:#1a1a1c;color:#f3f2ef}}#ntCaja h3{margin:0 0 4px;font-size:19px}#ntCaja .s{color:#888;font-size:13px;margin:0 0 12px}' +
        '#ntCaja label{display:flex;justify-content:space-between;align-items:center;padding:11px 0;border-top:1px solid rgba(128,128,128,.25)}#ntCaja input[type=checkbox]{width:22px;height:22px}' +
        '#ntCaja button.b{width:100%;padding:13px;border:0;border-radius:12px;font-size:16px;font-weight:700;margin-top:10px;background:#e94320;color:#fff}#ntCaja button.g{background:rgba(128,128,128,.2);color:inherit}';
      document.head.appendChild(css);
      var btn = document.createElement('button'); btn.id = 'ntBtn'; btn.textContent = '🔔'; btn.setAttribute('aria-label', 'Notificaciones');
      var pan = document.createElement('div'); pan.id = 'ntPanel'; pan.innerHTML = '<div id="ntCaja"></div>';
      document.body.appendChild(btn); document.body.appendChild(pan);
      pan.addEventListener('click', function (e) { if (e.target === pan) pan.classList.remove('on'); });
      btn.addEventListener('click', abrirNotif);
    });
    function permiso() { try { return (window.Notification && Notification.permission) || 'default'; } catch (e) { return 'default'; } }
    function conOS(fn) { return new Promise(function (ok, mal) { window.OneSignalDeferred.push(function (OS) { try { Promise.resolve(fn(OS)).then(ok, mal); } catch (e) { mal(e); } }); setTimeout(function () { mal(new Error('OneSignal no cargó. Revisa tu internet y vuelve a abrir la app.')); }, 15000); }); }
    function suscrito() { try { return !!(window.OneSignal && OneSignal.User && OneSignal.User.PushSubscription && OneSignal.User.PushSubscription.optedIn && OneSignal.User.PushSubscription.token); } catch (e) { return false; } }
    function abrirNotif() {
      var caja = document.getElementById('ntCaja'); document.getElementById('ntPanel').classList.add('on');
      caja.innerHTML = '<h3>🔔 Notificaciones</h3><p class="s">Cargando…</p>';
      window.__appApi('notif').then(function (d) {
        var p = permiso(), activas = p === 'granted' && suscrito();
        var h = '<h3>🔔 Notificaciones</h3><p class="s">' + (activas ? 'Este celular recibe los avisos que dejes prendidos.' : 'Primero activa las notificaciones en este celular.') +
          (d.listo ? '' : '<br><b>Falta guardar la clave de OneSignal en el sistema.</b>') + '</p>';
        var ps = {}; try { ps = OneSignal.User.PushSubscription; } catch (e) {}
        h += '<p class="s" id="ntSw"></p>';
        h += '<p class="s">Estado: permiso=' + p + ' · suscrito=' + (ps.optedIn ? 'sí' : 'no') + ' · token=' + (ps.token ? 'sí' : 'no') + '</p>';
        h += '<button class="b' + (activas ? ' g' : '') + '" id="ntAct">' + (activas ? 'Reactivar notificaciones' : 'Activar notificaciones') + '</button>' + (p === 'denied' ? '<p class="s">Están bloqueadas: ve a Configuración del iPhone → Notificaciones → esta app y permítelas.</p>' : '');
        Object.keys(d.tipos).forEach(function (k) { h += '<label><span>' + d.tipos[k] + (k === 'gasto' ? ' (desde $<input id="ntMin" type="number" inputmode="numeric" value="' + d.prefs.gastoMin + '" style="width:80px">)' : '') + '</span><input type="checkbox" data-k="' + k + '"' + (d.prefs[k] ? ' checked' : '') + '></label>'; });
        h += '<button class="b" id="ntGuardar">Guardar</button>' + '<button class="b g" id="ntPrueba">Mandar aviso de prueba</button>' + '<button class="b g" id="ntCerrar">Cerrar</button><p class="s" id="ntMsg"></p>';
        caja.innerHTML = h;
        try { navigator.serviceWorker.getRegistrations().then(function (rs) {
          var t = rs.map(function (r) { return r.scope.replace(location.origin, '') + ' ' + ((r.active || r.waiting || r.installing || {}).scriptURL || '').split('/').pop(); }).join(' | ');
          Promise.all(rs.map(function (r) { return r.pushManager ? r.pushManager.getSubscription() : null; })).then(function (ss) {
            document.getElementById('ntSw').textContent = 'SW: ' + (t || 'ninguno') + ' · push nativo=' + (ss.some(Boolean) ? 'sí' : 'no') + (window.__osLog.length ? ' · Errores: ' + window.__osLog.join(' / ') : '');
          });
        }); } catch (e) {}
        var msg = function (t) { document.getElementById('ntMsg').textContent = t; };
        document.getElementById('ntCerrar').onclick = function () { document.getElementById('ntPanel').classList.remove('on'); };
        var act = document.getElementById('ntAct');
        if (act) act.onclick = function () {
          msg('Pidiendo permiso…');
          conOS(function (OS) {
            return OS.Notifications.requestPermission()
              .then(function () { return OS.User.PushSubscription.optIn(); })
              .then(function () { return OS.login('dueno-' + NEG); })
              .then(function () { return new Promise(function (r) { setTimeout(r, 2500); }); });
          }).then(function () { msg(suscrito() ? '¡Listo! Ya está suscrito.' : 'Permiso dado; terminando de suscribir…'); setTimeout(abrirNotif, 1500); })
            .catch(function (e) { msg('No se pudo: ' + e.message); });
        };
        document.getElementById('ntGuardar').onclick = function () {
          var pr = { gastoMin: Number((document.getElementById('ntMin') || {}).value) || 2000 };
          [].forEach.call(caja.querySelectorAll('input[data-k]'), function (c) { pr[c.getAttribute('data-k')] = c.checked; });
          msg('Guardando…'); window.__appApi('notifGuardar', { prefs: pr }).then(function () { msg('Listo, guardado.'); }).catch(function (e) { msg('Error: ' + e.message); });
        };
        var pb = document.getElementById('ntPrueba');
        if (pb) pb.onclick = function () { msg('Enviando…'); window.__appApi('notifPrueba').then(function (r) { msg(r); }).catch(function (e) { msg('Error: ' + e.message); }); };
      }).catch(function (e) { caja.innerHTML = '<h3>🔔 Notificaciones</h3><p class="s">No se pudo cargar: ' + e.message + '</p><button class="b g" onclick="document.getElementById(\'ntPanel\').classList.remove(\'on\')">Cerrar</button>'; });
    }
  } + ')(' + JSON.stringify(API) + ',' + JSON.stringify(NEG) + ',' + JSON.stringify(tok()) + ');';
  var BASE = 'https://arturofraren.github.io/tablero-app/' + NEG + '/';
  var EXTRA = '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">' +
    '<link rel="manifest" href="' + BASE + 'manifest.json">' +
    '<link rel="apple-touch-icon" sizes="180x180" href="' + BASE + 'apple-touch-icon.png?v=7">' +
    '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="' + (NEG === 'daruma' ? 'Daruma' : 'Sushi & Go') + '">' +
    '<style>body{padding-top:env(safe-area-inset-top)!important;padding-bottom:env(safe-area-inset-bottom)!important}</style>';

  function abrir(html) {
    var h = html.replace('<head>', '<head>' + EXTRA + '<script>' + PUENTE + '<\/script>');
    [].forEach.call(document.querySelectorAll('link[rel=stylesheet],style'), function (x) { x.parentNode.removeChild(x); });
    ['cargando', 'pair'].forEach(function (i) { var x = document.getElementById(i); if (x) x.parentNode.removeChild(x); });   // los estilos de la pantalla de vincular no deben tocar el tablero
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
