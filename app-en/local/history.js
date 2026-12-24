// Datos locales compartidos. La clave de Maia coincide con reviewMaia().
window.journeyHistory = (() => {
  async function read(ns) {
    const response=await fetch('/api/db/'+ns,{cache:'no-store'});
    if(!response.ok) throw Error('Couldn\'t read '+ns);
    return Object.entries(await response.json()).filter(([path])=>path.startsWith('games/')).map(([,row])=>row.d);
  }
  function cached(){
    try {return Object.values(JSON.parse(localStorage.getItem('rc-pasted')||'{}'))}
    catch {return []}
  }
  async function analyses(){
    const online=await read('analysis').catch(()=>[]);
    return [...new Map([...cached(),...online].filter(g=>g?.pos?.length&&g.s?.length&&g.u?.length&&g.id).map(g=>[g.id,g])).values()];
  }
  async function save(g){
    const response=await fetch('/api/db/analysis?p='+encodeURIComponent('games/'+g.id),{
      method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({d:g,t:Date.now()})
    });
    if(!response.ok)throw Error('Couldn\'t save the analysis');
  }
  function merge(games,maia,reviews,inbox=[]){
    const rows=new Map();
    for(const g of inbox) if(g?.id && g.pgn)rows.set(g.id,g);
    for(const g of reviews) if(g.gid && (g.pasted||rows.has(g.gid)))rows.set(g.gid,{...rows.get(g.gid),...g,id:g.gid});
    for(const g of games) rows.set(g.id,{...rows.get(g.id),...g,...g.summary});
    for(const r of maia){
      if(!r.pgn || !Number.isFinite(r.date))continue;
      const id='maia'+r.date;
      const res=/Ganaste|won/.test(r.result)?'win':/^(Tablas|Draw)$/.test(r.result)?'draw':/Perdiste|Abandonaste|Ganó|Derrota|lost|resigned/.test(r.result)?'loss':null;
      rows.set(id,{...rows.get(id),id,t:r.date,opp:r.bot,me:r.color,clock:r.clock==='0'?'No clock':r.clock,res:res||rows.get(id)?.res,pgn:r.pgn,...(r.spent&&{spent:r.spent,c:r.clocks})});
    }
    return [...rows.values()].map(g=>({...g,source:/^maia\d+$/.test(g.id)?'Maia':g.source||'PGN',
      rhythm:g.clock||(g.tc?g.tc[0]/60+' + '+g.tc[1]:g.speed||'No time control')})).sort((a,b)=>b.t-a.t);
  }
  async function games(){
    const [analysed,maia,reviews,inbox]=await Promise.all([analyses(),read('warmupv2'),read('review'),read('inbox').catch(()=>[])]);
    return merge(analysed,maia,reviews,inbox);
  }
  // Dónde se abre una partida: las que no tienen análisis lo arrancan solas.
  const link=g=>g.pos||!g.pgn?'/tools/review/#game-'+encodeURIComponent(g.id):'/tools/review/?abrir='+encodeURIComponent(g.id);
  function summary(rows){
    const analysed=rows.filter(g=>Number.isFinite(g.nBlun));
    const acc=rows.filter(g=>Number.isFinite(g.accuracy));
    return {total:rows.length,results:['win','draw','loss'].map(k=>rows.filter(g=>g.res===k).length),
      analysed:analysed.length,errors:analysed.reduce((s,g)=>s+g.nBlun,0),
      accuracy:acc.length?acc.reduce((s,g)=>s+g.accuracy,0)/acc.length:null,accuracyCount:acc.length};
  }
  function positions(g,Chess){
    const c=new Chess(),out=[],sign=g.me==='w'?1:-1;
    const wp=cp=>100/(1+Math.exp(-0.00368208*Math.max(-2000,Math.min(2000,cp))));
    let previous=null;
    for(let i=0;i<g.s.length;i++){
      const fen=c.fen(),mine=c.turn()===g.me,p=g.pos[i],q=g.pos[i+1],u=g.u[i];
      if(!c.move(g.s[i],{sloppy:true}))break;
      const pf=previous;previous=fen;
      if(!mine||!p?.b||p.b===u||!Number.isFinite(p.e))continue;
      const after=p.m?.find(x=>x.u===u)?.cp??q?.e;
      if(!Number.isFinite(after))continue;
      const eb=sign*p.e,ea=sign*after,drop=wp(eb)-wp(ea),mate=eb>=9997&&ea<9000;
      if(drop<10&&!mate)continue;
      const good=[];
      for(const line of [{u:p.b,cp:p.e},...(p.m||[])]){
        if(!line.u||line.u===u||good.some(x=>x[0]===line.u)||!Number.isFinite(line.cp))continue;
        const cp=sign*line.cp;
        if(mate?cp<9000:wp(cp)<wp(eb)-4||wp(cp)<=wp(ea)+4)continue;
        const mv=new Chess(fen).move({from:line.u.slice(0,2),to:line.u.slice(2,4),promotion:line.u[4]});
        if(mv)good.push([line.u,mv.san,cp]);
      }
      if(!good.length)continue;
      const ph=(fen.split(' ')[0].match(/[qrbn]/gi)||[]).length<=6?'endgame':i<24?'opening':'middlegame';
      out.push({id:g.id+'-'+i,src:'local',url:'/tools/review/#game-'+encodeURIComponent(g.id),
        d:new Date(g.t).toISOString().slice(0,10),era:g.era,sp:g.speed||'',side:g.me==='w'?'white':'black',
        mv:1+Math.floor(i/2),ply:i,ph,j:drop>=15||mate?'b':'m',op:g.op||g.label,opp:g.opp,res:g.res,
        clk:g.c?.[i]!=null?g.c[i]/100:null,fen,pf,lm:g.u[i-1]||null,eb,ea,good,pl:g.s[i],plu:u,
        bl:p.pv?.[0]===good[0][1]?p.pv.join(' '):good[0][1],rf:[g.s[i],...(q?.pv||[])].join(' '),
        k:'unclassified',ta:[],tm:mate?['mate']:[],lost:Math.round(drop),thr:null,or:g.oe});
    }
    return out;
  }
  function deviations(rows,Chess,lines,byId){
    const groups=new Map();
    for(const g of rows){
      const game=new Chess();
      let moves=g.s;
      if(!moves&&g.pgn){const reader=new Chess();if(reader.load_pgn(g.pgn,{sloppy:true}))moves=reader.history()}
      for(const san of (moves||[]).slice(0,40)){
        const key=g.me+'|'+game.fen().split(' ').slice(0,4).join(' ');
        const options=lines[key];
        const mine=game.turn()===g.me;
        const move=game.move(san,{sloppy:true});
        if(!move)break;
        if(!mine||!options?.length||options.some(([id,i])=>byId[id].mv[i]===move.san))continue;
        const [id,i]=options[0],k=key+'|'+move.san;
        if(!groups.has(k))groups.set(k,{id,i,played:move.san,expected:[...new Set(options.map(([id,i])=>byId[id].mv[i]))],count:0});
        groups.get(k).count++;break;
      }
    }
    return [...groups.values()].sort((a,b)=>b.count-a.count);
  }
  return {analyses,save,games,link,merge,summary,positions,deviations};
})();
