// "Para hoy" y "Tu progreso" del Inicio: pasos, comparación, actividad y errores repetidos.
const assert=require('node:assert/strict');
global.window={journeyErrores:require('../../app/local/errores.js')};
require('../../app/local/dia.js');global.journeyDay=window.journeyDay;
require('../../app/local/hoy.js');
const {steps,activity,misses}=window.journeyHoy;
const now=new Date(2026,11,21,18).getTime(),DAY=86400000;
global.journeyHistory={link:g=>'/abrir/'+g.id,positions:g=>g.list};

const fresh={id:'a',pgn:'1. e4',t:now-DAY,res:'loss',opp:'Rival'};
let list=steps({games:[fresh,{...fresh,id:'b'},{...fresh,id:'vieja',t:now-20*DAY},{...fresh,id:'lista',pos:[]}],due:[{name:'Puzzles',count:1,href:'/p'},{name:'Visión',count:4,href:'/v'}],session:{total:5,done:2},now});
assert.deepEqual(list.map(x=>x.title),['Analizá tu última partida','Tenés 5 repasos pendientes','Continuar la sesión de hoy']);
assert.equal(list[0].href,'/abrir/a');
assert.equal(list[0].detail,'Rival · derrota · y 1 más');
assert.equal(list[1].href,'/v','abre donde hay más pendientes');
assert.deepEqual(steps({games:[],due:[],session:{total:0,done:0},now}),[]);
assert.equal(steps({games:[],due:[],session:{total:5,done:5},now})[0].done,true);


const visit=(moves,at,start,tool='x')=>({ev:'session',tool,start,moves,activeSec:900,at,dev:'pc'});
const pgn='1. e4 e5 2. Nf3 Nc6 3. O-O',cut=now-7200000;
const week=activity({
  usage:[visit(4,now,cut),visit(12,now,cut),visit(12,now,cut),{ev:'session',tool:'viejo',start:1,at:now-DAY,activeSec:3600}],
  online:[{t:now-2*DAY,plies:41,me:'w'},{t:now,plies:41,me:'b'},{t:now-9*DAY,plies:80,me:'w'}],
  maia:[{t:now-DAY,me:'w',pgn},{t:now-DAY,me:'b',pgn},{t:now,me:'w',pgn}],
  runs:[{at:now-3*DAY,moves:20,retries:3},{at:now,moves:20,retries:3}],
  attempts:[{day:Date.UTC(2026,11,18)/DAY},{day:Date.UTC(2026,11,21)/DAY}]
},now);
assert.equal(week.length,7);
assert.deepEqual([week[6].app,week[6].online],[12,20],'con contador no se suma otra vez lo guardado');
assert.equal(week[5].total,5,'una visita vieja con minutos y sin jugadas no aporta nada');
assert.equal(week[4].total,21);
assert.equal(week[3].total,24);
assert.equal(week.reduce((a,d)=>a+d.total,0),82);

// Madrugada: a las 2 del 22 sigue siendo el 21. Una visita que pasa de un día al otro reparte sus jugadas.
const night=new Date(2026,11,22,2).getTime(),morning=new Date(2026,11,22,9).getTime();
const late=activity({usage:[visit(30,night,cut),visit(42,morning,cut)],online:[{t:night,plies:20,me:'w'}]},morning);
assert.deepEqual([late[5].app,late[5].online,late[6].app],[30,10,12]);
assert.equal(activity({usage:[visit(30,night,cut)]},night)[6].app,30,'a las 2 todavía es "hoy"');

const {Chess}=require('../../app/shared/chess.js');
const start='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const p={fen:start,side:'white',plu:'e2e4',rf:'e4 e5',bl:'d4 d5',eb:20,ea:-200,url:'/x',mv:1,pl:'e4'};
const game={pos:[],s:[],me:'w',opp:'Rival',list:[p,p,p]};
let n=0;const explain=()=>({status:'ok',motive:n++%3?'colgada':'mate',rule:'r'});
assert.deepEqual(misses([game],Chess,explain).map(m=>[m.motive,m.count]),[['colgada',2],['mate',1]]);
assert.deepEqual(misses([game],Chess,()=>({status:'sin_evidencia'})),[]);
console.log('OK: Inicio, para hoy y progreso');
