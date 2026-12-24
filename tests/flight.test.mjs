import test from 'node:test';
import assert from 'node:assert/strict';
import { zoomDistance, meteorPhase } from '../public/flight.mjs';
test('dive zoom supports close and distant exploration without crossing the target',()=>{
 assert.equal(zoomDistance(69,.1),14);
 assert.equal(zoomDistance(69,10),180);
 assert.equal(zoomDistance(69,.5),34.5);
});
test('meteor has a quiet interval and a bounded active trail',()=>{
 assert.equal(meteorPhase(0,3,10,1.5),null);
 assert.equal(meteorPhase(3,3,10,1.5),0);
 assert.equal(meteorPhase(3.75,3,10,1.5),.5);
 assert.equal(meteorPhase(5,3,10,1.5),null);
 assert.equal(meteorPhase(13.75,3,10,1.5),.5);
});
