// Antes y ahora: medidas por partida y comparación por ritmo.
const assert=require('node:assert/strict');
global.ChessJourney={ajustes:{get:k=>k==='desde'?'2026-12-18':undefined}};
const E=require('../../app/local/epocas.js');
const sans='e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5'.split(' ');
const cps=[15,20,20,20,20,20,20,20,20,20,300];
const base={date:'2026-12-18',res:1,speed:'rapid',term:'',sans,cps,src:'lichess'};
const white=E.row({...base,me:'w'}),black=E.row({...base,me:'b'});
assert.equal(white.p,'Lichess · rapid');
assert.equal(white.e,'NEW');
assert.equal(E.row({...base,me:'w',date:'2026-12-17'}).e,'VIEJA');
assert.deepEqual([white.g,white.k,white.n,white.c],[0,0,5,null],'sin llegar a la jugada 20 no cuenta');
assert.deepEqual([black.g,black.k],[1,0]);
assert.equal(E.row({...base,me:'w',cps:null}).a,undefined);

const url='https://lichess.org/abcdefgh',game={t:Date.UTC(2026,11,20),me:'b',res:'loss',tc:[900,10],s:sans,u:[],pos:cps.map(e=>({e}))};
assert.equal(E.fromGame({...game,url}).g,1);
assert.equal(E.fromGame({...game,url,pos:undefined}).a,undefined,'sin análisis solo cuenta como partida');
assert.equal(E.fromGame({...game,url}).p,'Lichess · rapid');
assert.equal(E.fromGame(game),null,'las de Maia no entran');

const row=(e,g,i,more={})=>({p:'Lichess · rapid',d:(e==='NEW'?'2026-12-':'2024-10-')+String(18+i%10),e,r:1,t:'',a:80,g,k:0,n:30,c:g,...more});
const old=Array.from({length:130},(_,i)=>row('VIEJA',2+i%2,i));
const few=E.compare([...old,row('NEW',0,1),row('NEW',0,2,{a:undefined})],'Lichess · rapid');
assert.deepEqual([few.before,few.now,few.waiting,few.missing],[100,1,1,19]);
assert.ok(few.rows.every(m=>m.verdict===null),'con pocas partidas no opina');
const many=g=>E.compare([...old,...Array.from({length:20},(_,i)=>row('NEW',g(i),i))],'Lichess · rapid').rows[0].verdict;
assert.equal(many(i=>i%2),'better');
assert.equal(many(i=>4+i%2),'worse');
assert.equal(many(i=>2+i%2),'same');
assert.equal(E.compare(old,'Chess.com · rapid').before,0,'nunca mezcla ritmos ni plataformas');
console.log('OK: antes y ahora');
