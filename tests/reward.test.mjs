import test from 'node:test';
import assert from 'node:assert/strict';
import {rewardFor,rewardEnvelope} from '../public/reward.mjs';
const messages=n=>Array.from({length:n},(_,i)=>({id:'m'+i}));
test('first load, unchanged polling and deletion do not generate rewards',()=>{
 assert.equal(rewardFor(null,messages(6)),null);
 assert.equal(rewardFor(messages(6),messages(6)),null);
 assert.equal(rewardFor(messages(7),messages(6)),null);
});
test('actual new messages create rewards and a completed constellation supersedes an ordinary reward',()=>{
 assert.equal(rewardFor([],messages(1)).kind,'first');
 const chain=rewardFor(messages(1),messages(3));assert.equal(chain.kind,'chain');assert.equal(chain.added,2);assert.equal(chain.count,3);
 const full=rewardFor(messages(6),messages(7));assert.equal(full.kind,'constellation');assert.equal(full.constellation.en,'Big Dipper');assert.equal(full.added,1);
 const next=rewardFor(messages(7),messages(8));assert.equal(next.kind,'chain');
 assert.equal(rewardFor(messages(6),messages(12)).constellation.en,'Cassiopeia');
});
test('reward envelope rises smoothly, fades fully and the constellation reward is stronger and longer',()=>{
 assert.equal(rewardEnvelope(-1,'chain'),0);
 assert.equal(rewardEnvelope(0,'constellation'),0);
 assert.ok(rewardEnvelope(.8,'constellation')>rewardEnvelope(.8,'chain'));
 assert.ok(rewardEnvelope(4,'constellation')>0);
 assert.equal(rewardEnvelope(4,'chain'),0);
 assert.equal(rewardEnvelope(5.6,'constellation'),0);
});
