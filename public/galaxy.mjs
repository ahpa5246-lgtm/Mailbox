import * as THREE from '/vendor/three.module.js';
import {zoomDistance,createMeteor,nextMeteorDelay,meteorSample,skyPixel} from './flight.mjs';
import {rewardEnvelope,rewardDuration} from './reward.mjs';
const colors={gold:[0xffc873,0xff8a4a],blue:[0xc7e2ff,0x5278ef],saturn:[0xe7a4b6,0xf4d2ad],moon:[0xb5a0e5,0x625a9e],blackhole:[0xffac70,0xfd9de4],ocean:[0x72d7c6,0x3f6e88]};
const rand=(seed)=>{let s=seed>>>0;return()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296}};
function glowTexture(){const c=document.createElement('canvas');c.width=c.height=64;const a=c.getContext('2d'),g=a.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.09,'rgba(255,255,255,1)');g.addColorStop(.24,'rgba(255,255,255,.37)');g.addColorStop(.62,'rgba(255,255,255,.07)');g.addColorStop(1,'rgba(255,255,255,0)');a.fillStyle=g;a.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)}
const pointVert=`uniform float time; uniform float reward; attribute float scale; attribute vec3 tint; varying vec3 vColor; varying float pulse; void main(){vColor=tint; float seed=fract(sin(dot(position,vec3(12.9898,78.233,37.719)))*43758.5453);pulse=(.88+.12*sin(time*(.5+seed*1.2)+seed*40.))*(1.+reward*.85); vec4 p=modelViewMatrix*vec4(position,1.); gl_PointSize=clamp(scale*(285./max(1.,-p.z))*(1.+reward*.45),.85,13.);gl_Position=projectionMatrix*p;}`;
const pointFrag=`varying vec3 vColor; varying float pulse; void main(){float r=length(gl_PointCoord-.5);float glow=exp(-r*r*24.0)*.8+exp(-r*r*115.0);gl_FragColor=vec4(vColor,glow*(1.-smoothstep(.36,.5,r))*pulse);}`;
export class Galaxy {
 constructor(host,labels){this.host=host;this.labels=labels;this.scene=new THREE.Scene();this.camera=new THREE.PerspectiveCamera(53,1,.1,1400);this.camera.position.set(0,34,64);this.camera.lookAt(0,0,0);this.paused=matchMedia('(prefers-reduced-motion: reduce)').matches;this.angle=.0;this.yaw=.2;this.pitch=.53;this.distance=69;this.targetDistance=69;this.focus=new THREE.Vector3();this.time=0;this.starTime={value:0};this.rewardGain={value:0};this.activeReward=null;this.msgs=[];this.drawing=true;this.glow=glowTexture();this.group=new THREE.Group;this.scene.add(this.group);this.bodyGroup=new THREE.Group;this.group.add(this.bodyGroup);this.dustGroup=new THREE.Group;this.group.add(this.dustGroup);
 try{this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));this.renderer.setClearColor(0x080713,0);host.append(this.renderer.domElement)}catch(e){this.drawing=false;host.classList.add('fallback');this.fallbackCanvas=document.createElement('canvas');this.fallbackCanvas.className='fallback-sky';this.fallbackCtx=this.fallbackCanvas.getContext('2d');host.append(this.fallbackCanvas);let p=document.createElement('div');p.className='fallback-planet';host.append(p);this.fallback=p}
 this.makeBackground();this.makeMeteors();this.makeBody('gold');this.makeRings();this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(host);this.resize();const pointers=new Map();let pinch=0;
 host.addEventListener('contextmenu',e=>e.preventDefault());
 host.addEventListener('pointerdown',e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});host.setPointerCapture(e.pointerId);if(pointers.size===2){const [a,b]=pointers.values();pinch=Math.hypot(a.x-b.x,a.y-b.y)}});
 host.addEventListener('pointermove',e=>{const old=pointers.get(e.pointerId);if(!old)return;const dx=e.clientX-old.x,dy=e.clientY-old.y;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===2){const [a,b]=pointers.values(),d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch>0&&d>0)this.zoom(pinch/d);pinch=d}else if(e.shiftKey||e.buttons===2)this.pan(-dx,dy);else{this.yaw-=dx*.006;this.pitch=Math.max(-1.2,Math.min(1.25,this.pitch+dy*.006));this.render()}});
 const release=e=>{pointers.delete(e.pointerId);pinch=0};host.addEventListener('pointerup',release);host.addEventListener('pointercancel',release);host.addEventListener('lostpointercapture',release);
 host.addEventListener('wheel',e=>{e.preventDefault();this.zoom(Math.exp(Math.max(-150,Math.min(150,e.deltaY))*.002))},{passive:false});
 host.addEventListener('keydown',e=>{const moves={ArrowLeft:[-30,0],ArrowRight:[30,0],ArrowUp:[0,30],ArrowDown:[0,-30]};if(moves[e.key]){e.preventDefault();this.pan(...moves[e.key])}else if(e.key==='+'||e.key==='='){e.preventDefault();this.zoom(.85)}else if(e.key==='-'){e.preventDefault();this.zoom(1.15)}});
 this.last=performance.now();this.tick=t=>{const dt=Math.max(0,Math.min(.1,(t-this.last)/1000));this.last=t;if(!this.paused){this.angle+=dt*.045;this.time+=dt;this.starTime.value=this.time;}this.distance=this.paused?this.targetDistance:this.distance+(this.targetDistance-this.distance)*(1-Math.exp(-dt*12));this.render();requestAnimationFrame(this.tick)};requestAnimationFrame(this.tick)
 }
 points(data){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(data.pos,3));g.setAttribute('scale',new THREE.Float32BufferAttribute(data.scale,1));g.setAttribute('tint',new THREE.Float32BufferAttribute(data.tint,3));const mat=new THREE.ShaderMaterial({vertexShader:pointVert,fragmentShader:pointFrag,uniforms:{time:this.starTime,reward:this.rewardGain},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});return new THREE.Points(g,mat)}
 makeBackground(){const d={pos:[],scale:[],tint:[]},r=rand(22);const palette=[new THREE.Color('#c9c7ed'),new THREE.Color('#eabfc6'),new THREE.Color('#b0c8ea'),new THREE.Color('#f7d7a2')];for(let i=0;i<10500;i++){let a=r()*Math.PI*2,y=r()*2-1,rad=95+r()*220,k=Math.sqrt(1-y*y);d.pos.push(Math.cos(a)*rad*k,y*rad,Math.sin(a)*rad*k);const bright=i%19===0;d.scale.push(bright?1.5+r()*1.2:.65+r()*.8);const c=palette[Math.floor(r()*4)],dim=bright?.8:.28+r()*.36;d.tint.push(c.r*dim,c.g*dim,c.b*dim)}this.background=this.points(d);this.scene.add(this.background)}
 makeMeteors(){
  this.meteors=[];this.nextMeteor=.5+Math.random()*1.1;
  // A small fixed pool of tapered ribbons: no recurring geometry allocation.
  const count=20;
  for(let i=0;i<6;i++){
   const geometry=new THREE.BufferGeometry(),alpha=[],edge=[],indices=[];
   geometry.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(count*6),3));
   for(let j=0;j<count;j++){const t=j/(count-1);alpha.push(t,t);edge.push(-1,1);if(j<count-1){const k=j*2;indices.push(k,k+1,k+2,k+1,k+3,k+2)}}
   geometry.setAttribute('alpha',new THREE.Float32BufferAttribute(alpha,1));geometry.setAttribute('edge',new THREE.Float32BufferAttribute(edge,1));geometry.setIndex(indices);
   const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{fade:{value:0},tint:{value:new THREE.Color(0xf5f3ff)}},vertexShader:'attribute float alpha;attribute float edge;varying float v;varying float e;void main(){v=alpha;e=edge;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float fade;uniform vec3 tint;varying float v;varying float e;void main(){float u=abs(e);float crossGlow=.28*exp(-u*u*3.)+.72*exp(-u*u*33.);float end=pow(v,2.1);gl_FragColor=vec4(tint,crossGlow*end*fade*(1.-smoothstep(.85,1.,u)));}'});
   const trail=new THREE.Mesh(geometry,material);trail.frustumCulled=false;const head=new THREE.Sprite(new THREE.SpriteMaterial({map:this.glow,color:0xe6efff,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));trail.visible=head.visible=false;this.scene.add(trail,head);
   this.meteors.push({trail,head,event:null,origin:new THREE.Vector3(),direction:new THREE.Vector3(),side:new THREE.Vector3(),scratch:new THREE.Vector3(),count});
  }
 }
 spawnMeteor(m){
  const e=createMeteor(Math.random,this.camera.aspect),span=e.depth*Math.tan(this.camera.fov*Math.PI/360);
  m.event=e;m.start=this.time;m.span=span;
  // Freeze the initial camera basis in world space: rotation or panning no
  // longer drags the same artificial streak across the viewport.
  m.origin.set(e.x*span,e.y*span,-e.depth).applyMatrix4(this.camera.matrixWorld);
  m.direction.set(e.dx*span,e.dy*span,0).applyQuaternion(this.camera.quaternion);
  m.side.set(-e.dy,e.dx,0).normalize().applyQuaternion(this.camera.quaternion);
  m.trail.material.uniforms.tint.value.setHex(e.tint);m.head.material.color.setHex(e.tint);
 }
 updateMeteors(){
  if(!this.paused&&this.time>=this.nextMeteor){
   const free=this.meteors.find(m=>!m.event||this.time-m.start>=m.event.duration);
   if(free)this.spawnMeteor(free);
   this.nextMeteor=this.time+nextMeteorDelay();
  }
  for(const m of this.meteors){
   const e=m.event,sample=!this.paused&&e?meteorSample(e,this.time-m.start):null;
   m.trail.visible=m.head.visible=!!sample;
   if(!sample){if(e&&this.time-m.start>e.duration)m.event=null;continue}
   const arr=m.trail.geometry.attributes.position;
   for(let j=0;j<m.count;j++){
    const t=j/(m.count-1),p=sample.tail+(sample.head-sample.tail)*t;
    const width=e.width*m.span*(.12+.88*Math.pow(t,.7));
    m.scratch.copy(m.origin).addScaledVector(m.direction,p).addScaledVector(m.side,-width);
    arr.setXYZ(j*2,m.scratch.x,m.scratch.y,m.scratch.z);
    m.scratch.addScaledVector(m.side,width*2);arr.setXYZ(j*2+1,m.scratch.x,m.scratch.y,m.scratch.z);
   }
   arr.needsUpdate=true;m.trail.material.uniforms.fade.value=sample.opacity;
   m.head.position.copy(m.origin).addScaledVector(m.direction,sample.head);
   m.head.scale.setScalar(m.span*e.width*6);m.head.material.opacity=Math.min(1,sample.opacity*(.85+this.rewardGain.value*.2));
  }
 }
 drawFallback(){
  const c=this.fallbackCtx;if(!c)return;const w=this.w,h=this.h,vec=new THREE.Vector3(),view=new THREE.Vector3(),cam=this.camera;
  c.clearRect(0,0,w,h);this.scene.updateMatrixWorld(true);
  const project=p=>{vec.copy(p).project(cam);return skyPixel(vec,w,h)};
  for(const points of [this.background,...this.dustGroup.children.filter(x=>x.isPoints)]){
   if(!points)continue;const pos=points.geometry.attributes.position,tint=points.geometry.attributes.tint,scale=points.geometry.attributes.scale;
   for(let i=0;i<pos.count;i++){
    vec.fromBufferAttribute(pos,i).applyMatrix4(points.matrixWorld);view.copy(vec).applyMatrix4(cam.matrixWorldInverse);if(view.z>=-.1)continue;vec.project(cam);
    const xy=skyPixel(vec,w,h);if(!xy)continue;
    const gain=this.rewardGain.value,r=Math.min(2.6,Math.max(.36,scale.getX(i)*90/-view.z)*(1+gain*.4)),twinkle=Math.min(1,(.88+.12*Math.sin(this.time*(.5+(i%23)/25)+i*2.3))*(1+gain*.55));
    c.fillStyle='rgb('+Math.round(255*tint.getX(i))+','+Math.round(255*tint.getY(i))+','+Math.round(255*tint.getZ(i))+')';c.globalAlpha=twinkle*.85;
    if(r<.8)c.fillRect(xy.x,xy.y,1,1);else{if((r>1.3&&i%13===0)||(gain>.4&&i%11===0)){c.globalAlpha=Math.min(.45,twinkle*(.16+gain*.16));c.beginPath();c.arc(xy.x,xy.y,r*2.4,0,Math.PI*2);c.fill();c.globalAlpha=twinkle*.85}c.beginPath();c.arc(xy.x,xy.y,r,0,Math.PI*2);c.fill()}
   }
  }
  c.globalAlpha=1;
  for(const ring of this.group.children.filter(x=>x.isLineLoop)){
   const pos=ring.geometry.attributes.position;c.beginPath();let active=false;
   for(let j=0;j<=pos.count;j++){vec.fromBufferAttribute(pos,j%pos.count).applyMatrix4(ring.matrixWorld).project(cam);const p=skyPixel(vec,w,h);if(p){if(active)c.lineTo(p.x,p.y);else c.moveTo(p.x,p.y);active=true}else active=false}
   c.strokeStyle='rgba(188,151,212,.13)';c.lineWidth=1;c.stroke();
  }
  for(const m of this.meteors){if(!m.trail.visible||!m.event)continue;const e=m.event,s=meteorSample(e,this.time-m.start);if(!s)continue;const head=project(m.head.position),tail=project(m.scratch.copy(m.origin).addScaledVector(m.direction,s.tail));if(!head||!tail)continue;
   const color='#'+e.tint.toString(16).padStart(6,'0'),g=c.createLinearGradient(tail.x,tail.y,head.x,head.y);g.addColorStop(0,color+'00');g.addColorStop(.72,color+'58');g.addColorStop(1,color+'ef');c.globalAlpha=s.opacity;c.lineWidth=Math.max(.65,e.width*h*.35);c.lineCap='round';c.strokeStyle=g;c.beginPath();c.moveTo(tail.x,tail.y);c.lineTo(head.x,head.y);c.stroke();
   const radius=Math.max(2,e.width*h*2),glow=c.createRadialGradient(head.x,head.y,0,head.x,head.y,radius);glow.addColorStop(0,'#ffffff');glow.addColorStop(.15,color+'aa');glow.addColorStop(1,color+'00');c.fillStyle=glow;c.beginPath();c.arc(head.x,head.y,radius,0,Math.PI*2);c.fill();
  }
  c.globalAlpha=1;
  if(this.fallback){const center=this.group.getWorldPosition(new THREE.Vector3()),pixel=project(center);view.copy(center).applyMatrix4(cam.matrixWorldInverse);const size=Math.min(h*1.3,Math.max(14,6.2*h/(Math.max(1,-view.z)*Math.tan(cam.fov*Math.PI/360))));this.fallback.style.display=pixel?'':'none';if(pixel){this.fallback.style.left=pixel.x+'px';this.fallback.style.top=pixel.y+'px';this.fallback.style.width=this.fallback.style.height=size+'px'}}
 }
 makeBody(kind){this.kind=kind;if(this.fallback)this.fallback.dataset.body=kind;this.bodyGroup.traverse(o=>{o.geometry?.dispose();if(o.material&&!Array.isArray(o.material))o.material.dispose()});this.bodyGroup.clear();const [a,b]=colors[kind]||colors.gold;
 if(kind==='blackhole'){let core=new THREE.Mesh(new THREE.SphereGeometry(6,48,32),new THREE.MeshBasicMaterial({color:0x030207}));this.bodyGroup.add(core);for(let i=0;i<5;i++){let ring=new THREE.Mesh(new THREE.TorusGeometry(7+i*.65,.16+i*.04,10,140),new THREE.MeshBasicMaterial({color:i%2?a:b,transparent:true,opacity:.85-i*.11,blending:THREE.AdditiveBlending}));ring.rotation.x=Math.PI/2;this.bodyGroup.add(ring)}}
 else {const mat=new THREE.ShaderMaterial({uniforms:{a:{value:new THREE.Color(a)},b:{value:new THREE.Color(b)},time:{value:0},star:{value:(kind==='gold'||kind==='blue')?1:0}},vertexShader:`varying vec3 n;varying vec3 p;void main(){n=normalize(normalMatrix*normal);p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`uniform vec3 a,b;uniform float time,star;varying vec3 n,p;void main(){float f=sin(p.y*1.65+sin(p.x*.7+p.z*.5)*1.6+time*.12);float q=sin(p.x*5.+p.y*2.5+sin(p.z*4.))*sin(p.z*5.+p.y*4.);float band=.5+.27*f+.07*q;vec3 base=mix(b,a,band);float l=max(.1,dot(normalize(n),normalize(vec3(-.4,.7,1.))));float rim=pow(1.-abs(n.z),3.);vec3 c=base*(.28+l*.85+star*.45)+a*rim*(.24+star*.3);gl_FragColor=vec4(c,1.);}`});this.planet=new THREE.Mesh(new THREE.SphereGeometry(6.2,80,48),mat);this.bodyGroup.add(this.planet);if(kind==='saturn'){for(let i=0;i<6;i++){const ring=new THREE.Mesh(new THREE.RingGeometry(8+i*.67,8.4+i*.67,120),new THREE.MeshBasicMaterial({color:i%2?a:b,side:THREE.DoubleSide,transparent:true,opacity:.55-i*.045}));ring.rotation.x=-Math.PI/2.8;this.bodyGroup.add(ring)}}}
 let sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:this.glow,color:a,transparent:true,opacity:kind==='gold'||kind==='blue'?.6:.28,depthWrite:false,blending:THREE.AdditiveBlending}));sprite.scale.set(33,33,1);this.bodyGroup.add(sprite)
 }
 makeRings(){for(let i=0;i<3;i++){const points=[];for(let j=0;j<=160;j++){const a=j/160*Math.PI*2,r=13+i*6;points.push(new THREE.Vector3(Math.cos(a)*r,0,Math.sin(a)*r))}const geo=new THREE.BufferGeometry().setFromPoints(points);const m=new THREE.LineBasicMaterial({color:0xaf80b9,transparent:true,opacity:.13});this.group.add(new THREE.LineLoop(geo,m))}}
 setMessages(msgs){this.msgs=msgs;this.dustGroup.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});this.dustGroup.clear();const d={pos:[],scale:[],tint:[]},r=rand(541),palette=[new THREE.Color('#edb1c8'),new THREE.Color('#d2a9f6'),new THREE.Color('#ffd5a3'),new THREE.Color('#9aadef')];const count=Math.min(15000,2250+msgs.length*10);for(let i=0;i<count;i++){let frac=r(),rad=7+Math.pow(frac,.82)*31,arm=i%3,a=rad*.23+arm*Math.PI*2/3+(r()-.5)*(.55+frac*.7),y=(r()-.5)*(2.1+rad*.075),color=palette[i%4];d.pos.push(Math.cos(a)*rad,y,Math.sin(a)*rad);d.scale.push((i<2250?.38:1.1)+r()*1.3);const dim=i<2250?.26+r()*.40:1;d.tint.push(color.r*dim,color.g*dim,color.b*dim)}this.dustGroup.add(this.points(d));this.labels.replaceChildren();this.labelNodes=[];const visible=msgs.slice(-8);visible.forEach((m,i)=>{const e=document.createElement('div');e.className='orbit-label';e.textContent=m.text;this.labels.append(e);this.labelNodes.push(e);const star=new THREE.Sprite(new THREE.SpriteMaterial({map:this.glow,color:0xffd5ae,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false}));star.scale.set(1.7,1.7,1);star.userData.principal=true;this.dustGroup.add(star)});this.principal=this.dustGroup.children.filter(e=>e.userData.principal)}
 resize(){this.w=this.host.clientWidth||1;this.h=this.host.clientHeight||1;this.camera.aspect=this.w/this.h;this.camera.updateProjectionMatrix();this.renderer?.setSize(this.w,this.h,false);if(this.fallbackCanvas){this.fallbackCanvas.width=this.w;this.fallbackCanvas.height=this.h}this.render()}
 zoom(f){this.targetDistance=zoomDistance(this.targetDistance,f);if(this.paused)this.distance=this.targetDistance;this.render()}
 pan(dx,dy){const speed=this.distance/Math.max(200,this.h);const right=new THREE.Vector3(1,0,0).applyQuaternion(this.camera.quaternion),up=new THREE.Vector3(0,1,0).applyQuaternion(this.camera.quaternion);this.focus.addScaledVector(right,dx*speed).addScaledVector(up,dy*speed);this.focus.clampLength(0,65);this.render()}
 reset(){this.yaw=.2;this.pitch=.53;this.distance=this.targetDistance=69;this.focus.set(0,0,0);this.render()}
 triggerReward(kind){this.activeReward={kind,start:performance.now()};this.render()}
 render(){if(!this.w)return;const reward=this.activeReward,elapsed=reward?(performance.now()-reward.start)/1000:0;this.rewardGain.value=reward&&!this.paused?rewardEnvelope(elapsed,reward.kind):0;if(reward&&elapsed>=rewardDuration(reward.kind))this.activeReward=null;const mobile=this.w<700;this.camera.position.set(Math.sin(this.yaw)*this.distance*Math.cos(this.pitch),Math.sin(this.pitch)*this.distance,Math.cos(this.yaw)*this.distance*Math.cos(this.pitch));this.camera.position.add(this.focus);this.camera.lookAt(this.focus.x,this.focus.y+(this.immersive?(mobile?-7:-8):(mobile?4:5)),this.focus.z);this.camera.updateMatrixWorld();this.group.position.y=mobile?-7:-8;this.dustGroup.rotation.y=this.angle;this.bodyGroup.rotation.y=this.time*.05;if(this.planet?.material?.uniforms.time)this.planet.material.uniforms.time.value=this.time;
 const n=this.labelNodes?.length||0;this.principal?.forEach((s,i)=>{let a=i*Math.PI*2/n+.6,r=15+(i%2)*7;s.position.set(Math.cos(a)*r,2+(i%3)*.7,Math.sin(a)*r);s.scale.setScalar(1.7+this.rewardGain.value*1.65);s.material.opacity=Math.min(1,.75+this.rewardGain.value*.35)});this.updateMeteors();if(this.drawing)this.renderer.render(this.scene,this.camera);else this.drawFallback();for(let i=0;i<n;i++){const label=this.labelNodes[i];let x,y;if(this.principal?.[i]){const p=new THREE.Vector3();this.principal[i].getWorldPosition(p);p.project(this.camera);x=(p.x+1)*this.w/2;y=(1-p.y)*this.h/2-17}else{const a=i*Math.PI*2/n+this.angle;x=this.w*.5+Math.cos(a)*this.w*.32;y=this.h*.62+Math.sin(a)*this.h*.21}label.hidden=(x<0||x>this.w||y<0||y>this.h);label.style.left=Math.max(60,Math.min(this.w-60,x))+'px';label.style.top=Math.max(this.h*.12,Math.min(this.h-60,y))+'px'}
 }
}
