import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ownedCandidates,findOwnedGalaxy,rememberOwnedGalaxy} from '../public/ownership.mjs';
const store=(entries=[])=>{const map=new Map(entries);return {get length(){return map.size},key(i){return [...map.keys()][i]??null},getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)}};
const a='aaaaaaaaaaaa',b='bbbbbbbbbbbb',x='xxxxxxxxxxxx';
test('my galaxy prefers the last verified ownership and finds galaxies saved before the new button',()=>{
 const s=store([['mailbox-owner-'+a,'token-a'],['mailbox-owner-'+b,'token-b'],['mailbox-my-galaxy',a],['mailbox-owner-null','invalid'],['mailbox-seen-'+x,'[]']]);
 assert.deepEqual(ownedCandidates(s).map(x=>x.id),[a,b]);
 rememberOwnedGalaxy(s,b,'token-b');assert.deepEqual(ownedCandidates(s).map(x=>x.id),[b,a]);
 const old=store([['mailbox-owner-'+a,'old']]);assert.equal(ownedCandidates(old)[0].id,a);
});
test('never navigates as owner based on a locally stored key until the server verifies it',async()=>{
 const s=store([['mailbox-my-galaxy',a],['mailbox-owner-'+a,'wrong'],['mailbox-owner-'+b,'right']]);const calls=[];
 assert.equal(await findOwnedGalaxy(s,async(id,key)=>{calls.push([id,key]);return key==='right'}),b);
 assert.deepEqual(calls,[[a,'wrong'],[b,'right']]);assert.equal(await findOwnedGalaxy(s,async()=>false),null);
 assert.equal(await findOwnedGalaxy(store(),async()=>{throw Error('must not call')}),null);
 await assert.rejects(findOwnedGalaxy(s,async()=>{throw Error('network')}),/network/);
});
test('atlas toggle lives in its own panel and unused controls are absent',()=>{
 const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
 assert.match(html,/<aside[^>]*id="starAtlas"[\s\S]*?id="atlasToggle"[\s\S]*?<div id="atlasContent"/);
 assert.match(html,/id="myGalaxy"[^>]*>[\s\S]*?مجرتي/);
 assert.doesNotMatch(html,/id="diveMode"|id="quiet"|إيقاف الحركة|الغوص في المجرة/);
});

test('owned view keeps the homepage URL for refresh, but shared links remain direct',async()=>{
 const {ownerLandingAction}=await import('../public/ownership.mjs');
 const shared='https://mailbox.example/?g=aaaaaaaaaaaa&revision=6';
 assert.equal(ownerLandingAction(shared,false,true),null);
 assert.equal(ownerLandingAction(shared,false,false),null);
 assert.deepEqual(ownerLandingAction(shared,true,false),{url:'https://mailbox.example/?revision=6',navigate:false});
 assert.deepEqual(ownerLandingAction(shared,true,true),{url:'https://mailbox.example/?revision=6',navigate:true});
 assert.equal(ownerLandingAction('https://mailbox.example/',true,true),null);
});
