const assert = require('node:assert/strict');
global.window = {};
require('../../app/local/themes.js');
require('../../app/local/puzzle-review.js');
const data = require('../../app/tools/puzzles/puzzles.json');
const {link, requested, names, tactical} = window.journeyThemes;
const topics = new Set([...data.themes.filter(t => names[t] && link(t)), 'winsMaterial']);
for (const topic of topics) {
  assert.ok(names[topic],topic);
  if (topic==='winsMaterial') { assert.equal(link(topic),null); continue; }
  assert.ok(data.themes.includes(topic) || tactical.includes(topic),topic);
  const query = new URL(link(topic),'http://localhost').search;
  assert.equal(requested(query,data),'t:'+data.themes.indexOf(topic),topic);
}
assert.equal(requested('?tema=constructor',data),null);
assert.equal(requested('?tema=fork',{themes:['fork'],p:[]}),null);
const day=86400000;
const log=[];
const due=d=>window.puzzleReview(log,d*day);
log.push(['a',0,0],['b',1,0],['a',1,day/2]);
assert.deepEqual(due(0.9),[]);
assert.deepEqual(due(1),['a']);
log.push(['a',1,day]);
assert.deepEqual(due(3),[]);
assert.deepEqual(due(4),['a']);
log.push(['a',1,4*day]);
assert.deepEqual(due(10),[]);
assert.deepEqual(due(11),['a']);
log.push(['a',1,11*day]);
assert.deepEqual(due(100),[]);
log.push(['b',0,12*day],['a',0,13*day],['b',0,14*day]);
assert.deepEqual(due(14),['a']);
assert.deepEqual(due(15),['a','b']);
console.log('OK',topics.size,'temas y repaso espaciado');
