import {Galaxy} from './galaxy.mjs';
import {progressFor,CONSTELLATIONS} from './constellations.mjs';
import {rewardFor,rewardDuration} from './reward.mjs';
import {listFriends,saveFriend,removeFriend,friendURL} from './friends.mjs';
import {findOwnedGalaxy,rememberOwnedGalaxy,ownerLandingAction} from './ownership.mjs';
const $=id=>document.getElementById(id);
const id=new URLSearchParams(location.search).get('g');
const initialReload=performance.getEntriesByType('navigation')[0]?.type==='reload';
const storage=()=>{try{return localStorage}catch{return null}};
const getOwner=()=>{try{return storage()?.getItem('mailbox-owner-'+id)||''}catch{return ''}};
let ownerToken=getOwner(),data=null,body='gold',reportId=null,adminToken='';
const gal=new Galaxy($('galaxyCanvas'),$('orbitLabels'));
function toast(t){const el=$('toast');el.textContent=t;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),2800)}
async function api(path,method='GET',value,token=''){const r=await fetch(path,{method,headers:{...(value?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},...(value?{body:JSON.stringify(value)}:{})});const j=await r.json();if(!r.ok)throw Object.assign(Error(j.error||'تعذر إتمام العملية'),{status:r.status});return j}
function node(tag,txt,cl){const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cl)e.className=cl;return e}
function svg(tag,attrs){const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e}
function renderConst(p){$('count').textContent=p.count;$('dust').textContent=p.decorativeStars;$('levels').textContent=p.completed.length;$('completed').replaceChildren();for(const c of p.completed)$('completed').append(node('span','✦ '+c.name,'badge'));if(!p.completed.length)$('completed').append(node('span','تظهر هنا عند اكتمال أول مجموعة.','empty'));const c=p.current||{...CONSTELLATIONS.at(-1),filled:CONSTELLATIONS.at(-1).stars.length,total:CONSTELLATIONS.at(-1).stars.length,index:CONSTELLATIONS.length-1};$('constTitle').textContent=p.current?c.name:'أطلس مكتمل';$('constEn').textContent=p.current?c.en.toUpperCase():'KEEP EXPLORING';$('constIndex').textContent=String(c.index+1).padStart(2,'0');$('constCount').textContent=c.filled+' / '+c.total;$('constMeaning').textContent=p.current?c.meaning:'تستمر مجرتك بالنمو مع كل رسالة.';$('bar').max=c.total;$('bar').value=c.filled;const map=$('constMap');map.replaceChildren();const xy=c.points.map(([x,y])=>[22+x*255,14+y*112]);for(const [a,b] of c.lines){map.append(svg('line',{x1:xy[a][0],y1:xy[a][1],x2:xy[b][0],y2:xy[b][1],stroke:a<c.filled&&b<c.filled?'#ffdfaa':'#66516e','stroke-width':a<c.filled&&b<c.filled?2:1,'stroke-dasharray':a<c.filled&&b<c.filled?'':'4 5'}))}xy.forEach(([x,y],i)=>{const live=i<c.filled,mapStar=svg('g',{});mapStar.append(svg('circle',{cx:x,cy:y,r:live?5:3.2,fill:live?'#ffdfab':'#64516f',stroke:live?'#fff5e1':'#856e90','stroke-width':1}));const title=svg('title',{});title.textContent=c.stars[i];mapStar.append(title);map.append(mapStar)})}
let rewardTimer;
function showReward(reward){
 if(!reward)return;
 const fx=$('rewardFx'),major=reward.kind==='constellation';
 const title=major?reward.constellation.name:reward.kind==='first'?'أول نجمة في سمائك':'مجرّتك تزداد نورًا';
 const detail=major?'اكتملت المجموعة · '+reward.count+' رسائل':reward.added>1?('أشرقت '+reward.added*10+' نجمة جديدة'):'أشرقت عشر نجوم جديدة';
 $('rewardKicker').textContent=major?'CONSTELLATION UNLOCKED':'NEW STARLIGHT';
 $('rewardTitle').textContent=title;$('rewardDetail').textContent=detail;
 const map=$('rewardConstellation');map.replaceChildren();map.hidden=!major;
 if(major){const c=reward.constellation,xy=c.points.map(([x,y])=>[12+x*246,8+y*81]);for(const [a,b] of c.lines)map.append(svg('line',{x1:xy[a][0],y1:xy[a][1],x2:xy[b][0],y2:xy[b][1],stroke:'#ffe3ae','stroke-width':1.25}));xy.forEach(([x,y],i)=>{const star=svg('circle',{cx:x,cy:y,r:3.5,fill:'#fff1c5',stroke:'#ffffff','stroke-width':.6});star.style.setProperty('--star-delay',i*.10+'s');map.append(star)})}
 $('rewardAnnouncement').textContent=title+'، '+detail;
 clearTimeout(rewardTimer);$('experience').classList.add('rewarding');fx.hidden=true;fx.classList.remove('major','active','no-motion');fx.classList.toggle('major',major);fx.classList.toggle('no-motion',gal.paused);
 fx.style.setProperty('--reward-duration',rewardDuration(reward.kind)+'s');void fx.offsetWidth;fx.hidden=false;fx.classList.add('active');
 gal.triggerReward(reward.kind);rewardTimer=setTimeout(()=>{fx.hidden=true;fx.classList.remove('active');$('experience').classList.remove('rewarding')},rewardDuration(reward.kind)*1000);
}
function readKnown(){if(!id)return null;try{const ids=JSON.parse(localStorage.getItem('mailbox-seen-'+id)||'null');return Array.isArray(ids)&&ids.length<=2000&&ids.every(x=>typeof x==='string')?ids.map(id=>({id})):null}catch{return null}}
function rememberMessages(messages){try{if(messages.length<=2000)localStorage.setItem('mailbox-seen-'+id,JSON.stringify(messages.map(m=>m.id)));else localStorage.removeItem('mailbox-seen-'+id)}catch{}}
let knownMessages=readKnown(),refreshSerial=0;
function renderMessages(msgs,real=false){const p=progressFor(msgs.length);renderConst(p);gal.setMessages(msgs);$('messageList').replaceChildren();if(!msgs.length)$('messageList').append(node('p',id?'لم تصل رسائل بعد. شارك رابط مجرتك لتبدأ القصة.':'أنشئ مجرتك وشارك رابطها لتبدأ القصة.','empty'));for(const m of [...msgs].reverse()){const rb=node('article',null,'msg');rb.append(node('p',m.text));const meta=node('div',null,'msg-meta');meta.append(node('span',m.name||'مجهول'));const actions=node('span');if(real){const report=node('button','تبليغ','textBtn');report.onclick=()=>{reportId=m.id;$('reportError').textContent='';$('reportDialog').showModal()};actions.append(report);if(data?.isOwner){const del=node('button','حذف','textBtn danger');del.onclick=async()=>{if(!confirm('حذف هذه الرسالة من المجرة؟'))return;try{await api('/api/galaxies/'+id+'/messages/'+m.id,'DELETE',undefined,ownerToken);await refresh();toast('حُذفت الرسالة')}catch(e){toast(e.message)}};actions.append(del)}}meta.append(actions);rb.append(meta);$('messageList').append(rb)}}
async function refresh(){
 const serial=++refreshSerial,next=await api('/api/galaxies/'+id,'GET',undefined,ownerToken);
 if(serial!==refreshSerial)return;
 if(next.isOwner&&ownerToken){
  rememberOwnedGalaxy(storage(),id,ownerToken);
  const landing=ownerLandingAction(location.href,true,!data&&initialReload);
  if(landing?.navigate){location.replace(landing.url);return}
  if(landing)history.replaceState(history.state,'',landing.url);
 }
 const changed=!data||next.isOwner!==data.isOwner||next.messages.length!==data.messages.length||next.messages.some((m,i)=>m.id!==data.messages[i]?.id);
 const reward=rewardFor(knownMessages,next.messages);knownMessages=next.messages;rememberMessages(next.messages);data=next;
 updateFriendButton();
 $('galaxyTitle').textContent=data.name;$('subtitle').textContent='مجرة من الكلمات، تنمو مع كل من يترك لك أثرًا.';$('mainAction').textContent='أرسل نجمة ✦';$('mainAction').onclick=()=>{$('sendError').textContent='';$('sendDialog').showModal()};$('share').hidden=false;$('ownerLink').hidden=false;$('sceneCaption').textContent='اسحب لتدور حول المجرة. كل رسالة تضيف نجومًا.';$('liveBadge').hidden=false;$('liveBadge').textContent=data.isOwner?'OWNER':'PUBLIC';if(gal.kind!==data.body)gal.makeBody(data.body);if(changed)renderMessages(data.messages,true);if(reward)showReward(reward);
}
let polling=false;
async function pollMessages(){if(!id||document.hidden||polling)return;polling=true;try{await refresh()}catch{}finally{polling=false}}

$('createTop').onclick=()=>{$('createError').textContent='';$('createDialog').showModal()};$('mainAction').onclick=$('createTop').onclick;
for(const b of document.querySelectorAll('[data-body]'))b.onclick=()=>{body=b.dataset.body;document.querySelectorAll('[data-body]').forEach(x=>x.classList.toggle('chosen',x===b))};
for(const close of document.querySelectorAll('[data-close]'))close.onclick=()=>close.closest('dialog').close();
$('createForm').onsubmit=async e=>{e.preventDefault();try{const g=await api('/api/galaxies','POST',{name:$('galaxyName').value,body});if(!rememberOwnedGalaxy(storage(),g.id,g.ownerToken))alert('احتفظ بهذا المفتاح للإدارة: '+g.ownerToken);location.href='/?g='+encodeURIComponent(g.id)}catch(err){$('createError').textContent=err.message}};
$('anonymous').onchange=()=>{$('nameLabel').hidden=$('anonymous').checked;$('senderName').required=!$('anonymous').checked;if($('anonymous').checked)$('senderName').value=''};
$('sendForm').onsubmit=async e=>{e.preventDefault();const submit=$('sendForm').querySelector('button.primary');if(submit.disabled)return;submit.disabled=true;try{await api('/api/galaxies/'+id+'/messages','POST',{text:$('messageText').value,name:$('senderName').value,anonymous:$('anonymous').checked,publicConsent:$('publicConsent').checked});$('sendForm').reset();$('anonymous').onchange();$('sendDialog').close();await refresh();toast('وصلت نجمتك ✦')}catch(err){$('sendError').textContent=err.message}finally{submit.disabled=false}};
$('reportForm').onsubmit=async e=>{e.preventDefault();try{await api('/api/galaxies/'+id+'/messages/'+reportId+'/report','POST',{reason:$('reason').value});$('reportDialog').close();toast('وصل البلاغ إلى الإدارة.')}catch(err){$('reportError').textContent=err.message}};
async function copy(text){try{await navigator.clipboard.writeText(text);toast('تم النسخ')}catch{prompt('انسخ هذا النص',text)}}
$('share').onclick=()=>copy(location.origin+'/?g='+encodeURIComponent(id));
$('ownerLink').onclick=()=>{$('ownerKey').value=data?.isOwner?ownerToken:'';$('ownerError').textContent='';$('recoveryDialog').showModal()};
$('copyKey').onclick=()=>{if($('ownerKey').value)copy($('ownerKey').value)};
$('recoveryForm').onsubmit=async e=>{e.preventDefault();try{let t=$('ownerKey').value.trim(),g=await api('/api/galaxies/'+id,'GET',undefined,t);if(!g.isOwner)throw Error('هذا المفتاح غير صالح لهذه المجرة.');ownerToken=t;rememberOwnedGalaxy(storage(),id,t);$('recoveryDialog').close();await refresh();toast('تم استرداد الإدارة.')}catch(err){$('ownerError').textContent=err.message}};
$('adminLink').onclick=()=>{$('adminKey').value='';$('reports').replaceChildren();$('adminDialog').showModal()};
async function loadReports(){const res=await api('/api/admin/reports','GET',undefined,adminToken);$('reports').replaceChildren();if(!res.reports.length)$('reports').append(node('p','لا توجد بلاغات.','empty'));for(const r of res.reports){const card=node('article',null,'report-row');card.append(node('b',r.reason+' · '+r.status),node('p',r.snapshot.text),node('p',r.snapshot.name||'مجهول'));if(r.status==='open'){for(const [action,label] of [['dismiss','رفض البلاغ'],['remove','إزالة الرسالة']]){const b=node('button',label,action==='remove'?'ghost danger':'ghost');b.onclick=async()=>{try{await api('/api/admin/reports/'+r.id,'POST',{action},adminToken);await loadReports();if(id)await refresh()}catch(e){toast(e.message)}};card.append(b)}}$('reports').append(card)}}
$('adminForm').onsubmit=async e=>{e.preventDefault();adminToken=$('adminKey').value;$('adminError').textContent='';try{await loadReports();$('adminKey').value=''}catch(err){$('adminError').textContent=err.message;adminToken=''}};
$('zoomIn').onclick=()=>gal.zoom(.89);$('zoomOut').onclick=()=>gal.zoom(1.12);$('resetView').onclick=()=>gal.reset();

const atlas=$('starAtlas'),atlasContent=$('atlasContent'),experience=$('experience'),atlasToggle=$('atlasToggle');
function setAtlas(open){
 atlasContent.hidden=!open;atlas.classList.toggle('collapsed',!open);experience.classList.toggle('atlas-hidden',!open);
 atlasToggle.setAttribute('aria-expanded',String(open));atlasToggle.setAttribute('aria-label',open?'إخفاء الأطلس':'إظهار الأطلس');
 atlasToggle.querySelector('.atlas-chevron').textContent=open?'»':'«';$('atlasToggleText').textContent=open?'إخفاء الأطلس':'الأطلس';
}
atlasToggle.onclick=()=>setAtlas(atlasContent.hidden);
function updateFriendButton(){
 const button=$('saveFriend'),available=!!id&&!!data&&!data.isOwner;
 button.hidden=!available;
 const saved=available&&listFriends(storage()).some(g=>g.id===id);
 button.setAttribute('aria-pressed',String(saved));
 button.textContent=saved?'✦ مجرة محفوظة':'✧ حفظ المجرة';
}
function renderFriends(){
 const wrap=$('friendsList'),friends=listFriends(storage());
 wrap.replaceChildren();
 if(!friends.length){wrap.append(node('p','افتحي مجرة صديقة واضغطي «حفظ المجرة» لتظهر هنا.','empty friends-empty'));return}
 for(const f of friends){
  const row=node('div',null,'friend-row'),link=node('a',null,'friend-link');
  link.href=friendURL(f.id);
  const planet=node('span',null,'orb '+f.body);planet.setAttribute('aria-hidden','true');
  link.append(planet,node('span',f.name,'friend-name'),node('span','←','friend-arrow'));
  const del=node('button','×','friend-remove');del.setAttribute('aria-label','إزالة '+f.name+' من المحفوظات');
  del.onclick=()=>{if(removeFriend(storage(),f.id)){renderFriends();updateFriendButton();toast('أزيلت المجرة من المحفوظات')}else toast('تعذّر تعديل المحفوظات')};
  row.append(link,del);wrap.append(row);
 }
}
$('friendsOpen').onclick=()=>{renderFriends();$('friendsDialog').showModal()};
$('saveFriend').onclick=()=>{
 if(!id||!data||data.isOwner)return;
 if(listFriends(storage()).some(g=>g.id===id)){$('friendsOpen').click();return}
 if(saveFriend(storage(),{id,name:data.name,body:data.body})){updateFriendButton();toast('حُفظت المجرة في الأصدقاء ✦')}
 else toast('تعذّر حفظ المجرة. تحققي من مساحة المتصفح.');
};
window.addEventListener('storage',()=>{updateFriendButton();if($('friendsDialog').open)renderFriends()});
$('myGalaxy').onclick=async()=>{
 const button=$('myGalaxy');button.disabled=true;
 try{
  if(id&&data?.isOwner){rememberOwnedGalaxy(storage(),id,ownerToken);return}
  const own=await findOwnedGalaxy(storage(),async(g,key)=>{try{return (await api('/api/galaxies/'+g,'GET',undefined,key)).isOwner===true}catch(e){if(e.status===404)return false;throw e}});
  if(own){location.href='/?g='+encodeURIComponent(own);return}
  $('createTop').click();
 }catch(e){toast('تعذّر فتح مجرتك، حاولي مجددًا.')}finally{button.disabled=false}
};
if(id){refresh().catch(err=>{$('galaxyTitle').textContent='لم نجد هذه المجرة';$('subtitle').textContent=err.message;renderMessages([])});setInterval(pollMessages,10000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)pollMessages()})}else{renderMessages([],false);gal.makeBody('saturn')}
