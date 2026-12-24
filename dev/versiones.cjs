// Pone ?v=<huella del contenido> en cada js/css propio que cargan las páginas, así el navegador
// nunca mezcla archivos viejos con nuevos. Correr después de cambiar cualquier js o css de app/:
//   node dev/versiones.cjs           actualiza, y arma la versión en inglés (dev/idiomas/armar.cjs)
//   node dev/versiones.cjs --check   avisa si falta actualizar (lo usa syntax.test.cjs)
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const app=path.resolve(__dirname,'../app'),ingles=path.resolve(__dirname,'../app-en'),check=process.argv.includes('--check');
function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.join(dir,e.name)):[path.join(dir,e.name)])}
// Igual que el servidor: si no está al lado de la página, se busca en app/shared.
function find(url,from){
 const direct=url.startsWith('/')?path.join(app,url):path.resolve(path.dirname(from),url);
 if(fs.existsSync(direct))return direct;
 const parts=path.relative(app,direct).split(path.sep);
 for(let i=0;i<parts.length;i++){const f=path.join(app,'shared',...parts.slice(i));if(fs.existsSync(f))return f}
 return null;
}
const changed=[];
// En las páginas en inglés, cada archivo se busca primero en app-en.
const propio=(target,file)=>{const f=path.join(ingles,path.relative(app,target));return target&&file.startsWith(ingles+path.sep)&&fs.existsSync(f)?f:target};
function stamp(file,pattern){
 const text=fs.readFileSync(file,'utf8');
 const next=text.replace(pattern,(all,before,url,after)=>{
  const target=/^(https?:|data:|\/\/)/.test(url)?null:find(url,path.join(app,path.relative(file.startsWith(ingles+path.sep)?ingles:app,file)));
  if(!target)return all;
  return before+url+'?v='+crypto.createHash('sha1').update(fs.readFileSync(propio(target,file))).digest('hex').slice(0,10)+after;
 });
 if(next!==text){changed.push(path.relative(app,file));if(!check)fs.writeFileSync(file,next)}
}
// La versión en inglés se arma de nuevo desde app/ antes de poner las versiones.
if(!check)require('./idiomas/armar.cjs');
const all=[...files(app),...files(ingles)].filter(f=>!/classic\.html$/.test(f));
// Primero los css con @import (cambian su propia huella), después las páginas.
for(let i=0;i<3;i++)for(const f of all.filter(f=>f.endsWith('.css')))stamp(f,/(@import url\(['"]?)([^'")?]+\.css)(?:\?v=[^'")]*)?(['"]?\))/g);
for(const f of all.filter(f=>f.endsWith('.html')))stamp(f,/((?:<script\b[^>]*\bsrc|<link\b[^>]*\bhref)=["'])([^"'?]+\.(?:js|css))(?:\?v=[^"']*)?(["'])/g);
const list=[...new Set(changed)];
if(check&&list.length){console.error('Falta correr node dev/versiones.cjs: '+list.join(', '));process.exitCode=1}
else console.log(list.length?'Actualizados: '+list.join(', '):'OK: versiones al día');
