import {createServer as httpServer} from 'node:http';
import {randomBytes,createHash,timingSafeEqual} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdirSync,statSync} from 'node:fs';
import {dirname,join,resolve,extname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const BODIES=new Set(['gold','blue','saturn','moon','blackhole','ocean']);
const reasons=new Set(['abuse','spam','privacy','other']);
const makeToken=(n=32)=>randomBytes(n).toString('base64url');
const hash=s=>createHash('sha256').update(s).digest('hex');
const safeEqual=(a,b)=>{if(typeof a!=='string'||typeof b!=='string')return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)};
const fail=(status,message)=>Object.assign(new Error(message),{status});
const clean=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.svg':'image/svg+xml'};
async function jsonBody(req){if(!String(req.headers['content-type']||'').startsWith('application/json'))throw fail(415,'JSON is required.');let size=0;const chunks=[];for await(const c of req){size+=c.length;if(size>8192)throw fail(413,'Request is too large.');chunks.push(c)}try{const v=JSON.parse(Buffer.concat(chunks).toString());if(!v||Array.isArray(v)||typeof v!=='object')throw Error();return v}catch{throw fail(400,'Invalid JSON.');}}
export function createServer({dbPath=process.env.DB_PATH||join(root,'data','mailbox.sqlite'),adminKey=process.env.ADMIN_KEY||''}={}){
 if(dbPath!==':memory:')mkdirSync(dirname(resolve(dbPath)),{recursive:true});
 const db=new DatabaseSync(dbPath);db.exec("PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;");
 db.exec(`CREATE TABLE IF NOT EXISTS galaxies(id TEXT PRIMARY KEY,name TEXT NOT NULL,body TEXT NOT NULL,owner_hash TEXT NOT NULL,created TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS messages(id TEXT PRIMARY KEY,galaxy_id TEXT NOT NULL REFERENCES galaxies(id),text TEXT NOT NULL,name TEXT,created TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS reports(id TEXT PRIMARY KEY,galaxy_id TEXT NOT NULL,message_id TEXT NOT NULL,reason TEXT NOT NULL,snapshot TEXT NOT NULL,created TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'open', UNIQUE(message_id,reason));
 CREATE INDEX IF NOT EXISTS msg_galaxy ON messages(galaxy_id,created); `);
 const getGalaxy=id=>db.prepare('SELECT * FROM galaxies WHERE id=?').get(id);
 const getMsg=(g,m)=>db.prepare('SELECT * FROM messages WHERE galaxy_id=? AND id=?').get(g,m);
 const rates=new Map();const rate=(req,key,limit)=>{const t=Date.now();for(const [k,v] of rates)if(v.until<t)rates.delete(k);const k=key+':'+(req.socket.remoteAddress||'unknown');let v=rates.get(k);if(!v){v={until:t+60000,count:0};rates.set(k,v)}if(++v.count>limit)throw fail(429,'Try again in a minute.');};
 const token=req=>(String(req.headers.authorization||'').match(/^Bearer (.+)$/)||[])[1]||'';
 const owner=(req,g)=>{const t=token(req);if(!t)throw fail(401,'Owner key required.');if(!safeEqual(hash(t),g.owner_hash))throw fail(403,'This is not your galaxy.');};
 const admin=req=>{if(!adminKey||adminKey.length<16||!safeEqual(token(req),adminKey))throw fail(401,'Administrator key required.');};
 const send=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data))};
 const server=httpServer(async(req,res)=>{try{
  res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
  const p=new URL(req.url,'http://localhost').pathname;const method=req.method;
  if(p==='/api/galaxies'&&method==='POST'){
   rate(req,'create',10);const v=await jsonBody(req),name=clean(v.name,40),body=v.body;
   if(!name||!BODIES.has(body))throw fail(400,'Choose a name and celestial body.');
   const id=makeToken(9),ownerToken=makeToken(),created=new Date().toISOString();db.prepare('INSERT INTO galaxies VALUES(?,?,?,?,?)').run(id,name,body,hash(ownerToken),created);
   return send(res,201,{id,name,body,ownerToken});
  }
  const gmatch=p.match(/^\/api\/galaxies\/([\w-]+)(?:\/messages(?:\/([\w-]+)(?:\/(report))?)?)?$/);
  if(gmatch){
    const [,id,m,report]=gmatch,g=getGalaxy(id);if(!g)throw fail(404,'Galaxy not found.');
    if(p.endsWith('/messages')&&method==='POST'){
      rate(req,'send',30);const v=await jsonBody(req),text=clean(v.text,500),name=v.anonymous===true?null:clean(v.name,40);
      if(!text||v.publicConsent!==true||(!v.anonymous&&!name))throw fail(400,'Write your message, choose a name or anonymous, and consent to public display.');
      const msg={id:makeToken(9),text,name,created:new Date().toISOString()};
      db.prepare('INSERT INTO messages VALUES(?,?,?,?,?)').run(msg.id,id,msg.text,msg.name,msg.created);return send(res,201,msg);
    }
    if(m&&report&&method==='POST'){
      rate(req,'report',20);const msg=getMsg(id,m);if(!msg)throw fail(404,'Message not found.');const v=await jsonBody(req);if(!reasons.has(v.reason))throw fail(400,'Choose a valid reason.');
      const ticket=makeToken(9);db.prepare('INSERT OR IGNORE INTO reports(id,galaxy_id,message_id,reason,snapshot,created) VALUES(?,?,?,?,?,?)').run(ticket,id,m,v.reason,JSON.stringify({text:msg.text,name:msg.name}),new Date().toISOString());return send(res,201,{received:true});
    }
    if(m&&!report&&method==='DELETE'){owner(req,g);const r=db.prepare('DELETE FROM messages WHERE galaxy_id=? AND id=?').run(id,m);if(!r.changes)throw fail(404,'Message not found.');return send(res,200,{deleted:true})}
    if(!m&&!p.endsWith('/messages')&&method==='GET'){const messages=db.prepare('SELECT id,text,name,created FROM messages WHERE galaxy_id=? ORDER BY created,id').all(id);return send(res,200,{id:g.id,name:g.name,body:g.body,created:g.created,messages,isOwner:!!token(req)&&safeEqual(hash(token(req)),g.owner_hash)})}
    throw fail(405,'Method not allowed.');
  }
  if(p==='/api/admin/reports'&&method==='GET'){admin(req);return send(res,200,{reports:db.prepare("SELECT id,galaxy_id AS galaxyId,message_id AS messageId,reason,snapshot,created,status FROM reports ORDER BY created DESC LIMIT 200").all().map(x=>({...x,snapshot:JSON.parse(x.snapshot)}))})}
  const am=p.match(/^\/api\/admin\/reports\/([\w-]+)$/);
  if(am&&method==='POST'){admin(req);const v=await jsonBody(req),r=db.prepare('SELECT * FROM reports WHERE id=?').get(am[1]);if(!r)throw fail(404,'Report not found.');if(!['dismiss','remove'].includes(v.action))throw fail(400,'Unknown action.');db.exec('BEGIN');try{if(v.action==='remove')db.prepare('DELETE FROM messages WHERE galaxy_id=? AND id=?').run(r.galaxy_id,r.message_id);db.prepare('UPDATE reports SET status=? WHERE id=?').run(v.action==='remove'?'removed':'dismissed',r.id);db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}return send(res,200,{updated:true})}
  if(p.startsWith('/api/'))throw fail(404,'Not found.');
  if(method!=='GET'&&method!=='HEAD')throw fail(405,'Method not allowed.');
  const filename=p==='/'?'index.html':p.slice(1),vendor=filename.match(/^vendor\/(three(?:\.core|\.module)?\.js)$/),allowed=/^[a-zA-Z0-9_.-]+$/.test(filename);
  const path=vendor?join(root,'node_modules','three','build',vendor[1]):allowed?join(root,'public',filename):null;
  if(!path||!types[extname(path)])throw fail(404,'Not found.');
  let file;try{if(!statSync(path).isFile())throw Error();file=readFileSync(path)}catch{throw fail(404,'Not found.')};
  res.writeHead(200,{'Content-Type':types[extname(path)],'Cache-Control':vendor?'public, max-age=86400':'no-cache','X-Content-Type-Options':'nosniff'});res.end(method==='HEAD'?undefined:file);
 }catch(e){send(res,e.status||500,{error:e.status?e.message:'Server error.'});if(!e.status)console.error(e.message)}});
 return {server,close:async()=>{if(server.listening)await new Promise(r=>server.close(r));db.close()}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){const app=createServer();app.server.listen(Number(process.env.PORT||3000),'0.0.0.0',()=>console.log('Mailbox listening on '+app.server.address().port));}
