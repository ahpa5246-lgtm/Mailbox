// Private bookmarks, separate from public messages and ownership credentials.
const KEY='mailbox-friends-v1', MAX=200;
const validId=id=>typeof id==='string'&&/^[\w-]{12}$/.test(id);
const bodies=new Set(['gold','blue','saturn','moon','blackhole','ocean']);
function entry(g){
 if(!g||!validId(g.id)||typeof g.name!=='string'||!g.name.trim())return null;
 return {id:g.id,name:g.name.trim().slice(0,40),body:bodies.has(g.body)?g.body:'gold'};
}
export function listFriends(storage){
 try{const raw=JSON.parse(storage?.getItem(KEY)||'[]');if(!Array.isArray(raw))return [];
 const seen=new Set(),out=[];for(const val of raw){const g=entry(val);if(g&&!seen.has(g.id)){seen.add(g.id);out.push(g)}if(out.length>=MAX)break}return out;
 }catch{return []}
}
export function saveFriend(storage,galaxy){
 const g=entry(galaxy);if(!storage||!g)return false;
 try{const others=listFriends(storage).filter(x=>x.id!==g.id);if(others.length>=MAX)return false;
 storage.setItem(KEY,JSON.stringify([g,...others]));return true}catch{return false}
}
export function removeFriend(storage,id){
 if(!storage||!validId(id))return false;
 try{storage.setItem(KEY,JSON.stringify(listFriends(storage).filter(g=>g.id!==id)));return true}catch{return false}
}
export function friendURL(id){return validId(id)?'/?g='+encodeURIComponent(id):null}
