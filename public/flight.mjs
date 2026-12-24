// Camera and meteor timing are independent of rendering and frame rate.
export function zoomDistance(distance, factor) {
 return Math.max(14,Math.min(180,distance*factor));
}
export function meteorPhase(time,start,period,duration) {
 if(time<start)return null;
 const elapsed=(time-start)%period;
 return elapsed<duration?elapsed/duration:null;
}

// All spatial values are in viewport-height units. A new event is sampled
// only when its independently chosen delay expires, not on every frame.
export function nextMeteorDelay(random=Math.random) {
 return random()<.22?.2+random()*.45:.75+Math.pow(random(),1.3)*3.75;
}
export function createMeteor(random=Math.random, aspect=1) {
 const side=Math.floor(random()*4),edge=.62+random()*.32,cross=(random()*2-1)*.78;
 const x=side<2?(side===0?-1:1)*edge*aspect:cross*aspect;
 const y=side<2?cross:(side===2?1:-1)*edge;
 const angle=Math.atan2(-y,-x)+(random()-.5)*1.45;
 const length=(.48+random()*1.12)*Math.min(1,aspect);
 const duration=.45+random()*1.35,brightness=.35+.65*Math.pow(random(),1.7);
 return {x,y,dx:Math.cos(angle)*length,dy:Math.sin(angle)*length,duration,brightness,
  trailFraction:.15+random()*.42,width:.0022+random()*.0045,
  depth:150+random()*110,tint:random()<.18?0xffd7ae:random()<.32?0xd1e4ff:0xf5f3ff};
}
export function meteorSample(event,age) {
 if(age<0||age>event.duration)return null;
 const t=age/event.duration;
 const fadeIn=Math.min(1,t/.09),fadeOut=Math.min(1,Math.max(0,(1-t)/.42));
 return {head:t,tail:Math.max(0,t-event.trailFraction),opacity:fadeIn*fadeOut*fadeOut*event.brightness};
}
export function skyPixel(p,width,height) {
 if(![p.x,p.y,p.z].every(Number.isFinite)||Math.abs(p.x)>1||Math.abs(p.y)>1||Math.abs(p.z)>1)return null;
 return {x:(p.x+1)*width/2,y:(1-p.y)*height/2};
}
