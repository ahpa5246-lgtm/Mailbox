// Illustrative planar patterns of prominent stars, not sky coordinates.
export const CONSTELLATIONS=[
 {name:'بنات نعش الكبرى',en:'Big Dipper',meaning:'النجوم السبع البارزة من الدب الأكبر',stars:['الدبّة · Dubhe','المراق · Merak','الفخذ · Phecda','المغرز · Megrez','Alioth','Mizar','القائد · Alkaid'],points:[[.15,.25],[.18,.72],[.43,.72],[.47,.33],[.61,.21],[.79,.18],[.95,.38]],lines:[[0,1],[1,2],[2,3],[3,0],[3,4],[4,5],[5,6]]},
 {name:'ذات الكرسي',en:'Cassiopeia',meaning:'خمس نجوم بارزة على هيئة W',stars:['Caph','Schedar','Gamma Cassiopeiae','Ruchbah','Segin'],points:[[.05,.2],[.26,.73],[.5,.35],[.72,.8],[.95,.25]],lines:[[0,1],[1,2],[2,3],[3,4]]},
 {name:'حزام الجبّار',en:'Orion’s Belt',meaning:'ثلاث نجوم بارزة في كوكبة الجبّار',stars:['النطاق · Alnitak','النيلم · Alnilam','المنطقة · Mintaka'],points:[[.15,.75],[.5,.5],[.85,.24]],lines:[[0,1],[1,2]]},
 {name:'مثلث الصيف',en:'Summer Triangle',meaning:'نمط نجمي معروف من ثلاث كوكبات',stars:['النسر الواقع · Vega','ذنب الدجاجة · Deneb','النسر الطائر · Altair'],points:[[.2,.17],[.82,.32],[.54,.82]],lines:[[0,1],[1,2],[2,0]]},
 {name:'الصليب الجنوبي',en:'Southern Cross',meaning:'أربع نجوم بارزة في كوكبة الصليب',stars:['Acrux','Mimosa','Gacrux','Imai'],points:[[.5,.9],[.86,.48],[.5,.1],[.15,.48]],lines:[[0,2],[1,3]]}
];
export function progressFor(count){const n=Math.max(0,Math.floor(Number(count)||0));let left=n;const completed=[];for(let i=0;i<CONSTELLATIONS.length;i++){const c=CONSTELLATIONS[i];if(left<c.stars.length)return {count:n,decorativeStars:n*10,completed,current:{...c,filled:left,total:c.stars.length,index:i},extra:0};left-=c.stars.length;completed.push(c)}return {count:n,decorativeStars:n*10,completed,current:null,extra:left}}
