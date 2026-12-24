// Lectura de las líneas de Stockfish.
const assert=require('node:assert/strict');
global.window={};
require('../../app/local/motor.js');
const {Chess}=require('../../app/shared/chess.js');
const {parse,line,create}=window.journeyMotor;
const info='info depth 21 seldepth 30 multipv 2 score cp 35 nodes 1 nps 1 time 1 pv e7e5 g1f3';
assert.deepEqual(parse(info,true),{rank:2,depth:21,cp:35,pv:['e7e5','g1f3']});
assert.equal(parse(info,false).cp,-35,'siempre desde las blancas');
assert.equal(parse(info.replace('cp 35','mate 3'),true).cp,9997);
assert.equal(parse(info.replace('cp 35','mate 3'),false).cp,-9997);
assert.equal(parse(info.replace('cp 35','mate -2'),true).cp,-9998);
assert.equal(parse(info.replace('cp 35','cp 35 lowerbound'),true),null);
assert.equal(parse('info string hola',true),null);
const fen='rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
assert.deepEqual(line(fen,['e7e5','g1f3','b8c6'],Chess).map(m=>m.no+m.san),['1…e5','2.Nf3','Nc6']);
assert.equal(line(fen,['e7e5','e7e5'],Chess).length,1);

// Cambiar de posición mientras piensa: se ignora lo que llega de la anterior.
let sent=[],updates=0;
global.Worker=class{constructor(){global.w=this}postMessage(t){sent.push(t)}};
const m=create({onUpdate:()=>updates++}),say=t=>global.w.onmessage({data:t});
m.look('a w'); say('readyok');
assert.ok(sent.includes('position fen a w'));
say(info); assert.equal(m.get('a w').lines[0].cp,35);
m.look('b b'); assert.equal(sent.at(-1),'stop');
say(info.replace('35','99')); assert.equal(m.get('a w').lines[0].cp,35);
say('bestmove e7e5'); assert.ok(sent.includes('position fen b b')); assert.equal(m.get('a w').done,false);
say(info); assert.equal(m.get('b b').lines[0].cp,-35);
say('bestmove e7e5'); assert.equal(m.get('b b').done,true);
const before=sent.length; m.look('b b'); assert.equal(sent.length,before,'no se repite un análisis terminado');
m.more('b b'); assert.equal(sent.at(-1),'go movetime 60000');
say(info.replace('depth 21','depth 5').replace('35','1')); assert.equal(m.get('b b').lines[0].cp,-35,'no reemplaza por algo más superficial');
console.log('OK: motor en vivo');
setTimeout(()=>assert.ok(updates>0),200);
