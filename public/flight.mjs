// Camera and meteor timing are independent of rendering and frame rate.
export function zoomDistance(distance, factor) {
 return Math.max(14,Math.min(180,distance*factor));
}
export function meteorPhase(time,start,period,duration) {
 if(time<start)return null;
 const elapsed=(time-start)%period;
 return elapsed<duration?elapsed/duration:null;
}
