// Un tablero: se crea una vez por pantalla y después solo se actualiza, así las piezas se deslizan.
const VACIO = '8/8/8/8/8/8/8/8',
  INI = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
class Tablero {
  constructor(el, mover) {
    this.el = el;
    this.mover = mover;
    this.p = [];
    this.sel = null;
    el.className = 'tab';
    el.setAttribute('role', 'group');
    el.setAttribute('aria-label', 'Tablero');
    el.innerHTML =
      Array.from({ length: 64 }, (_, i) => `<i class="${(i + (i >> 3)) % 2 ? 'd' : 'l'}"><b></b><u></u><em></em></i>`).join('') + '<svg viewBox="0 0 80 80"></svg>';
    this.c = [...el.querySelectorAll('i')];
    this.svg = el.lastChild;
    el.onpointerdown = e => {
      const s = this.en(e);
      if (!s || !this.o.legales) return;
      const mias = this.o.legales.filter(m => m.startsWith(s));
      if (this.sel && this.sel !== s && this.ir(this.sel + s)) return;
      if (!mias.length) {
        this.sel = null;
        return this.marcar();
      }
      this.ya = this.sel === s;
      this.sel = s;
      this.marcar();
      const p = this.p.find(p => p.s === s);
      if (p) {
        this.dr = { p, s };
        p.e.classList.add('drag');
        el.setPointerCapture(e.pointerId);
      }
    };
    el.onpointermove = e => {
      if (!this.dr) return;
      const r = el.getBoundingClientRect(),
        w = r.width / 8;
      this.dr.mv = 1;
      this.dr.p.e.style.transform = `translate(${e.clientX - r.left - w / 2}px,${e.clientY - r.top - w / 2}px)`;
    };
    el.onpointerup = e => {
      const d = this.dr;
      if (!d) return;
      this.dr = null;
      const s = this.en(e);
      d.p.e.classList.remove('drag');
      if (s && s !== d.s && this.ir(d.s + s)) return;
      this.poner(d.p);
      if (s === d.s && this.ya && !d.mv) {
        this.sel = null;
        this.marcar();
      }
    };
    el.onpointercancel = () => {
      if (this.dr) {
        this.dr.p.e.classList.remove('drag');
        this.poner(this.dr.p);
        this.dr = null;
      }
    };
  }
  en(e) {
    const r = this.el.getBoundingClientRect(),
      x = Math.floor(((e.clientX - r.left) / r.width) * 8),
      y = Math.floor(((e.clientY - r.top) / r.height) * 8);
    return x < 0 || y < 0 || x > 7 || y > 7 ? null : this.cas(x, y);
  }
  cas(x, y) {
    return this.o.gira ? FIL[7 - x] + (y + 1) : FIL[x] + (8 - y);
  }
  xy(s) {
    const f = FIL.indexOf(s[0]),
      r = +s[1];
    return this.o.gira ? [7 - f, r - 1] : [f, 8 - r];
  }
  ir(u) {
    const m = this.o.legales.find(m => m === u || m === u + 'q' || (m.startsWith(u) && m.length === 5));
    if (!m) return false;
    this.sel = null;
    this.mover(m);
    document.dispatchEvent(new Event('cj-jugada'));
    return true;
  }
  poner(p) {
    const [x, y] = this.xy(p.s);
    p.e.style.transform = `translate(${x * 100}%,${y * 100}%)`;
  }
  // o: fen, gira, ult (uci), flechas [[uci,color]], legales [uci], pista (casilla), marca {s,t,c}, calor {casilla:n}, tips {casilla: ficha}
  ver(o) {
    this.o = o;
    const q = {};
    let i = 0;
    for (const ch of o.fen.split(' ')[0].replace(/\//g, '')) {
      if (ch > '0' && ch < '9') i += +ch;
      else {
        q[FIL[i & 7] + (8 - (i >> 3))] = (ch < 'a' ? 'w' : 'b') + ch.toLowerCase();
        i++;
      }
    }
    const libre = [];
    for (const p of this.p) {
      if (q[p.s] === p.t) delete q[p.s];
      else libre.push(p);
    }
    const u = o.ult || '';
    for (const s in q) {
      let k = libre.findIndex(p => p.t === q[s] && u.slice(0, 2) === p.s);
      if (k < 0) k = libre.findIndex(p => p.t === q[s]);
      if (k >= 0) {
        libre[k].s = s;
        libre.splice(k, 1);
        delete q[s];
      }
    }
    for (const p of libre) {
      p.e.remove();
      this.p.splice(this.p.indexOf(p), 1);
    }
    for (const s in q) {
      const e = document.createElement('div');
      e.className = 'pz burnett ' + q[s];
      this.el.insertBefore(e, this.svg);
      this.p.push({ s, t: q[s], e });
    }
    this.p.forEach(p => this.poner(p));
    if (this.sel && !(o.legales || []).some(m => m.startsWith(this.sel))) this.sel = null;
    this.marcar();
  }
  marcar() {
    const o = this.o,
      u = o.ult || '',
      max = o.calor ? Math.max(1, ...Object.values(o.calor)) : 1;
    this.c.forEach((c, i) => {
      const x = i & 7,
        y = i >> 3,
        s = this.cas(x, y);
      c.className = ((x + y) % 2 ? 'd' : 'l') + (u && (u.slice(0, 2) === s || u.slice(2, 4) === s) ? ' h' : '') + (this.sel === s || o.pista === s ? ' s' : '');
      c.children[0].textContent = x ? '' : s[1];
      c.children[1].textContent = y < 7 ? '' : s[0];
      const v = o.calor && o.calor[s];
      if (o.tips?.[s]) c.dataset.tip = o.tips[s];
      else delete c.dataset.tip;
      c.children[2].textContent = v || '';
      c.children[2].style.color = v && v / max > 0.64 ? '#16110a' : '';
      c.style.boxShadow = v ? `inset 0 0 0 100px color-mix(in srgb,var(--mal) ${Math.round(4 + (88 * v) / max)}%,transparent)` : '';
    });
    const P = (a, b) => {
      const [x, y] = this.xy(a),
        [z, w] = this.xy(b),
        dx = z - x,
        dy = w - y,
        L = Math.hypot(dx, dy) * 10,
        ux = (dx * 10) / L,
        uy = (dy * 10) / L,
        t = (l, k) => (x * 10 + 5 + ux * l - uy * k).toFixed(2) + ' ' + (y * 10 + 5 + uy * l + ux * k).toFixed(2),
        e = L - 1.2;
      return 'M' + [t(3, 0.8), t(e - 3.2, 0.8), t(e - 3.2, 2.1), t(e, 0), t(e - 3.2, -2.1), t(e - 3.2, -0.8), t(3, -0.8)].join('L') + 'Z';
    };
    let h = (o.flechas || [])
      .filter(f => f[0])
      .map(([m, c]) => `<path d="${P(m.slice(0, 2), m.slice(2, 4))}" fill="${c}" opacity=".85"/>`)
      .join('');
    if (this.sel && o.legales)
      h += [...new Set(o.legales.filter(m => m.startsWith(this.sel)).map(m => m.slice(2, 4)))]
        .map(s => {
          const [x, y] = this.xy(s),
            oc = this.p.some(p => p.s === s);
          return `<circle cx="${x * 10 + 5}" cy="${y * 10 + 5}" r="${oc ? 4.3 : 1.4}" fill="${oc ? 'none' : '#2b2a22'}" stroke="#2b2a22" stroke-width="${oc ? 0.8 : 0}" opacity=".75"/>`;
        })
        .join('');
    if (o.marca) {
      const [x, y] = this.xy(o.marca.s);
      h += `<g transform="translate(${Math.min(76.8, x * 10 + 9)} ${Math.max(3.2, y * 10 + 1)})"><circle r="2.7" fill="${o.marca.c}"/><text y="1.25" text-anchor="middle" font-family="DM" font-weight="800" font-size="3.5" fill="#1a1917">${o.marca.t}</text></g>`;
    }
    this.svg.innerHTML = h;
  }
}
