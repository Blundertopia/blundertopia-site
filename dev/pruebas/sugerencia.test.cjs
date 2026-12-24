// Motivo sugerido para cada error del repaso.
const assert=require('node:assert/strict');
const {rank}=require('../../app/tools/review/sugerencia.js');
const c=(k,t='x')=>({k,t}),first=x=>rank(x)[0].k;
assert.equal(first({clues:[c('focus'),c('threat')],san:'Rc8'}),'threat','una amenaza que ya estaba gana a los indicios de contexto');
assert.equal(first({clues:[c('tactic'),c('relax')],san:'Bxf5+',reply:'gxf5',lost:3}),'calc','una captura o jaque que falla es un cálculo');
assert.equal(first({clues:[c('hung')],san:'Nf3',motive:'colgada'}),'hung');
assert.equal(first({clues:[c('threat'),c('clock','Solo te quedaban 9 s.')],san:'Kf1'}),'clock');
assert.equal(first({clues:[c('hung')],san:'Qxd5',reply:'Qxd5',mateLost:2}),'tactic');
assert.equal(first({clues:[c('threat'),c('book')],think:'Me confundí la jugada al último momento'}),'rush','lo que escribiste manda');
assert.equal(first({clues:[c('hung')],think:'no vi la torre'}),'threat');
assert.equal(first({}),'plan');
for(const x of [{},{clues:[c('hung')]},{clues:[],san:'Bxh7+',reply:'Kxh7',lost:3},{motive:'doble'}])for(const r of rank(x))assert.ok(r.t||x.motive,'cada sugerencia trae su prueba');
const keys=rank({clues:['plan','hung','book'].map(k=>c(k))}).map(r=>r.k);
assert.deepEqual(keys,[...new Set(keys)]);
console.log('OK: motivo sugerido');
