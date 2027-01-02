// Pegasus, el caballo del logo. Vive en la barra (v2.js) y salta al lugar donde hay algo para decir: la guía, un aviso, el análisis.
// No escribe textos: cada página muestra el suyo y le deja un lugar al lado. Si se apaga en Ajustes, queda quieto en el logo.
// Con la opción de reducir movimiento no salta ni se mueve: aparece en el lugar.
window.journeyPegasus = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const ORO = '#f0d08c', CUERPO = '#ddc389';
  const el = (n, a = {}, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p && p.appendChild(e); return e; };
  const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = p => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);

  // Las expresiones, dibujadas sobre maia.svg (caja 180x160). Cada parte: [nombre, d, relleno, trazo, grosor, opacidad].
  const SKY0 = 'M129 18a3 3 0 1 0 6 0a3 3 0 1 0 -6 0ZM149.5 30a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0ZM163.5 56a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0ZM152.5 86a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0ZM20 112a2 2 0 1 0 4 0a2 2 0 1 0 -4 0Z';
  const T = '#141815';
  const POSES = {
    idle: { body: 'M56 132C57 112 89 102 96 76C88 81 82 85 72 85L57 98L45 94L42 83L69 45L70 21L85 38C125 41 148 74 140 132Z', mane: 'M96 36C126 44 146 76 138 132H124C131 88 120 54 96 36Z', cheek: 'M97 76Q104 67 105 60',
      sky: [['constellation', 'M18 40l22-14M132 18l22 12 12 26-10 30'], ['stars', 'M15.5 40a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0ZM36.5 26a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0Z' + SKY0]],
      face: [['eye', 'M63 62Q70 70 78 62', 'none', T, 4], ['nostril', 'M48.6 83a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0Z', T]] },
    talk: { body: 'M56 132C56 111 87 101 93 73C85 79 79 83 69 84L55 100L42 94L39 79L66 42L64 17L82 36C123 38 148 74 140 132Z', mane: 'M93 34C125 42 146 76 138 132H124C131 88 119 52 93 34Z', cheek: 'M94 73Q101 65 102 57',
      sky: [['constellation', 'M18 40l22-14M132 18l22 12 12 26-10 30'], ['stars', 'M15.5 40a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0ZM36.5 26a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0Z' + SKY0]],
      face: [['eye', 'M58.2 59a5.8 5.8 0 1 0 11.6 0a5.8 5.8 0 1 0 -11.6 0Z', T], ['nostril', 'M45.4 78a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0 -5.2 0Z', T], ['mouth', 'M40 84Q51 85 59 83Q56 91 42 93Z', T], ['voice', 'M17 70L26 74M12 85H23M18 100L27 95', 'none', '#e6be72', 3.6]] },
    think: { body: 'M56 132C59 116 91 110 99 84C92 90 86 95 77 97L64 114L51 110L46 98L66 54L81 29L85 47C126 48 148 78 140 132Z', mane: 'M97 44C129 51 146 80 138 132H124C131 92 121 61 97 44Z', cheek: 'M100 84Q106 75 106 68',
      sky: [['constellation', 'M132 18l22 12 12 26-10 30'], ['stars', 'M11.6 39a3.4 3.4 0 1 0 6.8 0a3.4 3.4 0 1 0 -6.8 0ZM26.7 34a4.3 4.3 0 1 0 8.6 0a4.3 4.3 0 1 0 -8.6 0ZM43.8 29a5.2 5.2 0 1 0 10.4 0a5.2 5.2 0 1 0 -10.4 0Z' + SKY0]],
      face: [['eye', 'M62 74L78 73Q72 76 71 80Q63 82 62 74Z', T], ['brow', 'M65 68L78 62', 'none', T, 3.6], ['nostril', 'M52.5 98a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0Z', T]] },
    happy: { body: 'M56 132C57 109 94 97 98 71C89 75 80 78 70 77L50 86L39 80L37 69L70 36L61 13L84 31C126 38 148 72 140 132Z', mane: 'M96 30C128 41 146 76 138 132H124C132 86 121 51 96 30Z', cheek: 'M99 71Q105 64 107 56',
      sky: [['constellation', 'M18 40L38 23M132 18l22 12 12 26-10 30'], ['stars', 'M18 33q1 6 7 7q-6 1 -7 7q-1 -6 -7 -7q6 -1 7 -7ZM38 11q1 11 12 12q-11 1 -12 12q-1 -11 -12 -12q11 -1 12 -12ZM129 18a3 3 0 1 0 6 0a3 3 0 1 0 -6 0ZM154 18q1 11 12 12q-11 1 -12 12q-1 -11 -12 -12q11 -1 12 -12ZM163.5 56a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0ZM152.5 86a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0ZM20 112a2 2 0 1 0 4 0a2 2 0 1 0 -4 0Z']],
      face: [['eye', 'M57 56Q65 42 73 56', 'none', T, 4.6], ['nostril', 'M42.6 69a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0Z', T], ['mouth', 'M42 77Q54 84 62 73', 'none', T, 3.3]] },
    oops: { body: 'M56 132C63 111 102 105 110 78C101 83 95 86 85 85L73 96L61 92L58 81L79 42L105 25L100 40C136 49 149 81 140 132Z', mane: 'M111 40C138 53 147 85 138 132H124C131 91 126 62 111 40Z', cheek: 'M111 78Q118 70 118 63',
      sky: [['constellation', 'M132 18l22 12 12 26-10 30'], ['stars', SKY0]],
      face: [['eye', 'M76 61a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z', T], ['glint', 'M78.6 58a3.4 3.4 0 1 0 6.8 0a3.4 3.4 0 1 0 -6.8 0Z', '#ddc389'], ['brow', 'M82 46Q89 41 96 47', 'none', T, 3.4], ['nostril', 'M63.5 81a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0Z', T], ['alert', 'M34 27L50 44M58 15L62 35M20 53L42 58', 'none', '#e6be72', 4.6]] },
  };
  const NUM = /-?\d*\.?\d+/g, nums = d => d.match(NUM).map(Number), fillT = (d, n) => { let i = 0; return d.replace(NUM, () => n[i++].toFixed(1)); };
  const TG = {};
  for (const m in POSES) { TG[m] = {}; for (const p of ['body', 'mane', 'cheek']) TG[m][p] = nums(POSES[m][p]); }
  const aj = window.ChessJourney?.ajustes,
    activo = () => aj?.get('pegasus') !== false,
    quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches,
    caja = e => e.getBoundingClientRect();

  // El dibujo: una caja de 24x24 como los íconos; las estrellas se salen de la caja.
  const cuerpo = document.createElement('span');
  cuerpo.style.cssText = 'position:relative;display:block;width:100%;height:100%;pointer-events:none';
  cuerpo.setAttribute('aria-hidden', 'true');
  const svg = el('svg', { viewBox: '0 0 24 24', fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  svg.style.cssText = 'display:block;width:100%;height:100%;overflow:visible';
  cuerpo.append(svg);
  const gAll = el('g', {}, svg);
  const gM = el('g', { transform: 'translate(12 22.5) scale(.156) translate(-100 -149)' }, gAll); // caja de 180x160 del dibujo
  const gSky = el('g', {}, gM), gHead = el('g', {}, gM);
  const morph = { body: el('path', { fill: CUERPO }, gHead), mane: el('path', { fill: '#b7985a' }, gHead), cheek: el('path', { stroke: T, 'stroke-width': 2 }, gHead) };
  const CUR = {}, W = {}, OV = {};
  for (const p in morph) CUR[p] = nums(POSES.idle[p]);
  for (const m in POSES) {
    W[m] = m === 'idle' ? 1 : 0;
    const sky = el('g', {}, gSky), face = el('g', {}, gHead), o = (OV[m] = { sky, face, stars: [], parts: {} });
    POSES[m].sky.forEach(([n, d]) => {
      if (n === 'constellation') el('path', { d, stroke: CUERPO, 'stroke-width': 1, opacity: 0.5 }, sky);
      else d.split('Z').filter(Boolean).forEach(x => o.stars.push(el('path', { d: x + 'Z', fill: ORO }, sky)));
    });
    POSES[m].face.forEach(([n, d, f, st, sw]) => (o.parts[n] = el('path', { d, fill: f || 'none', stroke: st || 'none', 'stroke-width': sw || 0 }, face)));
  }
  el('path', { fill: CUERPO, stroke: CUERPO, 'stroke-width': 2, d: 'M50 136h98l6 7H44ZM38 149h122' }, gM);
  // La burbujita con un signo: su manera de reaccionar, sin palabras.
  const emo = document.createElement('span');
  emo.style.cssText = 'position:absolute;left:62%;top:-34%;box-sizing:border-box;display:flex;align-items:center;justify-content:center;background:#1d221d;border:1px solid #e6be72;border-radius:999px;color:#e6be72;font:600 11px/1 DM,system-ui,sans-serif;opacity:0';
  cuerpo.append(emo);
  // En el aire va en una capa fija, encima de todo; al llegar queda dentro de la página, así acompaña al texto si la página se mueve.
  const vuelo = document.createElement('div');
  vuelo.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483000;pointer-events:none';

  const S = { mood: 'idle', hop: null, landT: -1e9, burstT: -1e9, shakeT: -1e9, nodT: -1e9, popT: -1e9, talkT1: -1e9, emo: null, hasta: 0, last: 0, anda: false };
  let casa = null,
    lugar = null,
    donde = null, // dónde se lo vio por última vez fuera del logo: desde ahí salta de vuelta aunque su lugar ya se haya cerrado
    vigia = 0,
    vuelta = 0;

  function dibujar(t, fijo) {
    const dt = fijo ? 1e6 : Math.min(100, Math.max(0, t - S.last));
    S.last = t;
    const lado = cuerpo.offsetWidth || 32, big = clamp((lado - 22) / 10);
    // El salto: se agacha, sale estirado, cae y se asienta.
    let sq = 0, rot = 0, lift = 0;
    if (S.hop) {
      const h = S.hop, p = (t - h.t0) / h.dur;
      if (!h.a || !h.hacia.isConnected) llegar();
      else if (p < 0) sq = -0.2 * ease(clamp(1 - (h.t0 - t) / 190));
      else if (p >= 1) llegar(), (S.landT = t);
      else {
        const b = caja(h.hacia), dy = b.bottom - h.a.bottom, ey = dy > 0 ? p * p : 1 - (1 - p) * (1 - p), w = lerp(h.a.width, b.width, ease(p)),
          x = lerp(h.a.left + h.a.width / 2, b.left + b.width / 2, p), y = lerp(h.a.bottom, b.bottom, ey) - h.h * 4 * p * (1 - p);
        Object.assign(vuelo.style, { left: x - w / 2 + 'px', top: y - w + 'px', width: w + 'px', height: w + 'px' });
        sq = p < 0.12 ? lerp(-0.2, 0.14, p / 0.12) : lerp(0.14, 0, (p - 0.12) / 0.88);
        rot = (b.left - h.a.left > 0 ? 1 : -1) * 5 * Math.sin(Math.PI * 2 * p) * clamp(Math.abs(b.left - h.a.left) / 80);
      }
    }
    const tl = t - S.landT;
    if (tl >= 0 && tl < 700) sq += -0.34 * Math.exp(-tl / 110) * Math.sin(tl / 52);
    const tb = t - S.burstT;
    if (tb >= 0 && tb < 460) { const p = tb / 460; lift = 3.2 * 2 * p * (1 - p); sq += 0.08 * Math.sin(Math.PI * p); }
    else if (tb >= 460 && tb < 1000) sq += -0.2 * Math.exp(-(tb - 460) / 100) * Math.sin((tb - 460) / 50);
    const tp = t - S.popT;
    if (tp >= 0 && tp < 300) { const p = tp / 300; lift += 5 * 2 * p * (1 - p); }
    else if (tp >= 300 && tp < 900) sq += -0.24 * Math.exp(-(tp - 300) / 100) * Math.sin((tp - 300) / 50);
    if (fijo) sq = rot = lift = 0;
    // La expresión: el cuerpo se deforma hacia la pose y los rasgos se funden.
    const habla = !fijo && S.mood === 'talk' && t < S.talkT1, target = S.mood === 'talk' && !habla ? 'idle' : S.mood, kp = 1 - Math.exp(-dt / 75);
    for (const p in morph) {
      const c = CUR[p], g = TG[target][p];
      for (let i = 0; i < c.length; i++) c[i] = lerp(c[i], g[i], kp);
      morph[p].setAttribute('d', fillT(POSES.idle[p], c));
    }
    const burst = tb >= 0 && tb < 1100 ? Math.sin(Math.PI * clamp(tb / 1100)) : 0;
    for (const m in OV) {
      const w = (W[m] = lerp(W[m], m === target ? 1 : 0, kp)), o = OV[m];
      o.face.setAttribute('opacity', w.toFixed(3));
      o.sky.setAttribute('opacity', (w * big).toFixed(3));
      if (w > 0.02)
        o.stars.forEach((e, i) => {
          let tw = fijo ? 0.9 : 0.72 + 0.28 * Math.sin(t / 620 + i * 1.9);
          if (!fijo && m === 'think' && i < 3) tw = 0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(t / 300 - i * 0.9)), 2);
          e.setAttribute('opacity', clamp(tw * (1 + burst * 0.4)).toFixed(3));
        });
    }
    const env = habla ? clamp((S.talkT1 - t) / 150) : 0;
    OV.talk.parts.mouth.setAttribute('transform', 'translate(0 84) scale(1 ' + (0.4 + 0.6 * Math.abs(Math.sin(t / 150))).toFixed(3) + ') translate(0 -84)');
    OV.talk.parts.voice.setAttribute('opacity', (env * (0.55 + 0.45 * Math.sin(t / 120))).toFixed(3));
    const al = t - S.shakeT;
    OV.oops.parts.alert.setAttribute('opacity', (!fijo && al >= 0 && al < 1500 ? clamp(al / 60) * clamp((1500 - al) / 300) : 0).toFixed(3));
    // La cabeza sube y baja derecha: nunca se inclina.
    const nodP = t - S.nodT, nod = !fijo && nodP >= 0 && nodP < 800 ? 5 * Math.sin((Math.PI * 2 * nodP) / 380) * Math.exp(-nodP / 360) : 0,
      shake = !fijo && al >= 0 && al < 500 ? Math.sin(al / 28) * 0.9 * Math.exp(-al / 150) : 0,
      sube = env * 1.4 * Math.sin(t / 170);
    gHead.setAttribute('transform', `translate(${(shake * 6).toFixed(2)} ${(nod + sube).toFixed(2)})`);
    // Mira hacia la derecha, hacia el texto.
    gAll.setAttribute('transform', 'translate(12 22.5) rotate(' + rot.toFixed(2) + ') scale(' + (-(1 - sq * 0.65)).toFixed(3) + ' ' + (1 + sq).toFixed(3) + ') translate(-12 ' + (-22.5 - lift).toFixed(2) + ')');
    if (S.emo) {
      const m = S.emo, a = t - m.t0, inn = fijo ? 1 : clamp(a / 200), out = m.t1 ? 1 - clamp((t - m.t1) / 200) : 1, d = Math.max(17, lado * 0.5);
      emo.textContent = m.g === '…' ? '.'.repeat(fijo ? 3 : 1 + (Math.floor(a / 320) % 3)) : m.g;
      Object.assign(emo.style, { width: d + 'px', height: d + 'px', fontSize: d * 0.58 + 'px', opacity: (inn * out).toFixed(3), transform: 'scale(' + (0.6 + 0.4 * inn) * (1 + 0.7 * Math.sin(Math.PI * inn) * (1 - inn)) + ')' });
      if (m.t1 && out <= 0) S.emo = null;
    } else emo.style.opacity = 0;
  }
  // Corre solo mientras hay algo que mover; en el logo y tranquilo, queda dibujado y nada más.
  function andar(ms = 1200) {
    if (quieto()) return dibujar(performance.now(), true);
    S.hasta = Math.max(S.hasta, performance.now() + ms);
    if (S.anda) return;
    S.anda = true;
    S.last = performance.now();
    const f = t => {
      dibujar(t);
      if (t < S.hasta || S.hop || lugar !== casa) requestAnimationFrame(f);
      else (S.anda = false), dibujar(t, true);
    };
    requestAnimationFrame(f);
  }
  function llegar() {
    const h = S.hop;
    S.hop = null;
    vuelo.remove();
    (h.hacia.isConnected ? h.hacia : casa)?.append(cuerpo);
    if (!h.hacia.isConnected) lugar = casa;
    if (lugar === casa) animo('idle');
    else donde = caja(cuerpo);
  }
  function animo(m, g) {
    if (!POSES[m]) m = 'idle';
    const t = performance.now();
    S.mood = m;
    if (m === 'happy') S.burstT = t;
    if (m === 'oops') S.shakeT = t;
    if (m === 'talk') S.talkT1 = t + 1400;
    S.emo = g ? { g, t0: t, t1: g === '…' ? 0 : t + 2400 } : S.emo && !S.emo.t1 ? { ...S.emo, t1: t } : S.emo;
    andar(g ? 2800 : 1700);
  }
  // Va a un lugar: una cajita vacía con su tamaño, al lado del texto. Salta si se ven los dos extremos; si no, aparece.
  function mover(hacia, capa) {
    clearTimeout(vuelta);
    if (S.hop) llegar();
    if (lugar === hacia && cuerpo.parentNode === hacia) return;
    const viejo = lugar, b = caja(hacia), t = performance.now();
    let a = cuerpo.isConnected ? caja(cuerpo) : null;
    // Su lugar se cerró (la guía, la línea): vuelve saltando desde donde estaba.
    if (!a?.width && hacia === casa && donde) a = donde;
    lugar = hacia;
    donde = null;
    // El lugar que le hicieron al lado de un texto se cierra cuando se va.
    if (viejo?.className === 'pegaqui' && viejo !== hacia) Object.assign(viejo.style, { transition: quieto() ? 'none' : 'width .3s, margin .3s', width: 0, marginRight: 0 });
    if (quieto() || !a?.width || !b.width || a.bottom < 0 || a.top > innerHeight) {
      hacia.append(cuerpo);
      S.popT = t;
      if (hacia === casa) animo('idle');
      return andar();
    }
    const d = Math.hypot(b.left - a.left, b.top - a.top);
    Object.assign(vuelo.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
    (capa || document.body).append(vuelo);
    vuelo.append(cuerpo);
    S.hop = { t0: t + 190, dur: clamp(300 + d * 0.6, 340, 800), a, hacia, h: Math.min(clamp(d * 0.22, 14, 150), Math.max(0, Math.min(a.top, b.top) - 8)) };
    andar();
  }
  function volver() {
    clearInterval(vigia);
    if (casa && lugar !== casa) mover(casa);
  }
  // o: { animo, emo, ms (cuánto se queda; 4,5 s si no se dice), queda, capa (dónde volar si hay algo abierto encima), suave (no interrumpe si está ocupado) }
  function ir(hacia, o = {}) {
    if (!casa || !hacia || !activo() || (o.suave && lugar !== casa)) return false;
    mover(hacia, o.capa);
    animo(o.animo || 'talk', o.emo);
    // Si su lugar desaparece (cambió la pantalla), vuelve al logo.
    clearInterval(vigia);
    vigia = setInterval(() => {
      if (lugar === casa) return clearInterval(vigia);
      if (S.hop) return;
      if (cuerpo.isConnected && hacia.getClientRects().length) donde = caja(cuerpo);
      else volver();
    }, 250);
    // Cuando termina, vuelve al logo. queda: se queda mientras su lugar siga abierto (la guía).
    if (!o.queda) vuelta = setTimeout(volver, o.ms || 4500);
    return true;
  }
  // Le hace lugar al principio de un texto y va ahí. una: no más de una vez por día con esa clave.
  function junto(texto, o = {}) {
    if (!texto || !casa || !activo() || (o.suave && lugar !== casa)) return false;
    if (o.una) {
      const hoy = new Date().toDateString(), k = 'cj-pegasus-' + o.una;
      if (localStorage.getItem(k) === hoy) return false;
      localStorage.setItem(k, hoy);
    }
    const s = document.createElement('span'), t = o.lado || 30;
    s.className = 'pegaqui';
    s.style.cssText = `display:inline-block;flex:none;width:${t}px;height:${t}px;vertical-align:middle;margin:-8px 12px -4px 0`;
    texto.querySelector(':scope > .pegaqui')?.remove();
    texto.prepend(s);
    return ir(s, o);
  }
  return {
    // La barra le da su casa.
    casa(e) { casa = lugar = e; e.append(cuerpo); dibujar(performance.now(), true); },
    ir, junto, volver, animo: (m, g) => lugar !== casa && animo(m, g),
    asentir() { S.nodT = performance.now(); andar(); },
    get activo() { return !!casa && activo(); },
  };
})();
