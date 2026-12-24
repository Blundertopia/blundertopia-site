// Repasos vencidos de cada herramienta: [{tool, name, count, href}].
window.journeyDue=async function(now=Date.now()){
 const tools=[
  ['review','Mis errores','review/#log',db=>Object.entries(db).filter(([k,v])=>{
   const r=v.d;
   return k.startsWith('reviews/')&&r?.best&&r.fen&&!r.noise&&!r.falseAlarm&&r.best!==r.san&&
    (r.practice?r.practice.due!=null&&r.practice.due<=now:(r.at||0)+86400000<=now);
  }).length],
  ['puzzles','Puzzles','puzzles/#repaso',db=>window.puzzleReview(db['progress/main']?.d?.log||[],now).length],
  ['openings','Aperturas','/secciones/#ap-practicar',db=>Object.values(db['progress/main']?.d?.srs||{}).filter(s=>s.due<=now).length],
  ['blunder','Corregir jugadas','blunder/',db=>Object.values(db['progress/main']?.d?.pos||{}).filter(p=>!p.skip&&p.due&&p.due<=now).length]
 ];
 const found=await Promise.all(tools.map(async ([ns,name,path,count])=>{
  try{
   const res=await fetch('/api/db/'+ns,{cache:'no-store'});
   return {tool:ns,name,href:path[0]==='/'?path:'/tools/'+path,count:res.ok?count(await res.json()):0};
  }catch{return {count:0}}
 }));
 return found.filter(d=>d.count);
};
// Reconstruir el repaso a partir del historial evita duplicar el progreso guardado.
window.puzzleReview = function(log, now) {
 const day = 86400000;
 const pending = new Map();
 for (const [id, ok, time] of log) {
   const previous = pending.get(id);
   if (!ok) pending.set(id, {stage:0, due:time+day});
   else if (previous && time >= previous.due) {
     if (previous.stage === 2) pending.delete(id);
     else pending.set(id, {stage:previous.stage+1, due:time+(previous.stage===0?3:7)*day});
   }
 }
 return [...pending].filter(([,item])=>item.due<=now)
   .sort((a,b)=>a[1].due-b[1].due).map(([id])=>id);
};
