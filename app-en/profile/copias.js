// Perfil, lo de abajo: exportar e importar, el uso de cada herramienta y, en la app local, las copias, el celular y apagar.
// Entre llaves para no pisar los nombres de secciones/base.js.
{
const $=id=>document.getElementById(id),esc=X;
const TOOLS={coachv2:'Start',secciones:'Games and stats',warmupv2:'Play Maia',tilt:'Mental check',clean20:'Clean 20',openings:'Your repertoire',aperturas:'Openings and exam',ajustes:'Settings',blunder:'Fix your moves',vision:'Spot threats',endgames:'My endgames',defend:'Hold on',puzzles:'Tactics puzzles',review:'Analysis',hub:'Old session',warmup:'Old warm-up',stats:'Old stats'};
async function info(){
  try{const i=await (await fetch('/api/info',{cache:'no-store'})).json();
    $('where').textContent=i.dataDir?`Your data is in ${i.dataDir}`:'';
    const a=i.accounts||{};$('acc1').textContent=a.lichess||'';$('acc2').textContent=a.lichess_old||'';$('acc3').textContent=a.chesscom||'';
    const ar=i.archive||{};const ks=Object.keys(ar);$('arch').textContent=ks.length?'Last time: '+new Date(Math.max(...ks.map(k=>+new Date(ar[k].updated)))).toLocaleString('en-GB'):'No downloads.';
    $('tsport').textContent=i.port;
    const lb=$('lanbox');
    if(i.lanUrls&&i.lanUrls.length){lb.innerHTML=`<p><b>Same Wi-Fi network:</b> scan this code with your phone (it carries a key so nobody else on the network gets in).</p>`+i.lanUrls.map(u=>`<div class="fila"><img class="qr" alt="QR code" src="/api/qr?text=${encodeURIComponent(u)}"><code style="word-break:break-all">${esc(u)}</code></div>`).join('')}
    else if(!i.lan&&(location.hostname==='localhost'||location.hostname==='127.0.0.1')){lb.innerHTML=`<p><b>Same Wi-Fi network:</b> turn on access and scan the code with your phone. If Windows asks, allow it only on private networks. It stays on until you turn the app off.</p><div class="fila"><button class="b2" id="wifi">Turn on over wifi</button><span id="wifiMsg" class="mut"></span></div>`;
      $('wifi').onclick=async()=>{const r=await fetch('/api/wifi',{method:'POST'});if(r.ok)location.reload();else $('wifiMsg').textContent=r.status===503?await r.text():'Close the app and open it again to use this option.'}}
    else lb.innerHTML='';
  }catch(e){$('where').textContent='The local server was not found. Check that it is running.'}
}
const WEB=window.ChessJourney.web;
if(WEB){
  for(const x of document.querySelectorAll('[data-pc]'))x.remove();
  $('avisoWeb').hidden=false;
}else info();
async function copies(){
  try{const r=await fetch('/api/copias',{cache:'no-store'});if(!r.ok)return;const list=await r.json();$('copies').hidden=false;
    $('copyList').innerHTML=list.length?`<table>${list.map(c=>`<tr><td>${new Date(c.at).toLocaleString('en-GB',{weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})}${c.name.startsWith('antes')?' · before restoring':''}</td><td class="n">${c.docs} records</td><td class="n"><button class="b2" data-copy="${esc(c.name)}">Restore</button></td></tr>`).join('')}</table>`:'<p class="mut">The first copy is saved the next time you practice.</p>';
  }catch(e){}
}
if(!WEB)copies();
$('copyList').onclick=async e=>{const b=e.target.closest('[data-copy]');if(!b)return;
  // Dos toques: el primero pide confirmación en el mismo botón.
  if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Restore this copy?';setTimeout(()=>{delete b.dataset.sure;b.textContent='Restore'},5000);return}
  const r=await fetch('/api/copias?name='+encodeURIComponent(b.dataset.copy),{method:'POST'});
  if(!r.ok){$('copyMsg').textContent='Couldn\'t restore: '+await r.text();return}
  // El navegador guarda su propia copia de trabajo: se borra para que no vuelva a subir lo nuevo.
  for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(LS_KEYS(k)&&!k.startsWith("cj-"))localStorage.removeItem(k)}
  await copies();$('copyMsg').textContent='Copy restored. The previous version was saved in the list.';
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
$('imp').onchange=async e=>{const f=e.target.files[0];if(!f)return;$('impst').textContent='Importing…';
  try{const t=await f.text();const j=JSON.parse(t);const r=await fetch('/api/import',{method:'POST',body:t});if(!r.ok)throw new Error(await r.text());const s=await r.json();
    // Las copias de trabajo de cada herramienta se borran: si no, taparían lo que se acaba de juntar.
    if(WEB)for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(LS_KEYS(k)&&!/^(cj-|pz-pick|rc-motor|rc-ui)/.test(k))localStorage.removeItem(k)}
    let n=0;if(j.browser&&j.browser.localStorage)for(const [k,v] of Object.entries(j.browser.localStorage)){if(LS_KEYS(k)&&localStorage.getItem(k)===null){localStorage.setItem(k,v);n++}}
    // drop cached copies so tools reload from the server
    for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(k&&k.startsWith('ldb:'))localStorage.removeItem(k)}
    $('impst').textContent=`Import complete: ${s.docs} progress records, ${s.usage} usage records${n?`, ${n} settings from this browser`:''}.`;loadUsage();perfil.releer()}
  catch(err){$('impst').textContent='Couldn\'t import: '+err.message}e.target.value=''};
// usage
async function loadUsage(){try{const ex=await (await fetch('/api/export',{cache:'no-store'})).json();const ev=ex.usage||[];
  const by={};const since=Date.now()-7*864e5;
  const tool=t=>by[t]=by[t]||{open:0,moves:0,moves7:0,last:''};
  for(const e of ev)if(e.ev==='open'){const b=tool(e.tool||'?');b.open++;if(e.at>b.last)b.last=e.at}
  // Cada visita manda varios registros acumulados: vale el mayor.
  const per={};for(const e of ev){if(e.ev!=='session')continue;const k=e.tool+'|'+e.start+'|'+e.dev;per[k]=Math.max(per[k]||0,e.moves||0)}
  for(const [k,n] of Object.entries(per)){const [t,st]=k.split('|'),b=tool(t);b.moves+=n;if(+new Date(st)>since)b.moves7+=n}
  const rows=Object.entries(by).filter(([t])=>t!=='datos').sort((a,b)=>b[1].moves-a[1].moves||b[1].open-a[1].open);
  $('usage').innerHTML=rows.length?`<table><tr><th>Tool</th><th class="n">Times opened</th><th class="n">Your moves (7 days)</th><th class="n">Your moves (total)</th><th>Last time</th></tr>${rows.map(([t,b])=>`<tr><td>${esc(TOOLS[t]||t)}</td><td class="n">${b.open}</td><td class="n">${b.moves7||'—'}</td><td class="n">${b.moves||'—'}</td><td>${b.last?new Date(b.last).toLocaleDateString('en-GB'):''}</td></tr>`).join('')}</table>`:'<p class="mut">No usage recorded.</p>'}catch(e){$('usage').textContent='Could not read the usage.'}}
loadUsage();
if(!WEB)$('quit').onclick=async()=>{if(!confirm('Turn off Blundertopia?'))return;try{await fetch('/api/quit',{method:'POST'})}catch(e){}document.body.innerHTML='<main><h1>Off</h1><p>You can close this tab. To come back, open <code>Blundertopia.exe</code>.</p></main>'};
}
