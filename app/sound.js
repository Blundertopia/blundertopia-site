/*cj-restyled*/
/* Blundertopia sound effects. One shared module for every tool with a board.
   Every sound is synthesized in the browser (Web Audio buffers built from sine partials): no audio files,
   nothing copied from any site. Four sets to choose from: Clásico (the default), Madera, Nítido, Suave.
   Use: <script src="sound.js?v=es4" data-tool="my-tool"></script>, then
     ChessSound.move(m, yo)  chess.js move object (or a SAN string): move, capture, check, castle or promotion.
                             yo tells a check we give from one we receive: the user's colour ('w' or 'b', compared
                             with the colour of the move), or true (our move) or false (the rival's). Without it, or
                             with ChessSound.yo unset, a check sounds as one we give.
     ChessSound.play(name)   'move' 'tap' 'capture' 'check' 'checked' 'castle' 'promote' 'correct' 'wrong' 'lowtime' 'notify'
                             'end' 'win' 'loss' 'draw' 'start'
     ChessSound.end(result)  'win' | 'loss' | 'draw' (anything else plays a neutral game-end sound)
   Volume, mute and set are one setting for the whole app (ChessJourney.ajustes, 'sonido'), changed in Ajustes
   (local/v2.js). A page without that menu gets a small speaker button; data-slot="#someId" puts it in an element.
   Every page loads this one file. */
(function () {
  'use strict';
  if (window.ChessSound) return;
  const me = document.currentScript || {};
  const ds = me.dataset || {};
  const TOOL = ds.tool || (location.pathname.split('/').filter(Boolean).pop() || 'tool');
  const KEY = 'snd:' + TOOL, SHARED = window.ChessJourney && window.ChessJourney.ajustes;
  let cfg = { vol: 0.8, mute: false, set: 'clasico' };
  try { Object.assign(cfg, (SHARED && SHARED.get('sonido')) || JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { }
  if (!/^(clasico|wood|clean|soft)$/.test(cfg.set)) cfg.set = 'clasico';
  const save = () => { if (SHARED) return SHARED.set('sonido', Object.assign({}, cfg)); try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) { } };

  // Clásico became the default on 2026-12: whoever still had the old default (Madera) moves to it once, and can go back in Ajustes.
  if (!cfg.gen) { if (cfg.set === 'wood') cfg.set = 'clasico'; cfg.gen = 2; if (SHARED ? SHARED.get('sonido') : localStorage.getItem(KEY)) save(); }

  let ctx = null, master = null;
  function init() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch (e) { return null; }
    master = ctx.createGain(); master.gain.value = cfg.vol;
    master.connect(ctx.destination);
    return ctx;
  }
  function unlock() { if (init() && ctx.state === 'suspended') ctx.resume().catch(() => { }); }
  // The device takes a moment to open. The first sound waits for it, up to 1.2 s; later than that it is dropped, not played late.
  function whenReady(fn) {
    if (ctx.state === 'running') return fn();
    const asked = performance.now();
    ctx.resume().then(() => { if (performance.now() - asked < 1200) fn(); }).catch(() => { });
  }
  // Opened with the page, so it is ready for the first move if the browser allows sound here.
  if (!cfg.mute) addEventListener('load', unlock);
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => window.addEventListener(ev, unlock, { capture: true, passive: true }));

  // ---- sound design: every sound is a short buffer, computed once, from decaying sine partials ----
  // A partial is [frequency Hz, amplitude, decay seconds]; a hit is a set of partials plus a tiny click.
  // No noise is used, so the sounds stay clean (no hiss), and each buffer is normalised to a set peak.
  const SR = () => ctx.sampleRate;
  function render(events, peak) {
    // events: [{t, parts:[[f,a,d]], click, glide}] ; t in seconds
    let len = 0; events.forEach(e => e.parts.forEach(p => { len = Math.max(len, e.t + p[2] * 7); }));
    const n = Math.ceil((len + 0.01) * SR()), buf = ctx.createBuffer(1, n, SR()), d = buf.getChannelData(0);
    for (const e of events) {
      const i0 = Math.floor(e.t * SR());
      for (const [f, a, dec] of e.parts) {
        const m = Math.min(n - i0, Math.ceil(dec * 7 * SR())), w = 2 * Math.PI * f / SR(), g = e.glide || 0;
        let ph = 0;
        for (let i = 0; i < m; i++) {
          const t = i / SR(), att = Math.min(1, i / (0.0012 * SR()));
          ph += w * (1 + g * Math.exp(-t / 0.02));
          d[i0 + i] += a * att * Math.exp(-t / dec) * Math.sin(ph);
        }
      }
      if (e.click) { // a 2 ms raised-cosine tick for the contact
        const m = Math.floor(0.002 * SR());
        for (let i = 0; i < m && i0 + i < n; i++) d[i0 + i] += e.click * Math.sin(Math.PI * i / m) * Math.sin(2 * Math.PI * 3200 * i / SR());
      }
    }
    let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(d[i]));
    if (pk > 0) for (let i = 0; i < n; i++) d[i] *= peak / pk;
    return buf;
  }
  const hit = (t, parts, click, k) => ({ t, parts: parts.map(([f, a, dd]) => [f * (k || 1), a, dd]), click });
  const tone = (t, f, dec, a) => ({ t, parts: [[f, a || 1, dec], [f * 2, (a || 1) * 0.08, dec * 0.5]] });
  const SETS = {
    clasico: { name: 'Clásico' },
    wood: { name: 'Madera', move: [[535, 1, .019], [934, .62, .012], [292, .48, .032], [1610, .36, .008], [2570, .21, .004]], click: .26 },
    clean: { name: 'Nítido', move: [[1650, 1, 0.011], [3300, 0.12, 0.005]], click: 0.15 },
    soft: { name: 'Suave', move: [[480, 1, 0.035], [910, 0.45, 0.022], [1520, 0.15, 0.012]], click: 0 }
  };
  function designs(set) {
    const S = SETS[set] || SETS.wood, mv = S.move, c = S.click;
    return {
      move: [[hit(0, mv, c)], 0.55],
      tap: [[hit(0, mv.slice(0, 2), c * 0.5, 1.15)], 0.28],
      capture: [[hit(0, mv, c * 1.4, 1.12), hit(0.022, mv, c, 0.94)], 0.7],
      castle: [[hit(0, mv, c), hit(0.1, mv, c, 0.9)], 0.55],
      check: [[hit(0, mv, c), tone(0.03, 1568, 0.09, 0.5)], 0.55],
      checked: [[hit(0, mv, c), tone(0.03, 988, 0.09, 0.5)], 0.55],
      promote: [[hit(0, mv, c), tone(0.05, 1319, 0.06, 0.4), tone(0.12, 1760, 0.09, 0.4)], 0.55],
      correct: [[tone(0, 1047, 0.07), tone(0.085, 1568, 0.12)], 0.4],
      wrong: [[tone(0, 392, 0.06), tone(0.1, 311, 0.09)], 0.42],
      lowtime: [[tone(0, 2093, 0.012), tone(0.14, 2093, 0.012)], 0.35],
      notify: [[tone(0, 1319, 0.1)], 0.3],
      start: [[tone(0, 784, 0.07), tone(0.08, 1175, 0.1)], 0.35],
      win: [[tone(0, 784, 0.07), tone(0.09, 988, 0.07), tone(0.18, 1175, 0.07), tone(0.27, 1568, 0.18)], 0.42],
      loss: [[tone(0, 587, 0.09), tone(0.13, 494, 0.09), tone(0.26, 392, 0.2)], 0.42],
      draw: [[tone(0, 880, 0.1), tone(0.14, 880, 0.16)], 0.38],
      end: [[tone(0, 784, 0.1), tone(0.12, 1175, 0.18)], 0.38]
    };
  }
  // ---- Clásico: a short, dry knock. One fast pulse that falls in pitch plus a quiet body, nothing above 1.3 kHz, no click.
  // A partial is [frequency Hz, amplitude, decay seconds, starting frequency]; k moves the pitch, d stretches the decay.
  // Levels follow measured loudness (A-weighted, loudest 100 ms), not peak: the peak beside each sound makes them all equally loud,
  // with the lower knocks 4 dB under and tap 8 dB under. A new sound needs its peak worked out the same way.
  /*clasico*/
  const knock = (t, k, d, g) => ({ t, g: g || 1, p: [[580 * k, 1, .0023 * d, 760 * k], [520 * k, .08, .01 * d], [650 * k, .08, .009 * d], [860 * k, .064, .007 * d], [1250 * k, .028, .005 * d]] });
  const low = t => knock(t, .8, 1.3);
  const note = (t, f, dec, g) => ({ t, g: g || 1, att: .003, p: [[f, 1, dec], [f * 2, .05, dec * .5]] });
  const take = [{ t: 0, g: 1, p: [[720, .8, .0039, 880], [1000, 1, .00585], [1520, .75, .00325, 1840], [496, .24, .0104]] },
    { t: .034, g: .42, p: [[680, 1, .0039, 800], [1360, .6, .00325], [448, .24, .0117]] }];
  const CLASICO = {
    move: [[knock(0, 1, 1)], .900], move2: [[low(0)], .578], tap: [[knock(0, 1, .8)], .385],
    capture: [take, .62], castle: [[low(0), knock(.11, .736, 1.3)], .649],
    check: [[low(0), knock(.075, 1.08, 1, .75)], .509], checked: [[low(0), knock(.085, .56, 1.9, 1.1)], .507],
    promote: [[low(0), knock(.075, 1, 1, .7), knock(.15, 1.25, 1, .7)], .529], lowtime: [[knock(0, 1.5, .8), knock(.14, 1.5, .8)], .540],
    correct: [[note(0, 880, .05, .8), note(.09, 1319, .11)], .126], wrong: [[note(0, 494, .06), note(.12, 392, .1)], .238],
    win: [[note(0, 659, .06, .8), note(.1, 784, .06, .8), note(.2, 988, .06, .85), note(.31, 1319, .2)], .123],
    loss: [[note(0, 659, .08, .9), note(.15, 554, .08, .9), note(.31, 440, .2)], .186],
    draw: [[note(0, 784, .08), note(.14, 784, .12)], .133], end: [[note(0, 880, .08), note(.13, 659, .12)], .165],
    notify: [[note(0, 988, .09)], .131], start: [[note(0, 659, .06, .8), note(.09, 988, .1)], .144]
  };
  function wave(events, sr) {
    let len = 0; events.forEach(e => e.p.forEach(p => { len = Math.max(len, e.t + p[2] * 7); }));
    const d = new Float32Array(Math.ceil((len + .01) * sr));
    for (const e of events) {
      const i0 = Math.floor(e.t * sr), na = (e.att || 0) * sr;
      for (const [f, a, dec, f0] of e.p) {
        const m = Math.min(d.length - i0, Math.ceil(dec * 7 * sr));
        let ph = 0;
        for (let i = 0; i < m; i++) {
          const t = i / sr, att = i < na ? Math.sin(Math.PI / 2 * i / na) ** 2 : 1;
          d[i0 + i] += e.g * a * att * Math.exp(-t / dec) * Math.sin(ph);
          ph += 2 * Math.PI * (f + ((f0 || f) - f) * Math.exp(-t / .002)) / sr;
        }
      }
    }
    return d;
  }
  /*fin*/
  function render2(events, peak) {
    const d = wave(events, SR()), buf = ctx.createBuffer(1, d.length, SR());
    let pk = 0; for (let i = 0; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i]));
    for (let i = 0; i < d.length; i++) d[i] *= peak / pk;
    buf.getChannelData(0).set(d);
    return buf;
  }
  let bufs = null, bufSet = null;
  function getBuf(name) {
    if (bufSet !== cfg.set) { bufs = {}; bufSet = cfg.set; }
    if (!bufs[name]) {
      const D = (cfg.set === 'clasico' ? CLASICO : designs(cfg.set))[name]; if (!D) return null;
      bufs[name] = cfg.set === 'clasico' ? render2(D[0], D[1]) : render(D[0], D[1]);
    }
    return bufs[name];
  }
  const MOVES = { move: 1, tap: 1, capture: 1, castle: 1, check: 1, checked: 1, promote: 1 };
  const SOUNDS = Object.fromEntries(Object.keys(designs('wood')).map(k => [k, t => {
    // In Clásico no two moves in a row need sound alike: half are the short knock, half the lower one.
    const b = getBuf(k === 'move' && cfg.set === 'clasico' && Math.random() < .5 ? 'move2' : k); if (!b) return;
    const src = ctx.createBufferSource(); src.buffer = b;
    if (MOVES[k]) src.playbackRate.value = (cfg.set === 'clasico' ? .985 : .97) + Math.random() * (cfg.set === 'clasico' ? .03 : .06); // no two moves sound identical
    src.connect(master); src.start(t);
  }]));

  const last = {};
  function play(name) {
    if (cfg.mute || cfg.vol <= 0 || !SOUNDS[name]) return;
    if (!init()) return;
    const now = performance.now();
    if (last[name] && now - last[name] < 40) return; // no double hits
    last[name] = now;
    if (window.__chessSoundLog) window.__chessSoundLog.push(name); // test hook
    whenReady(() => { try { SOUNDS[name](ctx.currentTime + 0.01); } catch (e) { } });
  }
  // chess.js move object (old or new API) or SAN string -> sound name
  let yo = null;
  function kind(m, who) {
    if (!m) return null;
    const san = typeof m === 'string' ? m : (m.san || '');
    const fl = typeof m === 'string' ? '' : (m.flags || '');
    if (san.indexOf('#') >= 0 || san.indexOf('+') >= 0) {
      if (who == null) who = yo;
      const mine = typeof who === 'boolean' ? who : who && m.color ? m.color === who : true;
      return mine ? 'check' : 'checked';
    }
    if (/[kq]/.test(fl) || /^O-O/.test(san) || /^0-0/.test(san)) return 'castle';
    if (fl.indexOf('p') >= 0 || (m && m.promotion) || /=[QRBN]/.test(san)) return 'promote';
    if (/[ce]/.test(fl) || san.indexOf('x') >= 0 || (m && m.captured)) return 'capture';
    return 'move';
  }
  function move(m, who) { const k = kind(m, who); if (k) play(k); return k; }
  function end(result) { play(result === 'win' || result === 'loss' || result === 'draw' ? result : 'end'); }

  // ---- settings control ----
  const ICON_ON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  const ICON_OFF = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  let btn, pop, rng, muteB;
  function paint() {
    if (!btn) return;
    const off = cfg.mute || cfg.vol <= 0;
    btn.innerHTML = off ? ICON_OFF : ICON_ON;
    btn.setAttribute('aria-label', off ? 'Sonido apagado. Abrir ajustes' : 'Ajustes de sonido');
    btn.title = off ? 'Sonido apagado' : 'Sonido ' + Math.round(cfg.vol * 100) + '%';
    if (muteB) { muteB.textContent = cfg.mute ? 'Activar sonido' : 'Silenciar'; muteB.setAttribute('aria-pressed', String(cfg.mute)); }
    if (rng) rng.value = Math.round(cfg.vol * 100);
    if (pop) pop.querySelectorAll('[data-set]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.set === cfg.set)));
    if (master) master.gain.value = cfg.vol;
  }
  function mount() {
    if (btn || !document.body || window.journeyMenu) return;
    const css = document.createElement('style');
    css.textContent = '.cs-snd{position:fixed;right:12px;bottom:12px;z-index:9000;font:13px/1.3 system-ui,sans-serif}' +
      '.cs-snd.in{position:relative;right:auto;bottom:auto;display:inline-block}' +
      '.cs-snd>button{width:34px;height:34px;border-radius:50%;border:1px solid rgba(255,255,255,.18);background:rgba(15,18,21,.82);color:#e6dfd0;cursor:pointer;display:grid;place-items:center;padding:0;opacity:.75}' +
      '.cs-snd>button:hover,.cs-snd>button:focus-visible{opacity:1;outline:2px solid #e6be72;outline-offset:1px}' +
      '.cs-pop{position:absolute;right:0;bottom:42px;background:#141815;color:#e6dfd0;border:1px solid rgba(255,255,255,.15);border-radius:6px;padding:10px 12px;width:220px;box-shadow:0 8px 24px rgba(0,0,0,.45)}' +
      '.cs-snd.in .cs-pop{bottom:auto;top:40px}' +
      '.cs-pop b{display:block;margin-bottom:6px}.cs-pop input{width:100%;accent-color:#e6be72}' +
      '.cs-pop .r{display:flex;gap:6px;margin-top:8px}.cs-pop .r button{flex:1;border-radius:6px;border:1px solid rgba(255,255,255,.2);background:#29302a;color:#e6dfd0;padding:5px 6px;cursor:pointer;font:inherit}' +
      '.cs-pop .r button:hover{border-color:#e6be72}.cs-pop .st{margin:0 0 8px}.cs-pop .st button[aria-pressed=true]{background:#e6be72;border-color:#e6be72;color:#251b05;font-weight:600}.cs-pop small{display:block;opacity:.65;margin-top:6px}';
    document.head.appendChild(css);
    const wrap = document.createElement('div'); wrap.className = 'cs-snd';
    btn = document.createElement('button'); btn.type = 'button'; btn.setAttribute('aria-haspopup', 'true'); btn.setAttribute('aria-expanded', 'false');
    pop = document.createElement('div'); pop.className = 'cs-pop'; pop.hidden = true;
    pop.innerHTML = '<b>Sonido</b><div class="r st">' + Object.entries(SETS).map(([k, v]) => '<button type="button" data-set="' + k + '">' + v.name + '</button>').join('') + '</div>' +
      '<label>Volume <input type="range" min="0" max="100" step="5"></label>' +
      '<div class="r"><button type="button" data-a="mute"></button><button type="button" data-a="test">Probar</button></div>';
    rng = pop.querySelector('input'); muteB = pop.querySelector('[data-a=mute]');
    pop.querySelectorAll('[data-set]').forEach(b => b.addEventListener('click', () => { cfg.set = b.dataset.set; cfg.mute = false; save(); paint(); ['move', 'capture', 'check'].forEach((n, i) => setTimeout(() => play(n), i * 380)); }));
    rng.addEventListener('input', () => { cfg.vol = rng.value / 100; if (cfg.vol > 0) cfg.mute = false; save(); paint(); });
    rng.addEventListener('change', () => play('move'));
    muteB.addEventListener('click', () => { cfg.mute = !cfg.mute; if (!cfg.mute && cfg.vol <= 0) cfg.vol = 0.5; save(); paint(); if (!cfg.mute) play('notify'); });
    pop.querySelector('[data-a=test]').addEventListener('click', () => {
      ['move', 'capture', 'check', 'castle', 'correct', 'wrong'].forEach((n, i) => setTimeout(() => play(n), i * 420));
    });
    btn.addEventListener('click', e => { e.stopPropagation(); pop.hidden = !pop.hidden; btn.setAttribute('aria-expanded', String(!pop.hidden)); });
    document.addEventListener('click', e => { if (!pop.hidden && !wrap.contains(e.target)) { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); } });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.focus(); } });
    wrap.appendChild(pop); wrap.appendChild(btn);
    const slot = ds.slot && document.querySelector(ds.slot);
    if (slot) { wrap.classList.add('in'); slot.appendChild(wrap); } else document.body.appendChild(wrap);
    paint();
  }
  if (ds.ui !== 'off') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount(); }

  window.ChessSound = {
    play, move, end, kind, mount,
    get volume() { return cfg.vol; }, set volume(v) { cfg.vol = Math.max(0, Math.min(1, +v || 0)); save(); paint(); },
    get muted() { return cfg.mute; }, set muted(v) { cfg.mute = !!v; save(); paint(); },
    names: Object.keys(SOUNDS), sets: Object.keys(SETS), setNames: Object.values(SETS).map(s => s.name),
    get yo() { return yo; }, set yo(v) { yo = v === 'w' || v === 'b' ? v : null; },
    get set() { return cfg.set; }, set set(v) { if (SETS[v]) { cfg.set = v; save(); paint(); } }
  };
})();
