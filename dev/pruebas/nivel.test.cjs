// Nivel automático de Maia.
const assert=require('node:assert/strict');
global.window={};
require('../../app/local/nivel.js');
const {level,next,fromRating,start,current}=window.journeyLevel;
const pgn='1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. d3 d6 5. O-O Nf6';
const game=(date,result,extra={})=>({date,result,bot:'Maia 3',pgn,...extra});
assert.equal(level([]),1360);
assert.equal(level([game(1,'Jaque mate · Ganaste')]),1410);
assert.equal(level([game(1,'Abandonaste')]),1310);
assert.equal(level([game(1,'Tablas')]),1360);
assert.equal(level([game(1,'Perdiste por tiempo',{pgn:'1. e4 e5'})]),1360,'una partida de dos jugadas no cuenta');
assert.equal(level([game(1,'Jaque mate · Perdiste',{bot:'Bot de práctica'})]),1360);
const losses=Array.from({length:200},(_,i)=>game(i,'Jaque mate · Perdiste',{level:600}));
assert.equal(level(losses),600,'no baja del mínimo');
// Cada partida mueve menos que la anterior, hasta un mínimo, aunque los resultados se repitan.
const paso=n=>next(1400,1400,1,n)-1400;
assert.deepEqual([0,8,24,200].map(paso),[48,24,12,12]);
// El nivel inicial que salió del rating queda en la primera partida y vale como 8 partidas.
assert.equal(level([game(1,'Jaque mate · Ganaste',{level:1700,start:1700})]),1720);
assert.equal(level([game(1,'Jaque mate · Ganaste',{level:1700,start:1700}),game(2,'Tablas',{level:1720,start:900})]),1720);
const a=[game(1,'Jaque mate · Ganaste'),game(2,'Jaque mate · Perdiste',{level:1380}),game(3,'Jaque mate · Perdiste',{level:1360})];
assert.equal(level(a),level([...a].reverse()),'el orden lo da la fecha');
// Rating -> nivel inicial.
const online=(n,elo,tc=[600,0],source='Lichess',me='w')=>Array.from({length:n},(_,i)=>({t:i,me,tc,source,pgn:`[WhiteElo "${me==='w'?elo+i:9}"]\n[BlackElo "${me==='b'?elo+i:9}"]`}));
assert.equal(fromRating([]),null);
assert.equal(fromRating(online(9,1400)),null,'con menos de 10 partidas no alcanza');
assert.equal(fromRating(online(10,1391)),1420,'usa el último rating');
assert.equal(fromRating(online(10,1391,[600,0],'Lichess','b')),1420);
assert.equal(fromRating(online(10,300)),600);
assert.equal(fromRating(online(10,2900)),2230);
assert.equal(fromRating([...online(30,2000,[60,0]),...online(10,1391)]),1420,'las rápidas van primero');
assert.equal(fromRating([...online(10,1391).map(g=>({...g,tc:null}))]),null,'por correspondencia no cuenta');
// Lo mismo en Chess.com es un número más bajo; más rating nunca da menos nivel.
assert.ok(fromRating(online(10,1000,[600,0],'Chess.com'))>fromRating(online(10,1000)));
for(const [s,tc] of [['Lichess',[60,0]],['Lichess',[180,2]],['Lichess',[1800,0]],['Chess.com',[60,0]],['Chess.com',[300,0]],['Chess.com',[600,0]]]){
  const N=[400,800,1200,1600,2000,2400].map(r=>fromRating(online(10,r,tc,s)));
  assert.ok(N.every((x,i)=>x>=600&&x<=2230&&(!i||x>=N[i-1])),s+tc+' '+N);
}
(async()=>{
  const db={warmupv2:{},inbox:Object.fromEntries(online(10,1391).map((d,i)=>['games/'+i,{d}]))};
  global.fetch=async u=>({ok:true,json:async()=>db[u.split('/').pop()]});
  assert.equal(await current(),1420,'sin partidas con Maia, sigue tu rating');
  db.warmupv2={'games/1':{d:game(1,'Tablas',{level:1420,start:1420})}};
  assert.equal(await start(),null);
  assert.equal(await current(),1420);
  db.warmupv2={};delete db.inbox;
  global.fetch=async u=>/inbox/.test(u)?{ok:false,status:500}:{ok:true,json:async()=>({})};
  assert.equal(await current(),1360,'si no se pueden leer las partidas, empieza en 1360');
  console.log('OK: nivel de Maia');
})();
