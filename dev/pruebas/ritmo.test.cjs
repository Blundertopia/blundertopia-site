// Tiempo de Maia por etapa.
const assert=require('node:assert/strict');
global.window={};
require('../../app/local/ritmo.js');
const {think}=window.journeyPace;
const at=extra=>think({plies:30,pieces:12,legal:30,left:300000,inc:3000,top:.4,random:.5,...extra});
const middle=at(),opening=at({plies:6,pieces:14}),ending=at({plies:70,pieces:4});
assert.ok(opening<middle/3,'la apertura va rápido');
for(const random of [0,1])for(const left of [60000,900000,Infinity]){
  for(let plies=0;plies<10;plies++)for(const top of [null,.1,.5,.95]){
    const t=at({plies,pieces:14,left,random,top});
    assert.ok(t>=900&&t<=3100,'las primeras jugadas salen pronto, sin ser instantáneas');
  }
  assert.ok(at({plies:12,pieces:14,left,random,top:.1})<=4500);
  for(const plies of [12,30,80])for(const legal of [1,2])assert.ok(at({plies,legal,left,random,top:.5})<=600,'con una o dos jugadas legales no espera');
  assert.ok(at({left,random,top:.92})<=1800,'con una sola jugada razonable tampoco');
}
assert.ok(at({plies:4,top:.9})<at({plies:4,top:.3}),'duda más si hay varias jugadas');
assert.ok(at({plies:4,left:20000})<=400,'con poco reloj no espera');
assert.ok(ending<=7000&&ending<=middle/2+1,'el final va más rápido que el medio juego');
assert.ok(at({plies:20})<middle,'la salida de la apertura es gradual');
assert.ok(at({top:.95})<at({top:.3}),'una jugada obvia sale antes');
assert.equal(at({legal:1}),250);
for(const left of [900000,1800000,Infinity])assert.ok(at({left,inc:10000,top:.1})<=18000,'nunca más de dieciocho segundos');
assert.ok(at({left:5000,inc:0})<=500,'apurada no gasta el reloj');
assert.ok(at({left:1000,inc:0})>=300);
console.log('OK: ritmo de Maia');
