/* App del dueño · Sushi & Go / Daruma
 * Solo el diseño vive aquí (público). Los datos se piden en vivo al servidor privado de Google
 * con un token que se obtiene al vincular el celular con un código de 6 dígitos. */
(function () {
  'use strict';
  var NEG = window.NEG;                       // 'sushi' o 'daruma' (lo pone cada index.html)
  var API = window.APP_API;                   // config.js
  var KTOK = 'tablero_token';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var money = function (n) { return '$' + Math.round(n || 0).toLocaleString('es-MX'); };
  var num = function (n) { return n == null ? '—' : (Math.round(n * 10) / 10).toLocaleString('es-MX'); };
  var store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* lleno */ } }
  };
  document.body.classList.add(NEG);

  function api(accion, extra) {
    var body = Object.assign({ app: 1, accion: accion, neg: NEG, token: store.get(KTOK) }, extra || {});
    return fetch(API, { method: 'POST', body: JSON.stringify(body), redirect: 'follow' })
      .then(function (r) { return r.json(); })
      .then(function (r) {
        if (!r.ok) {
          if (r.error === 'SIN_ACCESO') { localStorage.removeItem(KTOK); mostrarVincular(); }
          throw new Error(r.error || 'Error');
        }
        return r.d;
      });
  }

  // ── Vincular
  function mostrarVincular() {
    $('pair').classList.remove('hidden'); $('app').classList.add('hidden');
  }
  $('pairBtn').addEventListener('click', function () {
    var c = $('pairCode').value.replace(/\D/g, '');
    if (c.length !== 6) { $('pairErr').textContent = 'Escribe los 6 números.'; return; }
    $('pairBtn').disabled = true; $('pairErr').textContent = 'Vinculando…';
    var nombre = (navigator.platform || 'Celular') + ' ' + new Date().toLocaleDateString('es-MX');
    fetch(API, { method: 'POST', body: JSON.stringify({ app: 1, accion: 'vincular', codigo: c, nombre: nombre }) })
      .then(function (r) { return r.json(); })
      .then(function (r) {
        $('pairBtn').disabled = false;
        if (!r.ok) { $('pairErr').textContent = r.error; return; }
        store.set(KTOK, r.d.token); $('pairErr').textContent = '';
        iniciar();
      })
      .catch(function () { $('pairBtn').disabled = false; $('pairErr').textContent = 'Sin conexión. Intenta de nuevo.'; });
  });

  // ── Pestañas
  var tab = 'inicio';
  document.querySelectorAll('nav.tabs button').forEach(function (b) {
    b.addEventListener('click', function () { mostrarTab(b.dataset.t); });
  });
  function mostrarTab(t) {
    tab = t;
    document.querySelectorAll('nav.tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.t === t); });
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.toggle('hidden', s.id !== 's-' + t); });
    window.scrollTo(0, 0);
    cargar(t, false);
  }

  // ── Carga con respaldo sin conexión
  var cargando = {};
  function cargar(t, forzar) {
    var k = 'cache_' + NEG + '_' + t, c = store.get(k);
    if (c) pintar(t, c.d, c.t, false);
    else $('s-' + t).innerHTML = '<div class="spin">Cargando…</div>';
    if (cargando[t]) return;
    cargando[t] = true; $('stamp').textContent = 'Actualizando…';
    api(t, { forzar: !!forzar })
      .then(function (d) { var now = Date.now(); store.set(k, { d: d, t: now }); pintar(t, d, now, true); })
      .catch(function (e) {
        if (e.message === 'SIN_ACCESO') return;
        $('stamp').textContent = c ? 'Sin conexión' : '';
        if (!c) $('s-' + t).innerHTML = '<div class="card empty">No se pudo cargar: ' + esc(e.message) + '</div>';
        else { var off = document.querySelector('#s-' + t + ' .offline'); if (off) off.classList.remove('hidden'); }
      })
      .then(function () { cargando[t] = false; });
  }
  function hora(t) { return new Date(t).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }); }
  function pintar(t, d, ts, fresco) {
    if (t !== tab) return;
    $('stamp').textContent = 'Act. ' + hora(ts);
    var off = '<div class="offline' + (fresco ? ' hidden' : '') + '">Sin conexión: mostrando datos de las ' + hora(ts) + '</div>';
    $('s-' + t).innerHTML = off + (t === 'inicio' ? htmlInicio(d) : htmlStock(d));
    if (t === 'stock') enlazarStock(d);
  }

  // ── Inicio
  function delta(a, b) {
    if (!b) return '';
    var p = (a / b - 1) * 100;
    return '<span class="' + (p >= 0 ? 'up' : 'down') + '">' + (p >= 0 ? '▲ ' : '▼ ') + Math.abs(p).toFixed(1) + '%</span>';
  }
  function htmlInicio(d) {
    var h = d.hoy, m = d.mesTot, b = d.bono || {}, cp = d.comp || {};
    var s = '<div class="card hero"><div class="sub" style="margin:0 0 4px">Ventas de hoy</div><div class="big">' + money(h.ventas) + '</div>' +
      '<div class="sub">' + h.tickets + ' tickets cobrados' + (h.porCobrar ? ' · ' + money(h.porCobrar) + ' por cobrar (' + h.nPorCobrar + ')' : '') + '</div></div>';
    s += '<div class="grid2">' +
      '<div class="tile"><div class="l">💵 En caja</div><div class="v">' + (d.caja ? money(d.caja.estimado) : 'Cerrada') + '</div></div>' +
      '<div class="tile"><div class="l">🧾 Gastos hoy</div><div class="v">' + money(h.gastos) + '</div></div></div>';
    s += '<h2>Mes de ' + esc(d.mes) + '</h2><div class="card">' +
      '<div class="row"><span>Ventas</span><b>' + money(m.ventas) + ' ' + delta(m.ventas, cp.ventasAlCorte) + '</b></div>' +
      '<div class="row"><span>Gastos</span><b>' + money(m.gastos) + '</b></div>' +
      '<div class="row"><span>Ganancia</span><b class="' + (m.ganancia < 0 ? 'down' : '') + '">' + money(m.ganancia) + '</b></div>' +
      '<div class="row"><span>Ticket promedio</span><b>' + money(m.ticket) + '</b></div>' +
      '<div class="row"><span>Proyección al cierre</span><b>' + money(m.proyeccion) + '</b></div></div>';
    if (b.siguienteUmbral || b.nivelPct) {
      var meta = b.siguienteUmbral || 0, pct = meta ? Math.min(100, m.ventas / meta * 100) : 100;
      s += '<h2>Bono del equipo</h2><div class="card">' +
        (b.nivelPct ? '<div>Nivel alcanzado: <b>' + (b.nivelPct * 100).toFixed(1) + '%</b>' + (b.porIntegrante ? ' · ' + money(b.porIntegrante) + ' c/u' : '') + '</div>' : '<div>Aún no llegan al primer nivel.</div>') +
        (meta ? '<div class="bar"><i style="width:' + pct.toFixed(1) + '%"></i></div><div class="sub" style="color:var(--muted);font-size:13px">Faltan ' + money(b.faltan) + ' para ' + money(meta) + '</div>' : '') + '</div>';
    }
    s += '<h2>Equipo hoy</h2><div class="card">' + (d.personas.length ? d.personas.map(function (p) {
      return '<div class="row"><span><i class="dot ' + p.estado + '"></i>' + esc(p.n) + '</span><span style="color:var(--muted);font-size:14px">' + (esc(p.ult) || 'Sin checar') + '</span></div>';
    }).join('') : '<div class="empty">Sin equipo</div>') + '</div>';
    if (d.avisos && d.avisos.length) {
      s += '<h2>Avisos</h2><div class="card">' + d.avisos.map(function (a) { return '<div class="aviso">' + esc(a.t || a.texto || a) + '</div>'; }).join('') + '</div>';
    }
    return s;
  }

  // ── Stock
  var EST = { agotado: 'Agotado', bajo: 'Bajo mínimo', pronto: 'Se acaba', ok: 'Bien' };
  function chip(e) { return '<span class="chip c-' + e + '">' + (EST[e] || e) + '</span>'; }
  function htmlStock(S) {
    var rep = S.insumos.filter(function (x) { return x.estado !== 'ok' && x.nC; }).length;
    var s = '<div class="grid2">' +
      '<div class="tile"><div class="l">Valor del stock</div><div class="v">' + money(S.valorStock) + '</div></div>' +
      '<div class="tile"><div class="l">Por reponer</div><div class="v">' + rep + '</div><div class="m">insumos</div></div>' +
      '<div class="tile"><div class="l">Ahorro posible</div><div class="v">' + money(S.ahorroTotal) + '</div><div class="m">últimos 90 días</div></div>' +
      '<div class="tile"><div class="l">Corte</div><div class="v" style="font-size:18px">' + esc(S.generado) + '</div></div></div>';
    var provs = Object.keys(S.compra).sort(function (a, b) { return S.compra[b].length - S.compra[a].length; });
    s += '<h2>🛒 Lista de compra</h2><div class="card">' + (provs.length ? provs.map(function (p) {
      return '<div class="prov">' + esc(p) + '</div>' + S.compra[p].map(function (x) {
        return '<div class="it"><span>' + chip(x.estado) + esc(x.n) + '</span><b>' + (x.q ? num(x.q) + ' ' + esc(x.u) : '—') + '</b></div>';
      }).join('');
    }).join('') : '<div class="empty">Nada por comprar.</div>') + '</div>';
    var sug = S.insumos.filter(function (x) { return x.sug; }).sort(function (a, b) { return (b.ahorro || 0) - (a.ahorro || 0); });
    if (sug.length) s += '<h2>💡 Cómo comprar mejor</h2><div class="card">' + sug.map(function (x) {
      return '<div class="sug"><b>' + esc(x.n) + '</b>' + (x.ahorro ? ' · ahorro ~' + money(x.ahorro) : '') + '<div>' + esc(x.sug) + '</div></div>';
    }).join('') + '</div>';
    s += '<h2>📦 Insumos</h2><input class="search" id="stkBus" placeholder="Buscar insumo…"><div class="card" id="stkLista"></div>';
    return s;
  }
  function enlazarStock(S) {
    var orden = { agotado: 0, bajo: 1, pronto: 2, ok: 3 };
    function lista() {
      var q = ($('stkBus').value || '').toLowerCase();
      var L = S.insumos.filter(function (x) { return !q || x.n.toLowerCase().indexOf(q) >= 0; })
        .sort(function (a, b) { return (orden[a.estado] - orden[b.estado]) || a.n.localeCompare(b.n); });
      $('stkLista').innerHTML = L.map(function (x) {
        return '<div class="it"><span>' + chip(x.estado) + esc(x.n) + '<div style="color:var(--muted);font-size:12px">' +
          (x.diasRestan != null ? 'alcanza ' + num(x.diasRestan) + ' días · ' : '') + (x.habitual ? esc(x.habitual) : '') + '</div></span>' +
          '<b style="' + (x.stock < 0 ? 'color:var(--bad)' : '') + '">' + num(x.stock) + ' ' + esc(x.u) + '</b></div>';
      }).join('') || '<div class="empty">Sin resultados</div>';
    }
    $('stkBus').addEventListener('input', lista); lista();
  }

  // ── Arranque
  $('refresh').addEventListener('click', function () { cargar(tab, true); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && store.get(KTOK)) cargar(tab, false); });
  setInterval(function () { if (!document.hidden && store.get(KTOK)) cargar(tab, false); }, 5 * 60000);
  function iniciar() {
    $('pair').classList.add('hidden'); $('app').classList.remove('hidden');
    mostrarTab('inicio');
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () { /* nada */ });
  if (store.get(KTOK)) iniciar(); else mostrarVincular();
})();
