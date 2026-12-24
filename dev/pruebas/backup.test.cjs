// Base sintética en una carpeta temporal. Nunca usa la instancia habitual.
const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const {spawn}=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
// Compila el servidor en una carpeta temporal.
const source=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'cj-srv-')),'srv.exe');
require('node:child_process').execFileSync('go',['build','-o',source,'.'],{cwd:path.join(root,'dev/servidor')});
async function run(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cj-backup-'));
 const token=require('node:crypto').randomUUID();
 fs.mkdirSync(path.join(dir,'app'));
 fs.writeFileSync(path.join(dir,'app','check.txt'),token);
 const exe=path.join(dir,'test-server.exe');
 fs.copyFileSync(source,exe);fs.chmodSync(exe,0o755);
 const port=30000+Math.floor(Math.random()*20000);
 const base='http://127.0.0.1:'+port;
 const server=spawn(exe,['-no-browser','-port',String(port)],{cwd:dir,windowsHide:true,stdio:'ignore'});
 const closed=new Promise(resolve=>server.once('close',resolve));
 try {
  let ready=false;
  for(let i=0;i<40&&!ready;i++){
   await new Promise(r=>setTimeout(r,100));
   ready=await fetch(base+'/check.txt').then(r=>r.text()).then(t=>t===token).catch(()=>false);
  }
  assert.ok(ready,'No se encontró el servidor temporal');
  async function request(url,method,body){
    const r=await fetch(base+'/api/'+url,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    assert.ok(r.ok,url+' '+r.status);return r;
  }
  const url='db/analysis?p=games%2Fprueba';
  const doc={d:{id:'prueba',s:['e4']},t:1};
  await request(url,'PUT',doc);
  const copy=await (await request('export','GET')).json();
  assert.deepEqual(copy.db.analysis['games/prueba'],doc);
  await request(url,'DELETE');
  assert.deepEqual(await (await request('db/analysis','GET')).json(),{});
  await request('import','POST',copy);
  assert.deepEqual((await (await request('db/analysis','GET')).json())['games/prueba'],doc);
  await request(url,'PUT',{d:{id:'nueva'},t:2});
  await request('import','POST',copy);
  assert.equal((await (await request('db/analysis','GET')).json())['games/prueba'].d.id,'nueva');
  await request('quit','POST');
  console.log('OK: exportación, recuperación y conservación del dato más reciente');
 } finally {
   await Promise.race([closed,new Promise(r=>setTimeout(r,800))]);
   if(server.exitCode===null){server.kill();await closed}
   if(path.dirname(dir)===path.resolve(os.tmpdir()) && path.basename(dir).startsWith('cj-backup-'))fs.rmSync(dir,{recursive:true,force:true,maxRetries:2});
 }
}
run().catch(e=>{console.error(e);process.exitCode=1});
