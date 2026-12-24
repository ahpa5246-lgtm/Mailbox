import {progressFor} from './constellations.mjs';

// Rewards reflect actual newly observed message IDs, not visiting an existing
// galaxy, polling it again, or deleting messages.
export function rewardFor(previous,current){
 if(!Array.isArray(previous)||!Array.isArray(current))return null;
 const seen=new Set(previous.map(m=>m.id)),added=current.filter(m=>!seen.has(m.id)).length;
 if(!added)return null;
 const prior=progressFor(previous.length),next=progressFor(current.length);
 const unlocked=next.completed.length>prior.completed.length?next.completed.at(-1):null;
 return {kind:unlocked?'constellation':current.length===1?'first':'chain',added,count:current.length,constellation:unlocked};
}
export const rewardDuration=kind=>kind==='constellation'?5.5:3.5;
export function rewardEnvelope(seconds,kind){
 const duration=rewardDuration(kind);
 if(seconds<=0||seconds>=duration)return 0;
 const ramp=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
 const rise=ramp(seconds/.65),fall=ramp((duration-seconds)/(duration-.8));
 return rise*fall*(kind==='constellation'?1.65:.85);
}
