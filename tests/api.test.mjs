import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from '../src/server.mjs';
import {progressFor} from '../public/constellations.mjs';

test('real public galaxy lifecycle, authorization, report privacy and persistence', async ()=>{
  const dir=mkdtempSync(join(tmpdir(),'mailbox-')); const file=join(dir,'db.sqlite'); const key='admin-test-secret-very-long';
  let app=createServer({dbPath:file,adminKey:key}); 
  async function listen(){await new Promise(r=>app.server.listen(0,'127.0.0.1',r));return 'http://127.0.0.1:'+app.server.address().port}
  let base=await listen();
  async function req(path,method='GET',body,token){const r=await fetch(base+path,{method,headers:{...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});return [r.status,await r.json()]}
  try{
    const [s,g]=await req('/api/galaxies','POST',{name:'Mina',body:'saturn'});assert.equal(s,201);assert.ok(g.ownerToken);const route='/api/galaxies/'+g.id;
    const [,pub]=await req(route);assert.ok(!JSON.stringify(pub).includes(g.ownerToken));assert.equal(pub.messages.length,0);
    assert.equal((await req(route+'/messages','POST',{text:'no consent',anonymous:true}))[0],400);
    const [ms,m]=await req(route+'/messages','POST',{text:'Hello from the stars',anonymous:true,name:'secret',publicConsent:true});assert.equal(ms,201);assert.equal(m.name,null);
    assert.equal((await req(route+'/messages/'+m.id,'DELETE'))[0],401);
    const [,other]=await req('/api/galaxies','POST',{name:'other',body:'blue'});assert.equal((await req(route+'/messages/'+m.id,'DELETE',undefined,other.ownerToken))[0],403);
    assert.equal((await req(route+'/messages/'+m.id+'/report','POST',{reason:'abuse'}))[0],201);
    assert.equal((await req('/api/admin/reports'))[0],401);
    const [,reports]=await req('/api/admin/reports','GET',undefined,key);assert.equal(reports.reports.length,1);assert.equal(reports.reports[0].messageId,m.id);
    assert.ok(!JSON.stringify((await req(route))[1]).includes('abuse'));
    await app.close(); app=createServer({dbPath:file,adminKey:key});base=await listen();
    assert.equal((await req(route))[1].messages.length,1);assert.equal((await req(route+'/messages/'+m.id,'DELETE',undefined,g.ownerToken))[0],200);
    assert.equal((await req(route))[1].messages.length,0);
  }finally{await app.close();rmSync(dir,{recursive:true,force:true})}
});
test('seven-message Big Dipper and next constellation boundaries',()=>{
  assert.equal(progressFor(0).current.filled,0);assert.equal(progressFor(6).current.filled,6);assert.equal(progressFor(7).completed.length,1);assert.equal(progressFor(7).current.filled,0);assert.equal(progressFor(8).current.filled,1);assert.equal(progressFor(7).decorativeStars,70);
});
