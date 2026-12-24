// Pruebas repetibles del detector de explicaciones. Uso: node dev/pruebas/explicar.test.cjs
const path=require('path'),assert=require('assert')
const root=path.resolve(__dirname,'../..')
const {Chess}=require(root+'/app/shared/chess.js')
const X=require(root+'/app/local/explain.js')
const book=[{"id": "final", "fen": "8/1K1k1p1p/6p1/8/2P5/8/8/8 b - - 0 48", "side": "black", "rf": "48... f5 49. c5 Ke7 50. c6 Kf6 51. c7 Kg5 52. c8=Q", "bl": "48... Kd6 49. Kb6 Kd7 50. Kb7", "eb": 0, "ea": -367}, {"id": "medio", "fen": "r3k2r/ppp1nppp/3pb3/4q3/8/2N1P1P1/PPPQP2P/1K1R1B1R b kq - 0 11", "side": "black", "rf": "11... Nd5 12. Nxd5 Qxd5 13. Qxd5 Bxd5 14. Rxd5 h5 15. Bg2", "bl": "11... O-O-O 12. Bg2 Kb8 13. Bf3 Nf5 14. e4 Ne7 15. Nd5", "eb": 75, "ea": -489}, {"id": "apertura", "fen": "r1bqk2r/1ppp1ppp/2n2n2/p1b1p3/4P3/1BP2N2/PP1P1PPP/RNBQK2R w KQkq - 2 6", "side": "white", "rf": "6. Bc2 d5 7. exd5 Qxd5 8. O-O Bg4 9. d3 O-O-O", "bl": "6. d4 exd4 7. e5 a4 8. Bxa4 Ne4 9. O-O dxc3", "eb": 64, "ea": -69}]
const sanLine=(fen,text)=>{const g=new Chess(fen),out=[];for(const t of text.split(/\s+/)){if(!t||/^\d+\./.test(t))continue;const m=g.move(t);if(!m)break;out.push(m.from+m.to+(m.promotion||''))}return out}
function fromBook(id){
 const g=book.find(x=>x.id===id); if(!g)throw Error('falta '+id)
 const me=g.side==='white'?'w':'b'
 const mine=sanLine(g.fen,g.rf), alt=sanLine(g.fen,g.bl)
 return {g,input:{fen:g.fen,me,attempt:mine[0],reply:mine.slice(1),alt,evBefore:{cp:g.eb*(me==='w'?1:-1)},evAfter:{cp:g.ea*(me==='w'?1:-1)}}}
}
const results=[]
function check(name,input,expect){
 const r=X.explain(input)
 results.push([name,r.motive,r.phrase])
 if(expect.motive)assert.equal(r.motive,expect.motive,name+': motivo '+r.motive+' · '+r.phrase)
 if(expect.has)for(const s of [].concat(expect.has))assert(r.phrase.includes(s),name+': falta «'+s+'» en «'+r.phrase+'»')
 if(expect.not)for(const s of [].concat(expect.not))assert(!r.phrase.includes(s),name+': sobra «'+s+'» en «'+r.phrase+'»')
 if(r.question){
  assert(r.question.options.length>=2,name+': pregunta con menos de 2 opciones')
  for(const v of r.question.valid)assert(r.question.options.some(o=>o.label===v),name+': respuesta válida fuera de las opciones')
 }
 // Cada paso de ambas líneas tiene una nota y las jugadas son legales.
 for(const k of ['mine','alt'])assert.equal(r.notes[k].length,r.lines[k].length)
 return r
}
// --- tres casos de referencia del laboratorio
let c=fromBook('final')
check('Final · carrera',c.input,{motive:'carrera',has:['c4','4 avances','juega el rival'],not:['obligad']})
c=fromBook('medio')
let r=check('Medio juego · cambios en d5',c.input,{motive:'cambio',has:['d5','alfil']})
assert.equal(r.evidence.last,'rival')
assert(r.question.valid.includes('El rival'))
c=fromBook('apertura')
r=check('Apertura · iniciativa',c.input,{motive:'amenaza',has:['d5','e4'],not:['gana una pieza']})
assert(r.contrast.includes('d4')&&r.contrast.includes('c5')&&r.contrast.includes('e5'),'contraste d4: '+r.contrast)
// --- jugada nueva desde el mismo FEN (no la de la partida): 48...Kc6?? en el final
c=fromBook('final')
check('Jugada nueva · Ke6',{...c.input,attempt:'d7e6',reply:sanLine('8/1K3p1p/4k1p1/8/2P5/8/8/8 w - - 1 49','c5 Kd7 c6+ Kd6 c7 Kd7 c8=Q+'),evAfter:{cp:-600}},{motive:'carrera'})
// --- pieza colgada (blancas): 1.e4 e5 2.Qh5 Nc6 3.Qxe5?? Nxe5
check('Colgada · dama',{fen:'r1bqkbnr/pppp1ppp/2n5/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR w KQkq - 2 3',me:'w',attempt:'h5e5',reply:['c6e5'],alt:['f1c4','g8f6'],evBefore:{cp:-20},evAfter:{cp:-900}},{motive:'cambio',has:['dama','peón']})
// --- ataque doble (negras): caballo rival en c7
check('Doble · Nc7+',{fen:'r1bqkbnr/pppp1ppp/2n5/1N2p3/4P3/8/PPPP1PPP/R1BQKBNR b KQkq - 3 3',me:'b',attempt:'g8f6',reply:['b5c7','e8e7','c7a8'],alt:['d8d6'],evBefore:{cp:-100},evAfter:{cp:-500}},{motive:'doble',has:['Nxc7+','tu rey y la torre de a8']})
// --- mate en contra (negras): mate del pastor
check('Mate · pastor',{fen:'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 3 3',me:'b',attempt:'f8c5',reply:['f3f7'],alt:['g8f6'],evBefore:{cp:-30},evAfter:{mate:-1}},{motive:'mate',has:['Qxf7#']})
// --- captura recuperable: la línea termina con una recaptura pendiente
r=check('Recaptura pendiente',{fen:'r1bqkbnr/pppp1ppp/2n5/4p3/3PP3/8/PPP2PPP/RNBQKBNR b KQkq - 0 3',me:'b',attempt:'g8f6',reply:['d4e5','c6e5'],alt:['e5d4'],evBefore:{cp:-30},evAfter:{cp:-60}},{})
assert(!/perdés \d+ puntos/.test(r.phrase))
// --- tablas: la jugada fuerza tablas por ahogado
check('Tablas · ahogado',{fen:'7k/5K2/8/6Q1/8/8/8/8 w - - 0 1',me:'w',attempt:'g5g6',reply:[],alt:['g5g7'],evBefore:{mate:1},evAfter:{cp:0}},{motive:'tablas',has:['ahogado']})
check('Mate perdido',{fen:'7k/5K2/8/6Q1/8/8/8/8 w - - 0 1',me:'w',attempt:'g5d8',reply:['h8h7'],alt:['g5g7'],evBefore:{mate:1},evAfter:{mate:3}},{})
check('Mate perdido sin mate después',{fen:'7k/5K2/8/6Q1/8/8/8/8 w - - 0 1',me:'w',attempt:'g5a5',reply:['h8h7'],alt:['g5g7'],evBefore:{mate:1},evAfter:{cp:900}},{motive:'mate_perdido',has:['mate en 1']})
// --- el ejemplo de Tu jugada: Bxd7+ con el caballo de e5 clavado
check('Bxd7+ y la clavada',{fen:'r1bqkb1r/1ppp1ppp/p4n2/4n3/B7/8/PPPP1PPP/RNBQR1K1 w kq - 0 8',me:'w',attempt:'a4d7',reply:['c8d7','d2d4'],alt:['d2d4','d8e7','d4e5'],evBefore:{cp:288},evAfter:{cp:-458}},{motive:'cambio',has:['alfil por un peón','clavado']})
// --- negras: un error con el tablero dado vuelta
check('Negras · colgada',{fen:'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2',me:'b',attempt:'d8h4',reply:['f3h4'],alt:['b8c6'],evBefore:{cp:-40},evAfter:{cp:-900}},{motive:'colgada',has:['dama','Nxh4']})
// --- línea incompleta (motor sin variante)
r=check('Línea incompleta',{fen:'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',me:'b',attempt:'a7a6',reply:[],alt:[],evBefore:{cp:-30},evAfter:{cp:-60}},{motive:'sin_evidencia'})
assert.equal(r.status,'sin_evidencia')
// --- alternativa válida fuera del solucionario: jugar la misma que el motor no produce explicación de error
r=check('Jugada igual a la alternativa',{fen:'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',me:'b',attempt:'e7e5',reply:['g1f3'],alt:['e7e5','g1f3'],evBefore:{cp:-30},evAfter:{cp:-30}},{})
assert.equal(r.lines.alt.length,0)
for(const [n,m,p] of results)console.log(n.padEnd(28),(m||'').padEnd(14),p)
console.log('OK',results.length,'casos')
