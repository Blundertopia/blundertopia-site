// Panel «Entender el error»: frase causal, pregunta, comparación de líneas y regla.
// No toca la partida real: solo pide al tablero que muestre vistas (show) y las devuelve (show(null)).
(function () {
  'use strict'
  const css = `
.tutor{margin:10px 0 4px;font-size:16px;line-height:1.45}
.tutor[hidden]{display:none}
.tutor .tCause{margin:0 0 8px}
.tutor .tCause b{font-weight:600}
.tutor button{font:inherit;min-height:40px;min-width:40px;cursor:pointer;border-radius:var(--radius,2px)}
.tutor .tOpen{background:none;border:1px solid var(--line,#39413a);color:var(--mark,#e6be72);padding:6px 14px}
.tutor .tBox{border-top:1px solid var(--line,#39413a);margin-top:8px;padding-top:10px}
.tutor .tSteps{display:flex;gap:14px;font-size:13px;color:var(--quiet,#aaaa9e);letter-spacing:.06em;text-transform:uppercase;margin-bottom:8px}
.tutor .tSteps [aria-current=step]{color:var(--mark,#e6be72)}
.tutor .tQ{font-weight:500;margin:0 0 8px}
.tutor .tOpts{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:8px}
.tutor .tOpts button{background:var(--surface,#29302a);border:1px solid var(--line,#39413a);color:inherit;padding:6px 14px}
.tutor .tOpts button[data-state=ok]{border-color:var(--right,#6eb4a4);color:var(--right,#6eb4a4)}
.tutor .tOpts button[data-state=no]{border-color:var(--wrong,#d26f55);color:var(--wrong,#d26f55);opacity:.75}
.tutor .tMsg{min-height:1.45em;margin:0 0 8px}
.tutor .tMsg[data-tone=ok]{color:var(--right,#6eb4a4)}
.tutor .tMsg[data-tone=no]{color:var(--wrong,#d26f55)}
.tutor .tRow{display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:space-between}
.tutor .tLink{background:none;border:0;color:var(--quiet,#aaaa9e);padding:4px 8px}
.tutor .tLink:hover,.tutor .tOpts button:hover,.tutor .tTabs button:hover{color:var(--mark,#e6be72)}
.tutor .tMain{background:var(--mark,#e6be72);color:#141815;border:0;padding:6px 16px;font-weight:600}
.tutor .tTabs{display:flex;gap:4px;border-bottom:1px solid var(--line,#39413a);margin-bottom:8px}
.tutor .tTabs button{background:none;border:0;border-bottom:2px solid transparent;color:var(--quiet,#aaaa9e);padding:4px 10px}
.tutor .tTabs button[aria-selected=true]{color:var(--mark,#e6be72);border-bottom-color:var(--mark,#e6be72)}
.tutor .tTabs button:disabled{opacity:.45;cursor:default}
.tutor .tMoves{display:flex;flex-wrap:wrap;gap:2px;margin-bottom:6px}
.tutor .tMoves button{background:none;border:0;color:#aaaa9e;padding:2px 8px;font-variant-numeric:tabular-nums}
.tutor .tMoves button[aria-current=true]{color:var(--mark,#e6be72);background:#e6be7217}
.tutor .tNote{min-height:2.9em;margin:0 0 6px}
.tutor .tRule h4{font:500 22px/1.2 News,serif;margin:0 0 6px;color:var(--mark,#e6be72)}
.tutor .tRule p{margin:0 0 10px}
.tutor :focus-visible{outline:3px solid var(--mark,#e6be72);outline-offset:2px}
body.tutorOpen #pauseWhy,body.tutorOpen #pauseLine,body.tutorOpen .pauseNav{display:none!important}
@media(prefers-reduced-motion:no-preference){.tutor .tBox{animation:tutorIn .18s ease-out}@keyframes tutorIn{from{opacity:0;transform:translateY(4px)}}}
`
  function el(tag, attrs, ...kids) {
    const e = document.createElement(tag)
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'class') e.className = v
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v)
      else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v)
    }
    for (const k of kids) if (k != null) e.append(k)
    return e
  }
  const COLORS = { rival: '#c04a2c', mine: '#3b66a3', solution: '#1f8574' }

  function create(host, opts) {
    if (!document.getElementById('tutorStyle')) document.head.append(el('style', { id: 'tutorStyle' }, css))
    const root = el('div', { class: 'tutor', hidden: true })
    host.append(root)
    let R = null, step = 0, tab = 'mine', idx = -1, altShown = false, open = false, answered = false
    const me = () => R.me

    function view() {
      if (!open || step !== 2) return opts.show(null)
      const line = R.lines[tab]
      if (!line.length) return opts.show(null)
      const frame = idx >= 0 ? line[idx] : null
      const next = line[idx + 1]
      const kind = !next ? null : tab === 'alt' && idx === -1 ? 'solution' : next.move.color === me() ? 'mine' : 'rival'
      opts.show({
        fen: frame ? frame.fen : R.fen,
        last: frame ? [frame.move.from, frame.move.to] : null,
        move: frame ? frame.move : null,
        arrow: next ? { from: next.move.from, to: next.move.to, kind, color: COLORS[kind], own: kind !== 'rival' } : null
      })
    }
    function render() {
      root.replaceChildren()
      if (!R) { root.hidden = true; return }
      root.hidden = false
      root.append(el('p', { class: 'tCause', role: 'status' }, R.phrase))
      if (!open) {
        root.append(el('button', { class: 'tOpen', type: 'button', onclick: () => { open = true; step = R.question ? 1 : 2; render(); focusFirst() } }, R.status === 'sin_evidencia' ? 'Comparar las líneas' : 'Entender el error'))
        return
      }
      const box = el('div', { class: 'tBox' })
      const names = ['Pregunta', 'Comparar', 'Recordar']
      box.append(el('div', { class: 'tSteps' }, ...names.map((n, i) => el('span', { 'aria-current': step === i + 1 ? 'step' : false }, (i + 1) + ' · ' + n))))
      if (step === 1) box.append(...question())
      if (step === 2) box.append(...compare())
      if (step === 3) box.append(...remember())
      root.append(box)
      view()
    }
    function focusFirst() { const b = root.querySelector('.tBox button'); if (b) b.focus({ preventScroll: true }) }

    function question() {
      const q = R.question
      const msg = el('p', { class: 'tMsg', 'aria-live': 'polite' })
      const buttons = q.options.map(o => el('button', { type: 'button', onclick: e => pick(o, e.currentTarget) }, o.label))
      function pick(o, b) {
        if (answered) return
        if (q.valid.includes(o.label)) {
          answered = true
          b.dataset.state = 'ok'
          msg.dataset.tone = 'ok'
          msg.textContent = q.open ? 'Es la que eligió el motor.' : 'Correcto.'
          buttons.forEach(x => { if (x !== b) x.disabled = true })
          next.hidden = false; next.focus({ preventScroll: true })
        } else {
          b.dataset.state = 'no'; b.disabled = true
          msg.dataset.tone = 'no'
          msg.textContent = 'No. ' + q.hint
          if (buttons.filter(x => !x.disabled).length === 1) { answered = true; next.hidden = false }
        }
      }
      const next = el('button', { class: 'tMain', type: 'button', hidden: !answered, onclick: () => { step = 2; tab = 'mine'; idx = -1; render(); focusFirst() } }, 'Comparar →')
      return [el('p', { class: 'tQ' }, q.text), el('div', { class: 'tOpts' }, ...buttons), msg,
        el('div', { class: 'tRow' }, el('button', { class: 'tLink', type: 'button', onclick: () => { step = 2; render(); focusFirst() } }, 'Saltar pregunta'), next)]
    }
    function compare() {
      const line = R.lines[tab]
      const altLabel = altShown && R.lines.alt.length ? 'Alternativa · ' + R.lines.alt[0].move.san : 'Alternativa'
      const tabs = el('div', { class: 'tTabs', role: 'tablist' },
        el('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === 'mine'), onclick: () => { tab = 'mine'; idx = -1; render() } }, 'Tu jugada · ' + R.attempt),
        el('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === 'alt'), disabled: !R.lines.alt.length && !opts.needAlt, onclick: switchAlt }, altLabel))
      const moves = el('div', { class: 'tMoves', 'aria-label': 'Jugadas de la línea' },
        el('button', { type: 'button', 'aria-current': String(idx === -1), onclick: () => { idx = -1; render() } }, 'Inicio'),
        ...line.map((f, i) => el('button', { type: 'button', 'aria-current': String(i === idx), onclick: () => { idx = i; render() } }, f.move.san)))
      const text = idx === -1
        ? (tab === 'mine' ? 'Posición antes de tu jugada. La flecha azul es tu intento.' : 'Misma posición inicial. La flecha verde es la alternativa.')
        : R.notes[tab][idx]
      const nav = el('div', { class: 'tRow' },
        el('span', null,
          el('button', { class: 'tLink', type: 'button', 'aria-label': 'Paso anterior', disabled: idx < 0, onclick: () => { idx--; render() } }, '←'),
          el('button', { class: 'tLink', type: 'button', 'aria-label': 'Paso siguiente', disabled: idx >= line.length - 1, onclick: () => { idx++; render() } }, '→')),
        el('button', { class: 'tMain', type: 'button', onclick: () => { step = 3; render(); focusFirst() } }, 'Qué recordar →'))
      return [tabs, moves, el('p', { class: 'tNote', 'aria-live': 'polite' }, text), nav]
    }
    async function switchAlt() {
      if (!R.lines.alt.length && opts.needAlt) {
        const t = root.querySelector('.tTabs button:last-child')
        if (t) t.textContent = 'Calculando…'
        const r = await opts.needAlt()
        if (!R || !r) { render(); return }
        R = r
      }
      altShown = true; tab = 'alt'; idx = -1; render()
    }
    function remember() {
      return [el('div', { class: 'tRule' }, el('h4', null, R.concept), el('p', null, R.rule)),
        el('div', { class: 'tRow' },
          el('button', { class: 'tLink', type: 'button', onclick: () => { open = false; render(); opts.show(null) } }, 'Cerrar'),
          opts.practice ? el('button', { class: 'tMain', type: 'button', onclick: () => { const f = opts.practice; close(); f() } }, 'Probar de memoria') : null)]
    }
    function load(result) {
      R = result && result.phrase ? result : null
      step = 0; tab = 'mine'; idx = -1; altShown = false; open = false; answered = false
      render()
    }
    function close() { R = null; open = false; render(); opts.show(null) }
    return { load, close, isOpen: () => !!R && open, root }
  }
  window.ChessTutor = { create }
})()
