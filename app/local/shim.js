/* Blundertopia local: storage and helpers shared by every tool.
 * - window.blunderApi.use('db')      -> documents saved on the local server (data/db.json), cached in localStorage
 * - window.blunderApi.use('desktop') -> only childProcess.exec for `curl` calls, done with fetch()
 * - window.blunderApi.use('sample')  -> null (not available here)
 * Also records how each tool is used (data/usage.jsonl) and keeps the settings shared by every page.
 */
(function () {
  'use strict';
  var me = document.currentScript;
  var NS = (me && me.dataset.ns) || 'misc';
  var TOOL = (me && me.dataset.tool) || NS;
  var LK = 'ldb:' + NS;
  var WEB = !!window.journeyWeb; // en internet la base está en el navegador (navegador.js): no hace falta otra copia
  var now = function () { return Date.now(); };
  var clone = function (v) { return v == null ? v : JSON.parse(JSON.stringify(v)); };

  // ---------------- usage ----------------
  var U = { tool: TOOL, start: now(), active: 0, clicks: 0, keys: 0, writes: 0, moves: 0, hashes: [], last: now(), visible: !document.hidden };
  var sentOpen = false;
  function postUsage(evs, beacon) {
    // En internet, al irse de la página no se toca la base: Safari congela la página con lo que estaba escribiendo a medias,
    // y las que se abren después esperan para siempre. Queda anotado y lo guarda la próxima página, al abrir.
    if (beacon && WEB) return queueUsage(evs);
    var body = JSON.stringify(evs);
    try {
      if (beacon && navigator.sendBeacon && navigator.sendBeacon('/api/usage', body)) return;
      fetch('/api/usage', { method: 'POST', body: body, keepalive: true }).catch(function () { queueUsage(evs); });
    } catch (e) { queueUsage(evs); }
  }
  function queueUsage(evs) {
    try { var q = JSON.parse(localStorage.getItem('cj-usage-q') || '[]'); localStorage.setItem('cj-usage-q', JSON.stringify(q.concat(evs).slice(-500))); } catch (e) {}
  }
  function flushQueue() {
    try { var q = JSON.parse(localStorage.getItem('cj-usage-q') || '[]'); if (q.length) { localStorage.removeItem('cj-usage-q'); postUsage(q); } } catch (e) {}
  }
  if (WEB) flushQueue(); // antes de que la página lea el uso
  var dev = (function () { var ua = navigator.userAgent; return /Android|iPhone|iPad|Mobile/i.test(ua) ? 'phone' : 'pc'; })();
  function tick() {
    var t = now();
    // count time only while the tab is visible and you did something in the last 90 s
    if (!document.hidden && t - U.lastAct < 90000) U.active += Math.min(t - U.last, 15000);
    U.last = t;
  }
  U.lastAct = now();
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (ev) {
    addEventListener(ev, function () { tick(); U.lastAct = now(); if (ev === 'pointerdown') U.clicks++; if (ev === 'keydown') U.keys++; }, { passive: true, capture: true });
  });
  setInterval(tick, 5000);
  document.addEventListener('visibilitychange', function () { tick(); if (document.hidden) sendSession(false); else if (WEB) flushQueue(); });
  addEventListener('hashchange', function () { if (U.hashes.length < 30) U.hashes.push(location.hash); });
  var sentAt = 0, sentMoves = 0;
  function sendSession(final, at) {
    tick();
    var sec = Math.round(U.active / 1000);
    if (sec - sentAt < 5 && U.moves === sentMoves && !final) return;
    postUsage([{ ev: 'session', tool: TOOL, dev: dev, start: new Date(U.start).toISOString(), at: new Date(at || now()).toISOString(),
      activeSec: sec, clicks: U.clicks, keys: U.keys, saves: U.writes, moves: U.moves, hash: location.hash || '', hashes: U.hashes.slice() }], true);
    sentAt = sec; sentMoves = U.moves;
  }
  // Si la página quedó abierta de un día para el otro, lo jugado hasta ahí se guarda en el día que corresponde.
  var movedAt = 0;
  function moved() {
    var t = now(), day = window.journeyDay;
    if (movedAt && day && U.moves > sentMoves && day.key(movedAt) !== day.key(t)) sendSession(true, movedAt);
    U.moves++; movedAt = t;
  }
  addEventListener('pagehide', function () { sendSession(true); });
  setTimeout(function () {
    if (!sentOpen) { sentOpen = true; flushQueue(); postUsage([{ ev: 'open', tool: TOOL, dev: dev, at: new Date().toISOString(), hash: location.hash || '' }]); }
  }, 1500);
  // Los últimos errores de la página: van con lo que anotes en Reportar.
  var fails = [];
  function fail(x) { fails.push(new Date().toISOString().slice(11, 19) + ' ' + String(x && (x.stack || x.message) || x).slice(0, 400)); if (fails.length > 5) fails.shift(); }
  addEventListener('error', function (e) { if (e.message) fail(e.error || e.message + ' ' + (e.filename || '') + ':' + e.lineno); });
  addEventListener('unhandledrejection', function (e) { fail(e.reason); });
  // public: tools may log their own events, e.g. ChessJourney.log('drill_done', {ok:true})
  // moved(): una jugada tuya en el tablero, en una partida o un ejercicio. Con eso se arma la actividad por día.
  // idioma: el de esta versión de la página (dev/idiomas/armar.cjs pone 'en' en la inglesa).
  window.ChessJourney = { local: true, web: WEB, idioma: 'es', tool: TOOL, moved: moved, errors: function () { return fails.slice(); }, log: function (ev, data) { postUsage([{ ev: String(ev), tool: TOOL, dev: dev, at: new Date().toISOString(), data: clone(data || {}) }]); } };

  // ---------------- db ----------------
  var mem = {};
  if (!WEB) try { mem = JSON.parse(localStorage.getItem(LK) || '{}') || {}; } catch (e) { mem = {}; }
  var online = false, listeners = [];
  function saveLocal() { if (WEB) return; try { localStorage.setItem(LK, JSON.stringify(mem)); } catch (e) {} }
  function push(p) {
    var rec = mem[p];
    var req = rec && rec.del
      ? fetch('/api/db/' + NS + '?p=' + encodeURIComponent(p), { method: 'DELETE' })
      : fetch('/api/db/' + NS + '?p=' + encodeURIComponent(p), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(rec) });
    return req.then(function (r) { if (!r.ok) throw new Error('save ' + r.status); online = true; }).catch(function () { online = false; markDirty(p); });
  }
  function markDirty(p) { try { var d = JSON.parse(localStorage.getItem(LK + ':dirty') || '[]'); if (d.indexOf(p) < 0) d.push(p); localStorage.setItem(LK + ':dirty', JSON.stringify(d)); } catch (e) {} }
  var ready = fetch('/api/db/' + NS, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (srv) {
    online = true;
    var p;
    for (p in srv) if (!mem[p] || (srv[p].t || 0) >= (mem[p].t || 0)) mem[p] = srv[p];
    var dirty = [];
    try { dirty = JSON.parse(localStorage.getItem(LK + ':dirty') || '[]'); localStorage.removeItem(LK + ':dirty'); } catch (e) {}
    for (p in mem) if (!srv[p] || (mem[p].t || 0) > (srv[p].t || 0) || dirty.indexOf(p) >= 0) push(p);
    saveLocal();
  }).catch(function () { online = false; });

  function live(p) { var r = mem[p]; return r && !r.del ? r : null; }
  function docSnap(p) {
    var r = live(p), id = p.split('/').pop();
    return { id: id, exists: !!r, ref: docRef(p), metadata: { fromCache: false, hasPendingWrites: false }, data: function () { return r ? clone(r.d) : undefined; }, get: function (f) { return r && r.d ? clone(r.d[f]) : undefined; } };
  }
  function notify() { listeners.slice().forEach(function (l) { try { l(); } catch (e) { console.error(e); } }); }
  function write(p, d) { U.writes++; mem[p] = { d: clone(d), t: now() }; saveLocal(); var pr = push(p); notify(); return pr.then(function () {}); }
  function docRef(p) {
    p = String(p).replace(/^\/+|\/+$/g, '');
    return {
      id: p.split('/').pop(), path: p,
      get: function () { return ready.then(function () { return docSnap(p); }); },
      set: function (data, opt) { return ready.then(function () { var cur = live(p); return write(p, opt && opt.merge && cur ? Object.assign(clone(cur.d) || {}, clone(data)) : data); }); },
      update: function (data) { return ready.then(function () { var cur = live(p); if (!cur) { var e = new Error('not-found'); e.code = 'not-found'; throw e; } return write(p, Object.assign(clone(cur.d) || {}, clone(data))); }); },
      delete: function () { return ready.then(function () { U.writes++; mem[p] = { d: null, t: now(), del: 1 }; saveLocal(); notify(); return push(p); }); },
      collection: function (c) { return collRef(p + '/' + c); },
      onSnapshot: function (cb, err) {
        var on = true, last;
        var fire = function () { if (!on) return; var s = docSnap(p), k = JSON.stringify([s.exists, live(p) && live(p).t]); if (k !== last) { last = k; cb(s); } };
        ready.then(fire);
        listeners.push(fire);
        return function () { on = false; listeners = listeners.filter(function (l) { return l !== fire; }); };
      }
    };
  }
  function collRef(c, q) {
    c = String(c).replace(/^\/+|\/+$/g, '');
    q = q || { order: [], lim: 0, where: [] };
    var depth = c.split('/').length + 1;
    function run() {
      var docs = Object.keys(mem).filter(function (p) { return p.indexOf(c + '/') === 0 && p.split('/').length === depth && live(p); }).map(docSnap);
      q.where.forEach(function (w) {
        docs = docs.filter(function (s) {
          var v = (s.data() || {})[w[0]];
          switch (w[1]) { case '==': return v === w[2]; case '!=': return v !== w[2]; case '<': return v < w[2]; case '<=': return v <= w[2];
            case '>': return v > w[2]; case '>=': return v >= w[2]; case 'in': return (w[2] || []).indexOf(v) >= 0; case 'array-contains': return Array.isArray(v) && v.indexOf(w[2]) >= 0; }
          return true;
        });
      });
      if (q.order.length) docs.sort(function (a, b) {
        for (var i = 0; i < q.order.length; i++) {
          var f = q.order[i][0], dir = q.order[i][1] === 'desc' ? -1 : 1, x = (a.data() || {})[f], y = (b.data() || {})[f];
          if (x === y) continue; if (x === undefined) return 1; if (y === undefined) return -1; return (x < y ? -1 : 1) * dir;
        }
        return 0;
      });
      if (q.lim) docs = docs.slice(0, q.lim);
      return { docs: docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false, hasPendingWrites: false }, forEach: function (f) { docs.forEach(f); } };
    }
    var nq = function (ch) { return collRef(c, Object.assign({ order: q.order.slice(), lim: q.lim, where: q.where.slice() }, ch)); };
    return {
      id: c.split('/').pop(), path: c,
      doc: function (id) { return docRef(c + '/' + (id || (now().toString(36) + Math.random().toString(36).slice(2, 8)))); },
      add: function (data) { var r = this.doc(); return r.set(data).then(function () { return r; }); },
      orderBy: function (f, dir) { var o = q.order.slice(); o.push([f, dir || 'asc']); return nq({ order: o }); },
      limit: function (n) { return nq({ lim: n }); },
      where: function (f, op, v) { var w = q.where.slice(); w.push([f, op, v]); return nq({ where: w }); },
      get: function () { return ready.then(run); },
      onSnapshot: function (cb, err) {
        var on = true, last;
        var fire = function () { if (!on) return; var s = run(); var k = JSON.stringify(s.docs.map(function (d) { return [d.id, live(c + '/' + d.id).t]; })); if (k !== last) { last = k; cb(s); } };
        ready.then(fire);
        listeners.push(fire);
        return function () { on = false; listeners = listeners.filter(function (l) { return l !== fire; }); };
      }
    };
  }
  var DB = { doc: docRef, collection: collRef, local: true, isOnline: function () { return online; } };

  // ---------------- desktop (curl only) ----------------
  function parseCurl(cmd) {
    var url = (cmd.match(/"(https:\/\/[^"]+)"/) || cmd.match(/'(https:\/\/[^']+)'/) || [])[1];
    var headers = {}, re = /-H\s+"([^":]+):\s*([^"]*)"/g, m;
    while ((m = re.exec(cmd))) headers[m[1]] = m[2];
    return { url: url, headers: headers };
  }
  var ALLOWED = /^https:\/\/(lichess\.org|api\.chess\.com|explorer\.lichess\.ovh|tablebase\.lichess\.ovh)\//;
  var DESKTOP = {
    local: true,
    childProcess: {
      exec: function (cmd, opt) {
        var c = parseCurl(String(cmd));
        if (!/^\s*curl(\.exe)?\s/.test(cmd) || !c.url || !ALLOWED.test(c.url)) return Promise.resolve({ code: 1, stdout: '', stderr: 'Only curl to Lichess or Chess.com works in the local app.' });
        var ctl = new AbortController(), to = setTimeout(function () { ctl.abort(); }, (opt && opt.timeout) || 90000);
        delete c.headers['User-Agent'];
        var via = '/api/fetch?url=' + encodeURIComponent(c.url) + (c.headers.Accept ? '&accept=' + encodeURIComponent(c.headers.Accept) : '');
        return fetch(via, { signal: ctl.signal }).then(function (r) { return r.status === 502 || r.status === 404 && !r.headers.get('content-type') ? fetch(c.url, { headers: c.headers, signal: ctl.signal }) : r; }).then(function (r) {
          return r.text().then(function (t) { clearTimeout(to); return r.ok ? { code: 0, stdout: t, stderr: '' } : { code: 22, stdout: '', stderr: 'HTTP ' + r.status }; });
        }).catch(function (e) { clearTimeout(to); return { code: 1, stdout: '', stderr: String(e && e.message || e) }; });
      }
    }
  };

  window.blunderApi = {
    local: true,
    use: function (name) {
      if (name === 'db') return Promise.resolve(DB);
      if (name === 'desktop') return Promise.resolve(DESKTOP);
      return Promise.resolve(null);
    }
  };

  // ---------------- ajustes ----------------
  // Los de toda la app (Ajustes, en local/v2.js). Una copia en el navegador los aplica antes de dibujar la página.
  var AK = 'cj-ajustes', aj = {}, ajTimer = 0;
  try { aj = JSON.parse(localStorage.getItem(AK) || '{}') || {}; } catch (e) { aj = {}; }
  function aplicar() {
    var h = document.documentElement;
    h.dataset.tabl = aj.tablero || 'salvia';
    h.dataset.coord = aj.coord === false ? 'no' : 'si';
    h.dataset.desliza = aj.desliza === false ? 'no' : 'si';
  }
  function copiaAj() { try { localStorage.setItem(AK, JSON.stringify(aj)); } catch (e) {} }
  aplicar();
  fetch('/api/db/ajustes', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (x) {
    var r = x['ajustes/main'];
    if (r && r.d && (r.d.t || 0) > (aj.t || 0)) { aj = r.d; copiaAj(); aplicar(); }
    // El primer día de uso separa «antes» y «ahora» en las estadísticas.
    if (!aj.desde) window.ChessJourney.ajustes.set('desde', new Date().toISOString().slice(0, 10));
  }).catch(function () {});
  addEventListener('storage', function (e) { if (e.key === AK && e.newValue) { try { aj = JSON.parse(e.newValue); aplicar(); } catch (x) {} } });
  window.ChessJourney.ajustes = {
    get: function (k) { return clone(aj[k]); },
    set: function (k, v) {
      aj[k] = clone(v); aj.t = now(); copiaAj(); aplicar();
      clearTimeout(ajTimer);
      ajTimer = setTimeout(function () {
        fetch('/api/db/ajustes?p=' + encodeURIComponent('ajustes/main'), { method: 'PUT', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ d: aj, t: aj.t }) }).catch(function () {});
      }, 300);
    }
  };

  // the 'Install as desktop app' button means nothing here
  var st = document.createElement('style'); st.textContent = '#inst{display:none!important}'; (document.head || document.documentElement).appendChild(st);
})();
