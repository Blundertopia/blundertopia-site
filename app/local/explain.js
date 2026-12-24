// Explicaciones con evidencia para Tu jugada y 20 sin errores.
// Separa los hechos (qué pasa en cada línea, comprobado con chess.js) de la redacción.
// Si no encuentra una causa comprobable devuelve status 'sin_evidencia'. No usa modelos ni internet.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { const C = require('../shared/chess.js').Chess; module.exports = factory(() => C) }
  else root.ChessExplain = factory(() => root.Chess)
})(typeof self !== 'undefined' ? self : this, function (ChessRef) {
  'use strict'
  const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
  const ORDER = { p: 1, n: 3, b: 3.1, r: 5, q: 9, k: 100 }
  const NAME = { p: 'peón', n: 'caballo', b: 'alfil', r: 'torre', q: 'dama', k: 'rey' }
  const FEM = { r: true, q: true }
  const the = t => (FEM[t] ? 'la ' : 'el ') + NAME[t]
  const one = t => (FEM[t] ? 'una ' : 'un ') + NAME[t]
  const theAt = (t, sq) => the(t) + ' de ' + sq
  const other = c => (c === 'w' ? 'b' : 'w')
  const toMove = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
  const plural = (n, s, p) => (n === 1 ? s : p)

  // ---------- hechos ----------
  function play(fen, ucis, max) {
    const g = new (ChessRef())(fen), frames = []
    for (const u of (ucis || []).slice(0, max || 10)) {
      if (!u || u.length < 4) break
      const m = g.move(toMove(u))
      if (!m) break
      frames.push({ move: m, uci: u, fen: g.fen() })
    }
    return frames
  }
  function ledger(frames, me) {
    const lost = { w: [], b: [] }
    for (const { move: m } of frames) if (m.captured) lost[other(m.color)].push(m.captured)
    const sum = a => a.reduce((s, t) => s + VAL[t], 0)
    return { lost, net: sum(lost[other(me)]) - sum(lost[me]) }
  }
  function withTurn(fen, color) {
    const f = fen.split(' ')
    f[1] = color; f[3] = '-'
    return f.join(' ')
  }
  // Lo que ataca la pieza que está en sq si su dueño volviera a mover.
  function attacksFrom(fen, sq) {
    const g0 = new (ChessRef())(fen), p = g0.get(sq)
    if (!p) return []
    let g
    try { g = new (ChessRef())(withTurn(fen, p.color)) } catch (e) { return [] }
    return g.moves({ square: sq, verbose: true }).filter(m => m.captured)
      .map(m => ({ sq: m.to, type: m.captured }))
  }
  function givesCheck(m) { return /[+#]/.test(m.san) }
  // Intercambio estático en una casilla: material neto para el bando que mueve (0 si no le conviene capturar).
  function see(fen, sq) {
    const g = new (ChessRef())(fen), seq = []
    for (let i = 0; i < 16; i++) {
      const caps = g.moves({ verbose: true }).filter(m => m.to === sq && m.captured && !m.flags.includes('e'))
      if (!caps.length) break
      caps.sort((a, b) => ORDER[a.piece] - ORDER[b.piece])
      seq.push(VAL[caps[0].captured])
      g.move(caps[0])
    }
    let v = 0
    for (let i = seq.length - 1; i >= 0; i--) v = Math.max(0, seq[i] - v)
    return v
  }
  function pinned(fen, sq) {
    const g = new (ChessRef())(fen), p = g.get(sq)
    if (!p || p.type === 'k') return false
    g.remove(sq)
    try { return new (ChessRef())(withTurn(g.fen(), p.color)).in_check() } catch (e) { return false }
  }
  function pieces(fen, color) {
    const g = new (ChessRef())(fen), out = []
    const files = 'abcdefgh'
    g.board().forEach((row, r) => row.forEach((p, f) => {
      if (p && (!color || p.color === color)) out.push({ sq: files[f] + (8 - r), type: p.type, color: p.color })
    }))
    return out
  }
  function onlyPawns(fen) { return pieces(fen).every(p => p.type === 'p' || p.type === 'k') }
  function stepsToPromote(sq, color) { const r = +sq[1]; return color === 'w' ? 8 - r : r - 1 }
  function passed(fen, sq, color) {
    const f = sq.charCodeAt(0), r = +sq[1]
    return !pieces(fen, other(color)).some(p => p.type === 'p' && Math.abs(p.sq.charCodeAt(0) - f) <= 1 &&
      (color === 'w' ? +p.sq[1] > r : +p.sq[1] < r))
  }
  function legal(fen, u) { try { return !!new (ChessRef())(fen).move(toMove(u)) } catch (e) { return false } }
  function lastRecapture(frames) {
    const f = frames.at(-1)
    if (!f || !f.move.captured) return false
    const g = new (ChessRef())(f.fen)
    return g.moves({ verbose: true }).some(m => m.to === f.move.to && m.captured)
  }
  function matInBoth(lost, me) {
    // Quita lo que perdieron ambos lados (dama por dama, etc.) y deja la diferencia.
    const mine = lost[me].slice(), theirs = lost[other(me)].slice()
    const both = []
    for (let i = mine.length - 1; i >= 0; i--) {
      const j = theirs.indexOf(mine[i])
      if (j >= 0) { both.push(mine[i]); mine.splice(i, 1); theirs.splice(j, 1) }
    }
    return { both, mine, theirs }
  }
  const list = arr => arr.length <= 1 ? arr.join('') : arr.slice(0, -1).join(', ') + ' y ' + arr.at(-1)
  function lostText(types) {
    const count = {}
    types.forEach(t => count[t] = (count[t] || 0) + 1)
    return list(Object.entries(count).sort((a, b) => VAL[b[0]] - VAL[a[0]])
      .map(([t, n]) => n === 1 ? one(t) : n + ' ' + (t === 'p' ? 'peones' : NAME[t] + (t === 'r' ? 's' : t === 'q' ? 's' : 's'))))
  }

  // ---------- redacción de un paso ----------
  function note(frames, i, me) {
    const { move: m, fen } = frames[i]
    const mine = m.color === me
    const verb = (yo, el) => (mine ? yo : 'El rival ' + el)
    if (m.san.includes('#')) return verb('Das jaque mate', 'da jaque mate') + ' con ' + m.san + '.'
    if (m.flags.includes('k') || m.flags.includes('q')) return verb('Enrocás', 'enroca') + '.'
    if (m.promotion) return verb('Coronás', 'corona') + ' en ' + m.to + '.'
    let s
    if (m.captured) {
      const where = m.flags.includes('e') ? m.to[0] + m.from[1] : m.to
      s = verb('Capturás', 'captura') + ' ' + the(m.captured) + ' en ' + where + (givesCheck(m) ? ' con jaque.' : '.')
    } else if (givesCheck(m)) s = verb('Das jaque', 'da jaque') + ' con ' + m.san + '.'
    else {
      const prevFen = i ? frames[i - 1].fen : null
      const before = prevFen ? new Set(attacksFrom(withTurn(prevFen, m.color), m.from).map(a => a.sq)) : new Set()
      const hits = attacksFrom(fen, m.to).filter(a => a.type !== 'k' && !before.has(a.sq))
        .sort((a, b) => VAL[b.type] - VAL[a.type]).slice(0, 2)
      s = hits.length
        ? verb(`Con ${m.san} atacás`, 'ataca') + ` ${list(hits.map(h => theAt(h.type, h.sq)))}` + verb('', ` con ${m.san}`) + '.'
        : verb('Jugás ' + m.san, 'juega ' + m.san) + '.'
    }
    if (i === frames.length - 1 && frames.length > 1) {
      const { net } = ledger(frames, me)
      if (net) s += ' En esta línea ' + (net > 0 ? 'ganás' : 'perdés') + ' ' + Math.abs(net) + ' ' + plural(Math.abs(net), 'punto', 'puntos') + ' de material' + (lastRecapture(frames) ? ', aunque todavía queda una recaptura posible.' : '.')
      else if (frames.some(f => f.move.captured)) s += ' El material queda parejo en esta línea.'
    }
    return s
  }

  // ---------- opciones para preguntas ----------
  function distractMoves(fen, keep, n) {
    const g = new (ChessRef())(fen)
    const all = g.moves({ verbose: true }).filter(m => m.from + m.to !== keep.slice(0, 4))
    // Preferimos jugadas activas para que la pregunta no se responda sola.
    all.sort((a, b) => (+!!b.captured + +givesCheck(b)) - (+!!a.captured + +givesCheck(a)) || (a.san < b.san ? -1 : 1))
    const seen = new Set(), out = []
    for (const m of all) { if (seen.has(m.piece + m.to)) continue; seen.add(m.piece + m.to); out.push(m); if (out.length >= n) break }
    return out
  }
  function rotate(opts, seed) {
    const k = seed % opts.length
    return opts.slice(k).concat(opts.slice(0, k))
  }
  function seedOf(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h }

  const RULES = {
    mate: ['Antes de mover, mirá todos los jaques del rival', 'Si tu rey tiene pocas casillas libres, revisá cada jaque del rival antes de jugar.'],
    mate_perdido: ['Buscá primero los jaques', 'Cuando el rey rival tiene pocas casillas, probá primero cada jaque: alguno puede ser mate.'],
    colgada: ['Contá defensores antes de mover', 'Antes de soltar la pieza, mirá qué piezas tuyas quedan atacadas y cuántas veces están defendidas.'],
    cambio: ['Contá hasta la última captura', 'Antes de empezar cambios en una casilla, contá atacantes y defensores, incluidas las piezas que quedan detrás.'],
    doble: ['Mirá los ataques dobles del rival', 'Antes de mover, buscá desde qué casilla una pieza rival puede atacar dos cosas a la vez.'],
    oportunidad: ['Aprovechá las piezas clavadas o sin defensa', 'Si una pieza rival está clavada o mal defendida, buscá atacarla otra vez antes de hacer otra cosa.'],
    carrera: ['Frená el peón antes de correr', 'Antes de empujar tu peón, contá los turnos del rival y buscá dónde puede interceptarlo tu rey.'],
    amenaza: ['Mirá qué amenaza puede crear el rival', 'Antes de mover, preguntate qué jugada del rival ataca algo tuyo y si podés anticiparte con una amenaza propia.'],
    tablas: ['Dejale una salida al rey rival', 'Antes de encerrar al rey rival, comprobá que le quede alguna jugada legal o que esté en jaque.'],
    sin_evidencia: ['Compará las dos líneas', 'Cuando no está clara la causa, compará tu jugada con la alternativa paso a paso.']
  }

  // ---------- diagnóstico ----------
  function explain(input) {
    const { fen, me, attempt } = input
    const start = new (ChessRef())(fen)
    const tried = start.move(toMove(attempt))
    if (!tried) return { status: 'error', reason: 'Jugada ilegal' }
    const afterFen = start.fen()
    const mineLine = [{ move: tried, uci: attempt, fen: afterFen }].concat(play(afterFen, input.reply, 9))
    const altLine = play(fen, input.alt, 10)
    const best = altLine[0] || null
    const altIsAttempt = best && best.uci.slice(0, 4) === attempt.slice(0, 4)
    const mineL = ledger(mineLine, me), altL = altIsAttempt ? { net: 0, lost: { w: [], b: [] } } : ledger(altLine, me)
    const ev = { before: input.evBefore, after: input.evAfter }
    const R = { status: 'ok', me, fen, attempt: tried.san, lines: { mine: mineLine, alt: altIsAttempt ? [] : altLine }, evidence: {}, facts: [] }
    const seed = seedOf(fen + attempt)
    const finish = (motive, phrase, q, extra) => {
      R.motive = motive
      R.phrase = phrase
      R.question = q && q.options.length >= 2 ? q : null
      R.concept = RULES[motive][0]
      R.rule = RULES[motive][1]
      Object.assign(R, extra || {})
      R.notes = { mine: mineLine.map((_, i) => note(mineLine, i, me)), alt: R.lines.alt.map((_, i) => note(R.lines.alt, i, me)) }
      if (R.contrast) R.notes.alt[0] = R.notes.alt[0] + ' ' + R.contrast
      return R
    }
    const firstOpp = mineLine[1] || null

    if (altIsAttempt) {
      R.status = 'igual'
      return finish('sin_evidencia', tried.san + ' es la misma jugada que sugiere el motor.', null)
    }
    // 0. Tablas inmediatas: ahogado o repetición.
    if (start.in_draw() || start.in_stalemate()) {
      R.evidence = { draw: start.in_stalemate() ? 'ahogado' : 'tablas' }
      const phrase = start.in_stalemate()
        ? tried.san + ' deja al rey rival sin jugadas legales y sin jaque: es ahogado y son tablas.'
        : tried.san + ' lleva a tablas.'
      const q = start.in_stalemate() ? { text: 'Después de ' + tried.san + ', ¿qué jugadas legales le quedan al rival?', options: rotate([{ label: 'Ninguna' }, { label: 'Solo mover el rey' }], seed), valid: ['Ninguna'], hint: 'Revisá cada casilla a la que podría ir el rey rival y si alguna otra pieza rival puede moverse.' } : null
      return finish('tablas', phrase, q)
    }

    // 1. Mate en contra dentro de la línea.
    const mateIdx = mineLine.findIndex(f => f.move.color !== me && f.move.san.includes('#'))
    if (mateIdx > 0 || (ev.after && ev.after.mate && ev.after.mate < 0 && firstOpp)) {
      const mateMove = mateIdx > 0 ? mineLine[mateIdx].move : null
      const checks = new (ChessRef())(afterFen).moves({ verbose: true }).filter(givesCheck)
      R.evidence = { mateIn: mateIdx > 0 ? Math.ceil(mateIdx / 2) : Math.abs(ev.after.mate), mateMove: mateMove && mateMove.san }
      let q = null
      if (firstOpp && givesCheck(firstOpp.move) && checks.length >= 2) {
        const opts = [firstOpp.move].concat(checks.filter(c => c.san !== firstOpp.move.san).slice(0, 2))
        q = { text: 'Después de ' + tried.san + ', ¿con qué jaque empieza el ataque del rival?', options: rotate(opts.map(m => ({ label: m.san, uci: m.from + m.to + (m.promotion || '') })), seed), valid: [firstOpp.move.san], hint: 'Mirá las casillas a las que puede escapar tu rey y qué pieza rival las controla.' }
      }
      const phrase = mateMove
        ? (mateIdx === 1 ? 'Después de ' + tried.san + ', el rival da mate con ' + mateMove.san + '.' : 'Después de ' + tried.san + ', el rival tiene un ataque que termina en mate: ' + mineLine.slice(1, mateIdx + 1).map(f => f.move.san).join(' ') + '.')
        : 'Después de ' + tried.san + ', el rival tiene mate en ' + Math.abs(ev.after.mate) + '.'
      return finish('mate', phrase, q)
    }

    // 1b. Mate perdido: la alternativa da mate y tu jugada no.
    const altMate = altLine.findIndex(f => f.move.color === me && f.move.san.includes('#'))
    if ((altMate >= 0 || (ev.before && ev.before.mate > 0)) && !(ev.after && ev.after.mate > 0)) {
      const checks = new (ChessRef())(fen).moves({ verbose: true }).filter(givesCheck)
      const first = best && givesCheck(best.move) ? best.move : null
      R.evidence = { mateIn: altMate >= 0 ? Math.ceil((altMate + 1) / 2) : ev.before.mate }
      const q = first && checks.length >= 2 ? { text: 'En la posición inicial, ¿qué jaque deja al rey rival sin salida?', options: rotate([first].concat(checks.filter(c => c.san !== first.san).slice(0, 2)).map(m => ({ label: m.san })), seed), valid: [first.san], hint: 'Para cada jaque, mirá a qué casillas puede ir el rey rival y si alguna pieza puede tapar o capturar.' } : null
      return finish('mate_perdido', 'Tenías mate en ' + R.evidence.mateIn + ' y con ' + tried.san + ' se escapa.', q)
    }

    // 2. Material: lo que perdés en tu línea.
    const loss = -mineL.net
    const altGain = altL.net - Math.max(0, mineL.net)
    const capIdx = mineLine.findIndex((f, i) => i > 0 && f.move.color !== me && f.move.captured)
    if (loss >= 2 && capIdx > 0) {
      const cap = mineLine[capIdx].move
      const hedge = lastRecapture(mineLine) ? ' En esta línea queda una recaptura posible, por lo que el saldo final puede cambiar.' : ''
      const onSquare = f => f.move.captured && f.move.to === tried.to
      let run = 0
      for (let k = capIdx; mineLine[k] && onSquare(mineLine[k]); k++) run++
      const sameSquare = mineLine.slice(0, capIdx + 1).every(f => !f.move.captured || f.move.to === tried.to) &&
        mineLine[capIdx].move.to === tried.to && (tried.captured || run >= 3)
      let extra = ''
      if (altGain >= 2 && best) {
        const winCap = altLine.find(f => f.move.color === me && f.move.captured)
        if (winCap) extra = ' Además, en la posición había ' + one(winCap.move.captured) + ' rival en ' + winCap.move.to + (pinned(fen, winCap.move.to) ? ' clavado contra su rey' : '') + ' que se podía ganar.'
      }
      // Contraste: la misma respuesta en la alternativa.
      let contrast = ''
      if (best && !altIsAttempt) {
        const reply = mineLine[capIdx - (capIdx > 1 && mineLine[capIdx - 1].move.color !== me ? 1 : 0)]
        const u = reply.uci
        if (!legal(best.fen, u)) contrast = 'Así, ' + reply.move.san + ' ya no es posible.'
        else if (reply.move.captured && see(best.fen, reply.move.to) === 0) contrast = 'Así, ' + reply.move.san + ' ya no gana material.'
      }
      if (sameSquare) {
        // Una serie de capturas en la misma casilla.
        const seqEnd = mineLine.slice(0, capIdx + 1)
        let k = capIdx + 1
        while (mineLine[k] && mineLine[k].move.captured && mineLine[k].move.to === tried.to) { seqEnd.push(mineLine[k]); k++ }
        const L = ledger(seqEnd, me), parts = matInBoth(L.lost, me)
        const lastCapturer = seqEnd.filter(f => f.move.captured).at(-1).move.color
        R.evidence = { square: tried.to, captures: seqEnd.filter(f => f.move.captured).map(f => f.move.san), lostMine: L.lost[me], lostTheirs: L.lost[other(me)], last: lastCapturer === me ? 'vos' : 'rival' }
        let phrase
        if (seqEnd.length === 2 && tried.captured) phrase = tried.san + ' cambia tu ' + NAME[tried.piece] + ' por ' + one(tried.captured) + '.'
        else phrase = 'En ' + tried.to + ' el rival hace la última captura' + (parts.both.length ? ': cada lado pierde ' + lostText(parts.both) + ', y vos además perdés ' + lostText(parts.mine) + '.' : ': perdés ' + lostText(parts.mine) + '.')
        const q = { text: 'Si empiezan los cambios en ' + tried.to + ', ¿quién hace la última captura?', options: rotate([{ label: 'Vos' }, { label: 'El rival' }], seed), valid: [lastCapturer === me ? 'Vos' : 'El rival'], hint: 'Contá atacantes y defensores de ' + tried.to + '. Fijate también en las piezas que quedan detrás de otra en la misma línea.' }
        return finish('cambio', phrase + extra + hedge, q, { contrast })
      }
      // Ataque doble: una pieza rival ataca dos cosas y después gana una de ellas.
      for (let i = 1; i < mineLine.length; i++) {
        const f = mineLine[i]
        if (f.move.color === me) continue
        const hits = attacksFrom(f.fen, f.move.to).filter(a => a.type === 'k' || VAL[a.type] >= 3)
        if (hits.length < 2) continue
        const winIdx = mineLine.findIndex((g, j) => j > i && g.move.color !== me && g.move.from === f.move.to && g.move.captured && hits.some(h => h.sq === g.move.to))
        if (winIdx < 0) continue
        const won = mineLine[winIdx].move
        const opts = [f.move].concat(distractMoves(mineLine[i - 1].fen, f.uci, 2))
        R.evidence = { fork: f.move.san, targets: hits.map(h => h.type + h.sq), won: won.captured + won.to }
        const q = { text: 'Después de ' + tried.san + ', ¿qué jugada del rival ataca dos cosas a la vez?', options: rotate(opts.map(m => ({ label: m.san })), seed), valid: [f.move.san], hint: 'Buscá una pieza rival que pueda llegar a una casilla desde donde vea dos piezas tuyas, o tu rey y una pieza.' }
        const names = hits.slice().sort((a, b) => (b.type === 'k') - (a.type === 'k') || VAL[b.type] - VAL[a.type]).slice(0, 3).map(h => h.type === 'k' ? 'tu rey' : theAt(h.type, h.sq))
        return finish('doble', 'Después de ' + tried.san + ', ' + f.move.san + ' ataca ' + list(names) + ' a la vez, y después cae ' + the(won.captured) + '.' + extra + hedge, q, { contrast })
      }
      // Pieza que queda sin defensa suficiente.
      const attacked = pieces(afterFen, me).filter(p => p.type !== 'k')
        .map(p => ({ ...p, gain: see(afterFen, p.sq) })).filter(p => p.gain > 0)
      const target = { sq: cap.to, type: cap.captured }
      const valid = new Set(attacked.map(p => p.sq).concat(target.sq))
      let opts = attacked.slice(0, 3)
      if (!opts.some(p => p.sq === target.sq)) opts = [target].concat(opts).slice(0, 3)
      for (const p of pieces(afterFen, me)) { if (opts.length >= 3) break; if (p.type !== 'k' && !opts.some(o => o.sq === p.sq)) opts.push(p) }
      const wasSafe = (() => { const g = new (ChessRef())(fen); return g.get(target.sq) ? see(withTurn(fen, other(me)), target.sq) === 0 : true })()
      R.evidence = { won: target.type + target.sq, byMove: cap.san, movedPiece: tried.to === target.sq, wasSafeBefore: wasSafe, loss }
      const q = { text: 'Después de ' + tried.san + ', ¿qué pieza tuya puede ganar el rival?', options: rotate(opts.map(p => ({ label: theAt(p.type, p.sq), sq: p.sq })), seed), valid: [...valid].map(sq => opts.find(o => o.sq === sq)).filter(Boolean).map(o => theAt(o.type, o.sq)), hint: 'Para cada pieza tuya, contá cuántas veces la atacan y cuántas veces la defendés.' }
      let phrase
      if (tried.to === target.sq) phrase = tried.san + ' deja ' + theAt(target.type, target.sq) + ' sin defensa suficiente: el rival lo gana con ' + cap.san + '.'
      else if (wasSafe && capIdx === 1) phrase = tried.san + ' deja sin defensa suficiente ' + theAt(target.type, target.sq) + ': el rival lo captura con ' + cap.san + '.'
      else phrase = 'Después de ' + tried.san + ', el rival gana material: ' + cap.san + ' captura ' + theAt(target.type, target.sq) + '.'
      if (FEM[target.type]) phrase = phrase.replace(' lo gana', ' la gana').replace(' lo captura', ' la captura')
      return finish('colgada', phrase + extra + hedge, q, { contrast })
    }

    // 3. Carrera de peones en un final de reyes y peones.
    if (onlyPawns(fen)) {
      const promo = mineLine.find(f => f.move.color !== me && f.move.promotion)
      const runner = mineLine.slice(1).filter(f => f.move.color !== me && f.move.piece === 'p')
      if (promo || runner.length >= 2) {
        const pawnSq = (promo || runner[0]).move.from
        // Buscamos de dónde salió ese peón en la posición original.
        let origin = pawnSq
        for (let i = mineLine.length - 1; i >= 1; i--) { const m = mineLine[i].move; if (m.color !== me && m.piece === 'p' && m.to === origin) origin = m.from }
        const mine = pieces(afterFen, me).filter(p => p.type === 'p' && passed(afterFen, p.sq, me))
          .sort((a, b) => stepsToPromote(a.sq, me) - stepsToPromote(b.sq, me))[0]
        const stepsOpp = stepsToPromote(origin, other(me)), stepsMe = mine ? stepsToPromote(mine.sq, me) : null
        R.evidence = { theirPawn: origin, theirSteps: stepsOpp, myPawn: mine && mine.sq, mySteps: stepsMe, toMove: other(me) }
        const q = mine ? {
          text: 'Después de ' + tried.san + ', ¿qué peón puede llegar primero a la última fila?',
          options: rotate([{ label: 'El rival, el de ' + origin }, { label: 'El tuyo, el de ' + mine.sq }], seed),
          valid: [stepsOpp <= stepsMe ? 'El rival, el de ' + origin : 'El tuyo, el de ' + mine.sq],
          hint: 'Contá los avances que le faltan a cada peón. Después fijate quién mueve y si algún rey puede atraparlo.'
        } : { text: '¿Tu rey puede alcanzar el peón rival de ' + origin + ' antes de que corone?', options: rotate([{ label: 'Sí' }, { label: 'No' }], seed), valid: ['No'], hint: 'Contá las jugadas que necesita tu rey para llegar delante del peón y compará con los avances que le faltan.' }
        const av = n => n + ' ' + plural(n, 'avance', 'avances')
        let phrase = 'Con ' + tried.san + ', '
        if (mine && stepsMe === stepsOpp) phrase += 'tu peón de ' + mine.sq + ' y el rival de ' + origin + ' necesitan ' + av(stepsOpp) + ', pero ahora juega el rival.'
        else if (mine) phrase += 'el peón rival de ' + origin + ' necesita ' + av(stepsOpp) + ' y el tuyo de ' + mine.sq + ' ' + av(stepsMe) + '.'
        else phrase += 'el peón rival de ' + origin + ' necesita ' + av(stepsOpp) + '.'
        phrase += promo ? ' En esta línea corona antes y tu rey no llega a frenarlo.' : ' En esta línea el rival avanza su peón y tu rey no llega a tiempo.'
        return finish('carrera', phrase, q)
      }
    }

    // 4. Oportunidad perdida: la alternativa gana material y tu línea no pierde.
    if (altGain >= 2 && best) {
      const winCap = altLine.find(f => f.move.color === me && f.move.captured)
      if (winCap) {
        const t = { sq: winCap.move.to, type: winCap.move.captured }
        const pin = pinned(fen, t.sq)
        const loose = see(withTurn(fen, me), t.sq) > 0
        const opts = [t].concat(pieces(fen, other(me)).filter(p => p.type !== 'k' && p.sq !== t.sq && VAL[p.type] >= VAL[t.type] - 2).sort((a, b) => VAL[b.type] - VAL[a.type]).slice(0, 2))
        R.evidence = { target: t.type + t.sq, pinned: pin, loose, gain: altGain }
        const q = opts.length >= 2 ? { text: 'En la posición inicial, ¿qué pieza rival era vulnerable?', options: rotate(opts.map(p => ({ label: theAt(p.type, p.sq), sq: p.sq })), seed), valid: [theAt(t.type, t.sq)], hint: pin ? 'Buscá una pieza rival que no pueda moverse sin dejar a su rey en jaque.' : 'Contá atacantes y defensores de cada pieza rival.' } : null
        const why = pin ? 'estaba clavado contra su rey' : loose ? 'no tenía defensa suficiente' : 'se podía ganar con una secuencia forzada'
        let phrase = 'Con ' + tried.san + ' dejás pasar la ocasión de ganar material: ' + theAt(t.type, t.sq) + ' ' + why + '.'
        if (FEM[t.type]) phrase = phrase.replace('estaba clavado', 'estaba clavada')
        return finish('oportunidad', phrase, q)
      }
    }

    // 5. Amenaza o iniciativa: la primera respuesta del rival ataca algo.
    if (firstOpp && !firstOpp.move.captured) {
      const beforeHits = new Set(attacksFrom(withTurn(afterFen, other(me)), firstOpp.move.from).map(a => a.sq))
      const hits = attacksFrom(firstOpp.fen, firstOpp.move.to).filter(a => a.type !== 'k' && !beforeHits.has(a.sq))
        .sort((a, b) => VAL[b.type] - VAL[a.type])
      if (hits.length) {
        let contrast = ''
        if (best && !altIsAttempt) {
          const altHits = attacksFrom(best.fen, best.move.to).filter(a => a.type !== 'k')
          if (altHits.length >= 2) contrast = 'Con ' + best.move.san + ' tu jugada ataca: ' + list(altHits.slice(0, 2).map(h => theAt(h.type, h.sq))) + '.'
          else if (!legal(best.fen, firstOpp.uci)) contrast = 'Así, ' + firstOpp.move.san + ' ya no es posible.'
        }
        const opts = [firstOpp.move].concat(distractMoves(afterFen, firstOpp.uci, 2))
        R.evidence = { reply: firstOpp.move.san, attacks: hits.map(h => h.type + h.sq) }
        const q = { text: 'Después de ' + tried.san + ', ¿qué respuesta del rival ataca algo tuyo?', options: rotate(opts.map(m => ({ label: m.san })), seed), valid: [firstOpp.move.san], hint: 'Revisá las capturas, los jaques y los avances de peón del rival que tocan tus piezas.' }
        const phrase = 'Después de ' + tried.san + ', ' + firstOpp.move.san + ' ataca ' + list(hits.slice(0, 2).map(h => theAt(h.type, h.sq))) + ' y el rival toma la iniciativa.'
        return finish('amenaza', phrase, q, { contrast })
      }
    }

    // 6. Sin evidencia suficiente.
    R.status = 'sin_evidencia'
    const q = firstOpp ? { text: 'Mirá la posición después de ' + tried.san + '. ¿Cuál es la respuesta más difícil del rival?', options: rotate([firstOpp.move].concat(distractMoves(afterFen, firstOpp.uci, 2)).map(m => ({ label: m.san })), seed), valid: [firstOpp.move.san], hint: 'Compará qué cambia en el tablero con cada jugada del rival.', open: true } : null
    return finish('sin_evidencia', 'No se identificó una causa concreta. Compará tu jugada con la alternativa en el tablero.', q)
  }

  return { explain, see, pinned, attacksFrom, note, play, ledger }
})
