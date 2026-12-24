// Errores repetidos: calendario (1, 3, 7, 16 y 30 días), recaídas y motivos activos.
const assert=require('node:assert/strict');
const E=require('../../app/local/errores.js');
const {Chess}=require('../../app/shared/chess.js'),{explain}=require('../../app/local/explain.js');
const DAY=86400000,t0=Date.UTC(2026,11,22);

const rep=E.fill({},['colgada','amenaza','doble','mate']);
assert.deepEqual(Object.keys(rep),['colgada','amenaza','doble'],'tres motivos a la vez');
assert.deepEqual(E.pending(rep,{},t0),['colgada','amenaza','doble']);

let t=t0;const s=rep.colgada;
for(const days of [1,3,7,16,30]){
  assert.equal(E.record(s,3,4,t,0),true);
  assert.equal(s.done,false);
  assert.equal(E.due(s,0),t+days*DAY);
  t+=days*DAY;
}
const relapse={...s};
E.record(s,4,4,t,0);
assert.equal(s.done,true);
assert.equal(E.due(s,0),Infinity);
assert.equal(E.due(s,t+DAY),t+3*DAY,'si vuelve a aparecer en una partida, se practica otra vez');
assert.deepEqual(Object.keys(E.fill(rep,['colgada','amenaza','doble','mate'])),['colgada','amenaza','doble','mate'],'al superar uno entra el siguiente');
E.record(relapse,4,4,t,t-DAY);
assert.equal(relapse.done,false,'con una recaída no se da por superado');

const f={stage:3,last:t0,n:0,ok:0};
assert.equal(E.record(f,2,4,t0,0),false);
assert.equal(f.stage,2);
const first={stage:0,last:0,n:0,ok:0};
E.record(first,0,4,t0,0);
assert.equal(E.due(first,0),t0+DAY,'una sesión fallada vuelve al día siguiente');

const p={fen:'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2',side:'black',plu:'a7a6',rf:'2... a6 3. e4',bl:'2... Qh4#',eb:9999,ea:50};
assert.equal(E.motive(p,Chess,explain),'mate_perdido');
assert.equal(E.motive({...p,plu:'a7a1'},Chess,explain),null);
console.log('OK: errores repetidos');
