// Lectura de partidas nuevas de Lichess y Chess.com, y nombres de aperturas en español.
const assert=require('node:assert/strict');
global.window={};global.localStorage={getItem(){return null},setItem(){}};
require('../../app/local/sync.js');require('../../app/local/openings-es.js');
const parse=window.journeySync.parse, es=window.openingEs;
const moves='1. e4 {[%clk 0:15:09.5]} 1... d5 {[%clk 0:15:08.9]} 2. exd5 2... Nf6 3. c4 3... c6 4. dxc6 4... Nxc6 5. Nc3 5... g6 6. O-O';
const pgn=(h,m=moves)=>Object.entries(h).map(([k,v])=>`[${k} "${v}"]`).join('\n')+'\n\n'+m+' '+(h.Result||'*');
const cc={Event:'Live Chess',Site:'Chess.com',White:'Yo',Black:'Rival',Result:'0-1',UTCDate:'2026.12.20',UTCTime:'21:07:09',WhiteElo:'1060',BlackElo:'1133',TimeControl:'900+10',ECOUrl:'https://www.chess.com/openings/Scandinavian-Defense-Modern-Scandinavian-Gambit'};
for(const [link,id] of [['https://www.chess.com/game/live/00000000-0000-11ef-0000-000000000000','cc00000000-0000-11ef-0000-000000000000'],['https://www.chess.com/game/live/123456789','cc123456789'],['https://www.chess.com/game/daily/987654321','cc987654321']]){
  const g=parse(pgn({...cc,Link:link}),'yo');
  assert.equal(g.id,id);assert.equal(g.url,link);
  assert.deepEqual([g.me,g.res,g.opp,g.oe,g.tc,g.plies,g.source],['w','loss','Rival',1133,[900,10],11,'Chess.com']);
  assert.equal(g.op,'Scandinavian Defense Modern Scandinavian Gambit');
}
const li={Event:'Rated rapid game',Site:'https://lichess.org/abcd1234',GameId:'abcd1234',White:'Rival',Black:'Yo',Result:'1/2-1/2',UTCDate:'2026.12.20',UTCTime:'10:00:00',Variant:'Standard',TimeControl:'-',Opening:"King's Pawn Game"};
const g=parse(pgn(li),'yo');
assert.deepEqual([g.id,g.me,g.res,g.tc,g.t],['abcd1234','b','draw',null,Date.UTC(2026,11,20,10)]);
assert.equal(parse(pgn({...li,Variant:'Chess960'}),'yo'),null);
assert.equal(parse(pgn({...li,Result:'*'}),'yo'),null);
assert.equal(parse(pgn(li),'otro'),null);
assert.equal(parse(pgn(li,'1. e4 e5'),'yo'),null);
for(const [a,b] of [['Queens Pawn','Peón de dama'],["Queen's Gambit Declined",'Gambito de dama rehusado'],['Italian Game: Giuoco Pianissimo','Italiana: Giuoco Pianissimo'],['Sicilian Defense: Smith-Morra Gambit','Siciliana: Gambito Smith-Morra'],['Caro Kann Defense','Caro-Kann'],['London System','Sistema Londres'],['','']])assert.equal(es(a),b);
console.log('OK: partidas de Lichess y Chess.com, y nombres de aperturas');
