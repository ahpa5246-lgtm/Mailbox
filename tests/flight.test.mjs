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

import { createMeteor, nextMeteorDelay, meteorSample } from '../public/flight.mjs';
const seeded=(seed)=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
test('independent meteors vary in heading, duration, brightness, and sky position on both screen sizes',()=>{
 for(const aspect of [.46,1.8]){
  const rng=seeded(7),items=Array.from({length:150},()=>createMeteor(rng,aspect));
  assert.ok(new Set(items.map(m=>Math.round(Math.atan2(m.dy,m.dx)*100))).size>80);
  assert.ok(new Set(items.map(m=>Math.round(m.duration*100))).size>75);
  assert.ok(items.some(m=>m.dx<0)&&items.some(m=>m.dx>0));
  assert.ok(items.some(m=>m.dy<0)&&items.some(m=>m.dy>0));
  assert.ok(items.every(m=>Math.abs(m.x)<=aspect&&Math.abs(m.y)<=1&&m.duration>=.45&&m.duration<=1.8));
  assert.ok(items.every(m=>m.brightness>=.35&&m.brightness<=1&&m.trailFraction>0&&m.trailFraction<1));
 }
});
test('timing varies with quiet gaps and occasional neighbouring meteors',()=>{
 const rng=seeded(11),delays=Array.from({length:300},()=>nextMeteorDelay(rng));
 assert.ok(delays.every(x=>x>=.2&&x<=4.5));
 assert.ok(delays.some(x=>x<.6)&&delays.some(x=>x>3.5));
 assert.ok(new Set(delays.map(x=>Math.round(x*10))).size>28);
 assert.ok(delays.reduce((a,b)=>a+b,0)/delays.length<2.4);
});
test('entry, growing tail, flight and fade are continuous and finite',()=>{
 const m=createMeteor(seeded(1),1.6);
 assert.equal(meteorSample(m,-.1),null);
 assert.equal(meteorSample(m,m.duration+.01),null);
 const start=meteorSample(m,0),early=meteorSample(m,.08*m.duration),middle=meteorSample(m,.5*m.duration),late=meteorSample(m,.95*m.duration);
 assert.equal(start.opacity,0);assert.equal(start.head,0);assert.equal(start.tail,0);
 assert.ok(early.head>early.tail&&early.opacity>0);
 assert.ok(middle.head>early.head&&middle.tail>=0&&middle.opacity>late.opacity);
 assert.ok(late.head>middle.head&&late.tail>middle.tail&&late.opacity>=0);
});

import { skyPixel } from '../public/flight.mjs';
test('fallback projection clips stars behind the camera and outside the viewport',()=>{
 assert.deepEqual(skyPixel({x:0,y:0,z:0},100,80),{x:50,y:40});
 assert.deepEqual(skyPixel({x:1,y:1,z:.5},100,80),{x:100,y:0});
 for(const p of [{x:0,y:0,z:1.01},{x:0,y:0,z:-1.01},{x:1.01,y:0,z:0},{x:NaN,y:0,z:0}])assert.equal(skyPixel(p,100,80),null);
});
