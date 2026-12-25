/*cj-restyled*/
(async()=>{
// Lo que jugaste vos y tus rivales en tus partidas viejas. En el sitio va vacío; en tu cuenta puede estar tu archivo.
try{Object.assign(GD,await fetch('mios.json').then(r=>r.json()))}catch{}
const $=id=>document.getElementById(id);
const DAY=864e5, now=()=>Date.now();
const FILES="abcdefgh";
const store={srs:{},settings:{side:"all",newPerDay:5,opp:6},log:[],play:[]};
let db=null, saveTimer=null, saving=false, pending=false;

// ---------- persistence ----------
function loadLocal(){try{const s=JSON.parse(localStorage.getItem("rep-trainer")||"null");if(s)Object.assign(store,s)}catch(e){}}
function saveLocal(){try{localStorage.setItem("rep-trainer",JSON.stringify(store))}catch(e){}}
function save(){store.updated=now();saveLocal();if(!db)return;clearTimeout(saveTimer);saveTimer=setTimeout(flush,600)}
async function flush(){if(saving){pending=true;return}saving=true;try{await db.doc("progress/main").set(JSON.parse(JSON.stringify(store)))}catch(e){}saving=false;if(pending){pending=false;flush()}}
async function connectDb(){
 try{
  const d=await window.blunderApi?.use?.("db"); if(!d)return;
  const snap=await Promise.race([d.doc("progress/main").get(),new Promise((_,r)=>setTimeout(()=>r("t"),10000))]);
  if(snap.exists){const r=snap.data();if((r.updated||0)>=(store.updated||0)){Object.assign(store,JSON.parse(JSON.stringify(r)));fixStore();saveLocal();applySettings();renderAll();if(!cur||done)nextLine()}}
  db=d; if(!snap.exists&&store.updated)flush();
  usageLoad();
 }catch(e){}
}
function fixStore(){store.settings=Object.assign({side:"all",newPerDay:5,opp:6},store.settings||{});store.log=store.log||[];store.play=store.play||[];store.srs=store.srs||{}}


// ---------- usage log (shared convention: usage/<YYYY-MM-DD>) ----------
const ymd=()=>journeyDay.key();
let itemT=0;let U=null,uReady=false,uTimer=null,uBusy=false,uAgain=false;
async function usageLoad(){if(!db)return;const day=ymd();
 try{const sn=await db.doc("usage/"+day).get();const d=sn.exists?JSON.parse(JSON.stringify(sn.data())):null;
  const keep=U&&U.date===day?U.sessions.filter(x=>x.local):[];
  U=d&&d.date===day?d:{date:day,tool:"opening-trainer",sessions:[],last:0};U.sessions=U.sessions.concat(keep.map(x=>{delete x.local;return x}));uReady=true;if(keep.length)usageSave()}catch(e){}}
function track(mode,ok,extra){
 const t=now(),day=ymd();if(!U||U.date!==day){U={date:day,tool:"opening-trainer",sessions:[],last:0};uReady=false;if(db)usageLoad()}
 let s=U.sessions[U.sessions.length-1];
 if(!s||s.mode!==mode||t-s.end>10*60e3){s={start:Math.min(t,itemT||t),end:t,secs:0,mode,items:0,correct:0,lines:[]};if(!uReady)s.local=true;U.sessions.push(s)}
 s.end=t;s.secs=Math.round((s.end-s.start)/1000);s.items++;if(ok)s.correct++;
 if(extra&&extra.line&&!s.lines.includes(extra.line))s.lines.push(extra.line);
 if(extra&&extra.mist!=null)s.mistakes=(s.mistakes||0)+extra.mist;
 U.last=t;if(uReady)usageSave();
}
function usageSave(){clearTimeout(uTimer);uTimer=setTimeout(async()=>{if(!db||!uReady)return;if(uBusy){uAgain=true;return}uBusy=true;
 try{await db.doc("usage/"+U.date).set(JSON.parse(JSON.stringify(U)))}catch(e){}uBusy=false;if(uAgain){uAgain=false;usageSave()}},800)}

// ---------- lines & tree ----------
const key=fen=>fen.split(" ").slice(0,4).join(" ");
const REP={}, OPP={}, POSLINES={};
LINES.forEach(l=>{l.mv=l.m.split(" ");l.bucket=l.side==="w"?"w":(l.g==="Negras contra 1.e4"?"be4":"bd4");l.faced=+GD.you[l.id]||0;
 const c=new Chess();l.keys=[];
 l.mv.forEach((m,i)=>{const k=l.side+"|"+key(c.fen());l.keys.push(k);
  if(c.turn()===l.side)REP[k]=m;else{(OPP[k]=OPP[k]||new Set()).add(m)}
  (POSLINES[k]=POSLINES[k]||[]).push([l.id,i]);c.move(m)});
 l.keys.push(l.side+"|"+key(c.fen()));});
const byId=Object.fromEntries(LINES.map(l=>[l.id,l]));
const inFilter=l=>store.settings.side==="all"||l.bucket===store.settings.side;
const today=()=>journeyDay.key();
function newToday(){return Object.values(store.srs).filter(s=>s.first===today()).length}
function queue(){
 const t=now(), due=LINES.filter(l=>inFilter(l)&&store.srs[l.id]&&store.srs[l.id].due<=t).sort((a,b)=>store.srs[a.id].due-store.srs[b.id].due);
 const room=Math.max(0,store.settings.newPerDay-newToday());
 const fresh=LINES.filter(l=>inFilter(l)&&!store.srs[l.id]).sort((a,b)=>b.faced-a.faced).slice(0,room);
 return {due,fresh};
}
function grade(id,errs){
 const t=now(); let s=store.srs[id];
 if(!s)s=store.srs[id]={ef:2.5,iv:0,reps:0,lapses:0,first:today(),hist:[]};
 if(errs===0){s.reps++;s.iv=s.reps===1?1:s.reps===2?3:Math.round(s.iv*s.ef);s.ef=Math.min(3,s.ef+.1);s.due=t+s.iv*DAY}
 else if(errs===1){s.iv=Math.max(1,Math.round(s.iv*1.2));s.ef=Math.max(1.3,s.ef-.15);s.due=t+s.iv*DAY}
 else{s.lapses++;s.reps=0;s.iv=0;s.ef=Math.max(1.3,s.ef-.2);s.due=t+10*60e3}
 s.last=t;s.hist=(s.hist||[]).concat({t,e:errs}).slice(-20);
 store.log=store.log.concat({t,id,e:errs}).slice(-1500);
 save();return s;
}
function when(ms){const d=ms-now();if(d<=0)return"cargando";if(d<36e5)return Math.round(d/6e4)+" min";if(d<20*36e5)return Math.round(d/36e5)+" h";const n=Math.round(d/DAY);return n+(n===1?" día":" días")}
const esc=t=>String(t).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

// ---------- engine ----------
const SF={w:null,q:[],cur:null,ok:false,fail:false,skill:-1,
 init(){try{this.w=new Worker("/shared/sf.js")}catch(e){this.fail=true;return}
  this.w.onmessage=e=>this.on(String(e.data));this.w.onerror=()=>{this.fail=true;updButtons()};
  ["uci","setoption name Hash value 32","isready"].forEach(c=>this.w.postMessage(c))},
 on(l){if(l==="readyok"&&!this.ok){this.ok=true;updButtons();return}
  const c=this.cur;if(!c)return;
  if(l.startsWith("info")&&l.includes(" score ")&&l.includes(" pv "))c.last=l;
  if(l.startsWith("bestmove")){this.cur=null;
   const m=c.last.match(/score (cp|mate) (-?\d+)/);let v=0;if(m)v=m[1]==="cp"?+m[2]:(+m[2]>0?1:-1)*(10000-Math.abs(+m[2])*10);
   c.res({ev:v,best:l.split(" ")[1]});this.next()}},
 search(fen,ms,skill){return new Promise(res=>{this.q.push({fen,ms,skill,res,last:""});if(!this.cur)this.next()})},
 next(){const j=this.q.shift();if(!j)return;this.cur=j;
  if(j.skill!==this.skill){this.w.postMessage("setoption name Skill Level value "+j.skill);this.skill=j.skill}
  this.w.postMessage("position fen "+j.fen);this.w.postMessage("go movetime "+j.ms)}};
const fmt=cp=>Math.abs(cp)>=9000?(cp>0?"mate a favor":"mate en contra"):(cp>0?"+":"")+(cp/100).toFixed(1).replace(".",",");

// ---------- board ----------
let game=new Chess(), orient="w", sel=null, lastMv=null, wrongSq=null, arrowsList=[], hintSq=null;
const board=$("board");
function sqName(i){const r=Math.floor(i/8),c=i%8;return orient==="w"?FILES[c]+(8-r):FILES[7-c]+(r+1)}
let otView=null; // {c,last}: an earlier position shown by the history buttons
function draw(){
 if(typeof OTH!=='undefined'&&OTH&&OTH.bar)OTH.bar.hidden=mode==="learn";
 if(!otView)return draw0();
 const g0=game,s0=sel,l0=lastMv,a0=arrowsList,h0=hintSq,w0=wrongSq;
 game=otView.c;sel=null;lastMv=otView.last;arrowsList=[];hintSq=null;wrongSq=null;
 try{draw0()}finally{game=g0;sel=s0;lastMv=l0;arrowsList=a0;hintSq=h0;wrongSq=w0}
}
function draw0(){
 const legal=sel?game.moves({square:sel,verbose:true}):[];
 let h="";
 for(let i=0;i<64;i++){
  const s=sqName(i),f=s.charCodeAt(0)-97,rk=+s[1],dark=(f+rk)%2===0,p=game.get(s);
  const cls=["sq"];if(dark)cls.push("d");
  if(lastMv&&(lastMv.from===s||lastMv.to===s))cls.push("last");
  if(sel===s||hintSq===s)cls.push("sel");if(wrongSq===s)cls.push("wrong");
  const lm=legal.find(m=>m.to===s);if(lm)cls.push(p?"cap":"dot");
  let co="";if(i%8===0)co+=`<span class="co r">${s[1]}</span>`;if(i>=56)co+=`<span class="co f">${s[0]}</span>`;
  h+=`<div class="${cls.join(" ")}" data-s="${s}">${co}${p?`<div class="pc ${p.color}${p.type}"></div>`:""}</div>`;
 }
 CB.patch(board,h);drawArrows();
}
function xy(s){const f=s.charCodeAt(0)-97,r=+s[1]-1;return orient==="w"?[f+.5,7-r+.5]:[7-f+.5,r+.5]}
function drawArrows(){
 $("arrows").innerHTML=arrowsList.map(([a,b,c])=>{const[x1,y1]=xy(a),[x2,y2]=xy(b),dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy),ux=dx/L,uy=dy/L,ex=x2-ux*.32,ey=y2-uy*.32;
  return `<g fill="${c}" stroke="${c}" opacity=".85"><line x1="${x1}" y1="${y1}" x2="${ex}" y2="${ey}" stroke-width=".18" stroke-linecap="round"/><polygon points="${x2},${y2} ${ex-uy*.28},${ey+ux*.28} ${ex+uy*.28},${ey-ux*.28}" stroke="none"/></g>`}).join("");
}
var OTH=CB.history(board,{
 line:()=>mode==="learn"?null:{start:new Chess().fen(),sans:game.history()},
 show:(fen,last)=>{otView=fen?{c:new Chess(fen),last}:null;draw()},
 keys:()=>mode!=="learn",
 yo:()=>cur&&cur.side,
 after:$("bwrap")
});
CB.input(board,{
 blocked:()=>!done&&busy?(mode==="play"?"Stockfish está pensando.":"Esperá la jugada del rival."):null,
 canDrag:s=>{if(!canMove())return false;const p=game.get(s);return !!(p&&p.color===game.turn())},
 isSel:s=>sel===s,
 drop:(f,t)=>{if(canMove())userMove(f,t)},
 tap:s=>{if(!canMove())return;const p=game.get(s);
  if(sel&&s!==sel&&(!p||p.color!==game.turn())){userMove(sel,s);return}
  if(p&&p.color===game.turn()){sel=sel===s?null:s;draw()}else{sel=null;draw()}}
});

// ---------- state ----------
// mode: drill (one line, SRS) | learn | sim (tree, weighted opponent) | play (vs engine after book)
let cur=null, ply=0, errs=0, plyErr=0, done=false, mode="drill", mist=new Set(), busy=false;
let side="w", hist=[], playSt=null, simErrs=0, bookPly=0, pid=0;
function canMove(){return !done&&!busy&&game.turn()===side&&(mode==="drill"&&cur||mode==="sim"||mode==="play"&&playSt&&!playSt.over&&!playSt.pendingMistake)}
function setMsg(t,c){const m=$("msg");m.textContent=t;m.className="msg"+(c?" "+c:"")}
function setNote(t){$("note").textContent=t||""}
function curKey(){return side+"|"+key(game.fen())}
function showHabit(){
 const d=GD.dev[curKey()];
 if(d&&game.turn()===side&&REP[curKey()]&&mode!=="play"){const [san,n,sc]=d[0];$("warn").textContent=`En tus partidas elegiste ${san} ${n} veces y sumaste un ${sc}%.`}
 else $("warn").textContent="";
}
function reset(l,m,sd){
 mode=m;cur=l;side=sd;ply=0;errs=0;plyErr=0;done=false;mist=new Set();sel=null;hintSq=null;arrowsList=[];lastMv=null;wrongSq=null;
 itemT=now();hist=[];playSt=null;simErrs=0;bookPly=0;pid++;busy=false;if(typeof OTH!=='undefined'&&OTH)OTH.exit();game=new Chess();orient=sd;$("evl").textContent="";$("warn").textContent="";
}
function startLine(l,m){
 reset(l,m||"drill",l.side);
 const s=store.srs[l.id];
 $("kick").textContent=l.g+(l.faced?` · la jugaste ${l.faced}×`:" · sugerida");
 $("lname").textContent=l.n;
 if(mode==="learn"){setMsg(s?"Recorré la variante paso a paso.":"Recorré la variante antes de practicarla.");setNote("Avanzá con Siguiente o con las flechas. Las notas explican tus jugadas clave.");}
 else{setMsg(s?"Jugá tu variante de memoria.":"Jugá tu variante. Podés pedir una pista.");setNote(l.side==="w"?"Jugás con blancas.":"Jugás con negras.")}
 updButtons();renderMoves();draw();renderQueue();if(mode==="drill")autoPlay();else showHabit();
}
function startSim(){
 const f=store.settings.side;const sd=f==="w"?"w":f==="all"?(Math.random()<.5?"w":"b"):"b";
 reset(null,"sim",sd);
 $("kick").textContent="Simulación con respuestas de tu historial";$("lname").textContent=sd==="w"?"Jugás con blancas":"Jugás con negras";
 setMsg("Al salir del libro, Stockfish responde hasta la jugada 20.");setNote("");
 updButtons();renderMoves();draw();simStep();
}
function updButtons(){
 $("bHint").hidden=!(mode==="drill"||mode==="sim");$("bBack").hidden=$("bFwd").hidden=mode!=="learn";
 $("bTake").hidden=!(mode==="play"&&playSt&&!playSt.over&&playSt.pendingMistake);
 $("bPlay").hidden=!((mode==="drill"&&done&&cur)||(mode==="learn"&&cur&&ply>=cur.mv.length));
 $("bPlay").disabled=!SF.ok;$("bPlay").title=SF.ok?"":(SF.fail?"No se pudo iniciar el motor.":"Cargando el motor…");
 $("bNext").textContent=mode==="learn"?"Practicar variante":mode==="play"&&playSt&&playSt.pendingMistake?"Continuar":mode==="sim"||mode==="play"&&!cur?"Nueva partida":"Otra variante";
}
function renderMoves(){
 let items;
 if(mode==="drill"||mode==="learn"){
  items=cur.mv.map((m,i)=>{const mine=(i%2===0?"w":"b")===cur.side,shown=i<ply||done;
   return {t:shown?m:(mine?"?":"…"),i,cls:[mine?"me":"",i===ply-1?"cur":"",!shown?"hid":"",mist.has(i)?"err":""]}});
  if(mode==="drill"&&done&&hist.length>cur.mv.length) items=items.concat(hist.slice(cur.mv.length).map((h,j)=>({t:h.san,i:cur.mv.length+j,cls:[h.mine?"me":"",h.g==="mis"?"mis":h.g==="ok"?"ok2":""]})));
 }else items=hist.map((h,i)=>({t:h.san,i,cls:[h.mine?"me":"",i===hist.length-1?"cur":"",h.g==="mis"||h.g==="err"?"mis":h.g==="ok"?"ok2":"",i===bookPly-1?"":""]}));
 $("moves").innerHTML=items.map(x=>{const num=x.i%2===0?(x.i/2+1)+". ":"";return `<span class="${x.cls.join(" ")}">${num}${esc(x.t)}</span>`+(mode==="play"&&x.i===bookPly-1&&bookPly<hist.length?'<span class="small">· fin del libro ·</span>':"")}).join("");
}
// ----- drill -----
function autoPlay(){
 if(done||mode!=="drill")return;
 if(ply>=cur.mv.length){finish();return}
 if(game.turn()!==cur.side){busy=true;const id=pid;setTimeout(()=>{if(id!==pid)return;const mv=game.move(cur.mv[ply]);window.ChessSound&&ChessSound.move(mv,false);lastMv=mv;hist.push({san:mv.san,mine:false});ply++;busy=false;renderMoves();draw();
  if(ply>=cur.mv.length)finish();else showHabit()},ply===0?250:450)}
 else showHabit();
}
function userMove(from,to){
 sel=null;
 const p=game.get(from);const promo=p&&p.type==="p"&&(to[1]==="8"||to[1]==="1")?"q":undefined;
 if(mode==="play"){playUser(from,to,promo);return}
 const kB=curKey(),exp=mode==="sim"?REP[kB]:cur.mv[ply];
 const mv=game.move({from,to,promotion:promo});
 if(!mv){draw();return}
 window.ChessJourney?.moved();
 if(mv.san===exp){
  window.ChessSound&&ChessSound.move(mv,true);lastMv=mv;wrongSq=null;arrowsList=[];hintSq=null;ply++;hist.push({san:mv.san,mine:true,g:plyErr?"err":""});
  const n=mode==="drill"?cur.k&&cur.k[ply-1]:noteFor(kB,mv.san);setNote(n||"");
  setMsg(plyErr?"Correcto.":(["Good.","Right.","Correct."][ply%3]),"ok");plyErr=0;$("warn").textContent="";
  renderMoves();draw();if(mode==="drill")autoPlay();else simStep();
 }else{
  game.undo();if(window.ChessSound){ChessSound.move(mv,true);setTimeout(()=>ChessSound.play("wrong"),130)}if(!plyErr){errs++;mist.add(ply)}plyErr++;wrongSq=to;
  $("bwrap").classList.remove("shake");void $("bwrap").offsetWidth;$("bwrap").classList.add("shake");
  if(plyErr>=2){const t=new Chess(game.fen());const c=t.move(exp);arrowsList=[[c.from,c.to,"#6496ca"]];setMsg(`${mv.san} no es correcta. La jugada es ${exp}.`,"bad")}
  else setMsg(`${mv.san} no es la jugada de tu repertorio. Intentá nuevamente.`,"bad");
  renderMoves();draw();const id=pid;setTimeout(()=>{if(id===pid){wrongSq=null;draw()}},600);
 }
}
function noteFor(k,san){for(const [id,i] of POSLINES[k]||[]){const l=byId[id];if(l.mv[i]===san&&l.k&&l.k[i])return l.k[i]}return ""}
function hint(){if(!canMove()||mode==="play")return;const exp=mode==="sim"?REP[curKey()]:cur.mv[ply];const t=new Chess(game.fen());const c=t.move(exp);
 if(!plyErr){errs++;mist.add(ply)}plyErr=Math.max(plyErr,1);
 if(hintSq===c.from){arrowsList=[[c.from,c.to,"#6496ca"]];setMsg(`Jugá ${exp}.`,"bad")}else{hintSq=c.from;setMsg("Es esta pieza.")}renderMoves();draw()}
function finish(){
 done=true;
 const s=grade(cur.id,errs);track("review",errs===0,{line:cur.id});window.ChessSound&&setTimeout(()=>ChessSound.play(errs===0?"correct":"end"),250);
 setMsg(errs===0?"Variante completa, sin errores.":errs===1?"Variante completa con un error.":`Variante completa con ${errs} errores. Vuelve en 10 minutos.`,errs?"bad":"ok");
 const last=cur.k&&cur.k[cur.mv.length-1];setNote((last?last+"  ·  ":"")+`Próximo repaso en ${when(s.due)}. Con «Jugar hasta la 20» seguís la posición contra Stockfish.`);
 $("warn").textContent="";
 updButtons();renderMoves();renderQueue();renderLines();renderProg();
}
function nextLine(){
 const {due,fresh}=queue();const l=due[0]||fresh[0];
 if(l){startLine(l,due[0]?"drill":"learn");if(!due[0])step(0)}
 else{reset(null,"drill","w");done=true;draw();$("moves").innerHTML="";
  $("kick").textContent="Repaso completo";$("lname").textContent="Sin variantes pendientes";
  const next=Object.entries(store.srs).filter(([id])=>byId[id]&&inFilter(byId[id])).map(([,s])=>s.due).sort((a,b)=>a-b)[0];
  setMsg("");setNote(next?`Próximo repaso en ${when(next)}. Mientras tanto podés jugar una partida o elegir una línea en Variantes.`:"Elegí una línea en Variantes.");updButtons()}
 renderQueue();
}
function step(d){if(mode!=="learn"||!cur)return;
 if(d>0&&ply<cur.mv.length){lastMv=game.move(cur.mv[ply]);window.ChessSound&&ChessSound.move(lastMv,cur.side);hist.push({san:lastMv.san,mine:(ply%2===0?"w":"b")===cur.side});ply++}
 else if(d<0&&ply>0){game.undo();hist.pop();ply--;const h=game.history({verbose:true});lastMv=h[h.length-1]||null}
 const mine=ply>0&&((ply-1)%2===0?"w":"b")===cur.side;setNote(ply===0?"Posición inicial":(cur.k&&cur.k[ply-1])||(mine?"Tu turno.":"Turno rival."));
 if(d!==0)setMsg(ply>=cur.mv.length?"Fin de la variante. Repetila de memoria.":"");
 if(d>0&&ply===cur.mv.length)track("study",true,{line:cur.id});showHabit();updButtons();renderMoves();draw()}
// ----- sim: walk the tree -----
function simStep(){
 if(mode!=="sim")return;
 const k=curKey();
 if(game.turn()===side){
  if(!REP[k]){bookEnd();return}
  showHabit();return;
 }
 const opts=OPP[k];
 if(!opts){bookEnd();return}
 const f=GD.freq[k]||{};const arr=[...opts].map(m=>[m,(f[m]||0)+1]);const tot=arr.reduce((a,x)=>a+x[1],0);
 let r=Math.random()*tot,pick=arr[0][0];for(const [m,w] of arr){if((r-=w)<=0){pick=m;break}}
 busy=true;const id=pid;
 setTimeout(()=>{if(id!==pid)return;const mv=game.move(pick);window.ChessSound&&ChessSound.move(mv,false);lastMv=mv;hist.push({san:mv.san,mine:false});busy=false;renderMoves();draw();
  const seen=f[pick]?` Tus rivales jugaron ${pick} acá ${f[pick]===1?"una vez":f[pick]+" veces"}.`:"";setNote(seen.trim());simStep()},450);
}
function bookEnd(){
 // grade the deepest line that contains this position
 const k=curKey();const pl=(POSLINES[k]||[]).concat(LINES.filter(l=>l.keys[l.keys.length-1]===k).map(l=>[l.id,l.mv.length]));
 const best=pl.sort((a,b)=>b[1]-a[1])[0];let gtxt="";
 track("game-book",errs===0,best?{line:best[0]}:null);
 if(best){const s=grade(best[0],errs);gtxt=` Cuenta como repaso de «${byId[best[0]].n}»: vuelve en ${when(s.due)}.`;cur=null}
 setMsg(errs?`Terminó el libro con ${errs} error${errs>1?"es":""}.`:"Terminó el libro, sin errores.",errs?"bad":"ok");
 setNote("Ahora sigue Stockfish. Llegá a la jugada 20 sin errores."+gtxt);window.ChessSound&&ChessSound.play("notify");
 renderQueue();renderLines();
 if(SF.ok)startPlay();else{setNote("El motor no está listo, así que la partida termina acá."+gtxt);done=true;updButtons()}
}
// ----- play to move 20 vs engine -----
const LIMIT=40; // plies: through move 20 of both sides
function startPlay(){
 bookPly=hist.length;mode="play";done=false;
 playSt={mist:[],over:false,ev:null,best:null,pendingMistake:false,from:cur?cur.id:"sim",line:cur?cur.n:"game"};
 if(hist.length===0&&cur){/* from learn: game already set */}
 updButtons();renderMoves();playCycle();
}
function startPlayFromLine(){
 // replay the line on a fresh board and continue
 const l=cur;reset(l,"play",l.side);
 l.mv.forEach(m=>{const mv=game.move(m);lastMv=mv;hist.push({san:mv.san,mine:(hist.length%2===0?"w":"b")===l.side})});
 $("kick").textContent="Continuar · "+l.n;$("lname").textContent="Sin errores hasta la jugada 20";
 setMsg("Terminó el libro. Ahora seguís contra Stockfish.");setNote("Se marca lo que pierde 1,5 peones o más. Podés volver atrás.");
 draw();startPlay();
}
async function playCycle(){
 const id=pid, st=playSt;if(!st||st.over)return;
 if(hist.length>=LIMIT||game.game_over()){endPlay();return}
 busy=true;updButtons();$("evl").textContent="Stockfish está pensando…";
 if(game.turn()===side){
  const r=await SF.search(game.fen(),700,20);if(id!==pid)return;
  st.ev=r.ev;st.best=r.best;busy=false;$("evl").textContent="Tu evaluación: "+fmt(r.ev);draw();updButtons();
 }else{
  const r=await SF.search(game.fen(),350,+store.settings.opp);if(id!==pid)return;
  const mv=game.move({from:r.best.slice(0,2),to:r.best.slice(2,4),promotion:r.best[4]||"q"});
  if(mv){window.ChessSound&&ChessSound.move(mv,false);lastMv=mv;hist.push({san:mv.san,mine:false})}
  renderMoves();draw();busy=false;playCycle();
 }
}
async function playUser(from,to,promo){
 const st=playSt,id=pid;const before=game.fen();
 const mv=game.move({from,to,promotion:promo});if(!mv){draw();return}
 window.ChessJourney?.moved();
 window.ChessSound&&ChessSound.move(mv,true);lastMv=mv;arrowsList=[];busy=true;const h={san:mv.san,mine:true,g:"wait"};hist.push(h);renderMoves();draw();
 const r=await SF.search(game.fen(),700,20);if(id!==pid)return;
 const after=-r.ev;let loss=(st.ev??after)-after;
 // Stockfish 10 puntúa mejor al que mueve. Antes de marcar un error se mide también la posición después de la mejor jugada.
 if(loss>=50&&st.best&&st.best!==from+to+(mv.promotion||"")&&Math.abs(after)<9000&&Math.abs(st.ev)<9000){
  const alt=new Chess(before);
  if(alt.move({from:st.best.slice(0,2),to:st.best.slice(2,4),promotion:st.best[4]||"q"})&&!alt.game_over()){
   const b=await SF.search(alt.fen(),700,20);if(id!==pid)return;
   if(Math.abs(b.ev)<9000)loss=Math.max(0,-b.ev-after);
  }
 }
 if(loss>=150&&!(st.ev>600&&after>400)){
  h.g="mis";const b=new Chess(before);const bm=b.move({from:st.best.slice(0,2),to:st.best.slice(2,4),promotion:st.best[4]||"q"});
  st.mist.push({ply:hist.length-1,san:mv.san,best:bm?bm.san:st.best,loss,fen:before});
  st.pendingMistake={before,bm};busy=false;window.ChessSound&&ChessSound.play("wrong");
  setMsg(`${loss>=300?"Error grave":"Error"}: ${mv.san} pierde ${(loss/100).toFixed(1).replace(".",",")} peones.`,"bad");
  setNote(`Era mejor ${bm?bm.san:st.best}. Volvé atrás para corregir o continuá.`);
  if(bm)arrowsList=[[bm.from,bm.to,"#6496ca"]];
  $("evl").textContent="Tu evaluación: "+fmt(after);updButtons();renderMoves();draw();
  return;
 }
 h.g=loss<50?"ok":"";setMsg(loss<50?"Buena jugada.":"Jugable.",loss<50?"ok":"");setNote("");
 $("evl").textContent="Tu evaluación: "+fmt(after);busy=false;renderMoves();draw();playCycle();
}
function takeBack(){const st=playSt;if(!st||!st.pendingMistake)return;game.undo();hist.pop();const h=game.history({verbose:true});lastMv=h[h.length-1]||null;
 st.pendingMistake=false;arrowsList=[];setMsg("Buscá una mejor. El error queda registrado.");setNote("");updButtons();renderMoves();draw()}
function playOn(){const st=playSt;st.pendingMistake=false;arrowsList=[];updButtons();draw();playCycle()}
function endPlay(){
 const st=playSt;st.over=true;done=true;busy=false;
 const clean=st.mist.length===0;const n=Math.min(20,Math.ceil(hist.length/2));
 track("play-to-20",clean,{line:st.from,mist:st.mist.length});window.ChessSound&&setTimeout(()=>ChessSound.end(game.in_checkmate()?(game.turn()===side?"loss":"win"):game.game_over()?"draw":clean?"win":"end"),300);
 store.play=store.play.concat({t:now(),from:st.from,side,clean,mist:st.mist.length,book:Math.ceil(bookPly/2),moves:n,ev:st.ev,errs}).slice(-500);save();
 setMsg(clean?`Sin errores hasta la jugada ${n}.`:`Llegaste a la jugada ${n} con ${st.mist.length} error${st.mist.length>1?"es":""}.`,clean?"ok":"bad");
 setNote(clean?"Ninguna jugada perdió 1,5 peones o más. Ese es el objetivo.":"Errores: "+st.mist.map(m=>`${Math.floor(m.ply/2)+1}${m.ply%2?"...":"."}${m.san} (mejor ${m.best})`).join(", ")+".");
 $("evl").textContent=st.ev!=null?"Evaluación final: "+fmt(st.ev):"";
 updButtons();renderMoves();renderProg();
}
// ---------- controls ----------
$("bBack").onclick=()=>step(-1);$("bFwd").onclick=()=>step(1);
addEventListener("keydown",e=>{if(e.defaultPrevented||e.target.closest&&e.target.closest("select"))return;if(e.key==="ArrowRight")step(1);if(e.key==="ArrowLeft")step(-1)});
$("bHint").onclick=hint;$("bTake").onclick=takeBack;
$("bPlay").onclick=()=>{if(SF.ok&&cur)startPlayFromLine()};
$("bFlip").onclick=()=>{orient=orient==="w"?"b":"w";draw()};
$("bNext").onclick=()=>{
 if(mode==="play"&&playSt&&playSt.pendingMistake){playOn();return}
 if(mode==="learn"&&cur){startLine(cur,"drill");return}
 if(mode==="sim"||mode==="play"&&!cur)startSim();else nextLine()};
function renderQueue(){const {due,fresh}=queue();$("queue").textContent=`${due.length} pendientes · ${fresh.length} nuevas hoy`;}

// ---------- settings ----------
function applySettings(){$("fSide").value=store.settings.side;$("fNew").value=String(store.settings.newPerDay);$("fOpp").value=String(store.settings.opp)}
$("fSide").onchange=e=>{store.settings.side=e.target.value;save();renderLines();if(mode==="drill"&&(!cur||done||!inFilter(cur)))nextLine();else renderQueue()};
$("fNew").onchange=e=>{store.settings.newPerDay=+e.target.value;save();renderQueue();if(mode==="drill"&&(!cur||done))nextLine()};
$("fOpp").onchange=e=>{store.settings.opp=+e.target.value;save()};

// ---------- views ----------
function show(v){const tab=v==="sim"?"sim":v;document.querySelectorAll("#nav button").forEach(b=>b.setAttribute("aria-current",b.dataset.v===tab));
 ["drill","lines","prog"].forEach(x=>$("v-"+x).hidden=x!==(v==="sim"?"drill":v));if(v==="lines")renderLines();if(v==="prog")renderProg()}
$("nav").onclick=e=>{const b=e.target.closest("button");if(!b)return;const v=b.dataset.v;show(v);
 if(v==="sim")startSim();else if(v==="drill"&&(mode==="sim"||mode==="play"))nextLine()};
function status(l){const s=store.srs[l.id];if(!s)return['<span class="pill">nueva</span>',"new"];
 if(s.due<=now())return['<span class="pill due">pendiente</span>',"due"];
 if(s.iv>=21)return[`<span class="pill ok">aprendida · ${when(s.due)}</span>`,"known"];
 return[`<span class="pill">en curso · ${when(s.due)}</span>`,"learning"]}
const GROUPS=[...new Set(LINES.map(l=>l.g))];
function renderLines(){
 $("lineList").innerHTML=GROUPS.map(g=>{const ls=LINES.filter(l=>l.g===g);
  return `<div class="grp"><h3>${esc(g)}<small>${ls.length} variantes</small></h3>${ls.map(l=>`<div class="ln"><div><span class="nm">${esc(l.n)}</span>${status(l)[0]}<div class="sub">${l.mv.slice(0,10).map((m,i)=>(i%2?"":(i/2+1)+".")+m).join(" ")}${l.mv.length>10?" …":""} · ${l.faced?`la jugaste ${l.faced}×`:"sugerida"}</div></div><div class="row"><button class="btn" data-l="${l.id}">Estudiar</button><button class="btn" data-d="${l.id}">Repasar</button></div></div>`).join("")}</div>`}).join("");
}
$("lineList").onclick=e=>{const b=e.target.closest("button");if(!b)return;const l=byId[b.dataset.l||b.dataset.d];show("drill");startLine(l,b.dataset.l?"learn":"drill");if(b.dataset.l)step(0)};
// habits: positions where you usually left the repertoire
const EST={known:"aprendidas",learning:"en curso",due:"pendientes",new:"sin empezar"};
const HABITS=Object.entries(GD.dev).map(([k,d])=>{d=d.map(([a,n,...r])=>[a,+n||0,...r]);const pl=POSLINES[k]||[];const [id,i]=pl[0]||[];return {k,d,id,i,exp:REP[k],n:d.reduce((a,x)=>a+x[1],0)}}).filter(h=>h.id&&h.exp).sort((a,b)=>b.n-a.n);
let localDeviations=[];
journeyHistory.games().then(rows=>{
 localDeviations=journeyHistory.deviations(rows,Chess,POSLINES,byId);
 renderProg();
}).catch(()=>{});
function renderProg(){
 const cnt={new:0,learning:0,due:0,known:0};LINES.forEach(l=>cnt[status(l)[1]]++);
 const wk=store.log.filter(x=>x.t>now()-7*DAY),clean=wk.filter(x=>x.e===0).length;
 const bars=[["known","var(--ok)"],["learning","var(--acc)"],["due","var(--bad)"],["new","var(--line)"]];
 const worst=LINES.map(l=>[l,store.srs[l.id]]).filter(x=>x[1]&&x[1].lapses).sort((a,b)=>b[1].lapses-a[1].lapses).slice(0,6);
 const pl=store.play.slice(-20),pc=pl.filter(x=>x.clean).length;
 $("progBox").innerHTML=`${localDeviations.length?`<div class="card" style="margin-bottom:16px"><h2>Desvíos en tus partidas locales</h2><p class="small">Primera jugada fuera del repertorio en cada partida de Maia o PGN analizado. Salir de la línea no implica un error.</p>${localDeviations.slice(0,8).map(h=>`<div class="hab"><div><b>${esc(byId[h.id].n)} · ${Math.floor(h.i/2)+1}${h.i%2?'...':'.'} ${esc(h.played)}</b><div class="sub">${h.count}× · Repertorio: ${esc(h.expected.join(' / '))}</div></div><button class="btn" data-l="${h.id}" data-i="${h.i}">Repasar</button></div>`).join('')}</div>`:''}<div class="card"><p class="kicker">Objetivo · primeras 20 jugadas sin errores</p>${pl.length?`<div class="mrow"><span class="big">${Math.round(pc/pl.length*100)}%</span><span>de tus últimas ${pl.length} partidas sin errores hasta la 20</span></div>`:`<h3>Sin partidas hasta la jugada 20</h3><p class="small">Terminá una variante y elegí continuar hasta la jugada 20.</p>`}
 <div class="mini">${pl.map(x=>`<i class="${x.clean?"c":"x"}" title="${x.clean?"sin errores":x.mist+" errores"}"></i>`).join("")}</div></div>
 <div class="card" style="margin-top:14px"><h2>${cnt.known} de ${LINES.length} variantes aprendidas</h2><p class="small">Una variante se considera aprendida cuando el intervalo de repaso alcanza tres semanas.</p>
 <div class="bar">${bars.map(([k,c])=>`<i style="width:${cnt[k]/LINES.length*100}%;background:${c}" title="${EST[k]}"></i>`).join("")}</div>
 <div class="stats" style="margin-top:16px">${bars.map(([k])=>`<div class="stat"><b>${cnt[k]}</b><span>${EST[k]}</span></div>`).join("")}
 <div class="stat"><b>${wk.length}</b><span>ejercicios en 7 días</span></div><div class="stat"><b>${wk.length?Math.round(clean/wk.length*100)+"%":"–"}</b><span>sin errores en 7 días</span></div></div></div>
 <div class="card" style="margin-top:14px"><h3>Desvíos del archivo histórico</h3><p class="small">Partidas desde 2023. Repasar abre la variante en la posición donde te desviaste.</p>${HABITS.slice(0,10).map(h=>`<div class="hab"><div><span class="nm">${h.i?"Después de "+esc(byId[h.id].mv.slice(0,h.i).map((m,i)=>(i%2?"":(i/2+1)+".")+m).join(" ")):"Primera jugada"}</span><div class="sub">Jugaste ${h.d.slice(0,2).map(x=>`${esc(x[0])} ${x[1]}× (${x[2]}%)`).join(", ")} · repertorio: <b>${esc(h.exp)}</b></div></div><button class="btn" data-l="${h.id}" data-i="${h.i}">Repasar</button></div>`).join("")}</div>
 <div class="card" style="margin-top:14px"><h3>Variantes más olvidadas</h3>${worst.length?worst.map(([l,s])=>`<div class="ln"><div><span class="nm">${esc(l.n)}</span><div class="sub">${esc(l.g)} · olvidada ${s.lapses}×</div></div><button class="btn" data-l="${l.id}">Repasar</button></div>`).join(""):'<p class="small">Las variantes con fallos repetidos se muestran aquí.</p>'}</div>`;
}
$("progBox").onclick=e=>{const b=e.target.closest("button");if(!b)return;show("drill");startLine(byId[b.dataset.l],"learn");step(0);for(let i=0;i<(+b.dataset.i||0);i++)step(1)};
addEventListener("blunderApi:export",e=>e.detail.setRows("#lineList",LINES.map(l=>({Group:l.g,Line:l.n,Moves:l.m,Status:status(l)[1],"Faced":l.faced}))));
function renderAll(){renderQueue();renderLines();renderProg()}

loadLocal();fixStore();applySettings();draw();renderAll();nextLine();SF.init();connectDb().then(()=>{
 // /tools/openings/#sim abre directo la partida desde el repertorio.
 if(location.hash==="#sim")$("nav").querySelector('[data-v="sim"]').click();
});
})();
