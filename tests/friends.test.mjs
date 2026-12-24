import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {listFriends,saveFriend,removeFriend,friendURL} from '../public/friends.mjs';
const storage=(value)=>{let saved=value;return {getItem:()=>saved,setItem:(k,v)=>{saved=v}}};
const a='aaaaaaaaaaaa',b='bbbbbbbbbbbb';
test('save and reopen distinct galaxies by ID after reloading; removal leaves other records intact',()=>{
 const s=storage(null);
 assert.equal(saveFriend(s,{id:a,name:'zeze',body:'moon',ownerToken:'private'}),true);
 assert.equal(saveFriend(s,{id:b,name:'مجرة ثانية',body:'saturn'}),true);
 assert.deepEqual(listFriends(s),[{id:b,name:'مجرة ثانية',body:'saturn'},{id:a,name:'zeze',body:'moon'}]);
 assert.equal(saveFriend(s,{id:a,name:'zeze',body:'moon'}),true);
 assert.equal(listFriends(s).length,2);
 assert.equal(friendURL(a),'/?g=aaaaaaaaaaaa');
 assert.equal(removeFriend(s,b),true);
 assert.deepEqual(listFriends(s),[{id:a,name:'zeze',body:'moon'}]);
});
test('malformed records and hostile ids cannot become links; inaccessible storage returns failure',()=>{
 const s=storage(JSON.stringify([{id:'https://example.org',name:'no'},{id:a,name:'ok',body:'unknown'},{id:a,name:'duplicate'}]));
 assert.deepEqual(listFriends(s),[{id:a,name:'ok',body:'gold'}]);
 assert.equal(friendURL('javascript:bad'),null);
 assert.equal(saveFriend(s,{id:'bad',name:'no'}),false);
 const blocked={getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}};
 assert.deepEqual(listFriends(blocked),[]);assert.equal(saveFriend(blocked,{id:a,name:'zeze'}),false);
});
test('friends entry is available from home and save is initially hidden',()=>{
 const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
 assert.match(html,/id="friendsOpen"/);
 assert.match(html,/id="saveFriend"[^>]*hidden/);
 assert.match(html,/<dialog id="friendsDialog"[\s\S]*?id="friendsList"/);
});
