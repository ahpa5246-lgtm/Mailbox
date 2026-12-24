// The browser remembers only owner credentials already issued by Mailbox.
// A saved key is not authority: ownership is checked on the server.
const prefix='mailbox-owner-',pointer='mailbox-my-galaxy',validId=id=>typeof id==='string'&&/^[\w-]{12}$/.test(id);
export function rememberOwnedGalaxy(storage,id,token){
 if(!storage||!validId(id)||typeof token!=='string'||!token)return false;
 try{storage.setItem(prefix+id,token);storage.setItem(pointer,id);return true}catch{return false}
}
export function ownedCandidates(storage){
 if(!storage)return [];
 try{
  const ids=[],preferred=storage.getItem(pointer);
  if(validId(preferred))ids.push(preferred);
  // Older versions saved a token per galaxy without a preferred pointer.
  for(let i=storage.length-1;i>=0;i--){const key=storage.key(i);if(key?.startsWith(prefix)){const id=key.slice(prefix.length);if(validId(id)&&!ids.includes(id))ids.push(id)}}
  return ids.map(id=>({id,token:storage.getItem(prefix+id)})).filter(x=>typeof x.token==='string'&&x.token.length>0);
 }catch{return []}
}
export async function findOwnedGalaxy(storage,verify){
 for(const {id,token} of ownedCandidates(storage)){if(await verify(id,token))return id}
 return null;
}

// Open owned galaxies deliberately, but keep their public share URLs intact for visitors.
// Canonicalize only after the server has authenticated the current owner.
export function ownerLandingAction(href,isOwner,isInitialReload){
 if(!isOwner)return null;
 const url=new URL(href);
 if(!url.searchParams.has('g'))return null;
 url.searchParams.delete('g');
 return {url:url.href,navigate:!!isInitialReload};
}
