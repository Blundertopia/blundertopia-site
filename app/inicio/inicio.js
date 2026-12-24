// Inicio: «Tu jugada» y la sesión de 15 posiciones. Lo de la derecha (partidas, jugadas por día, ideas) está en panel.js.
;(async()=>{
if(await window.journeyPortada)return // quien entra por primera vez ve la portada (portada/portada.js)
const id=x=>document.getElementById(x),q=x=>document.querySelector(x)
// Vienen de puzzles de Lichess (dev/puzzles/arranque.py) hasta que haya errores propios; en un puzzle no hay jugada tuya (null) y la fecha es su id.
// Cada posición: [fen, jugadas que sirven, la que jugaste, fecha, número de jugada, última del rival, casilla, apertura, color, partidas atrás, si fue un error grave].
const posiciones=await fetch('/inicio/posiciones.json').then(r=>r.json())
// Tus errores salen de las partidas que analizaste. Con PROPIAS o más se usan solo esos; antes, los puzzles completan.
const PROPIAS=15
const propias=[[],[],[]],fenDe=new Map() // fenDe: id de la posición -> fen
try{
 for(const g of await journeyHistory.analyses())for(const p of journeyHistory.positions(g,Chess)){
  fenDe.set(p.id,p.fen)
  propias[p.ph==='opening'?0:p.ph==='endgame'?2:1].push([p.fen,p.good.map(x=>x[0]),p.pl,p.d,p.mv,p.lm,p.plu.slice(2,4),p.op||'',p.side==='white'?0:1,0,p.j==='b'])
 }
}catch(e){console.warn('No se pudieron leer tus errores',e)}
const puzzles=posiciones.rapidas
posiciones.rapidas=propias.flat().length>=PROPIAS?propias:propias.map((mias,i)=>[...mias,...puzzles[i]])
const origen=p=>p[2]?short(p[3])+' · Jugada '+p[4]:'Puzzle de Lichess'
const phases=['Apertura','Medio juego','Final'],date=s=>s.split('-').reverse().join('/'),short=d=>d.slice(2).split('-').reverse().join('/')

const board=id('board')
let active,game,me,selected,last,queue,current,failed,correct,total,review,number
const names={p:'peón',r:'torre',n:'caballo',b:'alfil',q:'dama',k:'rey'}
for(let i=0;i<64;i++){
 const b=document.createElement('button')
 
 b.onkeydown=e=>{
 if(!document.getElementById('analysisStrip')?.hidden&&(e.key==='ArrowLeft'||e.key==='ArrowRight'))return
 const d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-8,ArrowDown:8}[e.key]
 if(d){e.preventDefault();const next=board.children[i+d];if(next&&(Math.abs(d)>1||i>>3===(i+d)>>3)){b.tabIndex=-1;next.tabIndex=0;next.focus()}}
 }
 board.append(b)
}
let dropping=false
 CB.input(board,{
  tap:choose,isSel:s=>selected===s,
  canDrag:s=>active&&(coach.exploring()?game.get(s)?.color===game.turn():game.turn()===me&&game.get(s)?.color===me),
  drop:(from,to)=>{
   dropping=true
   try{choose(to)}finally{dropping=false}
  }
 })
 function draw(){
 board.inert=!active
 const files=me==='w'?'abcdefgh':'hgfedcba', ranks=me==='w'?'87654321':'12345678'
 for(const [sel,chars] of [['.files',files],['.ranks',ranks]]){
 q('figure '+sel).innerHTML=[...chars].map(x=>'<span>'+x+'</span>').join('')
 }
 let points=0
 const targets=selected?game.moves({square:selected,verbose:true}).map(m=>m.to):[]
 Array.from(board.children).forEach((b,i)=>{
 const s=files[i%8]+ranks[i>>3], p=game.get(s)
 b.dataset.s=s
 const key=p?p.color+p.type:''
 if(b.dataset.piece!==key){
  b.dataset.piece=key
  b.replaceChildren()
  if(key){
   const piece=document.createElement('i')
   piece.className='piece burnett '+key;piece.setAttribute('aria-hidden','true');b.append(piece)
  }
 }
 b.tabIndex=active&&i===48?0:-1
 b.setAttribute('aria-label',s+(p?' · '+names[p.type]+' de las '+(p.color==='w'?'blancas':'negras'):' · vacía'))
 b.className=['square',(i%8+(i>>3))%2?'dark':'',selected===s?'selected':'',targets.includes(s)?(p?'target capture':'target'):'',last.includes(s)?'last':''].join(' ')
 if(p)points+=(p.color==='w'?1:-1)*({p:1,n:3,b:3,r:5,q:9,k:0}[p.type])
 })
}
function load(){
 current=queue.shift();active=true;failed=false;selected='';last=previousMove(current);game=new Chess(current[0]);me=game.turn()
 id('counter').textContent=review?'Repaso':(++number)+' / '+total
 id('topic').textContent=phases[bank.get(current[0]).p]
 if(daily&&!review)failed=state.plan.pending===current[0]
 id('origin').textContent=current[2]?date(current[3])+' · Jugada '+current[4]:'Puzzle de Lichess'
 id('status').textContent=me==='w'?'Juegan blancas':'Juegan negras'
 id('detail').textContent=daily?questions[state.focus.tag]:'';id('next').hidden=id('reason').hidden=true;id('reason').selectedIndex=0
 id('show').hidden=id('hint').hidden=false;draw();board.children[48].focus({preventScroll:true})
}
function choose(s){
 if(!active)return
 if(game.get(s)?.color===(coach.exploring()?game.turn():me)){selected=selected===s?'':s;draw();return}
 if(!selected)return
 const move=game.move({from:selected,to:s,promotion:'q'})
 if(!move){id(freePlay?'sceneTurn':'status').textContent='Jugada ilegal';return}
 if(coach.exploring())return coach.explored(move)
 window.ChessJourney?.moved()
 if(current[1].includes(move.from+move.to+(move.promotion||'')))return solved(move)
 if(freePlay)return coach.inspect(move);game.undo();markFailed();selected='';draw();id('status').textContent='Intentá otra jugada';id('detail').textContent=move.san+' no figura entre las soluciones.'
}
function markFailed(){
 failed=true
 if(daily&&!review){state.plan.pending=current[0];save()}
}
function solved(move,revealed=false){
 anotarHecha(current[0],!failed)
 window.moveSound?.(move,dropping);if(freePlay)return finishScene(move,revealed)
 active=false;last=[move.from,move.to];selected='';draw()
 id('status').textContent=(revealed?'Solución':'Bien')+' · '+move.san
 id('detail').textContent=current[2]?'En la partida jugaste '+current[2]+'.':''
 if(!review){if(failed)retry.push(current);else correct++}
 const key=current[0]
 if(daily){
  const plan=state.plan
  if(review)plan.retry=plan.retry.filter(k=>k!==key)
  else{
   plan.done.push(key);plan.pending=null
   if(failed)plan.retry.push(key)
  }
  if(nextBlock()<0&&!plan.retry.length&&!state.completed.includes(plan.day))state.completed.push(plan.day)
  save()
 }
 if(!review)recordAttempt(current,!failed)
 id('show').hidden=id('hint').hidden=true;id('reason').hidden=false;id('next').hidden=false;id('next').focus({preventScroll:true})
}
let retry=[],tags=[]
id('hint').onclick=()=>{markFailed();id('detail').textContent='Mirá la pieza de '+current[1][0].slice(0,2)+'.'}
id('reason').onchange=()=>{
 const entry=state.attempts.find(a=>a.key===current[0]&&a.day===today())
 if(entry){entry.tag=id('reason').selectedIndex;save()}
}
id('show').onclick=()=>{failed=true;const u=current[1][0];game=new Chess(current[0]);solved(game.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||'q'}),true)}
id('next').onclick=()=>{
 if(!current)return exitLesson()
 if(id('reason').selectedIndex)tags.push(id('reason').selectedIndex)
 if(!queue.length&&!review&&retry.length){queue=retry;review=true}
 if(queue.length)return load()
 current=null;id('counter').textContent='Sesión completa';id('topic').textContent=correct+' de '+total;id('origin').textContent='Al primer intento, sin ayuda'
 id('reason').hidden=true;id('status').textContent='Para tu próxima partida'
 const tag=tags.sort((a,b)=>tags.filter(t=>t===b).length-tags.filter(t=>t===a).length)[0]||0
 id('detail').textContent=questions[tag]
 id('next').textContent='Volver al inicio →'
}
function exitLesson(){
 if(location.hash)location.hash='';else route()
}
id('back').onclick=exitLesson
// One local calendar day per first attempt. UTC arithmetic avoids DST shifts.
const today=()=>journeyDay.number()
const monday=d=>d-(d+3)%7
const database=await window.blunderApi.use('db')
const progress=database.doc('progress/main')
const stored=await progress.get()
let pending=Promise.resolve()
const storeKey='scoresheet.coach.v1'
let state={cards:{},attempts:[],games:[],completed:[]}
try{
 const saved=localStorage.getItem(storeKey)
 if(saved)state=JSON.parse(saved)
}catch{warn()}
if(stored.exists)state=stored.data()
// Dos dispositivos pueden haber sumado el mismo intento de Corregir jugadas antes de juntarse.
state.attempts=[...new Map(state.attempts.map((a,i)=>[a.t?a.key+a.t:i,a])).values()]
function warn(){id('storageWarning').hidden=false}
function save(){
 const snapshot=structuredClone(state)
 pending=pending.then(()=>progress.set(snapshot)).then(()=>{if(!database.isOnline())warn()}).catch(warn)
 try{localStorage.setItem(storeKey,JSON.stringify(state))}catch{warn()}
}
const bank=new Map()
posiciones.rapidas.forEach((items,p)=>items.forEach(item=>bank.set(item[0],{item,p})))
puzzles.forEach((items,p)=>items.forEach(item=>bank.has(item[0])||bank.set(item[0],{item,p}))) // los que ya quedaron para repasar
posiciones.otras.forEach(([p,item])=>bank.has(item[0])||bank.set(item[0],{item,p}))
function previousMove(item){
 const uci=item?.[5]
 return uci?[uci.slice(0,2),uci.slice(2,4)]:[]
}
const questions=['¿Qué amenaza la última jugada?','¿Qué amenaza la última jugada?','¿Qué pieza queda sin defensa?','¿Qué respuesta cambia tu cálculo?','¿Qué revisarías con diez segundos más?']
const causes=['','Amenazas','Piezas sueltas','Cálculo','Apuro']
const recent=list=>list.filter(x=>x.day>today()-30)
const count=(arr,test)=>arr.reduce((a,x)=>a+Number(test(x)),0)
const labels=arr=>causes.map((_,i)=>i?count(arr,x=>x.tag===i):0)
function schedule(previous,ok,day){
 const step=ok?Math.min((previous?.step??-1)+1,4):-1
 return {step,day,due:day+[1,2,4,14,30][Math.max(step,0)]}
}
// Cada posición terminada, también las repetidas: Corregir jugadas las suma a su progreso (deInicio, en tools/blunder).
function anotarHecha(key,ok){
 state.hechas=[...state.hechas||[],{t:Date.now(),key,ok}].slice(-500)
 save()
}
function sumarIntento(key,ok,t){
 const previous=state.cards[key],day=journeyDay.number(t)
 if(previous&&previous.due>day)return
 state.cards[key]=schedule(previous,ok,day)
 state.attempts.push({day,t,key,phase:bank.get(key).p,ok,tag:0,gap:previous?day-previous.day:0})
 state.attempts=recent(state.attempts)
}
function recordAttempt(item,ok){
 sumarIntento(item[0],ok,Date.now())
 save()
}
// Suma lo que resolviste en Corregir jugadas en los últimos 30 días: veces resuelta, repasos e intentos. Es el camino inverso de anotarHecha.
// Solo «Mejor jugada», que es el mismo ejercicio. Las horas ya sumadas quedan en state.corregidas.
async function deCorregir(){
 try{
  const guardado=(await fetch('/api/db/blunder',{cache:'no-store'}).then(r=>r.json()))['progress/main']?.d
  const local=JSON.parse(localStorage.getItem('blunder-replay')||'null') // lo último puede no haber llegado a la base
  const vale=t=>journeyDay.number(t)>today()-30,ya=new Set(state.corregidas||[])
  const log=[...new Map([...guardado?.log||[],...local?.log||[]].map(l=>[l.t,l])).values()]
   .filter(l=>(l.m||'find')==='find'&&l.why!=='inicio'&&l.why!=='skipped'&&vale(l.t)&&!ya.has(l.t)).sort((a,b)=>a.t-b.t)
  if(!log.length)return
  // Las que no salen de tus análisis están en el archivo de posiciones de esa página.
  if(log.some(l=>!fenDe.has(l.id)))for(const p of await fetch('/tools/blunder/positions.json').then(r=>r.json()))fenDe.set(p.id,p.fen)
  const lugar=fen=>fen.split(' ').slice(0,4).join(' '),claves=new Map([...bank.keys()].map(k=>[lugar(k),k]))
  for(const l of log){
   const fen=fenDe.get(l.id)
   if(!fen)continue // el análisis todavía no llegó de tu otro dispositivo
   ya.add(l.t)
   const key=claves.get(lugar(fen))
   if(!key)continue
   sumarIntento(key,!!l.ok,l.t)
   if(l.why==='ok')state.solved[key]=(state.solved[key]||0)+1
  }
  state.corregidas=[...ya].filter(vale)
  save()
 }catch(e){console.warn('No se pudo leer lo resuelto en Corregir jugadas',e)}
}
function dueKeys(day){
 return Object.keys(state.cards).filter(k=>bank.has(k)&&state.cards[k].due<=day)
  .sort((a,b)=>state.cards[a].due-state.cards[b].due)
}
function weeklyFocus(day){
 const attempts=recent(state.attempts),freq=labels(attempts)
 const scores=posiciones.graves.map(([errors,moves],p)=>{
  const samples=attempts.filter(a=>a.phase===p)
  // Ten prior observations keep a single missed drill from deciding the week.
  return (10*errors/moves+count(samples,a=>!a.ok))/(10+samples.length)
 })
 return {week:monday(day),phase:scores.indexOf(Math.max(...scores)),tag:freq.indexOf(Math.max(...freq))}
}
function makePlan(day){
 const buckets=posiciones.rapidas.map(items=>items.filter(x=>!state.cards[x[0]]).map(x=>x[0]))
 const fresh=[]
 for(let i=0;i<Math.max(...buckets.map(b=>b.length));i++){
  for(const bucket of buckets)if(bucket[i])fresh.push(bucket[i])
 }
 const order=[...dueKeys(day),...fresh]
 const remaining=new Set(order)
 function take(list){
  const keys=[]
  for(const k of list)if(remaining.delete(k)){
   keys.push(k)
   if(keys.length===5)break
  }
  return keys
 }
 const first=take(order)
 const focus=take([...order.filter(k=>bank.get(k).p===state.focus.phase),...order])
 const mixed=take([...remaining])
 return {day,blocks:[first,focus,mixed].filter(a=>a.length),done:[],retry:[],pending:null}
}
function ensurePlan(){
 const day=today()
 if(state.focus?.week!==monday(day))state.focus=weeklyFocus(day)
 if(state.plan?.day!==day||state.plan.blocks.flat().some(k=>!bank.has(k))){
  state.plan=makePlan(day)
  save()
 }
}
function blockLeft(block){return block.filter(k=>!state.plan.done.includes(k))}
function nextBlock(){return state.plan.blocks.findIndex(block=>blockLeft(block).length)}
 // Shared by the lobby and 20 sin errores. The scale runs from -1 to 1.
 function studyChance(cp){
  return 2/(1+Math.exp(-.00368208*Math.max(-1000,Math.min(1000,cp))))-1
 }
 function studyGrade(drop){
  return drop>=.30?'blun':drop>=.20?'mist':drop>=.10?'inacc':'good'
 }
 function describeVariation({move:m,fen},line,me){
  const pieces={p:'el peón',n:'el caballo',b:'el alfil',r:'la torre',q:'la dama',k:'el rey'}
  const who=m.color===me?'Tu respuesta':'Rival'
  const prefix=who+' · '+m.san+' — '
  if(m.san.includes('#'))return prefix+'jaque mate.'
  if(m.captured){
   const attempt=line[0].move
   if(m===line[1].move&&attempt.captured&&m.to===attempt.to&&line[2]?.move.to!==m.to){
    const noun=p=>pieces[p].replace(/^el /,'un ').replace(/^la /,'una ')
    return prefix+'cambiás '+noun(m.captured)+' por '+noun(attempt.captured)+'.'
   }
   return prefix+(m.color===me?'capturás ':'captura ')+pieces[m.captured]+' en '+(m.flags.includes('e')?m.to[0]+m.from[1]:m.to)+(m.san.includes('+')?' con jaque.':'.')
  }
  if(m.san.includes('+'))return prefix+'jaque al rey.'
  if(m.promotion)return prefix+'coronación en '+m.to+'.'
  if(m.flags.includes('k')||m.flags.includes('q'))return prefix+'enroque.'
  // Test attacks by granting the same player another turn, without en passant.
  const fields=fen.split(' ')
  fields[1]=m.color;fields[3]='-'
  const attacks=new Chess(fields.join(' ')).moves({square:m.to,verbose:true})
   .filter(t=>t.captured&&t.captured!=='k')
   .sort((a,b)=>'pnbrq'.indexOf(b.captured)-'pnbrq'.indexOf(a.captured))
  if(attacks.length)return prefix+'ataca '+attacks.slice(0,2).map(t=>pieces[t.captured]+' de '+t.to).join(' y ')+'.'
  const i=line.findIndex(step=>step.move===m)
  const follow=line[i+2]?.move
  if(follow?.san.includes('#'))return prefix+'en esta variante sigue '+follow.san+', mate.'
  if(follow?.captured)return prefix+'en esta variante sigue '+follow.san+' y cae '+pieces[follow.captured]+'.'
  if(follow?.san.includes('+'))return prefix+'en esta variante sigue '+follow.san+' con jaque.'
  if(line[i+1])return prefix+'la variante sigue con '+line[i+1].move.san+(follow?' y '+follow.san:'')+'.'
  return prefix+(m.color===me?'continuación sugerida.':'mejor respuesta del motor.')
 }


// One short-lived UCI worker per attempt. Scores always use the player's point of view.
const coach=(()=>{
 const strip=id('analysisStrip'),grade=id('mistakeGrade'),text=id('replyText')
 const info=q('.sceneInfo'),prev=id('prevPly'),next=id('nextPly')
 let task,baseline,line=[],ply=0,tutor,tries=[],mode='',explore=false,token=0
 const tutorHost=document.createElement('div')
 tutorHost.id='tutorHost';text.after(tutorHost)
 // Vistas del panel «Entender el error» sobre el mismo tablero. La partida real no cambia.
 function tutorView(v){
  if(strip.hidden)return
  if(!v){if(line.length)showLine(ply);return}
  game=new Chess(v.fen);last=v.last||[];draw()
  window.chessInk?.clear();window.chessInk?.show(v.arrow?{from:v.arrow.from,to:v.arrow.to}:null,v.arrow?.own,v.arrow?.color)
 }
 function getTutor(){
  if(!tutor&&window.ChessTutor)tutor=ChessTutor.create(tutorHost,{show:tutorView,practice:()=>retry()})
  return tutor
 }

 function close(){
  if(task){clearTimeout(task.timer);task.worker?.terminate();task=null}
  token++;explore=false;mode='';strip.dataset.mode='';id('compare').hidden=true;id('explore').hidden=true;id('tryAgain').hidden=false
  window.chessInk?.show(null);window.chessInk?.clear()
  strip.hidden=true;info.hidden=false
  id('como').open=false
  text.hidden=false;tutor?.close()
 }
 function retry(){
  if(strip.hidden)return
  const missed=failed
  freeScene(true);failed=missed
  board.children[48].focus({preventScroll:true})
 }
 function score(s){
  if(s.mate)return (s.value>0?'+':'−')+'M'+Math.abs(s.value)
  return (s.value>0?'+':'')+(s.value/100).toFixed(2).replace('.',',')
 }
 // Regla de «Aprender de tus errores» de Lichess: una jugada sirve si pierde menos de 4 puntos de
 // chances de ganar (0-100) respecto de la mejor. Un mate largo cambiado por una posición que gana igual
 // también sirve; un mate en 3 o menos que se escapa, no.
 function lichessChance(s){
  if(!s.mate)return studyChance(s.value)
  const cp=(21-Math.min(10,Math.abs(s.value)))*100*(s.value>0?1:-1)
  return 2/(1+Math.exp(-.00368208*cp))-1
 }
 function classify(a,b){
  if(b.mate&&b.value<0)return a.mate&&a.value<0?'Mate en contra':'Error grave'
  if(b.mate)return 'Mate a favor'
  if(a.mate&&a.value<0)return 'Defensa'
  const drop=(lichessChance(a)-lichessChance(b))/2
  if(a.mate)return a.value>3&&drop<.04?'También gana':'Mate perdido'
  if(drop<.04)return 'Alternativa viable'
  const grade=studyGrade(drop*2)
  if(grade==='good')return 'Pérdida leve'
  return {blun:'Error grave',mist:'Error',inacc:'Imprecisión'}[grade]
 }
 function showLine(i){
  ply=i
  game=new Chess(line[i].fen)
  const {move}=line[i],upcoming=line[i+1]?.move
  last=[move.from,move.to];draw()
  window.chessInk?.clear();window.chessInk?.show(upcoming,upcoming?.color===me)
  prev.disabled=!i
  next.textContent=upcoming?'Ver '+upcoming.san+' →':'Volver al intento'
  text.textContent=upcoming?describeVariation(line[i+1],line,me):'Fin de la variante · '+move.san
 }
 prev.onclick=()=>{text.hidden=false;showLine(Math.max(0,ply-1))}
 next.onclick=()=>{text.hidden=false;showLine((ply+1)%line.length)}
 id('tryAgain').onclick=retry
 // ← reintenta y → avanza en la variante mientras se muestra el análisis de tu intento.
 document.addEventListener('keydown',e=>{
  if(strip.hidden||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return
  if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
  const t=e.target
  if(t&&(t.isContentEditable||/^(input|textarea|select)$/i.test(t.tagName))||document.querySelector('dialog[open]'))return
  e.preventDefault()
  if(mode==='solved'){if(explore)return;if(!id('variation').hidden)(e.key==='ArrowLeft'?prev:next).click();return}
  if(e.key==='ArrowLeft')retry()
  else if(!id('variation').hidden&&line.length>1)next.click()
 })
 function inspect(move){
  active=false;selected='';last=[move.from,move.to];draw()
  window.moveSound?.(move,dropping)
  const fen=current[0],after=game.fen(),job=task={}
  const priorFailure=failed
  failed=true
  info.hidden=true;strip.hidden=false
  id('variation').hidden=true
  line=[];tutor?.close();text.hidden=false
  grade.textContent=move.san+' · Analizando…'
  grade.dataset.tone='wait'
  id('swing').textContent=id('searchDepth').textContent=''
  text.textContent='Stockfish busca la mejor respuesta.'
  const controls=q('.lineControls')
  if(controls.getBoundingClientRect().bottom>innerHeight)
   controls.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  line=[{move,fen:after}]
  const terminal=game.in_checkmate()?'Jaque mate':game.in_draw()?'Tablas':''
  if(game.in_checkmate()){
   close();failed=priorFailure;finishScene(move,false);return
  }
  let before=baseline?.fen===fen?baseline.score:null
  let best,ref,mine2
  function stop(){
   clearTimeout(job.timer);job.worker?.terminate();task=null
  }
  function unavailable(){
   if(task!==job)return
   stop();grade.textContent=move.san+' · Sin evaluación'
   text.textContent='El motor local no respondió. Reintentá o pedí una pista.'
  }
  function result(b){
   const position=new Chess(after)
   for(const u of b.pv.slice(0,6)){
    const m=position.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||'q'})
    if(!m)break
    line.push({move:m,fen:position.fen()})
   }
   if(!terminal&&line.length===1)return unavailable()
   stop()
   const label=classify(ref,b)
   tries.push({san:move.san,label,s:b})
   const viable=['Alternativa viable','También gana','Mate a favor','Defensa'].includes(label)
   if(viable)failed=priorFailure
   grade.dataset.tone=viable?'good':label==='Error grave'||label==='Mate perdido'?'bad':'warn'
   grade.textContent=move.san+' · '+label
   id('swing').textContent=score(ref)+' → '+score(b)
   id('searchDepth').textContent='Profundidad inicial '+before.depth+(terminal?'':', respuesta '+b.depth)+'.'
   if(terminal){text.textContent='Tu jugada termina la partida en tablas.';return}
   id('variation').hidden=false;showLine(0)
   if(!viable&&!b.mate&&!before.mate){
    if(before.value>=100&&Math.abs(b.value)<50)text.textContent+=' Se pierde la ventaja.'
    else if(before.value>=-30&&b.value<=-100)text.textContent+=' Quedás en desventaja.'
   }
   if(!viable&&b.mate&&b.value<0)text.textContent+=' Mate en '+Math.abs(b.value)+'.'
   if(!viable&&window.ChessExplain&&getTutor()){
    try{
     const ev=s=>s.mate?{mate:s.value}:{cp:s.value}
     const r=ChessExplain.explain({fen,me,attempt:move.from+move.to+(move.promotion||''),reply:b.pv,alt:before.pv||[],evBefore:ev(before),evAfter:ev(b)})
     if(r.phrase){text.hidden=true;tutor.load(r)}
    }catch(error){console.error(error)}
   }
  }
  try{
   const worker=job.worker=new Worker('/shared/sf.js')
   job.timer=setTimeout(unavailable,12000)
   worker.onerror=unavailable
   const send=s=>worker.postMessage(s)
   function search(){
    best=null
    if(before&&terminal){ref=before;return result({value:0,pv:[],depth:0})}
    send('position fen '+(before?after:fen))
    send('go depth '+(before?13:14)+' movetime 1400')
   }
   worker.onmessage=({data})=>{
    if(job!==task)return
    if(data==='readyok')return search()
    const match=/^info depth (\d+).*?score (cp|mate) (-?\d+) (?!upperbound|lowerbound).*?\bpv (.+)/.exec(data)
    if(match)best={depth:+match[1],mate:match[2]==='mate',value:Number(match[3])*(before?-1:1),pv:match[4].trim().split(/\s+/)}
    if(!data.startsWith('bestmove'))return
    if(!best)return unavailable()
    if(mine2){
     if(!best.mate)ref={...before,value:best.value}
     return result(mine2)
    }
    if(before){
     ref=before
     // Stockfish 10 puntúa mejor al que mueve. Antes de marcar un error se mide también la posición después de la mejor jugada.
     const u=before.pv[0]||'',alt=new Chess(fen)
     const other=u!==move.from+move.to+(move.promotion||'')&&alt.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||'q'})
     if(before.mate||best.mate||!other||alt.game_over()||classify(before,best)==='Alternativa viable')return result(best)
     mine2=best;best=null
     send('position fen '+alt.fen());send('go depth 13 movetime 1400')
     return
    }
    before=best;baseline={fen,score:best};search()
   }
   send('uci');send('setoption name Hash value 16');send('isready')
  }catch{unavailable()}
 }
 // Un análisis corto con su propio worker. Devuelve la evaluación desde el lado de quien mueve.
 function engine(fen,depth,ms){
  return new Promise(res=>{
   let w,best=null,done=false
   const end=v=>{if(done)return;done=true;clearTimeout(t);w?.terminate();res(v)}
   const t=setTimeout(()=>end(best),ms+5000)
   try{
    w=new Worker('/shared/sf.js');w.onerror=()=>end(null)
    w.onmessage=({data})=>{
     if(data==='readyok'){w.postMessage('position fen '+fen);w.postMessage('go depth '+depth+' movetime '+ms);return}
     const m=/^info depth (\d+).*?score (cp|mate) (-?\d+) (?!upperbound|lowerbound).*?\bpv (.+)/.exec(data)
     if(m)best={depth:+m[1],mate:m[2]==='mate',value:+m[3],pv:m[4].trim().split(/\s+/)}
     if(data.startsWith('bestmove'))end(best)
    }
    w.postMessage('uci');w.postMessage('setoption name Hash value 16');w.postMessage('isready')
   }catch{end(null)}
  })
 }
 const mine=(b,fen)=>b&&{...b,value:new Chess(fen).turn()===me?b.value:-b.value}
 // Después de resolver (o de ver la solución): la línea del motor desde tu jugada, cuánto conserva frente a
 // lo que probaste antes, y un modo para mover piezas de los dos colores dentro de esa variante.
 async function review(move,revealed){
  const job=++token,after=game.fen()
  mode='solved';strip.dataset.mode='solved';explore=false
  info.hidden=true;strip.hidden=false;tutor?.close();text.hidden=false
  id('tryAgain').hidden=true;id('variation').hidden=true;id('explore').hidden=true;id('compare').hidden=true
  grade.dataset.tone='good';grade.textContent=(revealed?'Solución':'Bien')+' · '+move.san
  id('swing').textContent='';id('searchDepth').textContent=''
  text.textContent='Stockfish sigue la línea…'
  line=[{move,fen:after}]
  const pos=new Chess(after)
  let b=pos.game_over()?null:mine(await engine(after,14,1400),after)
  if(job!==token)return
  if(b){
   for(const u of b.pv.slice(0,8)){const m=pos.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||'q'});if(!m)break;line.push({move:m,fen:pos.fen()})}
   id('swing').textContent=score(b)
  }else if(pos.in_checkmate())id('swing').textContent='Jaque mate'
  const rows=[`<div class="cmpRow good"><b>${move.san}</b><span>${revealed?'solución':'tu jugada'}</span><span>${b?score(b):pos.in_checkmate()?'mate':'–'}</span></div>`]
  const seen=new Set([move.san])
  for(const t of tries){if(seen.has(t.san))continue;seen.add(t.san);rows.push(`<div class="cmpRow ${['Alternativa viable','También gana','Mate a favor','Defensa'].includes(t.label)?'good':'bad'}"><b>${t.san}</b><span>${t.label.toLowerCase()}</span><span>${score(t.s)}</span></div>`)}
  const cmp=id('compare');cmp.hidden=rows.length<2
  cmp.innerHTML='<small>Jugadas analizadas, evaluadas desde tu lado</small>'+rows.join('')
  if(line.length>1){id('variation').hidden=false;showLine(0)}else text.textContent=pos.in_checkmate()?'Jaque mate.':'Fin de la partida.'
  id('explore').hidden=false;id('explore').textContent='Explorar desde acá'
 }
 id('explore').onclick=()=>{
  if(mode!=='solved')return
  if(explore){explore=false;active=false;selected='';id('explore').textContent='Explorar desde acá';id('variation').hidden=line.length<2;showLine(Math.min(ply,line.length-1));return}
  explore=true;active=true;selected='';id('variation').hidden=true
  game=new Chess(line[ply].fen);draw()
  window.chessInk?.clear();window.chessInk?.show(null)
  id('explore').textContent='Volver a la línea'
  text.textContent='Mové cualquier pieza del color que juega. Stockfish evalúa cada jugada desde tu lado.'
 }
 async function explored(move){
  const job=++token,fen=game.fen()
  selected='';last=[move.from,move.to];draw();window.moveSound?.(move,dropping)
  window.chessInk?.clear();window.chessInk?.show(null)
  text.textContent=move.san+' · analizando…'
  if(game.game_over()){id('swing').textContent=game.in_checkmate()?(game.turn()===me?'Mate en contra':'Mate a favor'):'Tablas';text.textContent=move.san+' · fin de la partida.';return}
  const b=mine(await engine(fen,12,700),fen)
  if(job!==token||!explore)return
  if(!b){text.textContent=move.san+' · sin evaluación.';return}
  id('swing').textContent=score(b)
  const reply=new Chess(fen).move({from:b.pv[0].slice(0,2),to:b.pv[0].slice(2,4),promotion:b.pv[0][4]||'q'})
  if(reply)window.chessInk?.show(reply,reply.color===me)
  text.textContent=move.san+' · '+score(b)+(reply?' · la mejor respuesta es '+reply.san+' (flecha).':'')
 }
 return {inspect,close,retry,review,explored,exploring:()=>mode==='solved'&&explore,resetTries:()=>{tries=[]}}
})()


// A single independent puzzle uses the same rules, board and review schedule.
let freePlay=false,sceneIndex=0
const scenes=[...new Map(posiciones.rapidas.flat().map(p=>[p[0],p])).values()]
const sceneDate=today()
// Tu jugada ofrece solo las posiciones con menos resoluciones.
const timesSolved=item=>state.solved?.[item[0]]||0
// Primera vez: arranca con los aciertos que ya estaban registrados.
if(!state.solved){
 state.solved={}
 for(const a of state.attempts||[])if(a.ok)state.solved[a.key]=(state.solved[a.key]||0)+1
}
function pickScene(){
 const pool=scenes.filter(p=>p!==current)
 const least=Math.min(...pool.map(timesSolved))
 const iguales=pool.filter(p=>timesSolved(p)===least),mias=iguales.filter(p=>p[2]),options=mias.length?mias:iguales // primero tus errores
 return options[Math.floor(Math.random()*options.length)]
}
function sceneCount(){
 const n=timesSolved(current)
 return n?' · resuelta '+n+(n===1?' vez':' veces'):' · sin resolver'
}
function sinPosiciones(){
 active=false;freePlay=true;daily=false;current=null;game=new Chess();me='w';last=[];selected=''
 id('boardSlot').append(q('figure'))
 id('sceneTurn').textContent='No hay posiciones propias'
 id('sceneTitle').parentElement.textContent='Se obtienen de los errores de tus partidas.'
 q('.hints').hidden=true
 draw()
}
function freeScene(keep=false){
 coach.close()
 if(!scenes.length)return sinPosiciones()
 freePlay=true;daily=false;review=false;failed=false
 if(!keep||!current||!scenes.includes(current)){current=pickScene();coach.resetTries()}
 game=new Chess(current[0]);me=game.turn();last=previousMove(current);selected='';active=true
 id('boardSlot').append(q('figure'))
 id('sceneTurn').dataset.turn=me
 id('sceneTitle').textContent=phases[bank.get(current[0]).p]
 id('sceneTurn').textContent=me==='w'?'Juegan blancas':'Juegan negras'
 id('sceneOrigin').textContent=origen(current)+sceneCount()
 id('clue').hidden=id('solution').hidden=false;id('again').hidden=true
 id('compartir').hidden=!journeyCompartir.activo||!current[2]
 draw()
 if(sceneIndex&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  board.animate([{opacity:.55,transform:'scale(.993)'},{opacity:1,transform:'scale(1)'}],{duration:240,easing:'ease-out'})
 }
}
function finishScene(move,revealed){
 active=false;last=[move.from,move.to];selected='';draw()
 if(!revealed){state.solved||={};state.solved[current[0]]=timesSolved(current)+1;save()}
 recordAttempt(current,!failed&&!revealed)
 id('sceneTurn').textContent=(revealed?'Solución':'Bien')+' · '+move.san
 id('sceneOrigin').textContent=(current[2]?'Jugaste '+current[2]:origen(current))+sceneCount()
 id('clue').hidden=id('solution').hidden=true;id('again').hidden=false
 coach.review(move,revealed)
}
id('clue').onclick=()=>{coach.retry();failed=true;id('sceneTurn').textContent='Mirá la pieza en '+current[1][0].slice(0,2)}
id('solution').onclick=()=>{coach.retry();id('show').click()}
// Solo los errores propios: los puzzles de Lichess ya tienen su página.
id('compartir').onclick=()=>{
 const [fen,buenas,san,,,ultima,,,,,grave]=current,m=new Chess(fen).move(san)
 if(m)journeyCompartir.abrir({fen,buenas,jugada:m.from+m.to+(m.promotion||''),ultima,grave})
}
id('other').onclick=id('again').onclick=()=>{sceneIndex++;freeScene()}
function refreshHome(){
 inicioPanel.pintar({session:{done:state.plan.done.length,total:state.plan.blocks.flat().length}}).catch(e=>console.error(e))
}

function showHome(){
 ensurePlan()
 freeScene()
 refreshHome()
}
let daily=false
function beginSession(){
 if(!scenes.length)return showHome()
 ensurePlan()
 // Terminada la de hoy, se puede hacer otra con posiciones nuevas.
 if(!state.plan.retry.length&&nextBlock()<0){state.plan=makePlan(today());save()}
 const plan=state.plan
 daily=true
 const keys=plan.blocks.flat().filter(k=>!plan.done.includes(k))
 queue=keys.map(k=>bank.get(k).item)
 retry=plan.retry.map(k=>bank.get(k).item)
 total=plan.blocks.flat().length;number=plan.done.length
 correct=state.attempts.filter(a=>a.day===today()&&a.ok&&plan.done.includes(a.key)).length
 tags=[];review=!queue.length
 if(review){queue=retry;retry=[]}
 startLesson()
}
function startLesson(){
 coach.close();freePlay=false
 id('lesson').prepend(q('figure'))
 id('home').hidden=true
 id('lesson').hidden=false
 id('next').textContent='Siguiente →'
 window.scrollTo(0,0);load()
}
// Las direcciones de antes siguen andando: lo que se mudó abre su sección nueva.
const MUDADAS={stats:'est-resumen',perfil:'est-resumen',tutor:'est-resumen',eras:'est-antes',c20stats:'est-antes','s-comparacion':'est-antes','s-aperturas':'est-aperturas','s-reloj':'est-tiempo','s-mapa':'est-errores'}
function route(){
 const h=location.hash.slice(1)
 if(MUDADAS[h]){location.replace('/secciones/#'+MUDADAS[h]);return}
 coach.close();freePlay=false;daily=false
 if(h==='sesion')return beginSession()
 id('lesson').hidden=true;id('home').hidden=false
 showHome();window.scrollTo(0,0)
 journeyViaje.llegar()
}
window.addEventListener('hashchange',route)
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
window.addEventListener('storage',e=>{if(e.key===storeKey)location.reload()})
await deCorregir()
route()
// Partidas nuevas de Lichess y Chess.com, o algo de tus otros dispositivos, sin frenar la página.
const releer=()=>{if(!id('home').hidden)inicioPanel.releer().then(refreshHome).catch(e=>console.error(e))}
addEventListener('journeynube',releer)
journeySync.sync().then(r=>{if(r.added)releer()}).catch(()=>{})
})().catch(error=>{ console.error(error);document.getElementById('storageWarning').hidden=false })
