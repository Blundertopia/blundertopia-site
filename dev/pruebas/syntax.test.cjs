const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../../app');
let count=0;
for(const name of ['index.html','secciones/index.html','profile/index.html','puzzle/index.html','partida/index.html',...fs.readdirSync(path.join(root,'tools')).map(t=>'tools/'+t+'/index.html')]){
 const file=path.join(root,name);
 if(!fs.existsSync(file))continue;
 const html=fs.readFileSync(file,'utf8');
 for(const [,tag,script] of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)){
   if(!script.trim()||/type=["'](?:module|application\/json)/.test(tag))continue;
   new vm.Script(script,{filename:name});count++;
 }
}
for(const name of ['tools/openings/app.js','tools/review/practice.js','tools/review/sugerencia.js','tools/review/archivo.js','tools/review/vista.js','sound.js',...['local','secciones','inicio','portada','profile','puzzle','partida'].flatMap(dir=>fs.readdirSync(path.join(root,dir)).filter(x=>x.endsWith('.js')).map(x=>dir+'/'+x))]){
 new vm.Script(fs.readFileSync(path.join(root,name),'utf8'),{filename:name});count++;
}
console.log('OK: sintaxis de '+count+' scripts');
require('node:child_process').execFileSync(process.execPath,[path.resolve(__dirname,'../versiones.cjs'),'--check'],{stdio:['ignore','ignore','inherit']});
// Los scripts de secciones/ comparten un solo ámbito: un nombre repetido deja la página sin ese archivo.
{
 const html=fs.readFileSync(path.join(root,'secciones/index.html'),'utf8');
 const propios=[...html.matchAll(/<script src="(\w+\.js)\?/g)].map(m=>fs.readFileSync(path.join(root,'secciones',m[1]),'utf8'));
 new vm.Script(propios.join('\n;\n'),{filename:'secciones juntas'});
 const nombres=propios.flatMap(t=>[...t.matchAll(/^(?:async )?function (\w+)/gm)].map(m=>m[1])),dos=nombres.filter((n,i)=>nombres.indexOf(n)!==i);
 require('node:assert/strict').deepEqual(dos,[],'funciones repetidas entre las secciones');
}
// La versión en inglés: que esté armada con lo último, que no falte ningún texto y que cada archivo sea válido.
{
 const {nuevos,faltan,sinVersion}=require('../idiomas/armar.cjs'),en=path.resolve(root,'../app-en');
 require('node:assert/strict').deepEqual(faltan,[],'textos sin inglés: agregalos en dev/idiomas/en.json');
 for(const [n,t] of nuevos){
  if(sinVersion(fs.readFileSync(path.join(en,n),'utf8'))!==sinVersion(t))throw Error('app-en desactualizado: corré node dev/versiones.cjs ('+n+')');
  if(n.endsWith('.js'))new vm.Script(t,{filename:'en/'+n});
  else for(const [,tag,script] of t.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi))if(script.trim()&&!/type=["'](?:module|application\/json)/.test(tag))new vm.Script(script,{filename:'en/'+n});
 }
 // Traducir no puede cambiar los id: si uno coincide con un texto de en.json, el código deja de encontrar su elemento.
 const ids=t=>[...t.matchAll(/\bid=\\?["']([^"'\\]+)|\b(?:id|\$|getElementById)\((['"`])([^'"`]+)\2\)/g)].map(m=>m[1]||m[3]);
 for(const [n,t] of nuevos){
  if(!/\.(html|js)$/.test(n))continue;
  require('node:assert/strict').deepEqual(ids(t),ids(fs.readFileSync(path.join(root,n),'utf8')),'la traducción cambió un id en '+n+': usá en app/ un id que no sea un texto');
 }
 console.log('OK: '+nuevos.size+' archivos en inglés');
}
