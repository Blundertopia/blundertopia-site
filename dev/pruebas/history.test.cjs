const assert=require('node:assert/strict');
global.window={};
const {Chess}=require('../../app/shared/chess.js');
require('../../app/local/history.js');
require('../../app/tools/review/practice.js');
const h=window.journeyHistory;
const raw={date:100,clock:'5 + 3',color:'w',result:'Perdiste por tiempo',pgn:'1. d4 d5'};
const summary={accuracy:80,nBlun:1};
const merged=h.merge([{id:'maia100',summary}],[raw],[{gid:'maia100',pasted:true}]);
assert.equal(merged.length,1);
assert.deepEqual(h.summary(merged),{total:1,results:[0,0,1],analysed:1,errors:1,accuracy:80,accuracyCount:1});
const first='w|'+new Chess().fen().split(' ').slice(0,4).join(' ');
const lines={[first]:[['a',0]]};
assert.equal(h.deviations(merged,Chess,lines,{a:{mv:['e4']}})[0].played,'d4');
assert.equal(h.deviations(merged,Chess,lines,{a:{mv:['d4']}}).length,0);
const games=[{id:'prueba01',t:Date.UTC(2026,0,1),me:'w',s:['e4','e5','Qh5','Nc6','Qxe5+'],u:['e2e4','e7e5','d1h5','b8c6','h5e5'],pos:[{e:20,b:'e2e4'},{e:25,b:'e7e5'},{e:30,b:'g1f3',m:[{u:'g1f3',cp:30},{u:'b1c3',cp:25}]},{e:-20,b:'b8c6'},{e:-10,b:'f1c4',m:[{u:'f1c4',cp:-10},{u:'h5f3',cp:-15}]},{e:-900,b:'c6e5'}]}];
const positions=games.flatMap(g=>h.positions(g,Chess));
assert.ok(positions.length>0);
for(const p of positions){
  assert.ok(new Chess(p.fen).move(p.pl));
  for(const [u,san] of p.good){
    assert.notEqual(u,p.plu);
    const m=new Chess(p.fen).move(san);
    assert.equal(m.from+m.to+(m.promotion||''),u);
  }
}
const gamesByDate=Array.from({length:8},(_,i)=>({t:i,gid:i}));
const tagged=[0,1,1,5].map(gid=>({gid,reason:'hung',practice:{first:3.5}}));
assert.deepEqual(window.reviewPractice.transfer(gamesByDate,tagged),[{key:'hung',size:4,before:2,after:1}]);
console.log('OK: Maia sin duplicados, repertorio, evolución y '+positions.length+' posiciones verificadas');
