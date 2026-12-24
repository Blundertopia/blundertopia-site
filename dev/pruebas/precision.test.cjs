// Prueba de la fórmula de app/local/accuracy.js.
const path=require('path'),assert=require('assert')
const root=path.resolve(__dirname,'../..')
const A=require(root+'/app/local/accuracy.js')
assert.equal(A.moveAccuracy(60,60),100)
assert(Math.abs(A.moveAccuracy(60,50)-(103.1668100711649*Math.exp(-0.4354415386753951)-3.166924740191411+1))<1e-9)
console.log('precisión: fórmula por jugada OK')
