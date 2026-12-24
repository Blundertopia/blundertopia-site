const assert = require('node:assert/strict');
global.window = {};
global.Chess = require('../../app/shared/chess.js').Chess;
require('../../app/tools/review/practice.js');
const {target, record, due, compare} = window.reviewPractice;
const day = 86400000;
const game = new Chess();
const r = {at:day,fen:game.fen(),san:'d4',best:'e4'};
assert.equal(target(r).to,'e4');
assert.equal(target({...r,noise:true}),null);
assert.equal(target({...r,falseAlarm:true}),null);
assert.equal(target({...r,best:'d4'}),null);
assert.equal(target({...r,best:'Ra8'}),null);
assert.equal(target({...r,fen:'invalid'}),null);
game.move('e4');
assert.equal(target({fen:game.fen(),best:'c5'}).color,'b');
assert.equal(target({fen:'7k/P7/8/8/8/8/8/K7 w - - 0 1',best:'a8=N'}).promotion,'n');
function attempt(ok, days, next) {
  r.practice = record(r,ok,days*day);
  assert.equal(due(r),next*day);
}
attempt(true,1,2);
attempt(false,2,3);
attempt(true,3,6);
attempt(true,4,6);
attempt(true,6,13);
attempt(true,13,Infinity);
attempt(true,15,Infinity);
attempt(false,16,17);
assert.equal(r.practice.hits,6);
assert.equal(r.practice.attempts,8);
const games = Array.from({length:11},(_,gid)=>({gid,nBlun:gid<3?2:0}));
assert.equal(compare(games.slice(0,9),[]),null);
const reviews = [0,1,1,2,6].map(gid=>({gid,reason:'hung'}));
reviews.push({gid:7,reason:'hung',noise:true},{gid:8,reason:'hung',inaccOnly:true});
assert.deepEqual(compare(games,reviews),{n:5,counts:[2,0],reasons:[['hung',2,1]]});
const {openingStats} = window.reviewPractice;
assert.deepEqual(openingStats([{moves:8},{moves:20,myMoves:19}]),{median:null,clean:0,total:0});
assert.deepEqual(openingStats([{moves:8,firstErrMove:7},{moves:41,firstErrMove:24},{moves:20},{moves:12}]),
  {median:15.5,clean:2,total:3});
assert.deepEqual(openingStats([{moves:20,firstErrMove:20}]),{median:20,clean:0,total:1});
console.log('OK: posiciones, coronación, intervalos, comparación por partida y primeras 20 jugadas');
const {accepts,evaluate}=window.reviewPractice;
assert.equal(accepts(false,0,46,50,41),true);
assert.equal(accepts(false,0,46,50,42),false);
assert.equal(accepts(false,0,45.99,50,38),false);
assert.equal(accepts(true,9995,100,100,99),true);
assert.equal(accepts(true,800,95,95,12),false);
async function testEngine(){
  const signal=new AbortController().signal;
  const white=new Chess(),black=new Chess();
  white.move('d4');
  black.move('e4');black.move('c5');
  let terminated=0;
  function services(e){
    return {WP:cp=>50+cp/10,pvSan:()=>['e5'],createEngine:()=>({
      whenReady:async()=>true,search:async()=>({e,lines:[{pv:[]}]}),
      w:{terminate(){terminated++}}
    })};
  }
  const saved={bestCp:50,evA:-20};
  assert.ok((await evaluate(saved,white,services(40),signal)).ok);
  assert.ok((await evaluate(saved,black,services(-40),signal)).ok);
  assert.ok(!(await evaluate(saved,black,services(40),signal)).ok);
  assert.ok((await evaluate({wb:55,wa:48},white,services(40),signal)).ok);
  await assert.rejects(evaluate(saved,white,services(NaN),signal),/Sin evaluación/);
  const mate=new Chess();
  for(const m of ['f3','e5','g4','Qh4#'])mate.move(m);
  assert.ok((await evaluate({},mate,{},signal)).ok);
  const stalemate=new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
  assert.ok(!(await evaluate({wb:99,wa:35},stalemate,services(0),signal)).ok);
  assert.equal(terminated,5);
  console.log('OK: Stockfish, colores, umbrales, registros anteriores, mate y ahogado');
}
testEngine().catch(err=>{console.error(err);process.exitCode=1});
