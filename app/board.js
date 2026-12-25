/* Blundertopia shared board layer (board.js). One approach for every board tool.
 *
 * CB.patch(boardEl, html)
 *   Use instead of `boardEl.innerHTML = html`. The tool keeps building its 64 squares as HTML; patch updates
 *   the squares that already exist (classes, labels, dots, coordinates) and keeps piece elements that did
 *   not change, so a click or drag that is in progress is never thrown away by a redraw. Pieces that moved
 *   slide from their old square, captured pieces fade out. A piece the user just dropped does not slide.
 *
 * CB.input(boardEl, {tap, canDrag, drop, blocked, isSel})
 *   Pointer input for mouse, pen and touch, attached once to the board element (which is never replaced).
 *   tap(square)        called on pointer down (instant, no waiting for the click event), and for keyboard.
 *   canDrag(square)    true if the piece on that square may be picked up now.
 *   drop(from, to)     called when a dragged piece is released on another square. Default: tap(to).
 *   blocked()          null, or a short message saying why the board does not take moves right now.
 *                      The message is shown at once over the board, so a click never feels lost.
 *   isSel(square)      true if that square is currently selected. Default: the square has class "sel".
 *
 * CB.history(boardEl, {line, show, keys, after, yo})
 *   Step back through the moves that led to the position: Left / Right arrow keys, Home / End, and on-screen
 *   buttons (for touch). line() returns (or resolves to) {start: fen, sans: [...]}: the moves from `start` up to
 *   the live position, or null. show(fen, last) draws that position (fen null = back to the live position).
 *   While an earlier position is shown the board takes no moves: a tap returns to the live position.
 *   yo() returns the user's colour ('w' or 'b'), so a check sounds as given or received.
 *   keys(cmd) (optional; cmd is back|fwd|first|live) returns false when the tool wants that key for something else now.
 *   after (optional) is the element the button bar goes after (default: the board's parent).
 *
 * CB.toast(boardEl, text)  shows a short message over the board.
 * window.__cbLog (array) collects input-to-paint latencies in ms when set by a test.
 */
(function () {
  if (window.CB) return;
  const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MOVE_MS = 170, FADE_MS = 160;
  const css = `
.cb-anim{will-change:transform;z-index:20!important;transition:transform ${MOVE_MS}ms cubic-bezier(.25,.8,.35,1)!important}
.cb-drag{z-index:60!important;transition:none!important;cursor:grabbing!important;filter:drop-shadow(0 8px 6px rgba(0,0,0,.45))!important;pointer-events:none!important}
.cb-lift{opacity:.3!important;transition:none!important}
.cb-ghost{position:fixed!important;margin:0!important;pointer-events:none!important;z-index:2147483000!important;will-change:transform;cursor:grabbing}
.cb-ghost.cb-back{transition:transform ${MOVE_MS}ms cubic-bezier(.25,.8,.35,1)!important}
.cb-fade{position:absolute!important;pointer-events:none!important;z-index:15!important;transition:opacity ${FADE_MS}ms ease-out,transform ${FADE_MS}ms ease-out!important}
.cb-board{touch-action:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
.cb-board [data-s]{-webkit-tap-highlight-color:transparent}
.cb-hover{box-shadow:inset 0 0 0 4px rgba(255,255,255,.55)!important}
.cb-toast{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(.96);z-index:80;max-width:82%;padding:10px 16px;border-radius:10px;
 background:rgba(20,14,10,.92);color:#fff;font:600 15px/1.35 system-ui,sans-serif;text-align:center;pointer-events:none;opacity:0;
 transition:opacity .12s ease-out,transform .12s ease-out;box-shadow:0 8px 24px rgba(0,0,0,.4)}
.cb-past{filter:saturate(.55) brightness(.92)}
.cb-hbar{display:flex;align-items:center;gap:6px;margin:8px 0 0;flex-wrap:wrap}
.cb-hbar button{min-width:44px;min-height:38px;padding:4px 10px;border-radius:8px;border:1px solid rgba(127,127,127,.45);background:rgba(127,127,127,.12);color:inherit;font:600 15px/1 system-ui,sans-serif;cursor:pointer}
.cb-hbar button:disabled{opacity:.35;cursor:default}
.cb-hbar button.cb-live{min-width:0}
.cb-hbar .cb-hlab{font:500 13px/1.3 system-ui,sans-serif;opacity:.8;margin-left:4px}
.cb-hbar.on .cb-hlab{opacity:1;font-weight:700}
.cb-toast.on{opacity:1;transform:translate(-50%,-50%) scale(1)}
@keyframes cb-shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
.cb-shake{animation:cb-shake .18s ease-in-out}
@media (prefers-reduced-motion: reduce){.cb-anim,.cb-fade{transition:none!important}.cb-shake{animation:none}}`;
  const st = document.createElement('style'); st.textContent = css; (document.head || document.documentElement).appendChild(st);

  const PIECE = '.pc:not(.cb-fade), svg:not(.cb-fade), .piece:not(.cb-fade)';
  const pieceOf = sq => { for (const c of sq.children) if (c.matches(PIECE)) return c; return null; };
  // a piece's identity is fixed when it first appears, before animation classes or styles are added
  const rawKey = el => el.outerHTML.replace(/\s*cb-[a-z]+/g, '');
  const keyOf = el => el ? (el.__cbk || (el.__cbk = rawKey(el))) : '';
  const stamp = root => root.querySelectorAll('[data-s]').forEach(q => { const p = pieceOf(q); if (p) keyOf(p); });
  const squares = b => b.querySelectorAll('[data-s]');
  const state = new WeakMap(); // board -> {skip:{from,to}, drag}
  const S = b => { let s = state.get(b); if (!s) { s = {}; state.set(b, s); } return s; };

  function syncAttrs(o, n) {
    for (const a of [...o.attributes]) if (!n.hasAttribute(a.name)) o.removeAttribute(a.name);
    for (const a of n.attributes) if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
  }

  function patch(board, html) {
    const t0 = performance.now();
    const tpl = document.createElement('template'); tpl.innerHTML = html; stamp(tpl.content);
    const nsq = [...tpl.content.querySelectorAll('[data-s]')];
    let osq = [...squares(board)];
    // first draw, or the structure changed: plain replace
    if (osq.length !== nsq.length || !osq.length || [...board.children].length !== tpl.content.children.length) {
      stamp(tpl.content); board.replaceChildren(tpl.content); board.classList.add('cb-board'); return;
    }
    const flipped = osq[0].dataset.s !== nsq[0].getAttribute('data-s');
    const before = {}, rects = {};
    if (!flipped) osq.forEach(o => { const p = pieceOf(o); if (p) before[o.dataset.s] = { el: p, key: keyOf(p) }; });
    const sk = S(board).skip; S(board).skip = null;
    const added = [], removed = [];
    osq.forEach((o, i) => {
      const n = nsq[i], s = n.getAttribute('data-s');
      if (!flipped) rects[s] = o.getBoundingClientRect();
      syncAttrs(o, n);
      const op = pieceOf(o), np = pieceOf(n);
      // non-piece children (coordinates, dots, marks): replace when different
      const oRest = [...o.childNodes].filter(c => c !== op && !(c.classList && c.classList.contains('cb-fade')));
      const nRest = [...n.childNodes].filter(c => c !== np);
      const oh = oRest.map(c => c.outerHTML || c.textContent).join(''), nh = nRest.map(c => c.outerHTML || c.textContent).join('');
      if (oh !== nh) { oRest.forEach(c => c.remove()); nRest.forEach(c => o.insertBefore(c, op && op.parentNode === o ? op : null)); }
      if (keyOf(op) !== keyOf(np)) {
        if (op) { removed.push({ s, el: op, key: keyOf(op) }); op.remove(); }
        if (np) { o.appendChild(np); added.push({ s, el: np, key: keyOf(np) }); }
      } else if (op && op.classList.contains('cb-drag')) { // refused drop: slide back home
        op.classList.remove('cb-drag'); op.classList.add('cb-anim'); op.getBoundingClientRect(); op.style.removeProperty('transform');
        setTimeout(() => op.classList.remove('cb-anim'), MOVE_MS + 80);
      }
    });
    if (flipped || reduce() || added.length > 4 || removed.length > 5) { log(t0); return; }
    // match each new piece to a removed piece of the same kind (nearest), then slide it
    const pairs = [];
    for (const a of added) {
      let best = null, bd = 1e9;
      for (const r of removed) if (!r.used && r.key === a.key) {
        const ra = rects[a.s], rr = rects[r.s]; const d = Math.hypot(ra.left - rr.left, ra.top - rr.top);
        if (d < bd) { bd = d; best = r; }
      }
      if (best) { best.used = true; pairs.push([best, a]); }
    }
    for (const [r, a] of pairs) {
      if (sk && sk.from === r.s && sk.to === a.s) continue; // dropped by hand: already there
      const ra = rects[a.s], rr = rects[r.s];
      const dx = rr.left - ra.left, dy = rr.top - ra.top;
      a.el.style.transition = 'none'; a.el.style.transform = `translate(${dx}px,${dy}px)`;
      a.el.getBoundingClientRect();
      a.el.style.removeProperty('transition'); a.el.classList.add('cb-anim'); a.el.style.removeProperty('transform');
      const done = () => { a.el.classList.remove('cb-anim'); a.el.removeEventListener('transitionend', done); };
      a.el.addEventListener('transitionend', done); setTimeout(done, MOVE_MS + 80);
    }
    // captured pieces (removed and not matched) fade out where they stood
    for (const r of removed) if (!r.used) {
      const sqEl = board.querySelector(`[data-s="${r.s}"]`); if (!sqEl) continue;
      const g = r.el; g.classList.remove('cb-drag', 'cb-anim', 'cb-lift'); g.style.transform = ''; g.classList.add('cb-fade');
      sqEl.insertBefore(g, sqEl.firstChild);
      requestAnimationFrame(() => { g.style.opacity = '0'; g.style.transform = 'scale(.85)'; });
      setTimeout(() => g.remove(), FADE_MS + 60);
    }
    log(t0);
  }
  function log(t0) {
    if (!window.__cbLog) return;
    const p = window.__cbPending; window.__cbPending = null;
    if (p) requestAnimationFrame(() => setTimeout(() => window.__cbLog.push({ input: Math.round(performance.now() - p), patch: Math.round(performance.now() - t0) }), 0));
  }

  function toast(board, text) {
    let host = board.parentElement || board;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    let el = host.querySelector(':scope > .cb-toast');
    if (!el) { el = document.createElement('div'); el.className = 'cb-toast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); host.appendChild(el); }
    el.textContent = text; el.classList.add('on');
    board.classList.remove('cb-shake'); void board.offsetWidth; board.classList.add('cb-shake');
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 1600);
  }

  // The dragged piece is drawn as a copy fixed to the window, outside the board, so it is never clipped
  // by overflow, hidden under later squares, or lost when the tool redraws the board during the drag.
  const SKIP = /^(transform|transition|animation|opacity|visibility|will-change|position|inset|top|left|right|bottom|margin|z-index|pointer-events|cursor|filter|translate|scale|rotate|contain|content-visibility)/;
  function makeGhost(pc) {
    const r = pc.getBoundingClientRect(), cs = getComputedStyle(pc), g = pc.cloneNode(true);
    for (let i = 0; i < cs.length; i++) { const k = cs[i]; if (!SKIP.test(k)) g.style.setProperty(k, cs.getPropertyValue(k)); }
    g.classList.remove('cb-anim', 'cb-drag', 'cb-lift', 'cb-fade'); g.classList.add('cb-ghost');
    g.removeAttribute('id'); g.setAttribute('aria-hidden', 'true');
    Object.assign(g.style, { left: r.left + 'px', top: r.top + 'px', right: 'auto', bottom: 'auto', width: r.width + 'px', height: r.height + 'px',
      boxSizing: 'border-box', opacity: '1', visibility: 'visible', transition: 'none', filter: 'drop-shadow(0 10px 8px rgba(0,0,0,.45))' });
    document.body.appendChild(g);
    return { el: g, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
  }
  function input(board, o) {
    board.classList.add('cb-board');
    const isSel = o.isSel || (s => { const e = board.querySelector(`[data-s="${s}"]`); return !!(e && e.classList.contains('sel')); });
    // avisa cuando una jugada de la persona cambió la posición (lo usa el aviso de iniciar sesión)
    const firma = () => { let t = ''; board.querySelectorAll('[data-s]').forEach(q => { const p = pieceOf(q); t += p ? keyOf(p) : '.'; }); return t; };
    let vista = '';
    const avisa = fn => (...a) => {
      vista = firma(); const r = fn(...a);
      setTimeout(() => { const f = firma(); if (f !== vista) { vista = f; document.dispatchEvent(new Event('cj-jugada')); } }, 150);
      return r;
    };
    o = Object.assign({}, o, { tap: avisa(o.tap), drop: o.drop && avisa(o.drop) });
    const drop = o.drop || ((f, t) => o.tap(t));
    const at = (x, y) => {
      const els = document.elementsFromPoint ? document.elementsFromPoint(x, y) : [document.elementFromPoint(x, y)];
      for (const e of els) { if (!e || !board.contains(e)) continue; const q = e.closest('[data-s]'); if (q && board.contains(q)) return q.dataset.s; }
      return null;
    };
    let d = null, hover = null;
    const setHover = s => { if (hover === s) return; if (hover) { const e = board.querySelector(`[data-s="${hover}"]`); if (e) e.classList.remove('cb-hover'); } hover = s; if (s) { const e = board.querySelector(`[data-s="${s}"]`); if (e) e.classList.add('cb-hover'); } };
    board.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      const sqEl = e.target.closest('[data-s]'); if (!sqEl || !board.contains(sqEl)) return;
      const s = sqEl.dataset.s;
      if (window.__cbLog) window.__cbPending = performance.now();
      const H = S(board).hist;
      if (H && H.idx !== null) { e.preventDefault(); H.exit(); toast(board, 'Volver a la posición actual.'); return; }
      const why = o.blocked && o.blocked();
      if (why) { toast(board, why); return; }
      e.preventDefault();
      const wasSel = isSel(s);
      const can = o.canDrag ? o.canDrag(s) : false;
      if (!(can && wasSel)) o.tap(s);
      // the tap may have redrawn the board, find the piece again
      const now = board.querySelector(`[data-s="${s}"]`), pc = now && pieceOf(now);
      if (can && pc && (o.canDrag ? o.canDrag(s) : false)) {
        const r = now.getBoundingClientRect();
        d = { s, pc, x: e.clientX, y: e.clientY, cx: r.left + r.width / 2, cy: r.top + r.height / 2, moved: false, wasSel, id: e.pointerId };
        try { board.setPointerCapture(e.pointerId); } catch (_) { }
      }
    });
    board.addEventListener('pointermove', e => {
      if (!d || e.pointerId !== d.id) return;
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
      if (!d.pc.isConnected) { const q = board.querySelector(`[data-s="${d.s}"]`), p = q && pieceOf(q); if (p) d.pc = p; else if (!d.gh) { d = null; return; } }
      if (!d.gh) { d.pc.classList.remove('cb-anim'); d.pc.style.removeProperty('transform'); d.gh = makeGhost(d.pc); }
      d.moved = true; if (d.pc.isConnected) d.pc.classList.add('cb-lift');
      d.gh.el.style.transform = `translate(${e.clientX - d.gh.cx}px,${e.clientY - d.gh.cy}px) scale(1.08)`;
      setHover(at(e.clientX, e.clientY));
    });
    const end = (e, cancel) => {
      if (!d || (e && e.pointerId !== d.id)) return;
      const g = d; d = null; setHover(null);
      if (window.__cbLog) window.__cbPending = performance.now();
      if (!g.moved) { if (g.wasSel && !cancel) o.tap(g.s); return; }
      const to = cancel ? null : at(e.clientX, e.clientY);
      if (to && to !== g.s) { S(board).skip = { from: g.s, to }; if (!g.wasSel || isSel(g.s) || true) drop(g.s, to); }
      // not moved by the tool (illegal, refused, or still waiting): slide back home
      const home = board.querySelector(`[data-s="${g.s}"]`), pc = home && pieceOf(home);
      const stayed = pc && keyOf(pc) === keyOf(g.pc) && (pc === g.pc || !to);
      board.querySelectorAll('.cb-lift').forEach(x => { if (x !== pc || !stayed) x.classList.remove('cb-lift'); });
      const gh = g.gh;
      if (!stayed) { if (gh) gh.el.remove(); return; }
      S(board).skip = null;
      if (!gh || reduce()) { if (gh) gh.el.remove(); pc.classList.remove('cb-lift'); return; }
      // not moved by the tool (illegal, refused, or still waiting): the copy slides back home
      const r = pc.getBoundingClientRect();
      gh.el.classList.add('cb-back'); gh.el.getBoundingClientRect();
      gh.el.style.transform = `translate(${r.left + r.width / 2 - gh.cx}px,${r.top + r.height / 2 - gh.cy}px)`;
      let fin = false; const done = () => { if (fin) return; fin = true; gh.el.remove(); pc.classList.remove('cb-lift'); };
      gh.el.addEventListener('transitionend', done); setTimeout(done, MOVE_MS + 60);
    };
    board.addEventListener('pointerup', e => end(e, false));
    board.addEventListener('pointercancel', e => end(e, true));
    board.addEventListener('lostpointercapture', e => { if (d && d.moved) end(e, false); else if (d) d = null; });
    // keyboard: Enter / Space on a focused square fires click with detail 0
    board.addEventListener('click', e => {
      if (e.detail !== 0) return;
      const q = e.target.closest('[data-s]'); if (!q) return;
      const H = S(board).hist; if (H && H.idx !== null) { H.exit(); toast(board, 'Volver a la posición actual.'); return; }
      const why = o.blocked && o.blocked(); if (why) { toast(board, why); return; }
      o.tap(q.dataset.s);
    });
    board.addEventListener('contextmenu', e => { if (d) e.preventDefault(); });
    // En el celular el clic llega recién al levantar el dedo. Si la jugada abrió algo encima del tablero (elegir la pieza al coronar), ese clic caía ahí y lo cerraba.
    let propio = false;
    document.addEventListener('pointerdown', e => { propio = board.contains(e.target); }, true);
    document.addEventListener('click', e => {
      if (!propio || !e.detail) return;
      propio = false;
      if (!(board.contains(e.target) && e.target.closest('[data-s]'))) { e.preventDefault(); e.stopPropagation(); }
    }, true);
  }

  // ---------- history: step back through the jugadas anteriores ----------
  const boards = [];
  function history(board, o) {
    const H = { idx: null, fens: [], lasts: [], sans: [], busy: false };
    S(board).hist = H; boards.push(board);
    const bar = document.createElement('div'); bar.className = 'cb-hbar'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Jugadas anteriores');
    bar.innerHTML = '<button type="button" data-h="first" aria-label="Posición inicial" title="Posición inicial (Home)">\u23EE</button>' +
      '<button type="button" data-h="back" aria-label="Jugada anterior" title="Jugada anterior (\u2190)">\u25C0</button>' +
      '<button type="button" data-h="fwd" aria-label="Jugada siguiente" title="Jugada siguiente (\u2192)">\u25B6</button>' +
      '<button type="button" data-h="live" class="cb-live" aria-label="Volver a la posición actual" title="Posición actual (Fin)">Ahora</button>' +
      '<span class="cb-hlab" aria-live="polite"></span>';
    const anchor = o.after || board.parentElement;
    anchor.insertAdjacentElement('afterend', bar);
    const lab = bar.querySelector('.cb-hlab');
    async function load() {
      let L = o.line ? o.line() : null; if (L && typeof L.then === 'function') L = await L;
      if (!L || !L.start || !window.Chess) return false;
      const c = new window.Chess(L.start); const fens = [c.fen()], lasts = [null], sans = [];
      for (const san of L.sans || []) { const m = c.move(san, { sloppy: true }); if (!m) break; fens.push(c.fen()); lasts.push({ from: m.from, to: m.to }); sans.push(m.san); }
      H.fens = fens; H.lasts = lasts; H.sans = sans; return fens.length > 1;
    }
    function label() {
      const on = H.idx !== null; bar.classList.toggle('on', on); board.classList.toggle('cb-past', on);
      const n = H.fens.length - 1;
      bar.querySelector('[data-h="fwd"]').disabled = !on;
      bar.querySelector('[data-h="live"]').disabled = !on;
      bar.querySelector('[data-h="back"]').disabled = on && H.idx === 0;
      bar.querySelector('[data-h="first"]').disabled = on && H.idx === 0;
      if (!on) { lab.textContent = ''; return; }
      const back = n - H.idx;
      const san = H.idx > 0 ? H.sans[H.idx - 1] : '';
      const no = H.idx > 0 ? (() => { const pf = H.fens[H.idx - 1].split(' '); return pf[5] + (pf[1] === 'w' ? '.' : '...'); })() : '';
      lab.textContent = (H.idx === 0 ? 'Inicio' : no+' '+san)+' · '+back+' atrás';
    }
    function go(i) {
      const n = H.fens.length - 1;
      if (i === null || i >= n) { H.idx = null; o.show(null, null); label(); return; }
      i = Math.max(0, i);
      const prev = H.idx === null ? n : H.idx; H.idx = i;
      o.show(H.fens[i], H.lasts[i]); label();
      if (window.ChessSound && i !== prev) { try { const k = i > prev ? i : prev, san = H.sans[k - 1]; if (san) window.ChessSound.move({ san, color: H.fens[k - 1].split(' ')[1] }, o.yo ? o.yo() : undefined); } catch (_) { } }
    }
    // key presses that arrive while the moves are still loading are queued, never dropped
    H.q = [];
    function step(cmd) { H.q.push(cmd); if (!H.busy) run(); }
    async function run() {
      H.busy = true;
      try { while (H.q.length) await step1(H.q.shift()); } finally { H.busy = false; }
    }
    async function step1(cmd) {
      {
        if (H.idx === null) { if (cmd === 'fwd' || cmd === 'live') return; if (!(await load())) { toast(board, 'Esta posición no tiene jugadas anteriores.'); return; } }
        const n = H.fens.length - 1, cur = H.idx === null ? n : H.idx;
        if (cmd === 'back') go(cur - 1); else if (cmd === 'fwd') go(cur + 1); else if (cmd === 'first') go(0); else go(null);
      }
    }
    H.exit = () => { if (H.idx !== null) go(null); };
    H.step = step; H.o = o;
    bar.addEventListener('click', e => { const b = e.target.closest('[data-h]'); if (b) step(b.dataset.h); });
    label();
    return { exit: H.exit, step, viewing: () => H.idx !== null, bar };
  }
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const k = { ArrowLeft: 'back', ArrowRight: 'fwd', Home: 'first', End: 'live' }[e.key]; if (!k) return;
    const t = e.target; if (t && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName))) return;
    const b = boards.find(x => x.isConnected && x.offsetParent !== null && S(x).hist && (!S(x).hist.o.keys || S(x).hist.o.keys(k)));
    if (!b) return;
    e.preventDefault(); S(b).hist.step(k);
  });

  // moves.json (built by shared/build_gamemoves.py): {game key: "san san ...", alias: key}
  const movesCache = {};
  function gameKey(url) {
    if (!url) return null;
    let m = /lichess\.org\/(?:game\/)?([A-Za-z0-9]{8})/.exec(url); if (m) return m[1];
    m = /chess\.com\/game\/(?:live|daily)\/([^/#?]+)/.exec(url); return m ? m[1] : null;
  }
  // the game moves that lead to `fen`, from the start of the game: {start, sans}, or null
  async function gameLine(keyOrUrl, fen, file) {
    file = file || 'moves.json';
    if (!movesCache[file]) movesCache[file] = fetch(file).then(r => r.ok ? r.json() : {}).catch(() => ({}));
    const M = await movesCache[file];
    const k = M[keyOrUrl] !== undefined ? keyOrUrl : gameKey(keyOrUrl);
    let mv = k ? M[k] : null;
    if (mv && !mv.includes(' ') && M[mv] !== undefined) mv = M[mv]; // alias -> game key
    if (!mv) return null;
    const p = fen.split(' '), n = (+p[5] - 1) * 2 + (p[1] === 'b' ? 1 : 0);
    const sans = mv.split(' ').slice(0, n);
    if (sans.length !== n) return null;
    const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    if (window.Chess) { // the moves must really lead to this position
      const c = new window.Chess(start); for (const x of sans) if (!c.move(x, { sloppy: true })) return null;
      if (c.fen().split(' ')[0] !== p[0]) return null;
    }
    return { start, sans };
  }

  window.CB = { patch, input, toast, history, gameKey, gameLine };
})();
