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
  const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
  const FEM = { r: true, q: true }
  const the = t => (FEM[t] ? 'the ' : 'the ') + NAME[t]
  const one = t => (FEM[t] ? 'a ' : 'a ') + NAME[t]
  const theAt = (t, sq) => the(t) + ' on ' + sq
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
  const list = arr => arr.length <= 1 ? arr.join('') : arr.slice(0, -1).join(', ') + ' and ' + arr.at(-1)
  function lostText(types) {
    const count = {}
    types.forEach(t => count[t] = (count[t] || 0) + 1)
    return list(Object.entries(count).sort((a, b) => VAL[b[0]] - VAL[a[0]])
      .map(([t, n]) => n === 1 ? one(t) : n + ' ' + (t === 'p' ? 'pawns' : NAME[t] + (t === 'r' ? 's' : t === 'q' ? 's' : 's'))))
  }

  // ---------- redacción de un paso ----------
  function note(frames, i, me) {
    const { move: m, fen } = frames[i]
    const mine = m.color === me
    const verb = (yo, el) => (mine ? yo : 'The opponent ' + el)
    if (m.san.includes('#')) return verb('You give checkmate', 'gives checkmate') + ' with ' + m.san + '.'
    if (m.flags.includes('k') || m.flags.includes('q')) return verb('You castle', 'castles') + '.'
    if (m.promotion) return verb('You promote', 'promotes') + ' on ' + m.to + '.'
    let s
    if (m.captured) {
      const where = m.flags.includes('e') ? m.to[0] + m.from[1] : m.to
      s = verb('You capture', 'captures') + ' ' + the(m.captured) + ' on ' + where + (givesCheck(m) ? ' with check.' : '.')
    } else if (givesCheck(m)) s = verb('You give check', 'gives check') + ' with ' + m.san + '.'
    else {
      const prevFen = i ? frames[i - 1].fen : null
      const before = prevFen ? new Set(attacksFrom(withTurn(prevFen, m.color), m.from).map(a => a.sq)) : new Set()
      const hits = attacksFrom(fen, m.to).filter(a => a.type !== 'k' && !before.has(a.sq))
        .sort((a, b) => VAL[b.type] - VAL[a.type]).slice(0, 2)
      s = hits.length
        ? verb(`With ${m.san} you attack`, 'attacks') + ` ${list(hits.map(h => theAt(h.type, h.sq)))}` + verb('', ` with ${m.san}`) + '.'
        : verb('You play ' + m.san, 'plays ' + m.san) + '.'
    }
    if (i === frames.length - 1 && frames.length > 1) {
      const { net } = ledger(frames, me)
      if (net) s += ' In this line ' + (net > 0 ? 'you win' : 'you lose') + ' ' + Math.abs(net) + ' ' + plural(Math.abs(net), 'point', 'points') + ' of material' + (lastRecapture(frames) ? ', although one more recapture is still possible.' : '.')
      else if (frames.some(f => f.move.captured)) s += ' Material stays even in this line.'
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
    mate: ['Before moving, look at all of the opponent\'s checks', 'If your king has few free squares, go through every enemy check before you play.'],
    mate_perdido: ['Look for checks first', 'When the enemy king has few squares, try every check first: one of them may be mate.'],
    colgada: ['Count defenders before moving', 'Before you let go of the piece, look at which of your pieces are left attacked and how many times they\'re defended.'],
    cambio: ['Count to the last capture', 'Before starting trades on a square, count attackers and defenders, including the pieces lined up behind.'],
    doble: ['Watch for the opponent\'s double attacks', 'Before moving, look for a square from which an enemy piece could attack two things at once.'],
    oportunidad: ['Take advantage of pinned or undefended pieces', 'If an enemy piece is pinned or poorly defended, look to attack it again before doing anything else.'],
    carrera: ['Stop the pawn before you race', 'Before pushing your pawn, count the opponent\'s turns and look for where your king can intercept it.'],
    amenaza: ['Look at what threat the opponent can create', 'Before moving, ask yourself which enemy move attacks something of yours and whether you can get in first with a threat of your own.'],
    tablas: ['Leave the enemy king a way out', 'Before boxing in the enemy king, check that it still has a legal move or is in check.'],
    sin_evidencia: ['Compare the two lines', 'When the cause isn\'t clear, compare your move with the alternative step by step.']
  }

  // ---------- diagnóstico ----------
  function explain(input) {
    const { fen, me, attempt } = input
    const start = new (ChessRef())(fen)
    const tried = start.move(toMove(attempt))
    if (!tried) return { status: 'error', reason: 'Illegal move' }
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
      return finish('sin_evidencia', tried.san + ' is the same move the engine suggests.', null)
    }
    // 0. Tablas inmediatas: ahogado o repetición.
    if (start.in_draw() || start.in_stalemate()) {
      R.evidence = { draw: start.in_stalemate() ? 'ahogado' : 'tablas' }
      const phrase = start.in_stalemate()
        ? tried.san + ' leaves the enemy king with no legal moves and not in check: it\'s stalemate, a draw.'
        : tried.san + ' leads to a draw.'
      const q = start.in_stalemate() ? { text: 'After ' + tried.san + ', which legal moves does the opponent have left?', options: rotate([{ label: 'None' }, { label: 'Only king moves' }], seed), valid: ['None'], hint: 'Check every square the enemy king could go to, and whether any other enemy piece can move.' } : null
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
        q = { text: 'After ' + tried.san + ', which check starts the opponent\'s attack?', options: rotate(opts.map(m => ({ label: m.san, uci: m.from + m.to + (m.promotion || '') })), seed), valid: [firstOpp.move.san], hint: 'Look at the squares your king can escape to and which enemy piece controls them.' }
      }
      const phrase = mateMove
        ? (mateIdx === 1 ? 'After ' + tried.san + ', the opponent mates with ' + mateMove.san + '.' : 'After ' + tried.san + ', the opponent has an attack that ends in mate: ' + mineLine.slice(1, mateIdx + 1).map(f => f.move.san).join(' ') + '.')
        : 'After ' + tried.san + ', the opponent has mate in ' + Math.abs(ev.after.mate) + '.'
      return finish('mate', phrase, q)
    }

    // 1b. Mate perdido: la alternativa da mate y tu jugada no.
    const altMate = altLine.findIndex(f => f.move.color === me && f.move.san.includes('#'))
    if ((altMate >= 0 || (ev.before && ev.before.mate > 0)) && !(ev.after && ev.after.mate > 0)) {
      const checks = new (ChessRef())(fen).moves({ verbose: true }).filter(givesCheck)
      const first = best && givesCheck(best.move) ? best.move : null
      R.evidence = { mateIn: altMate >= 0 ? Math.ceil((altMate + 1) / 2) : ev.before.mate }
      const q = first && checks.length >= 2 ? { text: 'In the starting position, which check leaves the enemy king with no way out?', options: rotate([first].concat(checks.filter(c => c.san !== first.san).slice(0, 2)).map(m => ({ label: m.san })), seed), valid: [first.san], hint: 'For each check, look at which squares the enemy king can go to and whether a piece can block or capture.' } : null
      return finish('mate_perdido', 'You had mate in ' + R.evidence.mateIn + ' and with ' + tried.san + ' it slips away.', q)
    }

    // 2. Material: lo que perdés en tu línea.
    const loss = -mineL.net
    const altGain = altL.net - Math.max(0, mineL.net)
    const capIdx = mineLine.findIndex((f, i) => i > 0 && f.move.color !== me && f.move.captured)
    if (loss >= 2 && capIdx > 0) {
      const cap = mineLine[capIdx].move
      const hedge = lastRecapture(mineLine) ? ' A recapture is still possible in this line, so the final count may change.' : ''
      const onSquare = f => f.move.captured && f.move.to === tried.to
      let run = 0
      for (let k = capIdx; mineLine[k] && onSquare(mineLine[k]); k++) run++
      const sameSquare = mineLine.slice(0, capIdx + 1).every(f => !f.move.captured || f.move.to === tried.to) &&
        mineLine[capIdx].move.to === tried.to && (tried.captured || run >= 3)
      let extra = ''
      if (altGain >= 2 && best) {
        const winCap = altLine.find(f => f.move.color === me && f.move.captured)
        if (winCap) extra = ' Also, the position had ' + one(winCap.move.captured) + ' of theirs on ' + winCap.move.to + (pinned(fen, winCap.move.to) ? ' pinned to its king' : '') + ' that could be won.'
      }
      // Contraste: la misma respuesta en la alternativa.
      let contrast = ''
      if (best && !altIsAttempt) {
        const reply = mineLine[capIdx - (capIdx > 1 && mineLine[capIdx - 1].move.color !== me ? 1 : 0)]
        const u = reply.uci
        if (!legal(best.fen, u)) contrast = 'This way, ' + reply.move.san + ' is no longer possible.'
        else if (reply.move.captured && see(best.fen, reply.move.to) === 0) contrast = 'This way, ' + reply.move.san + ' no longer wins material.'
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
        if (seqEnd.length === 2 && tried.captured) phrase = tried.san + ' trades your ' + NAME[tried.piece] + ' for ' + one(tried.captured) + '.'
        else phrase = 'En ' + tried.to + ' the opponent makes the last capture' + (parts.both.length ? ': each side loses ' + lostText(parts.both) + ', and you also lose ' + lostText(parts.mine) + '.' : ': you lose ' + lostText(parts.mine) + '.')
        const q = { text: 'If trades start on ' + tried.to + ', who makes the last capture?', options: rotate([{ label: 'You' }, { label: 'The opponent' }], seed), valid: [lastCapturer === me ? 'You' : 'The opponent'], hint: 'Count attackers and defenders of ' + tried.to + '. Also look at the pieces lined up behind another one.' }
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
        const q = { text: 'After ' + tried.san + ', which enemy move attacks two things at once?', options: rotate(opts.map(m => ({ label: m.san })), seed), valid: [f.move.san], hint: 'Look for an enemy piece that can reach a square from which it sees two of your pieces, or your king and a piece.' }
        const names = hits.slice().sort((a, b) => (b.type === 'k') - (a.type === 'k') || VAL[b.type] - VAL[a.type]).slice(0, 3).map(h => h.type === 'k' ? 'your king' : theAt(h.type, h.sq))
        return finish('doble', 'After ' + tried.san + ', ' + f.move.san + ' attacks ' + list(names) + ' at once, and then you lose ' + the(won.captured) + '.' + extra + hedge, q, { contrast })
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
      const q = { text: 'After ' + tried.san + ', which of your pieces can the opponent win?', options: rotate(opts.map(p => ({ label: theAt(p.type, p.sq), sq: p.sq })), seed), valid: [...valid].map(sq => opts.find(o => o.sq === sq)).filter(Boolean).map(o => theAt(o.type, o.sq)), hint: 'For each of your pieces, count how many times it\'s attacked and how many times you defend it.' }
      let phrase
      if (tried.to === target.sq) phrase = tried.san + ' leaves ' + theAt(target.type, target.sq) + ' without enough defense: the opponent wins it with ' + cap.san + '.'
      else if (wasSafe && capIdx === 1) phrase = tried.san + ' leaves without enough defense ' + theAt(target.type, target.sq) + ': the opponent captures it with ' + cap.san + '.'
      else phrase = 'After ' + tried.san + ', the opponent wins material: ' + cap.san + ' captures ' + theAt(target.type, target.sq) + '.'
      if (FEM[target.type]) phrase = phrase.replace(' wins it', ' wins it').replace(' captures it', ' captures it')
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
          text: 'After ' + tried.san + ', which pawn can reach the last rank first?',
          options: rotate([{ label: 'The opponent\'s, the one on ' + origin }, { label: 'Yours, the one on ' + mine.sq }], seed),
          valid: [stepsOpp <= stepsMe ? 'The opponent\'s, the one on ' + origin : 'Yours, the one on ' + mine.sq],
          hint: 'Count the pushes each pawn still needs. Then see who\'s to move and whether a king can catch it.'
        } : { text: 'Can your king catch the enemy pawn on ' + origin + ' before it promotes?', options: rotate([{ label: 'Yes' }, { label: 'No' }], seed), valid: ['No'], hint: 'Count the moves your king needs to get in front of the pawn and compare with the pushes it still needs.' }
        const av = n => n + ' ' + plural(n, 'push', 'pushes')
        let phrase = 'With ' + tried.san + ', '
        if (mine && stepsMe === stepsOpp) phrase += 'your pawn on ' + mine.sq + ' and the opponent\'s on ' + origin + ' need ' + av(stepsOpp) + ', but now it\'s the opponent\'s move.'
        else if (mine) phrase += 'the enemy pawn on ' + origin + ' needs ' + av(stepsOpp) + ' and yours on ' + mine.sq + ' ' + av(stepsMe) + '.'
        else phrase += 'the enemy pawn on ' + origin + ' needs ' + av(stepsOpp) + '.'
        phrase += promo ? ' In this line it promotes first and your king can\'t stop it.' : ' In this line the opponent pushes their pawn and your king doesn\'t get there in time.'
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
        const q = opts.length >= 2 ? { text: 'In the starting position, which enemy piece was vulnerable?', options: rotate(opts.map(p => ({ label: theAt(p.type, p.sq), sq: p.sq })), seed), valid: [theAt(t.type, t.sq)], hint: pin ? 'Look for an enemy piece that can\'t move without leaving its king in check.' : 'Count attackers and defenders of every enemy piece.' } : null
        const why = pin ? 'was pinned to its king' : loose ? 'didn\'t have enough defense' : 'could be won with a forced sequence'
        let phrase = 'With ' + tried.san + ' you miss the chance to win material: ' + theAt(t.type, t.sq) + ' ' + why + '.'
        if (FEM[t.type]) phrase = phrase.replace('was pinned', 'was pinned')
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
          if (altHits.length >= 2) contrast = 'With ' + best.move.san + ' your move attacks: ' + list(altHits.slice(0, 2).map(h => theAt(h.type, h.sq))) + '.'
          else if (!legal(best.fen, firstOpp.uci)) contrast = 'This way, ' + firstOpp.move.san + ' is no longer possible.'
        }
        const opts = [firstOpp.move].concat(distractMoves(afterFen, firstOpp.uci, 2))
        R.evidence = { reply: firstOpp.move.san, attacks: hits.map(h => h.type + h.sq) }
        const q = { text: 'After ' + tried.san + ', which enemy reply attacks something of yours?', options: rotate(opts.map(m => ({ label: m.san })), seed), valid: [firstOpp.move.san], hint: 'Go through the enemy captures, checks and pawn pushes that touch your pieces.' }
        const phrase = 'After ' + tried.san + ', ' + firstOpp.move.san + ' attacks ' + list(hits.slice(0, 2).map(h => theAt(h.type, h.sq))) + ' and the opponent takes the initiative.'
        return finish('amenaza', phrase, q, { contrast })
      }
    }

    // 6. Sin evidencia suficiente.
    R.status = 'sin_evidencia'
    const q = firstOpp ? { text: 'Look at the position after ' + tried.san + '. What is the opponent\'s toughest reply?', options: rotate([firstOpp.move].concat(distractMoves(afterFen, firstOpp.uci, 2)).map(m => ({ label: m.san })), seed), valid: [firstOpp.move.san], hint: 'Compare what changes on the board with each enemy move.', open: true } : null
    return finish('sin_evidencia', 'No concrete cause was identified. Compare your move with the alternative on the board.', q)
  }

  return { explain, see, pinned, attacksFrom, note, play, ledger }
})
