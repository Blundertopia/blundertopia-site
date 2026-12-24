// La respuesta guardada es inmediata. Stockfish local analiza las alternativas.
window.reviewPractice = (() => {
  const day = 86400000;
  const intervals = [1, 3, 7];
  const pieces = {p:'pawn', n:'knight', b:'bishop', r:'rook', q:'queen', k:'king'};
  function target(r) {
    if (r.noise || r.falseAlarm || !r.fen || !r.best) return null;
    const game = new Chess();
    if (!game.load(r.fen)) return null;
    const move = game.move(r.best, {sloppy:true});
    return move && move.san !== r.san ? move : null;
  }
  function due(r) {
    if (r.practice) return r.practice.due ?? Infinity;
    return (r.at || 0) + day;
  }
  function record(r, ok, now) {
    const prev = r.practice || {};
    const stage = !ok ? 0 : (prev.stage || 0) + Number(now >= due(r));
    return {
      first:prev.first||prev.last||now, attempts:(prev.attempts || 0)+1, hits:(prev.hits || 0)+Number(ok),
      stage, last:now, due:ok && now < due(r) ? prev.due ?? (Number.isFinite(due(r)) ? due(r) : null)
        : stage >= intervals.length ? null : now + intervals[stage]*day
    };
  }
  // Cada partida cuenta una sola vez por motivo aunque haya varios errores.
  function compare(games, reviews) {
    const n = Math.min(15, Math.floor(games.length / 2));
    if (n < 5) return null;
    const blocks = [games.slice(-2*n,-n),games.slice(-n)];
    const reasons = new Map();
    const counts = blocks.map((group,i) => {
      const ids = new Set(group.map(g=>g.gid));
      for (const r of reviews) {
        if (!ids.has(r.gid) || !r.reason || r.noise || r.falseAlarm || r.inaccOnly) continue;
        if (!reasons.has(r.reason)) reasons.set(r.reason,[new Set(),new Set()]);
        reasons.get(r.reason)[i].add(r.gid);
      }
      return group.filter(g=>g.nBlun>0).length;
    });
    return {n, counts, reasons:[...reasons].map(([key,[a,b]])=>[key,a.size,b.size])
      .sort((a,b)=>b[1]+b[2]-a[1]-a[2])};
  }
  function accepts(mateLost, cp, chances, best, played) {
    return mateLost ? cp>=9000 : chances>=best-4 && chances>played+4;
  }
  // Motor independiente para poder cancelar sin interrumpir el análisis de otra partida.
  async function search(fen, createEngine, signal) {
    const engine = createEngine();
    let timer, cancel;
    try {
      const failure = new Promise((_,reject)=>{
        cancel = ()=>reject(new Error('Analysis interrupted'));
        signal.addEventListener('abort',cancel,{once:true});
        engine.onFailure = cancel;
        timer = setTimeout(cancel,12000);
      });
      if (!await Promise.race([engine.whenReady(),failure])) throw Error('Engine not available');
      const result = await Promise.race([engine.search(fen,1500,1),failure]);
      if (!result.lines?.length || !Number.isFinite(result.e)) throw Error('No evaluation');
      return result;
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort',cancel);
      engine.w?.terminate();
    }
  }
  async function evaluate(r, game, services, signal) {
    if (game.in_checkmate()) return {ok:true,detail:'Checkmate.'};
    const drawn = game.in_draw();
    const result = drawn ? null : await search(game.fen(),services.createEngine,signal);
    // El motor puntúa desde blancas. evB y evA se guardan desde nuestro lado.
    const cp = drawn ? 0 : (game.turn()==='b'?1:-1)*result.e;
    const {WP,pvSan}=services;
    const best = Number.isFinite(r.bestCp)?WP(r.bestCp):Number.isFinite(r.evB)?WP(r.evB):r.wb;
    const played = Number.isFinite(r.evA)?WP(r.evA):r.wa;
    if (!r.mateLost && ![best,played].every(Number.isFinite)) throw Error('No reference');
    const value = WP(cp);
    const ok = accepts(r.mateLost, cp, value, best, played);
    const pct = n=>n.toLocaleString('en-GB',{maximumFractionDigits:1})+' %';
    const detail = drawn?'Draw.':r.mateLost?(ok?'You keep the forced mate.':'Stockfish didn\'t find the mate.') :
      'Estimated chances: '+pct(value)+' with your attempt, '+pct(best)+' with the recommended move and '+pct(played)+' in the game.';
    return {ok,detail,line:result?pvSan(game.fen(),result.lines[0].pv,4).join(' '):''};
  }
  function start(rows, save, services) {
    const dialog = document.getElementById('retryDialog');
    const board = dialog.querySelector('.retryBoard');
    const message = dialog.querySelector('[role=status]');
    const action = dialog.querySelector('.retryAction');
    const choices = dialog.querySelector('.retryPromotion');
    const note = dialog.querySelector('.retryNote');
    const options = dialog.querySelector('.retryOptions');
    const variation = dialog.querySelector('.retryLine');
    const lesson = dialog.querySelector('.retryLesson');
    const controller = new AbortController();
    dialog.addEventListener('close',()=>controller.abort(),{once:true});
    let index = 0;
    function open() {
      const r = rows[index], best = target(r), game = new Chess(r.fen);
      let selected = null, finished = false, shown = null;
      const color = game.turn(), moves = game.moves({verbose:true});
      const title = dialog.querySelector('h2');
      title.textContent = 'To move: ' + (color==='w'?'White':'Black');
      dialog.querySelector('small').textContent = (index+1)+' of '+rows.length+' · '+r.opp+' · Move '+r.move;
      dialog.querySelector('.retryProgress').value = (index+1)/rows.length;
      message.textContent = 'Find the best move';
      message.dataset.state = '';
      note.textContent = 'Choose a piece and where it goes. Stockfish analyzes the alternatives on this computer.';
      lesson.textContent = '';
      options.replaceChildren();
      variation.replaceChildren();
      choices.replaceChildren();
      function show(move) {
        for (const chip of variation.querySelectorAll('button')) chip.setAttribute('aria-pressed','false');
        shown = move;
        selected = null;
        game.load(r.fen);
        if (move) game.move(move.san);
        draw();
        for (const b of options.children) b.setAttribute('aria-pressed',String(b.dataset.san===(move?.san||'')));
      }
      function comparison(label,move) {
        const b=document.createElement('button');
        b.dataset.san=move?.san||'';
        b.textContent=label;
        const san=document.createElement('strong');
        san.textContent=move?.san||'↺';
        b.append(san);
        b.onclick=()=>show(move);
        options.append(b);
      }
      async function finish(move) {
        if (finished) return;
        finished = true;
        title.textContent = color==='w'?'You play White':'You play Black';
        choices.replaceChildren();
        action.disabled = true;
        const exact = move?.san===best.san;
        const original = move?.san===r.san;
        let outcome = {ok:exact};
        if (move && !exact && !original) {
          show(move);
          action.textContent='Calculating…';
          message.textContent='Stockfish is calculating…';
          note.textContent='Analyzing '+move.san+' and the opponent\'s replies.';
          try {
            outcome=await evaluate(r,game,services,controller.signal);
          } catch {
            if (!dialog.open || controller.signal.aborted) return;
            message.textContent='Attempt not scored';
            note.textContent='Couldn\'t complete the analysis. You can try again without losing progress.';
            action.textContent='Try again';
            action.disabled=false;
            action.onclick=open;
            return;
          }
          if (!dialog.open || controller.signal.aborted) return;
        }
        save(r,record(r,outcome.ok,Date.now()));
        message.dataset.state = outcome.ok?'good':'review';
        message.textContent = exact?'Recommended move':original?'You repeated the original move':!move?'Solution':outcome.ok?'Also correct':'There\'s a better option';
        note.textContent = outcome.detail || 'The analysis recommends '+best.san+'.';
        if (outcome.line) {
          const label = document.createElement('small');
          label.textContent='Line after '+move.san;
          variation.append(label);
          const line = outcome.line.split(' ');
          line.forEach((san,i)=>{
            const chip=document.createElement('button');
            chip.textContent=san;
            chip.onclick=()=>{
              show(move);
              for (const step of line.slice(0,i+1)) shown=game.move(step);
              for (const b of options.children) b.setAttribute('aria-pressed','false');
              chip.setAttribute('aria-pressed','true');
              draw();
            };
            variation.append(chip);
          });
        }
        lesson.textContent = r.lesson || '';
        comparison('Starting position',null);
        if (move && !exact && !original) comparison('Your attempt',move);
        comparison('Recommended',best);
        const played = moves.find(m=>m.san===r.san);
        if (played) comparison('In the game',played);
        show(outcome.ok?move:best);
        action.disabled=false;
        action.textContent = index+1<rows.length?'Next position':'Finish';
        action.onclick = () => ++index<rows.length ? open() : dialog.close();
        action.focus({preventScroll:true});
      }
      function pick(square) {
        if (finished) return;
        choices.replaceChildren();
        const legal = moves.filter(m=>m.from===selected && m.to===square);
        if (legal.length===1) return finish(legal[0]);
        if (legal.length>1) {
          for (const m of legal) {
            const option = document.createElement('button');
            option.textContent = pieces[m.promotion];
            option.onclick = () => finish(m);
            choices.append(option);
          }
          choices.firstChild.focus();
          return;
        }
        selected = selected!==square && game.get(square)?.color===color ? square : null;
        draw();
        board.querySelector('[data-square="'+square+'"]').focus();
      }
      function draw() {
        board.replaceChildren();
        for (let i=0;i<64;i++) {
          const j = color==='w'?i:63-i;
          const square = 'abcdefgh'[j%8]+(8-Math.floor(j/8));
          const p = game.get(square), cell = document.createElement('button');
          cell.dataset.square = square;
          cell.setAttribute('aria-label',square+(p?' '+pieces[p.type]+(p.color==='w'?' by White':' by Black'):' empty'));
          cell.classList.toggle('light',(j%8+Math.floor(j/8))%2===0);
          cell.classList.toggle('mark',finished?!!shown && [shown.from,shown.to].includes(square):square===selected);
          cell.classList.toggle('legal',!finished && moves.some(m=>m.from===selected && m.to===square));
          if (p) {
            const piece = document.createElement('span');
            piece.className = 'pc '+p.color+p.type;
            cell.append(piece);
          }
          if(i%8===0) cell.dataset.rank=square[1];
          if(i>=56) cell.dataset.file=square[0];
          cell.disabled = finished;
          cell.onclick = () => pick(square);
          board.append(cell);
        }
      }
      action.disabled=false;
      action.textContent = 'Show solution';
      action.onclick = () => finish(null);
      draw();
    }
    open();
    dialog.showModal();
  }
  function openingStats(games) {
    const firsts = games.map(g=>g.firstErrMove).filter(Number.isFinite).sort((a,b)=>a-b);
    const mid = Math.floor(firsts.length/2);
    const median = !firsts.length ? null : (firsts[mid]+firsts[Math.floor((firsts.length-1)/2)])/2;
    // Si la partida terminó antes y no hubo error, el resultado sigue indeterminado.
    const eligible = games.filter(g=>g.firstErrMove!=null || (g.myMoves ?? g.moves)>=20);
    const clean = eligible.filter(g=>g.firstErrMove==null || g.firstErrMove>20).length;
    return {median,clean,total:eligible.length};
  }
  function transfer(games,reviews){
    const groups=new Map(),out=[];
    for(const r of reviews){
      if(!r.reason||r.noise||r.falseAlarm||r.inaccOnly)continue;
      if(!groups.has(r.reason))groups.set(r.reason,{first:Infinity,ids:new Set()});
      const group=groups.get(r.reason);
      group.ids.add(r.gid);
      if(r.practice?.first)group.first=Math.min(group.first,r.practice.first);
    }
    for(const [key,{first,ids}] of groups){
      const before=games.filter(g=>g.t<first),after=games.filter(g=>g.t>first);
      const size=Math.min(10,before.length,after.length);
      if(size<3)continue;
      const count=rows=>rows.filter(g=>ids.has(g.gid)).length;
      out.push({key,size,before:count(before.slice(-size)),after:count(after.slice(0,size))});
    }
    return out;
  }
  return {target,due,record,compare,start,openingStats,accepts,evaluate,transfer};
})();
