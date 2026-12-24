// Same public contract as the Node/SQLite server, using durable D1.
const bodies=new Set(['gold','blue','saturn','moon','blackhole','ocean']),reasons=new Set(['abuse','spam','privacy','other']);
const clean=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
const fail=(status,message)=>Object.assign(new Error(message),{status});
const makeToken=(n=32)=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
const safeEqual=(a,b)=>{if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let result=0;for(let i=0;i<a.length;i++)result|=a.charCodeAt(i)^b.charCodeAt(i);return result===0};
const headers={'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"};
const send=(status,data)=>new Response(JSON.stringify(data),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
async function jsonBody(req){
 if(!String(req.headers.get('content-type')||'').startsWith('application/json'))throw fail(415,'JSON is required.');
 const reader=req.body?.getReader();if(!reader)throw fail(400,'Invalid JSON.');
 let length=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>8192){await reader.cancel();throw fail(413,'Request is too large.')}chunks.push(value)}
 const bytes=new Uint8Array(length);let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.length}
 try{const value=JSON.parse(new TextDecoder().decode(bytes));if(!value||Array.isArray(value)||typeof value!=='object')throw Error();return value}catch{throw fail(400,'Invalid JSON.')}
}
export async function handleRequest(req,env,assets){
 try{
  const p=new URL(req.url).pathname,method=req.method;
  if(!p.startsWith('/api/')){
   if(method!=='GET'&&method!=='HEAD')throw fail(405,'Method not allowed.');
   const path=p==='/'?'/index.html':p,asset=Object.hasOwn(assets,path)?assets[path]:null;if(!asset)throw fail(404,'Not found.');
   return new Response(method==='HEAD'?null:asset.content,{headers:{...headers,'Content-Type':asset.type,'Cache-Control':path.startsWith('/vendor/')?'public,max-age=86400':'no-cache'}});
  }
  const db=env.DB;if(!db)throw fail(503,'Storage is unavailable.');
  const q=(sql,...args)=>db.prepare(sql).bind(...args),token=(req.headers.get('authorization')||'').match(/^Bearer (.+)$/)?.[1]||'';
  const rate=async(action,limit)=>{
   const window=Math.floor(Date.now()/60000),bucket=await hash((env.ADMIN_KEY||'mailbox')+':'+(req.headers.get('cf-connecting-ip')||'unknown')+':'+action);
   const row=await q('INSERT INTO rate_limits(bucket,window,count) VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET count=CASE WHEN window=excluded.window THEN count+1 ELSE 1 END,window=excluded.window RETURNING count',bucket,window).first();
   if(row.count>limit)throw fail(429,'Try again in a minute.');
   if(Math.random()<.02)await q('DELETE FROM rate_limits WHERE window<?',window-60).run();
  };
  const admin=()=>{if(!env.ADMIN_KEY||env.ADMIN_KEY.length<16||!safeEqual(token,env.ADMIN_KEY))throw fail(401,'Administrator key required.')};
  if(p==='/api/galaxies'&&method==='POST'){
   await rate('create',10);const v=await jsonBody(req),name=clean(v.name,40),body=v.body;
   if(!name||!bodies.has(body))throw fail(400,'Choose a name and celestial body.');
   const id=makeToken(9),ownerToken=makeToken(),created=new Date().toISOString();await q('INSERT INTO galaxies VALUES(?,?,?,?,?)',id,name,body,await hash(ownerToken),created).run();
   return send(201,{id,name,body,ownerToken});
  }
  const match=p.match(/^\/api\/galaxies\/([\w-]+)(?:\/messages(?:\/([\w-]+)(?:\/(report))?)?)?$/);
  if(match){
   const [,id,m,report]=match,g=await q('SELECT * FROM galaxies WHERE id=?',id).first();if(!g)throw fail(404,'Galaxy not found.');
   if(p.endsWith('/messages')&&method==='POST'){
    await rate('send',30);const v=await jsonBody(req),text=clean(v.text,500),name=v.anonymous===true?null:clean(v.name,40);
    if(!text||v.publicConsent!==true||(v.anonymous!==true&&!name))throw fail(400,'Write your message, choose a name or anonymous, and consent to public display.');
    const msg={id:makeToken(9),text,name,created:new Date().toISOString()};await q('INSERT INTO messages VALUES(?,?,?,?,?)',msg.id,id,text,name,msg.created).run();return send(201,msg);
   }
   if(m&&report&&method==='POST'){
    await rate('report',20);const msg=await q('SELECT * FROM messages WHERE galaxy_id=? AND id=?',id,m).first();if(!msg)throw fail(404,'Message not found.');
    const v=await jsonBody(req);if(!reasons.has(v.reason))throw fail(400,'Choose a valid reason.');
    await q('INSERT OR IGNORE INTO reports(id,galaxy_id,message_id,reason,snapshot,created) VALUES(?,?,?,?,?,?)',makeToken(9),id,m,v.reason,JSON.stringify({text:msg.text,name:msg.name}),new Date().toISOString()).run();return send(201,{received:true});
   }
   if(m&&!report&&method==='DELETE'){
    if(!token)throw fail(401,'Owner key required.');if(!safeEqual(await hash(token),g.owner_hash))throw fail(403,'This is not your galaxy.');
    const result=await q('DELETE FROM messages WHERE galaxy_id=? AND id=?',id,m).run();if(!result.meta.changes)throw fail(404,'Message not found.');return send(200,{deleted:true});
   }
   if(!m&&!p.endsWith('/messages')&&method==='GET'){
    const {results:messages}=await q('SELECT id,text,name,created FROM messages WHERE galaxy_id=? ORDER BY created,id',id).all();return send(200,{id:g.id,name:g.name,body:g.body,created:g.created,messages,isOwner:!!token&&safeEqual(await hash(token),g.owner_hash)});
   }
   throw fail(405,'Method not allowed.');
  }
  if(p==='/api/admin/reports'&&method==='GET'){admin();const {results}=await q('SELECT id,galaxy_id AS galaxyId,message_id AS messageId,reason,snapshot,created,status FROM reports ORDER BY created DESC LIMIT 200').all();return send(200,{reports:results.map(x=>({...x,snapshot:JSON.parse(x.snapshot)}))})}
  const am=p.match(/^\/api\/admin\/reports\/([\w-]+)$/);
  if(am&&method==='POST'){
   admin();const v=await jsonBody(req),r=await q('SELECT * FROM reports WHERE id=?',am[1]).first();if(!r)throw fail(404,'Report not found.');if(!['dismiss','remove'].includes(v.action))throw fail(400,'Unknown action.');
   const statements=[];if(v.action==='remove')statements.push(q('DELETE FROM messages WHERE galaxy_id=? AND id=?',r.galaxy_id,r.message_id));
   statements.push(q('UPDATE reports SET status=? WHERE id=?',v.action==='remove'?'removed':'dismissed',r.id));await db.batch(statements);return send(200,{updated:true});
  }
  throw fail(404,'Not found.');
 }catch(e){return send(e.status||500,{error:e.status?e.message:'Server error.'})}
}
