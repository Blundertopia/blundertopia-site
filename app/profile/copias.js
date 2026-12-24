// Perfil, lo de abajo: exportar e importar, el uso de cada herramienta y, en la app local, las copias, el celular y apagar.
// Entre llaves para no pisar los nombres de secciones/base.js.
{
const $=id=>document.getElementById(id),esc=X;
const TOOLS={coachv2:'Inicio',secciones:'Partidas y estadísticas',warmupv2:'Jugar con Maia',tilt:'Pausa mental',clean20:'20 sin errores',openings:'Tu repertorio',aperturas:'Aperturas y examen',ajustes:'Ajustes',blunder:'Corregir jugadas',vision:'Detectar amenazas',endgames:'Mis finales',defend:'Resistir',puzzles:'Puzzles de táctica',review:'Análisis',hub:'Sesión anterior',warmup:'Calentamiento anterior',stats:'Estadísticas anteriores'};
async function info(){
  try{const i=await (await fetch('/api/info',{cache:'no-store'})).json();
    $('where').textContent=i.dataDir?`Tus datos están en ${i.dataDir}`:'';
    const a=i.accounts||{};$('acc1').textContent=a.lichess||'';$('acc2').textContent=a.lichess_old||'';$('acc3').textContent=a.chesscom||'';
    const ar=i.archive||{};const ks=Object.keys(ar);$('arch').textContent=ks.length?'Última vez: '+new Date(Math.max(...ks.map(k=>+new Date(ar[k].updated)))).toLocaleString('es-AR'):'Sin descargas.';
    $('tsport').textContent=i.port;
    const lb=$('lanbox');
    if(i.lanUrls&&i.lanUrls.length){lb.innerHTML=`<p><b>Misma red wifi:</b> escaneá este código con el celular (lleva una clave para que nadie más de la red entre).</p>`+i.lanUrls.map(u=>`<div class="fila"><img class="qr" alt="Código QR" src="/api/qr?text=${encodeURIComponent(u)}"><code style="word-break:break-all">${esc(u)}</code></div>`).join('')}
    else if(!i.lan&&(location.hostname==='localhost'||location.hostname==='127.0.0.1')){lb.innerHTML=`<p><b>Misma red wifi:</b> activá el acceso y escaneá el código con el celular. Si Windows pregunta, permitilo solo en redes privadas. Queda activo hasta que apagues la app.</p><div class="fila"><button class="b2" id="wifi">Activar en la wifi</button><span id="wifiMsg" class="mut"></span></div>`;
      $('wifi').onclick=async()=>{const r=await fetch('/api/wifi',{method:'POST'});if(r.ok)location.reload();else $('wifiMsg').textContent=r.status===503?await r.text():'Cerrá la app y volvé a abrirla para usar esta opción.'}}
    else lb.innerHTML='';
  }catch(e){$('where').textContent='No se encontró el servidor local. Verificá que esté abierto.'}
}
const WEB=window.ChessJourney.web;
if(WEB){
  for(const x of document.querySelectorAll('[data-pc]'))x.remove();
  $('avisoWeb').hidden=false;
}else info();
async function copies(){
  try{const r=await fetch('/api/copias',{cache:'no-store'});if(!r.ok)return;const list=await r.json();$('copies').hidden=false;
    $('copyList').innerHTML=list.length?`<table>${list.map(c=>`<tr><td>${new Date(c.at).toLocaleString('es-AR',{weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})}${c.name.startsWith('antes')?' · antes de restaurar':''}</td><td class="n">${c.docs} registros</td><td class="n"><button class="b2" data-copy="${esc(c.name)}">Restaurar</button></td></tr>`).join('')}</table>`:'<p class="mut">La primera copia se guarda en la próxima práctica.</p>';
  }catch(e){}
}
if(!WEB)copies();
$('copyList').onclick=async e=>{const b=e.target.closest('[data-copy]');if(!b)return;
  // Dos toques: el primero pide confirmación en el mismo botón.
  if(!b.dataset.sure){b.dataset.sure=1;b.textContent='¿Restaurar esta copia?';setTimeout(()=>{delete b.dataset.sure;b.textContent='Restaurar'},5000);return}
  const r=await fetch('/api/copias?name='+encodeURIComponent(b.dataset.copy),{method:'POST'});
  if(!r.ok){$('copyMsg').textContent='No se pudo restaurar: '+await r.text();return}
  // El navegador guarda su propia copia de trabajo: se borra para que no vuelva a subir lo nuevo.
  for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(LS_KEYS(k)&&!k.startsWith("cj-"))localStorage.removeItem(k)}
  await copies();$('copyMsg').textContent='Copia restaurada. La versión anterior quedó guardada en la lista.';
};
// update archive
let poll=null;
async function upd(start){const r=await fetch('/api/update-archive',{method:start?'POST':'GET'});const s=await r.json();$('updlog').hidden=!s.log||!s.log.length;$('updlog').textContent=(s.log||[]).join('\n');$('upd').disabled=s.busy;
  if(s.busy){clearTimeout(poll);poll=setTimeout(()=>upd(false),1500)}else if(start===false&&s.log&&s.log.length)info()}
if(!WEB){$('upd').onclick=()=>upd(true);upd(false)}
// export
const LS_KEYS=k=>/^(ldb:|hub-|blunder-replay|c20|defend|eg-|tilt-v1|vision-|cj-|rc-|pz-|rep-trainer|warmup1|scoresheet)/.test(k);
$('exp').onclick=async()=>{const ex=await (await fetch('/api/export?completa=1',{cache:'no-store'})).json();const loc={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(LS_KEYS(k)&&!k.startsWith('ldb:'))loc[k]=localStorage.getItem(k)}
  ex.browser={device:navigator.userAgent,localStorage:loc};
  const b=new Blob([JSON.stringify(ex,null,1)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='blundertopia-datos-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
$('imp').onchange=async e=>{const f=e.target.files[0];if(!f)return;$('impst').textContent='Importando…';
  try{const t=await f.text();const j=JSON.parse(t);const r=await fetch('/api/import',{method:'POST',body:t});if(!r.ok)throw new Error(await r.text());const s=await r.json();
    // Las copias de trabajo de cada herramienta se borran: si no, taparían lo que se acaba de juntar.
    if(WEB)for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(LS_KEYS(k)&&!/^(cj-|pz-pick|rc-motor|rc-ui)/.test(k))localStorage.removeItem(k)}
    let n=0;if(j.browser&&j.browser.localStorage)for(const [k,v] of Object.entries(j.browser.localStorage)){if(LS_KEYS(k)&&localStorage.getItem(k)===null){localStorage.setItem(k,v);n++}}
    // drop cached copies so tools reload from the server
    for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(k&&k.startsWith('ldb:'))localStorage.removeItem(k)}
    $('impst').textContent=`Importación completa: ${s.docs} registros de progreso, ${s.usage} de uso${n?`, ${n} ajustes de este navegador`:''}.`;loadUsage();perfil.releer()}
  catch(err){$('impst').textContent='No se pudo importar: '+err.message}e.target.value=''};
// usage
async function loadUsage(){try{const ex=await (await fetch('/api/export',{cache:'no-store'})).json();const ev=ex.usage||[];
  const by={};const since=Date.now()-7*864e5;
  const tool=t=>by[t]=by[t]||{open:0,moves:0,moves7:0,last:''};
  for(const e of ev)if(e.ev==='open'){const b=tool(e.tool||'?');b.open++;if(e.at>b.last)b.last=e.at}
  // Cada visita manda varios registros acumulados: vale el mayor.
  const per={};for(const e of ev){if(e.ev!=='session')continue;const k=e.tool+'|'+e.start+'|'+e.dev;per[k]=Math.max(per[k]||0,e.moves||0)}
  for(const [k,n] of Object.entries(per)){const [t,st]=k.split('|'),b=tool(t);b.moves+=n;if(+new Date(st)>since)b.moves7+=n}
  const rows=Object.entries(by).filter(([t])=>t!=='datos').sort((a,b)=>b[1].moves-a[1].moves||b[1].open-a[1].open);
  $('usage').innerHTML=rows.length?`<table><tr><th>Herramienta</th><th class="n">Veces abierta</th><th class="n">Tus jugadas (7 días)</th><th class="n">Tus jugadas (total)</th><th>Última vez</th></tr>${rows.map(([t,b])=>`<tr><td>${esc(TOOLS[t]||t)}</td><td class="n">${b.open}</td><td class="n">${b.moves7||'—'}</td><td class="n">${b.moves||'—'}</td><td>${b.last?new Date(b.last).toLocaleDateString('es-AR'):''}</td></tr>`).join('')}</table>`:'<p class="mut">No hay uso registrado.</p>'}catch(e){$('usage').textContent='No se pudo leer el uso.'}}
loadUsage();
if(!WEB)$('quit').onclick=async()=>{if(!confirm('¿Apagar Blundertopia?'))return;try{await fetch('/api/quit',{method:'POST'})}catch(e){}document.body.innerHTML='<main><h1>Apagado</h1><p>Podés cerrar esta pestaña. Para volver, abrí <code>Blundertopia.exe</code>.</p></main>'};
}
