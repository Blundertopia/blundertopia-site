// El día empieza a las 5 de la mañana, hora local.
const assert=require('node:assert/strict');
global.window={};
require('../../app/local/dia.js');
const {key,number,start}=window.journeyDay;
const at=(d,h,m=0)=>new Date(2026,11,d,h,m).getTime();
assert.equal(key(at(22,23,30)),'2026-12-22');
assert.equal(key(at(23,1,15)),'2026-12-22','la madrugada cuenta para el día anterior');
assert.equal(key(at(23,4,59)),'2026-12-22');
assert.equal(key(at(23,5)),'2026-12-23');
assert.equal(key(new Date(2027,0,1,2)),'2026-12-31','también al cambiar de año');
assert.equal(number(at(23,5))-number(at(23,4,59)),1);
assert.equal(number(at(23,4))-number(at(22,6)),0);
assert.equal(+start(at(23,3)),at(22,0));
console.log('OK: el día empieza a las 5');
