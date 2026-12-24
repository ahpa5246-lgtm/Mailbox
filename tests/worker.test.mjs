import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {handleRequest} from '../worker/api.mjs';
function adapter(db){
 const wrap=(sql,args=[])=>({bind:(...v)=>wrap(sql,v),first:async()=>db.prepare(sql).get(...args),all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>({meta:{changes:db.prepare(sql).run(...args).changes}})});
 return {prepare:wrap,batch:async rows=>{db.exec('BEGIN');try{const result=[];for(const row of rows)result.push(await row.run());db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}}};
}
test('durable worker public messages, private reports, owner-only removal and anonymous data',async()=>{
 const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('../drizzle/0000_mailbox.sql',import.meta.url),'utf8'));
 const env={DB:adapter(db),ADMIN_KEY:'a-long-test-admin-key'};
 const req=async(path,method='GET',value,token)=>{const result=await handleRequest(new Request('https://example.test'+path,{method,headers:{...(value?{'content-type':'application/json'}:{}),...(token?{authorization:'Bearer '+token}:{})},...(value?{body:JSON.stringify(value)}:{})}),env,{});return {status:result.status,body:await result.json()}};
 const {body:g,status}=await req('/api/galaxies','POST',{name:'Test',body:'saturn'});assert.equal(status,201);
 const root='/api/galaxies/'+g.id;
 assert.equal((await req(root+'/messages','POST',{text:'no consent',anonymous:true})).status,400);
 const {body:m}=await req(root+'/messages','POST',{text:'a star',name:'must not persist',anonymous:true,publicConsent:true});assert.equal(m.name,null);
 assert.deepEqual((await req(root)).body.messages.map(x=>x.text),['a star']);
 assert.equal((await req(root)).body.isOwner,false);assert.equal((await req(root,'GET',undefined,g.ownerToken)).body.isOwner,true);
 assert.equal((await req(root+'/messages/'+m.id,'DELETE')).status,401);
 assert.equal((await req(root+'/messages/'+m.id+'/report','POST',{reason:'spam'})).status,201);
 assert.equal((await req('/api/admin/reports')).status,401);
 const reports=(await req('/api/admin/reports','GET',undefined,env.ADMIN_KEY)).body.reports;assert.equal(reports.length,1);assert.equal(reports[0].snapshot.text,'a star');
 assert.equal((await req('/api/admin/reports/'+reports[0].id,'POST',{action:'remove'},env.ADMIN_KEY)).status,200);
 assert.deepEqual((await req(root)).body.messages,[]);
 db.close();
});
