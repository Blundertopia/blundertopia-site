// El archivo de partidas de la app va vacío, y una partida inventada se guarda y se lee igual.
const assert=require('node:assert'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const app=path.resolve(__dirname,'../../app'),M=require(app+'/local/medidas.js'),F=require(app+'/secciones/formato.js');
const gz=f=>zlib.gunzipSync(fs.readFileSync(path.join(app,'secciones',f)));
const buf=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
const json=JSON.parse(gz('archivo.json.gz')),bin=buf(gz('jugadas.bin.gz'));
assert.equal(json.games.length,0,'la app no lleva partidas de nadie');
assert.equal(F.merge(json,bin,[]).games.length,0);
const san='e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#'.split(' '),cps=[20,25,20,10,15,-40,-30,10000],pv=cps.map(()=>[]);
const out=M.measure({me:'w',res:2,san,clock:[],base:0,inc:0,cps,pv});
const row=F.row({id:'prueba01',pool:'Lichess rapid',me:'w',opp:'Rival',res:2,t:1,tc:'10 + 0'},out,[]);
const p=F.pack([row]),T=F.merge(p.json,p.bin,[]);
assert.equal(T.games.length,1);
assert.deepEqual(Array.from(T.mv.subarray(0,7),M.unpack).slice(0,2),['e2e4','e7e5']);
assert.deepEqual(Array.from(T.cp.subarray(1,4)),cps.slice(1,4));
// La misma partida, medida en vivo, reemplaza a la guardada.
assert.equal(F.merge(p.json,p.bin,[row]).games.length,1);
assert.equal(F.merge(json,bin,[row]).games.length,1);
console.log('OK: archivo vacío y una partida de ida y vuelta');
