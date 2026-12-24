// Inicio: ideas para hoy y jugadas por día. Todo se calcula con lo que jugaste; no hay nada que cargar a mano.
window.journeyHoy = (() => {
  const DAY = 86400000;
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  const errores = () => window.journeyErrores;

  // ---------- cálculo (sin DOM, se prueba en dev/pruebas/hoy.test.cjs) ----------
  function steps({ games, due, session, now, repeat = [] }) {
    const list = [];
    const fresh = games.filter(g => g.pgn && !g.pos && g.t > now - 14 * DAY);
    if (fresh.length) {
      const g = fresh[0], result = { win: 'victoria', loss: 'derrota', draw: 'tablas' }[g.res];
      list.push({ title: 'Analizá tu última partida', detail: [g.opp || g.source, result, fresh.length > 1 && 'y ' + (fresh.length - 1) + ' más'].filter(Boolean).join(' · '), href: journeyHistory.link(g) });
    }
    if (repeat.length) list.push({ title: 'Practicá tus errores repetidos', detail: repeat.slice(0, 2).join(' · '), href: '/tools/blunder/?modo=repetidos' });
    if (due.length) {
      const total = due.reduce((s, d) => s + d.count, 0), first = due.reduce((a, b) => b.count > a.count ? b : a);
      list.push({ title: total === 1 ? 'Un repaso pendiente' : 'Tenés ' + total + ' repasos pendientes', detail: due.map(d => d.name + ' ' + d.count).join(' · '), href: first.href });
    }
    if (session.total) {
      const left = session.total - session.done;
      list.push(left ? { title: session.done ? 'Continuar la sesión de hoy' : 'Sesión de hoy', detail: session.done ? session.done + ' de ' + session.total + ' posiciones' : session.total + ' posiciones · ' + 2 * session.total + ' min', href: '/#sesion' }
        : { title: 'Sesión de hoy completa', detail: session.total + ' posiciones', done: true });
    }
    return list;
  }
  // Jugadas tuyas por día, en partidas y ejercicios. El día empieza a las 5 (dia.js).
  // usage: contador acumulado de cada visita: cada registro aporta lo que sumó desde el anterior, en su día. games: online y contra Maia. runs: 20 sin errores.
  // Antes de que existiera el contador solo se sabe lo que quedó guardado: eso se usa hasta la primera visita que cuenta jugadas.
  function moves({ usage = [], online = [], maia = [], runs = [], attempts = [] }) {
    const days = new Map();
    const add = (t, kind, n) => { if (!(n > 0)) return; const k = journeyDay.key(t), day = days.get(k) || { online: 0, app: 0 }; day[kind] += n; days.set(k, day); };
    const own = (plies, me) => me === 'w' ? Math.ceil(plies / 2) : Math.floor(plies / 2);
    const counted = usage.filter(u => u.ev === 'session' && Number.isFinite(u.moves)).sort((a, b) => new Date(a.at) - new Date(b.at)), visits = new Map();
    const counting = Math.min(Infinity, ...counted.map(u => +new Date(u.start)));
    for (const u of counted) {
      const key = u.tool + u.start + u.dev, before = visits.get(key) || 0;
      if (u.moves <= before) continue;
      visits.set(key, u.moves); add(u.at, 'app', u.moves - before);
    }
    for (const g of online) add(g.t, 'online', own(g.plies, g.me));
    for (const g of maia) if (g.t < counting) add(g.t, 'app', own((g.pgn.replace(/\[[^\]]*\]|\{[^}]*\}/g, ' ').match(/(?:[KQRBN][a-h1-8x]*[a-h][1-8]|\b[a-h](?:x[a-h])?[1-8]|O-O(?:-O)?)/g) || []).length, g.me));
    for (const r of runs) if (r.at < counting) add(r.at, 'app', (r.moves || 0) + (r.retries || 0));
    // Los intentos de «Tu jugada» guardan solo el día.
    for (const a of attempts) { const t = new Date(a.day * DAY), local = new Date(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate(), 12); if (+local + DAY * 17 / 24 <= counting) add(local, 'app', 1); }
    return days;
  }
  // Lo mismo, a partir de todo lo guardado (/api/export).
  function movesFrom(dump) {
    const rows = (ns, dir) => Object.entries(dump.db?.[ns] || {}).filter(([k]) => k.startsWith(dir)).map(([, v]) => v.d).filter(Boolean);
    return moves({ usage: dump.usage || [], online: rows('inbox', 'games/'), maia: rows('warmupv2', 'games/').filter(g => g.pgn).map(g => ({ t: g.date, me: g.color, pgn: g.pgn })), runs: rows('clean20', 'runs/'), attempts: dump.db?.coachv2?.['progress/main']?.d?.attempts || [] });
  }
  // Los últimos días hasta hoy, con los que no tienen jugadas en cero.
  function activity(data, now, count = 7) {
    const today = journeyDay.start(now), days = data instanceof Map ? data : moves(data);
    return Array.from({ length: count }, (_, i) => {
      const date = new Date(today); date.setDate(date.getDate() - count + 1 + i);
      const d = days.get(journeyDay.key(+date + DAY / 2)) || { online: 0, app: 0 };
      return { date, ...d, total: d.online + d.app };
    });
  }
  function misses(games, Chess, explain, limit = 60) {
    const groups = new Map(); let seen = 0;
    for (const g of games) {
      if (!g.pos || !g.s) continue;
      for (const p of journeyHistory.positions(g, Chess)) {
        if (seen++ >= limit) break;
        const r = errores().read(p, Chess, explain);
        if (!r) continue;
        const old = groups.get(r.motive);
        if (old) { old.count++; old.at = Math.max(old.at, g.t || 0); }
        else groups.set(r.motive, { motive: r.motive, title: errores().NAMES[r.motive], rule: r.rule, count: 1, at: g.t || 0, href: p.url, move: p.mv + (g.me === 'w' ? '. ' : '… ') + p.pl, opp: g.opp || g.source });
      }
    }
    return [...groups.values()].sort((a, b) => b.count - a.count);
  }

  // Lo que podés hacer hoy, con lo guardado en este momento. session: {done,total} de las 15 posiciones.
  async function ideas(session) {
    const [games, due, blunder] = await Promise.all([journeyHistory.games(), window.journeyDue(), fetch('/api/db/blunder', { cache: 'no-store' }).then(r => r.json())]);
    const rep = blunder['progress/main']?.d?.rep, E = errores();
    const seen = Object.fromEntries(misses(games.filter(g => g.pos).slice(0, 30), window.Chess, window.ChessExplain.explain).map(m => [m.motive, m.at]));
    return steps({ games, due, session, now: Date.now(), repeat: rep ? E.pending(rep, seen, Date.now()).map(m => E.NAMES[m]) : ['8 posiciones de tus partidas'] });
  }
  return { ideas, steps, activity, moves, movesFrom, misses };
})();
