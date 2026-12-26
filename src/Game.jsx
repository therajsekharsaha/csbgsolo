import React,{useRef,useState,useEffect} from 'react';
import Menu,{num} from './Menu.jsx';
import {submitRun,saveProfile,watchProfile,DEFAULTS} from './firebase.js';
const scoreOf=g=>Math.floor(g.time*10)+g.coins+g.wrecks*100;
const rnd=(a,b)=>a+Math.random()*(b-a);
const fmt=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+(t%60).toFixed(1).padStart(4,'0');
const TYPES={
 police:{name:'Police',from:0,hp:100,v:860,turn:2.7,sc:1,dmg:12,col:['#07080c','#2a3040']},
 interceptor:{name:'Interceptor',from:20,hp:110,v:950,turn:2.9,sc:1,dmg:14,col:['#2a0750','#8b35e0']},
 racer:{name:'Street racer',from:40,hp:120,v:1030,turn:3.1,sc:.95,dmg:16,col:['#0f4a1c','#39e05a']},
 hyper:{name:'Hypercar',from:60,hp:130,v:1100,turn:3.3,sc:.95,dmg:18,col:['#7a7f8c','#f2f5ff']},
 rocket:{name:'Rocket car',from:90,hp:100,v:1190,turn:3,sc:.95,dmg:20,col:['#8a2f00','#ff8a1f']}};
const ITEMS={repair:['#2ee67a','Repair','wrench'],nitro:['#2f9bff','Nitro','bolt'],shield:['#5ff0ff','Shield','shield-halved'],bomb:['#ff4fa3','Bomb','bomb'],coin:['#ffc928','+10','coins']};
const paths={};
function icon(c,name,x,y,size){
  if(!paths[name]){const d=window.FontAwesome&&window.FontAwesome.findIconDefinition({prefix:'fas',iconName:name});if(!d)return;paths[name]=[d.icon[0],d.icon[1],new Path2D(d.icon[4])];}
  const [w,h,p]=paths[name],k=size/Math.max(w,h);c.save();c.translate(x-w*k/2,y-h*k/2);c.scale(k,k);c.fill(p);c.restore();
}
const RANKS=[['#b3121f','#ff4a3d'],['#b86a00','#ffc02e'],['#00695c','#19e0b8'],['#0d47a1','#3fa9ff'],['#5b0f8a','#e255ff']];
const PAINTS=[{name:'Red',cost:0,col:['#8e0c18','#ff4538']},{name:'Blue',cost:300,col:['#0a2f75','#2f8fff']},{name:'Gold',cost:900,col:['#8a5a00','#ffcb30']},{name:'Black',cost:2000,col:['#000000','#4a4d5a']}];
const MISSIONS=[['got',15,'coins'],['wrecks',3,'wrecks'],['picks',6,'pickups'],['got',40,'coins'],['wrecks',8,'wrecks']];
const say=(g,x,y,text,col)=>g.floats.push({x,y,text,col,l:1});
const fresh=()=>({p:{x:0,y:0,a:-Math.PI/2,vx:0,vy:0,sp:0,turn:0,hold:0,hp:100,max:100,sc:1,len:260,tail:[]},got:0,paint:0,coins:0,near:0,picks:0,mi:0,base:0,floats:[],rings:[],debris:[],shield:3,obs:[],odrop:6,chain:0,chainT:0,stars:1,streak:0,streakT:0,beat:0,prevBest:0,count:3,ev:[],hits:[],stop:0,flash:0,lv:1,items:[],shells:[],drop:1,msg:null,seen:1,cam:{x:0,y:0},safe:0,shake:0,feed:[],wrecks:0,tap:0,cops:[],skids:[],puffs:[],time:0,nitro:100,combo:0,spawn:2,drifting:false,boosting:false});

const sprites={};
function glow(c,type,x,y,r,a){
  if(!sprites[type]){
    const col={smoke:'190,180,175',hot:'255,200,110',fire:'255,110,20',ember:'190,35,5',shade:'0,0,0',red:'255,30,60',blue:'30,110,255',lamp:'255,225,160',mist:'150,170,215'}[type];
    const s=document.createElement('canvas');s.width=s.height=64;const q=s.getContext('2d');
    const g=q.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,`rgba(${col},1)`);g.addColorStop(.4,`rgba(${col},.55)`);g.addColorStop(1,`rgba(${col},0)`);
    q.fillStyle=g;q.fillRect(0,0,64,64);sprites[type]=s;
  }
  c.globalAlpha=Math.max(0,Math.min(1,a));c.drawImage(sprites[type],x-r,y-r,r*2,r*2);c.globalAlpha=1;
}
const part=(g,type,x,y,vx,vy,r,grow,life)=>g.puffs.push({type,x:x+rnd(-3,3),y:y+rnd(-3,3),vx,vy,r,grow,l:life,max:life});

// Quality: weak phones start lower, and any phone that drops frames steps down further.
const weak=(navigator.deviceMemory||8)<=4||(navigator.hardwareConcurrency||8)<=4;
const LEVELS=[{res:1.5,puffs:220,fancy:true},{res:1.15,puffs:130,fancy:false},{res:.9,puffs:80,fancy:false},{res:.7,puffs:50,fancy:false}];
let level=weak?1:0;
const Q=()=>LEVELS[level];

// Each car body is drawn once to a small image, then only copied every frame.
const cars={};
function carSprite(body,cop){
  const key=body.join()+cop;
  if(!cars[key]){
    const s=document.createElement('canvas');s.width=192;s.height=108;const q=s.getContext('2d');
    q.scale(3,3);q.translate(32,18);paintBody(q,body,cop);cars[key]=s;
  }
  return cars[key];
}
let flame,beam;
function extras(){
  if(flame)return;
  const make=(w,h,draw)=>{const s=document.createElement('canvas');s.width=w;s.height=h;draw(s.getContext('2d'));return s;};
  flame=make(96,32,q=>{const g=q.createLinearGradient(96,0,0,0);g.addColorStop(0,'#fff');g.addColorStop(.25,'#ffd45a');g.addColorStop(.6,'rgba(255,90,10,.8)');g.addColorStop(1,'rgba(150,15,0,0)');
    q.fillStyle=g;q.beginPath();q.moveTo(96,7);q.quadraticCurveTo(60,0,0,16);q.quadraticCurveTo(60,32,96,25);q.fill();});
  beam=make(150,96,q=>{const g=q.createLinearGradient(0,0,150,0);g.addColorStop(0,'rgba(255,240,200,.12)');g.addColorStop(1,'rgba(255,240,200,0)');
    q.fillStyle=g;q.beginPath();q.moveTo(0,41);q.lineTo(150,0);q.lineTo(150,96);q.lineTo(0,55);q.fill();});
}
function paintBody(c,body,cop){
  const gr=c.createLinearGradient(0,-13,0,13);gr.addColorStop(0,body[0]);gr.addColorStop(.28,body[1]);gr.addColorStop(.5,body[1]);gr.addColorStop(1,body[0]);
  c.beginPath();c.moveTo(-23,-10);c.quadraticCurveTo(-15,-15,-5,-12);c.quadraticCurveTo(6,-11,13,-13);c.quadraticCurveTo(26,-12,27,0);
  c.quadraticCurveTo(26,12,13,13);c.quadraticCurveTo(6,11,-5,12);c.quadraticCurveTo(-15,15,-23,10);c.quadraticCurveTo(-27,0,-23,-10);c.closePath();
  c.fillStyle=gr;c.fill();c.strokeStyle='rgba(0,0,0,.55)';c.lineWidth=1;c.stroke();
  c.fillStyle=body[0];c.fillRect(2,-15,4,3);c.fillRect(2,12,4,3);
  const glass=c.createLinearGradient(-14,-9,12,9);glass.addColorStop(0,'#0b1220');glass.addColorStop(.6,'#2b4362');glass.addColorStop(1,'#0b1220');
  c.fillStyle=glass;c.beginPath();c.moveTo(12,-8);c.quadraticCurveTo(16,0,12,8);c.lineTo(-13,7);c.quadraticCurveTo(-16,0,-13,-7);c.closePath();c.fill();
  c.fillStyle=cop?'#eef1f5':gr;c.beginPath();c.roundRect(-8,-7.5,12,15,3);c.fill();
  c.strokeStyle='rgba(255,255,255,.35)';c.beginPath();c.moveTo(14,-7);c.lineTo(23,-5);c.moveTo(14,7);c.lineTo(23,5);c.moveTo(-18,-10);c.lineTo(8,-10.5);c.stroke();
  if(!cop){c.fillStyle='#111';c.fillRect(-25,-11,4,22);}
  c.fillStyle='#fff6c4';c.beginPath();c.ellipse(22,-8,3,2,.4,0,7);c.ellipse(22,8,3,2,-.4,0,7);c.fill();
  c.fillStyle='#ff1f3d';c.fillRect(-24,-9,2.5,5);c.fillRect(-24,4,2.5,5);
}

function drawCar(c,o,body,cop,t){
  extras();
  c.save();c.translate(o.x,o.y);
  c.save();c.rotate(o.a);c.scale(o.sc,o.sc);
  if(!cop){c.scale(o.boosting?1.08:1,1-Math.abs(o.steer||0)*.08);if(!o.bare)c.drawImage(beam,22,-48);}
  if(o.boosting){
    c.globalCompositeOperation='lighter';
    for(const y of [-6,6]){const len=rnd(60,90);c.drawImage(flame,-23-len,y-8,len,16);}
    c.globalCompositeOperation='source-over';
  }
  c.fillStyle='#08090c';c.fillRect(-22,-16.5,14,7);c.fillRect(-22,9.5,14,7);
  for(const y of [-13,13]){c.save();c.translate(14,y);c.rotate((o.steer||0)*.45);c.fillRect(-7,-3.5,14,7);c.restore();}
  // the menu and share card draw big cars, so they use sharp paths instead of the small image
  if(o.bare)paintBody(c,body,cop);else c.drawImage(carSprite(body,cop),-32,-18,64,36);
  if(cop){const n=Math.floor(t*8)%2;
    c.fillStyle=n?'#ff2b3d':'#2b7bff';c.fillRect(-4,-7,5,7);c.fillStyle=n?'#2b7bff':'#ff2b3d';c.fillRect(-4,0,5,7);}
  c.restore();
  if(o.bare){c.restore();return;}
  c.translate(0,-(o.sc-1)*16);
  const q=Math.max(0,o.hp/o.max);
  if(q<1){c.fillStyle='rgba(0,0,0,.65)';c.fillRect(-23,-37,46,7);c.fillStyle=q>.5?'#3ee68a':q>.25?'#ffc53d':'#ff4d4d';c.fillRect(-22,-36,44*q,5);}
  if(!cop){c.fillStyle='#fff';c.font='700 11px Barlow,sans-serif';c.textAlign='center';c.fillText(Math.round(o.kmh||0)+' km/h',0,-41);}
  c.restore();
}

const kick=(o,nx,ny,power)=>{o.kx=nx*power;o.ky=ny*power;o.spin=(Math.random()<.5?-1:1)*rnd(5,11)*Math.min(1,power/900);};
const slide=(o,dt)=>{o.x+=(o.kx||0)*dt;o.y+=(o.ky||0)*dt;o.a+=(o.spin||0)*dt;const f=Math.exp(-3.5*dt);o.kx=(o.kx||0)*f;o.ky=(o.ky||0)*f;o.spin=(o.spin||0)*f;};
// Impulse collision: momentum is shared along the contact line, with some bounce and body friction.
function collide(a,b){
  const vel=o=>o.sp!==undefined?[o.vx+(o.kx||0),o.vy+(o.ky||0)]:[Math.cos(o.a)*o.s+(o.kx||0),Math.sin(o.a)*o.s+(o.ky||0)];
  const d=Math.hypot(b.x-a.x,b.y-a.y)||1,nx=(b.x-a.x)/d,ny=(b.y-a.y)/d,va=vel(a),vb=vel(b),ma=a.sc||1,mb=b.sc||1;
  const rx=va[0]-vb[0],ry=va[1]-vb[1],close=rx*nx+ry*ny;
  if(close<=0)return 0; // already moving apart
  const inv=1/ma+1/mb,j=1.35*close/inv,slip=ry*nx-rx*ny,jt=Math.sign(slip)*Math.min(Math.abs(slip)/inv,j*.3);
  const ix=nx*j-ny*jt,iy=ny*j+nx*jt;
  const apply=(o,v,sign,m)=>{
    const x=v[0]+sign*ix/m,y=v[1]+sign*iy/m,hx=Math.cos(o.a),hy=Math.sin(o.a);
    const fwd=Math.max(0,x*hx+y*hy)*(1-Math.min(.35,close/5000)); // harder hits waste more energy
    if(o.sp!==undefined){o.sp=fwd;o.vx=hx*fwd;o.vy=hy*fwd;}else o.s=fwd;
    o.kx=x-hx*fwd;o.ky=y-hy*fwd; // sideways or backward motion that slides off
    o.spin=Math.max(-9,Math.min(9,(hx*sign*iy-hy*sign*ix)/m*.011)); // off-centre hits spin the car
  };
  apply(a,va,-1,ma);apply(b,vb,1,mb);
  return close;
}
// Each car is two circles (nose and tail), so bodies cannot sink into each other.
function touch(a,b){
  const reach=25*(a.sc+b.sc),ax0=b.x-a.x,ay0=b.y-a.y;
  if(ax0*ax0+ay0*ay0>reach*reach)return -1; // too far apart to touch
  const ends=o=>[-12,12].map(f=>[o.x+Math.cos(o.a)*f*o.sc,o.y+Math.sin(o.a)*f*o.sc]);
  let best=0,nx=0,ny=0;
  for(const [ax,ay] of ends(a))for(const [bx,by] of ends(b)){
    const d=Math.hypot(bx-ax,by-ay),over=12.5*(a.sc+b.sc)-d;
    if(over>best){best=over;nx=d?(bx-ax)/d:1;ny=d?(by-ay)/d:0;}
  }
  if(!best)return -1;
  const move=best/2+1.5;a.x-=nx*move;a.y-=ny*move;b.x+=nx*move;b.y+=ny*move;
  const close=collide(a,b);
  const extra=Math.max(0,260-close*.5); // slow contacts still spring apart
  a.kx=(a.kx||0)-nx*extra/2;a.ky=(a.ky||0)-ny*extra/2;b.kx=(b.kx||0)+nx*extra/2;b.ky=(b.ky||0)+ny*extra/2;
  if(a.sp===undefined)a.back=.7;if(b.sp===undefined)b.back=.7; // police back off before attacking again
  return close;
}
function update(g,k,dt){
  const p=g.p; g.time+=dt;
  const input=(k.right?1:0)-(k.left?1:0); // only screen touches and arrow keys steer
  p.turn+=(input-p.turn)*Math.min(1,(input?9:14)*dt);p.hold=Math.abs(input)>.95?p.hold+dt:0;
  const steer=p.turn,dk=k.drift||k.dl||k.dr; // drift only while a drift button (or Space) is held
  g.tap-=dt;
  g.drifting=dk&&Math.abs(steer)>.4;
  if(g.nitro<=0)g.empty=true;else if(g.nitro>=20)g.empty=false;
  g.boosting=(k.boost||k.bl||k.br||g.tap>0)&&!g.empty&&g.nitro>0;
  if(g.boosting&&!p.boosting){g.shake=7;g.rings.push({x:p.x,y:p.y,col:'rgba(160,200,255,.7)',l:.35});g.ev.push({type:'whoosh'});}
  p.a+=steer*(g.drifting?5:3.4)*dt;
  const speed=g.boosting?1420:g.drifting?880:980;
  p.steer=steer;
  p.sp+=(speed*(k.brake?.6:1)*(Math.abs(steer)>.2&&!g.boosting?.93:1)-p.sp)*Math.min(1,(g.boosting?3:1.7)*dt);
  g.shield-=dt;g.chainT-=dt;g.streakT-=dt;
  const stars=Math.min(5,1+Math.floor(g.time/20));
  if(stars>g.stars){g.stars=stars;g.shake=8;g.msg={t:g.time,text:'Wanted level '+stars};g.spawn=0;}
  g.drop-=dt;
  if(g.drop<0){
    const a=p.a+rnd(-1,1),d=rnd(550,900),x=p.x+Math.cos(a)*d,y=p.y+Math.sin(a)*d,kinds=Object.keys(ITEMS).slice(0,4);
    g.items.push({type:kinds[Math.floor(Math.random()*4)],x,y});
    const b=a+rnd(-.5,.5);for(let n=0;n<5;n++)g.items.push({type:'coin',x:x+Math.cos(b)*(n+2)*65,y:y+Math.sin(b)*(n+2)*65});
    g.drop=2.5;
  }
  g.items=g.items.filter(i=>{
    if(Math.hypot(i.x-p.x,i.y-p.y)>46)return Math.hypot(i.x-p.x,i.y-p.y)<1500;
    if(i.type==='repair')p.hp=Math.min(p.max,p.hp+35);
    if(i.type==='nitro')g.nitro=100;
    if(i.type==='shield')g.shield=6;
    if(i.type==='bomb'){g.cops.forEach(o=>{if(Math.hypot(o.x-p.x,o.y-p.y)<600)o.hp-=180;});g.shake=14;for(let n=0;n<40;n++)part(g,'fire',p.x,p.y,Math.cos(n/6.4)*700,Math.sin(n/6.4)*700,16,10,.6);}
    if(i.type==='coin'){g.chain=g.chainT>0?g.chain+1:1;g.chainT=1.6;
      const val=10*Math.min(5,1+Math.floor(g.chain/5));g.coins+=val;g.got++;say(g,i.x,i.y,'+'+val,'#ffc928');g.ev.push({type:'coin',x:i.x,y:i.y,chain:g.chain});return false;}g.picks++;g.ev.push({type:'pickup'});say(g,i.x,i.y,ITEMS[i.type][1],ITEMS[i.type][0]);g.rings.push({x:i.x,y:i.y,col:ITEMS[i.type][0],l:.5});return false;
  });
  const grip=1-Math.exp(-(dk?3:9)*dt);
  p.vx+=(Math.cos(p.a)*p.sp-p.vx)*grip;
  p.vy+=(Math.sin(p.a)*p.sp-p.vy)*grip;
  p.x+=p.vx*dt;p.y+=p.vy*dt;slide(p,dt);
  g.nitro=Math.max(0,Math.min(100,g.nitro+(g.boosting?-35:g.drifting?22:4)*dt));
  g.combo=g.drifting?g.combo+dt:0;
  p.boosting=g.boosting;p.kmh=Math.hypot(p.vx,p.vy)*.6;
  g.safe-=dt;g.shake=Math.max(0,g.shake-dt*30);
  g.emitT=(g.emitT||0)-dt;const emit=g.emitT<=0;if(emit)g.emitT+=1/30;
  const bx=p.x-Math.cos(p.a)*16,by=p.y-Math.sin(p.a)*16,sx=-Math.sin(p.a)*10,sy=Math.cos(p.a)*10;
  if(dk&&emit)[1,-1].forEach(n=>part(g,'smoke',bx+sx*n,by+sy*n,rnd(-30,30),rnd(-30,30),rnd(5,8),rnd(28,45),rnd(.6,1.1)));
  [p,...g.cops].forEach(o=>{
    if(!o.boosting||!emit)return;
    const x=o.x-Math.cos(o.a)*40,y=o.y-Math.sin(o.a)*40,v=rnd(40,140);
    part(g,'fire',x,y,-Math.cos(o.a)*v,-Math.sin(o.a)*v,rnd(6,9),-12,rnd(.12,.25));
    part(g,'smoke',x-Math.cos(o.a)*14,y-Math.sin(o.a)*14,rnd(-20,20),rnd(-20,20),5,34,rnd(.4,.8));
    if(Math.random()<.5)part(g,'spark',x,y,-Math.cos(o.a)*v*2+rnd(-90,90),-Math.sin(o.a)*v*2+rnd(-90,90),1.5,0,rnd(.15,.45));
  });

  if(emit)part(g,'smoke',p.x-Math.cos(p.a)*28,p.y-Math.sin(p.a)*28,rnd(-14,14),rnd(-14,14),4,24,rnd(.35,.6));
  if(emit)[p,...g.cops].forEach(o=>{const q=o.hp/o.max;
    if(q<.45&&Math.random()<.5)part(g,'smoke',o.x+Math.cos(o.a)*14,o.y+Math.sin(o.a)*14,rnd(-30,30),rnd(-30,30),8,45,rnd(.6,1.1));
    if(q<.25&&Math.random()<.4)part(g,'fire',o.x+Math.cos(o.a)*14,o.y+Math.sin(o.a)*14,rnd(-20,20),rnd(-20,20),9,-8,rnd(.15,.35));});
  g.odrop-=dt;
  if(g.odrop<0){const a=p.a+rnd(-1,1),d=(g.view||900)+rnd(40,300),roll=Math.random(),type=roll<.3?'tyre':roll<.55?'barrel':'rock',head=p.a+(Math.random()<.5?1:-1)*rnd(1.3,2.6),v=type==='tyre'?rnd(180,320):type==='barrel'?rnd(80,160):0;
    g.obs.push({type,x:p.x+Math.cos(a)*d,y:p.y+Math.sin(a)*d,r:type==='rock'?rnd(22,44):type==='tyre'?22:18,seed:rnd(0,7),vx:Math.cos(head)*v,vy:Math.sin(head)*v});
    g.odrop=Math.max(.22,1.3-g.time/50);}
  g.obs=g.obs.filter(b=>Math.hypot(b.x-p.x,b.y-p.y)<2600).slice(-60);
  g.spawn-=dt;
  const open=Object.keys(TYPES).filter(n=>g.time>=TYPES[n].from);
  const fresh1=open.length>g.seen;
  if(fresh1||(g.spawn<0&&g.cops.length<Math.min(10,1+g.time/10))){
    const kind=fresh1||Math.random()<.4?open[open.length-1]:open[Math.floor(Math.random()*open.length)],T=TYPES[kind];
    if(fresh1){g.seen=open.length;g.msg={t:g.time,text:T.name+' incoming!'};}
    const d=Math.random()<.5?p.a+rnd(-.6,.6):rnd(0,Math.PI*2),R=(g.view||800)+90,hp=T.hp*(1+g.time/300);
    g.cops.push({kind,x:p.x+Math.cos(d)*R,y:p.y+Math.sin(d)*R,a:d+Math.PI,base:T.v+rnd(-20,20),s:T.v,turn:T.turn,sc:T.sc,dmg:T.dmg,hp,max:hp,stun:0,cd:2,aim:0,tail:[],len:rnd(220,520),skill:Math.random(),side:Math.random()<.5?-1:1,age:0});
    g.spawn=Math.max(.8,2.4-g.time/45);
  }
  g.cops.forEach(o=>{
    const lead=Math.min(.7,Math.hypot(p.x-o.x,p.y-o.y)/1400);
    const want=Math.atan2(p.y+p.vy*lead-o.y,p.x+p.vx*lead-o.x);
    o.back=(o.back||0)-dt;
    let d=(o.back>0?want+Math.PI*.6*(o.side||1):want)-o.a;d=Math.atan2(Math.sin(d),Math.cos(d));
    o.a+=Math.max(-o.turn*dt,Math.min(o.turn*dt,d));
    o.stun-=dt;o.cd-=dt;o.aim=want;
    o.s+=((o.stun>0?o.base*.5:o.base)-o.s)*Math.min(1,3*dt);o.kmh=o.s*.6;
    // skid: travel direction lags behind where the nose points, so cops overshoot turns
    if(o.m===undefined)o.m=o.a;
    const lag=Math.atan2(Math.sin(o.a-o.m),Math.cos(o.a-o.m));o.m+=lag*Math.min(1,1.6*dt);
    const pace=o.s*(1-Math.min(.25,Math.abs(lag)*.2));
    o.x+=Math.cos(o.m)*pace*dt;o.y+=Math.sin(o.m)*pace*dt;slide(o,dt);
    if(emit&&Math.abs(lag)>.3)for(const n of [-10,10])part(g,'smoke',o.x-Math.cos(o.a)*16-Math.sin(o.a)*n,o.y-Math.sin(o.a)*16+Math.cos(o.a)*n,rnd(-25,25),rnd(-25,25),6,36,rnd(.5,.9));
    const dist=Math.hypot(p.x-o.x,p.y-o.y);
    if(o.kind==='tank'&&o.cd<0&&dist<750){
      o.cd=2.6;const lead=dist/650*.6,a=Math.atan2(p.y+p.vy*lead-o.y,p.x+p.vx*lead-o.x);
      g.shells.push({x:o.x+Math.cos(a)*60,y:o.y+Math.sin(a)*60,vx:Math.cos(a)*650,vy:Math.sin(a)*650,l:1.6});
    }
  });
  const boom=(x,y,n)=>{
    g.hits.push({x,y,l:.3});g.rings.push({x,y,col:'#ffb15c',l:.5});
    for(let i=0;i<n*2;i++){const a=rnd(0,7),v=rnd(150,800);part(g,'spark',x,y,Math.cos(a)*v,Math.sin(a)*v,2,0,rnd(.3,.9));}
    for(let i=0;i<Math.ceil(n/2);i++)g.debris.push({x,y,vx:rnd(-420,420),vy:rnd(-420,420),a:rnd(0,7),va:rnd(-18,18),w:rnd(3,12),col:['#ff8a1f','#2a2d35','#c8ccd4'][i%3],l:rnd(.7,1.7)});
    if(g.puffs.length>600)g.puffs.splice(0,g.puffs.length-600);
    for(let i=0;i<n;i++){
    const a=rnd(0,7),v=rnd(20,190),vx=Math.cos(a)*v,vy=Math.sin(a)*v;
    part(g,'fire',x,y,vx,vy,rnd(9,18),12,rnd(.25,.6));
    part(g,'smoke',x,y,vx*.4,vy*.4,rnd(8,14),40,rnd(.7,1.5));
    part(g,'spark',x,y,vx*2.5,vy*2.5,1.8,0,rnd(.2,.7));
  }};
  const push=(a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1,m=(36-d)/2;a.x-=dx/d*m;a.y-=dy/d*m;b.x+=dx/d*m;b.y+=dy/d*m;};
  g.cops.forEach((o,i)=>{
    const rel=touch(p,o);
    if(rel>=0){
      if(g.safe<=0&&rel>150){const dmg=Math.round(o.dmg*Math.max(.4,Math.min(1.6,rel/900)));
      if(g.shield<=0)p.hp-=dmg;g.shake=Math.max(g.shake,Math.min(18,rel/90));o.hp-=34;{const hx=(o.x+p.x)/2,hy=(o.y+p.y)/2,hurt=g.shield<=0;
        g.ev.push({type:'hit',hurt});g.hits.push({x:hx,y:hy,l:.3});g.stop=.12;g.flash=.18;
        if(hurt)say(g,p.x,p.y,'-'+dmg*10+' HP','#ff4d4d');
        for(let n=0;n<28;n++)part(g,'spark',hx,hy,rnd(-600,600),rnd(-600,600),2,0,rnd(.2,.6));
        for(let n=0;n<8;n++)g.debris.push({x:hx,y:hy,vx:rnd(-300,300),vy:rnd(-300,300),a:rnd(0,7),va:rnd(-15,15),w:rnd(3,9),col:n%2?'#aab':TYPES[o.kind].col[1],l:rnd(.6,1.4)});}o.stun=1.2;g.safe=.8;g.shake=10;boom((o.x+p.x)/2,(o.y+p.y)/2,28);}
    }
    g.cops.slice(i+1).forEach(q=>{
      if(touch(o,q)>=0){
        if(o.stun<=0||q.stun<=0){o.hp-=70;q.hp-=70;o.stun=q.stun=1.4;
          const x=(o.x+q.x)/2,y=(o.y+q.y)/2,near=Math.hypot(p.x-x,p.y-y),trap=near<220&&g.drifting;
          boom(x,y,40);g.ev.push({type:'boom'},{type:'hit'});g.rings.push({x,y,col:'#fff',l:.5});
          if(near<700){g.shake=trap?20:14;g.stop=trap?.45:.2;g.flash=.2;}
          for(const car of [o,q])car.spin=(Math.random()<.5?-1:1)*rnd(7,10);
          if(trap){g.coins+=100;g.nitro=Math.min(100,g.nitro+40);g.msg={t:g.time,text:'Drift trap! +100'};say(g,x,y,'CRASH!','#ffcb30');}}
      }
    });
  });
  g.obs=g.obs.filter(b=>{
    b.x+=b.vx*dt;b.y+=b.vy*dt;
    for(const o of [p,...g.cops]){
      const dx=o.x-b.x,dy=o.y-b.y,d=Math.hypot(dx,dy)||1,min=b.r*.8+12*o.sc;
      if(d>=min)continue;
      const mine=o===p,hurt=mine&&g.shield<=0&&g.safe<=0,dmg=b.type==='barrel'?20:12;
      if(hurt){p.hp-=dmg;g.safe=.8;g.ev.push({type:'hit',hurt:true});say(g,p.x,p.y,'-'+dmg*10+' HP','#ff4d4d');g.shake=12;g.stop=.08;}
      if(b.type==='barrel'){if(!mine)o.hp-=100;boom(b.x,b.y,22);g.rings.push({x:b.x,y:b.y,col:'#ff8a1f',l:.5});g.ev.push({type:'boom'});return false;}
      if(b.type==='tyre'){const v=Math.hypot(b.vx,b.vy);b.vx=-dx/d*v;b.vy=-dy/d*v;}
      o.x=b.x+dx/d*min;o.y=b.y+dy/d*min;
      if(mine){if(hurt){kick(p,dx/d,dy/d,Math.max(600,p.sp*.8));p.sp*=.35;p.vx*=.2;p.vy*=.2;}}else if(!(o.ocd>g.time)){o.ocd=g.time+1;o.hp-=50;o.s*=.3;kick(o,dx/d,dy/d,800);boom(o.x,o.y,8);}
    }
    return true;});
  g.shells=g.shells.filter(b=>{b.l-=dt;b.x+=b.vx*dt;b.y+=b.vy*dt;part(g,'smoke',b.x,b.y,0,0,4,20,.3);
    if(Math.hypot(b.x-p.x,b.y-p.y)<28){if(g.shield<=0)p.hp-=18;g.shake=12;boom(b.x,b.y,12);return false;}
    return b.l>0;});
  g.cops.forEach(o=>{
    if(o.hp<=0){
      for(let n=0;n<6;n++)g.items.push({type:'coin',x:o.x+rnd(-90,90),y:o.y+rnd(-90,90)});
      g.items.push({type:['repair','nitro','shield','bomb'][Math.floor(Math.random()*4)],x:o.x,y:o.y});
      g.coins+=50;g.ev.push({type:'boom'});
      g.streak=g.streakT>0?g.streak+1:1;g.streakT=6;
      if(g.streak>1){const bonus=50*(g.streak-1);g.coins+=bonus;g.msg={t:g.time,text:'Wreck combo x'+g.streak+'  +'+bonus};}for(let n=0;n<5;n++)g.ev.push({type:'coin',x:o.x+rnd(-30,30),y:o.y+rnd(-30,30),quiet:n>0});say(g,o.x,o.y,'Wrecked +50','#ff8a5c');g.rings.push({x:o.x,y:o.y,col:'#ffb15c',l:.5});
      for(let n=0;n<14;n++)g.debris.push({x:o.x,y:o.y,vx:rnd(-260,260),vy:rnd(-260,260),a:rnd(0,7),va:rnd(-12,12),w:rnd(4,11),col:TYPES[o.kind].col[1],l:rnd(1,2)});}
  });
  g.floats=g.floats.filter(x=>(x.l-=dt)>0);g.rings=g.rings.filter(x=>(x.l-=dt)>0);
  g.debris=g.debris.filter(x=>{x.x+=x.vx*dt;x.y+=x.vy*dt;x.a+=x.va*dt;x.vx*=1-2*dt;x.vy*=1-2*dt;x.va*=1-dt;return (x.l-=dt)>0;});
  g.cops.forEach(o=>{if(o.hp<=0){boom(o.x,o.y,26);g.wrecks++;g.feed.push({t:g.time,n:g.wrecks});}});
  g.feed=g.feed.filter(x=>g.time-x.t<3).slice(-2);
  g.cops=g.cops.filter(o=>o.hp>0&&Math.hypot(o.x-p.x,o.y-p.y)<2800);
  g.puffs.forEach(f=>{f.l-=dt;f.r=Math.max(1,f.r+f.grow*dt);f.x+=f.vx*dt;f.y+=f.vy*dt;f.vx*=1-2*dt;f.vy*=1-2*dt;});
  g.puffs=g.puffs.filter(f=>f.l>0);
  if(g.puffs.length>Q().puffs)g.puffs.splice(0,g.puffs.length-Q().puffs);
  g.skids=g.skids.filter(s=>g.time-s[2]<4);
}

// The road is drawn once and then copied as tiles.
let road;
function roadTile(){
  if(road)return road;
  road=document.createElement('canvas');road.width=road.height=480;const c=road.getContext('2d');
  for(let i=0;i<2;i++)for(let j=0;j<2;j++){
    c.fillStyle=(i+j)%2?'#383b4c':'#343747';c.fillRect(i*240,j*240,240,240);
    for(let n=0;n<7;n++){const x=i*240+8+(n*97+i*53+j*131)%224,y=j*240+8+(n*61+i*89+j*37)%224;
      c.fillStyle=n%2?'rgba(255,255,255,.13)':'rgba(0,0,0,.28)';c.beginPath();c.ellipse(x,y,3+n%4,2+n%3,n,0,7);c.fill();}
  }
  return road;
}
// smoothing that looks the same at 30, 60 or 120 frames per second
const ease=(rate,dt)=>1-Math.exp(-rate*dt);

function render(cv,g,dt){
  const c=cv.getContext('2d',{alpha:false}),r=Math.min(window.devicePixelRatio||1,Q().res),W=cv.clientWidth,H=cv.clientHeight;
  if(cv.width!==Math.round(W*r))cv.width=Math.round(W*r);
  if(cv.height!==Math.round(H*r))cv.height=Math.round(H*r);
  let z=Math.max(1,Math.min(1.2,Math.min(W,H)/600))*.82,p=g.p;
  if(g.count>0){const q=1-Math.min(1,g.count/3);g.zoom=.6+q*q*(3-2*q)*.85;}
  else g.zoom=(g.zoom||1)+((1.1-p.sp/5500-(p.boosting?.1:0))-(g.zoom||1))*ease(2.5,dt);
  z*=g.zoom;
  g.view=Math.hypot(W,H)/2/z;
  c.setTransform(r,0,0,r,0,0);
  const m=g.cam,k=ease(8,dt);
  m.x+=(p.x+p.vx*.25-m.x)*k;m.y+=(p.y+p.vy*.25-m.y)*k;
  g.tf={z,W,H,x:m.x,y:m.y};
  c.translate(W/2+rnd(-1,1)*g.shake,H/2+rnd(-1,1)*g.shake);c.scale(z,z);c.translate(-m.x,-m.y);
  const w=W/z,h=H/z,S=480,tile=roadTile();
  for(let x=Math.floor((m.x-w/2-30)/S)*S;x<m.x+w/2+30;x+=S)for(let y=Math.floor((m.y-h/2-30)/S)*S;y<m.y+h/2+30;y+=S)c.drawImage(tile,x,y,S+1,S+1);
  const seen=o=>Math.abs(o.x-m.x)<w/2+120&&Math.abs(o.y-m.y)<h/2+120; // skip what is off screen
  g.puffs.forEach(f=>{if(f.type==='smoke'&&seen(f))glow(c,'smoke',f.x,f.y,f.r,.32*f.l/f.max);});
  c.globalCompositeOperation='lighter';
  g.puffs.forEach(f=>{if(!seen(f))return;const q=f.l/f.max;
    if(f.type==='fire')glow(c,q>.7?'hot':q>.35?'fire':'ember',f.x,f.y,f.r,q*.9);
    else if(f.type==='spark'){c.strokeStyle=`rgba(255,${Math.round(100+140*q)},60,${q})`;c.lineWidth=1.5;c.beginPath();c.moveTo(f.x,f.y);c.lineTo(f.x-f.vx*.03,f.y-f.vy*.03);c.stroke();}
  });
  c.globalCompositeOperation='source-over';
  g.items.forEach(i=>{if(!seen(i))return;const [col,,name]=ITEMS[i.type],coin=i.type==='coin',R=coin?15:25+Math.sin(g.time*6)*2;
    c.fillStyle=coin?col:'#141722';c.beginPath();c.arc(i.x,i.y,R,0,7);c.fill();
    c.strokeStyle=col;c.lineWidth=3;c.stroke();c.fillStyle=coin?'#6b4a00':col;icon(c,name,i.x,i.y,coin?17:27);});
  g.obs.forEach(b=>{if(!seen(b))return;c.save();c.translate(b.x,b.y);
    c.fillStyle='rgba(0,0,0,.35)';c.beginPath();c.ellipse(9,11,b.r,b.r*.85,0,0,7);c.fill();
    if(b.type==='tyre'){c.rotate(g.time*9+b.seed);c.fillStyle='#101114';c.beginPath();c.arc(0,0,b.r,0,7);c.fill();
      c.strokeStyle='#3a3d44';c.lineWidth=4;for(let n=0;n<10;n++){const a=n*.628;c.beginPath();c.moveTo(Math.cos(a)*b.r*.72,Math.sin(a)*b.r*.72);c.lineTo(Math.cos(a+.2)*b.r,Math.sin(a+.2)*b.r);c.stroke();}
      c.fillStyle='#9aa0aa';c.beginPath();c.arc(0,0,b.r*.5,0,7);c.fill();c.fillStyle='#33363d';for(let n=0;n<5;n++){c.beginPath();c.arc(Math.cos(n*1.257)*b.r*.28,Math.sin(n*1.257)*b.r*.28,3,0,7);c.fill();}
    }else if(b.type==='rock'){c.rotate(b.seed);
      c.fillStyle='#7d786f';
      c.beginPath();for(let n=0;n<8;n++){const R=b.r*(.82+.26*Math.abs(Math.sin(n*2.7+b.seed)));c.lineTo(Math.cos(n*.785)*R,Math.sin(n*.785)*R);}c.closePath();c.fill();c.strokeStyle='#22201d';c.lineWidth=2;c.stroke();
    }else{c.rotate((b.x+b.y)/40);c.fillStyle='#d4241f';c.beginPath();c.arc(0,0,b.r,0,7);c.fill();c.strokeStyle='#ffd23f';c.lineWidth=4;c.beginPath();c.arc(0,0,b.r*.65,0,7);c.stroke();c.fillStyle='#ffd23f';icon(c,'fire',0,0,15);}
    c.restore();});
  [p,...g.cops].forEach((o,i)=>{
    if(!seen(o))return;
    if(Q().fancy){c.globalCompositeOperation='lighter';
      glow(c,i?(Math.floor(g.time*8)%2?'red':'blue'):'lamp',o.x,o.y,i?80:70,i?.3:.16);
      c.globalCompositeOperation='source-over';}
    c.save();c.translate(o.x+7,o.y+10);c.rotate(o.a);c.scale(o.sc,o.sc);
    c.fillStyle='rgba(0,0,0,.4)';c.beginPath();c.roundRect(-27,-15,55,30,11);c.fill();c.restore();
  });
  g.cops.forEach(o=>{if(seen(o))drawCar(c,o,TYPES[o.kind].col,true,g.time);});
  g.fx=(g.fx||0)+((p.boosting?1:0)-(g.fx||0))*ease(8,dt);
  c.globalAlpha=1;
  drawCar(c,p,PAINTS[g.paint].col,false,g.time);
  if(g.fx>.05){ // speed lines
    c.save();c.setTransform(r,0,0,r,0,0);
    const R=Math.hypot(W,H)/2,v=Math.hypot(p.vx,p.vy)||1,dx=p.vx/v,dy=p.vy/v,now=performance.now()/1000;
    c.strokeStyle=`rgba(200,225,255,${g.fx*.25})`;c.lineWidth=1.5;c.beginPath();
    for(let n=0;n<(Q().fancy?24:12);n++){const side=((n*97)%100/100-.5)*R*2,along=R-((now*(1500+n*37)+n*211)%(R*2)),x=W/2-dy*side+dx*along,y=H/2+dx*side+dy*along,L=60+(n*53)%110;
      c.moveTo(x,y);c.lineTo(x-dx*L,y-dy*L);}
    c.stroke();c.restore();}
  c.save();c.setTransform(r,0,0,r,0,0);
  g.cops.forEach(o=>{
    const sx=(o.x-m.x)*z+W/2,sy=(o.y-m.y)*z+H/2;
    if(sx>0&&sx<W&&sy>0&&sy<H)return;
    const dx=sx-W/2,dy=sy-H/2,k=Math.min((W/2-28)/(Math.abs(dx)||1),(H/2-(dy<0?110:140))/(Math.abs(dy)||1));
    const near=Math.max(0,1-Math.hypot(o.x-p.x,o.y-p.y)/2400),size=.8+near*.8+(near>.45?Math.sin(g.time*14)*.12:0);
    c.save();c.translate(W/2+dx*k,H/2+dy*k);c.rotate(Math.atan2(dy,dx));c.scale(size,size);
    c.fillStyle='#ff2b3d';c.strokeStyle='#fff';c.lineWidth=2;
    c.beginPath();c.moveTo(16,0);c.lineTo(-9,-12);c.lineTo(-3,0);c.lineTo(-9,12);c.closePath();c.fill();c.stroke();c.restore();
  });
  c.restore();
  if(g.shield>0){c.strokeStyle='rgba(95,240,255,.8)';c.lineWidth=4;c.beginPath();c.arc(p.x,p.y,38,0,7);c.stroke();}
  c.fillStyle='#fff';g.shells.forEach(b=>{c.beginPath();c.arc(b.x,b.y,6,0,7);c.fill();});
  g.debris.forEach(d=>{c.save();c.translate(d.x,d.y);c.rotate(d.a);c.globalAlpha=Math.min(1,d.l);c.fillStyle=d.col;c.fillRect(-d.w/2,-2,d.w,4);c.restore();});
  g.rings.forEach(x=>{c.globalAlpha=x.l*2;c.strokeStyle=x.col;c.lineWidth=5;c.beginPath();c.arc(x.x,x.y,20+(.5-x.l)*240,0,7);c.stroke();});
  g.hits=g.hits.filter(h=>(h.l-=dt)>0);
  g.hits.forEach(h=>{const q=h.l/.3,R=25+(1-q)*70;c.save();c.translate(h.x,h.y);c.globalCompositeOperation='lighter';
    glow(c,'hot',0,0,R,q);c.strokeStyle=`rgba(255,240,200,${q})`;c.lineWidth=4*q+1;
    for(let n=0;n<10;n++){const a=n*.628+(n%2)*.2,L=R*(n%2?1:1.5);c.beginPath();c.moveTo(Math.cos(a)*R*.4,Math.sin(a)*R*.4);c.lineTo(Math.cos(a)*L,Math.sin(a)*L);c.stroke();}
    c.restore();});
  g.flash-=dt;if(g.flash>0){c.globalCompositeOperation='lighter';glow(c,'hot',p.x,p.y,45,g.flash*5);c.globalCompositeOperation='source-over';}
  g.floats.forEach(x=>{c.globalAlpha=Math.min(1,x.l*2);c.fillStyle=x.col;c.font=`700 ${Math.round(18/z)}px Barlow,sans-serif`;c.textAlign='center';c.fillText(x.text,x.x,x.y-50-(1-x.l)*50);});
  c.globalAlpha=1;

}

function makeCard(g,best){
  const cv=document.createElement('canvas');cv.width=1080;cv.height=1350;const c=cv.getContext('2d');
  const col=PAINTS[g.paint].col[1];
  c.fillStyle='#0d1020';c.fillRect(0,0,1080,1350);
  const halo=(x,y,r,color)=>{const q=c.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,color);q.addColorStop(1,'transparent');c.fillStyle=q;c.fillRect(0,0,1080,1350);};
  halo(930,180,650,'rgba(255,60,90,.38)');halo(120,900,700,'rgba(40,120,255,.34)');
  const text=(t,x,y,size,color,align='left',font='Barlow',w=700)=>{c.fillStyle=color;c.textAlign=align;c.font=`${w} ${size}px '${font}',sans-serif`;c.fillText(t,x,y);};
  text('Drift Police Chase',80,120,56,'#fff','left','Racing Sans One',400);
  text('Survival time',80,270,42,'#aab3cf','left','Barlow',500);
  const grad=c.createLinearGradient(80,0,800,0);grad.addColorStop(0,'#fff');grad.addColorStop(1,'#ffcb30');
  text(fmt(g.time),72,470,230,grad,'left','Racing Sans One',400);
  c.save();c.translate(650,700);c.rotate(-.32);
  [-60,0,60].forEach((y,n)=>{const q=c.createLinearGradient(-750,0,-100,0);q.addColorStop(0,'transparent');q.addColorStop(1,n===1?col:'rgba(255,255,255,.45)');
    c.fillStyle=q;c.fillRect(-750,y-(n===1?14:4),650,n===1?28:8);});
  c.scale(7,7);drawCar(c,{x:0,y:0,a:0,sc:1,boosting:true,bare:true},PAINTS[g.paint].col,false,0);c.restore();
  [['Coins',num(g.coins)],['My best',fmt(best)]].forEach(([label,v],n)=>{
    const x=80+n*470;c.fillStyle='rgba(255,255,255,.09)';c.strokeStyle='rgba(255,255,255,.18)';c.lineWidth=2;
    c.beginPath();c.roundRect(x,940,450,190,32);c.fill();c.stroke();
    text(String(v),x+225,1040,62,'#fff','center');text(label,x+225,1095,32,'#aab3cf','center','Barlow',500);});
  c.fillStyle='#fff';c.beginPath();c.roundRect(80,1180,920,110,55);c.fill();
  text('Can you escape longer?',540,1252,48,'#0d1020','center');
  return cv;
}

function ShareCard({game,best}){
  const [url,setUrl]=useState(null),[note,setNote]=useState(''),blob=useRef(null);
  useEffect(()=>{const cv=makeCard(game,best);setUrl(cv.toDataURL('image/png'));cv.toBlob(b=>blob.current=b);},[best]);
  const text=`I survived ${fmt(game.time)} in Drift Police Chase. Can you beat me?`;
  const share=async()=>{
    try{const file=new File([blob.current],'my-escape.png',{type:'image/png'});await navigator.share({files:[file],text});}
    catch(e){if(e.name!=='AbortError')setNote('Sharing is blocked here. Save the image and post it.');}
  };
  const saveImg=async()=>{
    try{
      const d=window.claude&&window.claude.use?await window.claude.use('downloads'):null;
      if(d)await d.save({filename:'my-escape.png',data:blob.current});
      else{const a=document.createElement('a');a.href=url;a.download='my-escape.png';a.click();setNote('If nothing saved, press and hold the card.');}
    }catch{setNote('Not saved. Press and hold the card, or take a screenshot.');}
  };
  return <div className="w-full flex-1 min-h-0 flex flex-col items-center gap-3">
    {url&&<img src={url} alt={text} className="max-h-[50vh] max-w-full" style={{WebkitTouchCallout:'default'}}/>}
    <div className="flex gap-3">
      <button onClick={share} className="bg-sky-600 px-5 py-2 rounded font-bold"><i className="fa-solid fa-share-nodes mr-2"></i>Share</button>
      <button onClick={saveImg} className="bg-emerald-600 px-5 py-2 rounded font-bold"><i className="fa-solid fa-download mr-2"></i>Save image</button></div>
    {note&&<p className="text-sm">{note}</p>}</div>;
}

const sfx={muted:false,
  init(){
    if(this.a){this.a.resume();return;}
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    const a=this.a=new AC();this.out=a.createGain();this.out.gain.value=this.muted?0:.6;this.out.connect(a.destination);
    this.noise=a.createBuffer(1,a.sampleRate,a.sampleRate);const d=this.noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    this.engG=a.createGain();this.engG.gain.value=0;this.engG.connect(this.out);
    this.lp=a.createBiquadFilter();this.lp.type='lowpass';this.lp.Q.value=1.2;this.lp.connect(this.engG);
    const shaper=a.createWaveShaper(),curve=new Float32Array(512);for(let i=0;i<512;i++)curve[i]=Math.tanh((i/256-1)*2.5);shaper.curve=curve;shaper.connect(this.lp);
    const pulse=a.createGain();pulse.gain.value=.75;pulse.connect(shaper);
    this.oscs=[[.5,'sawtooth',.5],[1,'sawtooth',.55],[1.5,'triangle',.3],[2.01,'square',.12]].map(([mul,type,vol])=>{
      const o=a.createOscillator(),v=a.createGain();o.type=type;v.gain.value=vol;o.connect(v).connect(pulse);o.start();return{o,mul};});
    this.lfo=a.createOscillator();const depth=a.createGain();depth.gain.value=.25;this.lfo.connect(depth).connect(pulse.gain);this.lfo.start();
    const loopNoise=(type,freq,Q,to)=>{const n=a.createBufferSource(),fl=a.createBiquadFilter(),v=a.createGain();n.buffer=this.noise;n.loop=true;
      fl.type=type;fl.frequency.value=freq;fl.Q.value=Q;v.gain.value=0;n.connect(fl).connect(v).connect(to);n.start();return v;};
    this.intake=loopNoise('bandpass',600,.8,this.engG);this.road=loopNoise('lowpass',500,.5,this.out);
    const sq=a.createBufferSource();sq.buffer=this.noise;sq.loop=true;const bp=a.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1150;bp.Q.value=7;
    this.sqG=a.createGain();this.sqG.gain.value=0;sq.connect(bp).connect(this.sqG).connect(this.out);sq.start();
  },
  drive(on,g){if(!this.a)return;const t=this.a.currentTime;
    const sp=g.p.sp,shifts=[0,280,500,700,920,1500];let gear=0;while(gear<4&&sp>shifts[gear+1])gear++;
    const into=Math.min(1,(sp-shifts[gear])/(shifts[gear+1]-shifts[gear]));
    const rev=g.count>0?.12+Math.max(0,Math.sin(g.count*7))*.45:(gear?.45:.15)+into*(gear?.55:.85);
    const hz=38+rev*95+gear*4+(g.boosting?22:0);
    this.oscs.forEach(({o,mul})=>o.frequency.setTargetAtTime(hz*mul,t,.045));
    this.lfo.frequency.setTargetAtTime(hz/4,t,.045);
    this.lp.frequency.setTargetAtTime(250+rev*1100+(g.boosting?700:0),t,.06);
    this.intake.gain.setTargetAtTime(on?rev*(g.boosting?.9:.35):0,t,.06);
    this.road.gain.setTargetAtTime(on?Math.min(.14,sp/5000):0,t,.1);
    this.engG.gain.setTargetAtTime(on?.13+rev*.09:0,t,.05);
    this.sqG.gain.setTargetAtTime(on&&g.drifting&&g.p.sp>200?.09:0,t,.06);},
  tone(f1,f2,len,type,vol,delay=0){const a=this.a;if(!a)return;const t=a.currentTime+delay,o=a.createOscillator(),v=a.createGain();
    o.type=type;o.frequency.setValueAtTime(f1,t);o.frequency.exponentialRampToValueAtTime(f2,t+len);
    v.gain.setValueAtTime(vol,t);v.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(v).connect(this.out);o.start(t);o.stop(t+len);},
  burst(freq,len,vol){const a=this.a;if(!a)return;const t=a.currentTime,n=a.createBufferSource(),lp=a.createBiquadFilter(),v=a.createGain();
    n.buffer=this.noise;lp.type='lowpass';lp.frequency.value=freq;v.gain.setValueAtTime(vol,t);v.gain.exponentialRampToValueAtTime(.001,t+len);
    n.connect(lp).connect(v).connect(this.out);n.start(t);n.stop(t+len);},
  coin(n=0){const f=990*Math.pow(1.06,Math.min(n,18));this.tone(f,f,.08,'square',.12);this.tone(f*1.5,f*1.5,.16,'square',.12,.07);},
  pickup(){this.tone(400,1200,.25,'triangle',.3);},
  whoosh(){this.burst(1800,.6,.55);this.tone(120,520,.5,'sawtooth',.12);},
  hit(){this.burst(2600,.25,.9);this.tone(160,40,.3,'sine',.9);},
  boom(){this.burst(900,.8,1);this.tone(90,30,.7,'sine',.8);},
  over(){this.tone(440,110,.9,'sawtooth',.25);}
};

let flying=0;
function flyCoin(x,y){
  const box=document.getElementById('coinbox');if(!box||flying>=4)return;
  flying++;
  const r=box.getBoundingClientRect(),el=document.createElement('div');
  el.style.cssText=`position:fixed;left:0;top:0;width:20px;height:20px;border-radius:50%;background:#ffc928;border:3px solid #a87400;z-index:30;pointer-events:none`;
  document.body.appendChild(el);
  const ex=r.right-30,ey=r.top+4;
  el.animate([{transform:`translate(${x}px,${y}px) scale(1)`},{transform:`translate(${x+rnd(-50,50)}px,${y-60}px) scale(1.5)`,offset:.3},{transform:`translate(${ex}px,${ey}px) scale(.7)`}],
    {duration:650,easing:'ease-in',fill:'forwards'}).onfinish=()=>{flying--;el.remove();box.animate([{transform:'scale(1.3)',color:'#ffc928'},{transform:'scale(1)'}],220);};
}

function effects(g){
  g.ev.splice(0).forEach(e=>{
    if(e.type==='coin'){const t=g.tf;if(t)flyCoin((e.x-t.x)*t.z+t.W/2,(e.y-t.y)*t.z+t.H/2);if(!e.quiet)sfx.coin(e.chain);return;}
    sfx[e.type]();
    if(e.type==='hit'&&e.hurt){
      const red=document.getElementById('hurt');if(red)red.animate([{opacity:1},{opacity:0}],600);
      const root=document.getElementById('root');root.animate([0,-14,12,-9,7,-4,0].map(v=>({transform:`translate(${v}px,${v/2}px)`})),380);
      if(navigator.vibrate)navigator.vibrate(120);
    }
  });
}

function App(){
  
  const cv=useRef(),game=useRef(fresh()),keys=useRef({}),mode=useRef('menu');
  const [screen,setScreen]=useState('menu');
  const [hud,setHud]=useState(fresh());
  const [account,setAccount]=useState({profile:DEFAULTS,user:null,error:''});
  const {profile,user,error}=account,live=useRef(profile);live.current=profile;
  useEffect(()=>watchProfile(setAccount),[]);
  useEffect(()=>{sfx.muted=!profile.sound;if(sfx.out)sfx.out.gain.value=profile.sound?.6:0;
    if(mode.current==='menu')game.current.paint=PAINTS[profile.paint]?profile.paint:0;},[profile]);
  const steerTouch=(id,side)=>{
    const t=keys.current.touches||(keys.current.touches=new Map());
    if(side)t.set(id,side);else t.delete(id);
    const last=[...t.values()].pop(); // the newest finger wins
    keys.current.left=last==='left';keys.current.right=last==='right';
  };
  const go=m=>{mode.current=m;setScreen(m);keys.current={};};
  const start=()=>{sfx.init();game.current=fresh();game.current.paint=PAINTS[live.current.paint]?live.current.paint:0;game.current.prevBest=live.current.best;
    sfx.tone(520,520,.18,'square',.2);setHud({...game.current});go('play');};

  useEffect(()=>{
    let id,last=performance.now(),tick=0,avg=16,held=0,heard=0,was='';
    const loop=now=>{
      const ms=now-last,dt=Math.max(0,Math.min(.05,ms/1000));last=now;
      const g=game.current;
      if(mode.current==='play'&&g.count>0){
        const before=Math.ceil(g.count);g.count-=dt;const n=Math.ceil(g.count);
        if(n!==before){const hz=n>0?520:1040;sfx.tone(hz,hz,n>0?.18:.5,'square',.2);setHud({...g});}
      } else if(mode.current==='play'){
        // short physics steps keep movement even when a frame arrives late
        const steps=Math.max(1,Math.ceil(dt*60-.2)),h=dt/steps;
        for(let i=0;i<steps&&g.p.hp>0;i++){
          const slow=g.stop>0;if(slow)g.stop=Math.min(g.stop,.06)-h;
          update(g,keys.current,slow?h*.5:h);
        }
        tick+=dt;effects(g);
        g.beat-=dt;
        if(g.beat<=0){const low=g.p.hp<=30;g.beat=low?.7:.56-g.stars*.06;
          sfx.tone(low?75:120,40,.14,'sine',low?.8:.45);if(low)sfx.tone(65,35,.14,'sine',.6,.18);else if(g.stars>2)sfx.tone(1600,900,.04,'square',.05,g.beat/2);}
        if(g.p.hp<=0){
          g.p.hp=0;sfx.over();submitRun(Math.floor(g.time*10)/10,scoreOf(g),g.coins).catch(e=>setAccount(a=>({...a,error:'Score not saved: '+e.message})));
          setHud({...g});go('over');
        } else if(tick>.15){tick=0;setHud({...g});}
        // if frames stay slow for 2 seconds, lower the quality one step
        if(ms<200){avg+=(ms-avg)*.05;held=avg>22?held+dt:0;if(held>2&&level<LEVELS.length-1){level++;held=0;avg=16;}}
      }
      if(mode.current!==was||now-heard>50){was=mode.current;heard=now;sfx.drive(was==='play',g);}
      // menus cover or freeze the game, so only draw while playing (or after a resize)
      const el=cv.current;
      if(mode.current==='play'||Math.abs(el.width-el.clientWidth*Math.min(devicePixelRatio||1,Q().res))>1)render(el,g,dt);
      id=requestAnimationFrame(loop);
    };
    id=requestAnimationFrame(loop);
    const map={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'drift',ArrowUp:'boost',ArrowDown:'brake',KeyS:'brake',KeyW:'boost',ShiftLeft:'boost'};
    const key=v=>e=>{
      if(e.target.tagName==='INPUT')return;
      if(map[e.code]){e.preventDefault();keys.current[map[e.code]]=v;}
      if(v&&!e.repeat&&e.code==='Enter'&&mode.current==='over'){e.preventDefault();start();}
      if(v&&!e.repeat&&(e.code==='KeyP'||e.code==='Escape')){
        if(mode.current==='play')go('pause');else if(mode.current==='pause')go('play');
      }
    };
    const dn=key(true),up=key(false),blur=()=>{keys.current={};if(mode.current==='play')go('pause');};
    addEventListener('keydown',dn);addEventListener('keyup',up);addEventListener('blur',blur);
    return()=>{cancelAnimationFrame(id);removeEventListener('keydown',dn);removeEventListener('keyup',up);removeEventListener('blur',blur);};
  },[]);

  const Btn=(name,icon,label,color,size)=>{
    const set=v=>e=>{e.preventDefault();keys.current[name]=v;};
    return <button aria-label={label} onPointerDown={set(true)} onPointerUp={set(false)} onPointerCancel={set(false)} onPointerLeave={set(false)} onContextMenu={e=>e.preventDefault()}
      className={`${size} ${color} rounded-full border-2 border-white/50 text-white font-bold text-xs shadow-lg active:scale-90 transition-transform`}><i className={`fa-solid ${icon} text-xl block mb-1`}></i>{label}</button>;
  };
  const Bar=({icon,v,color})=><div className="flex items-center gap-2 text-white"><i className={`fa-solid ${icon}`}></i>
    <div className="w-28 h-2 rounded bg-black/50 overflow-hidden"><div className={`h-full transition-all duration-200 ${color}`} style={{width:v+'%'}}></div></div></div>;
  const speed=Math.round(Math.hypot(hud.p.vx,hud.p.vy)*.6);

  return <div className="relative w-full h-full">
    <canvas ref={cv} onPointerDown={()=>{const n=Date.now();if(n-(keys.current.last||0)<300)game.current.tap=1;keys.current.last=n;}} className="w-full h-full block"></canvas>
    {/* colour tint and dark edges: a fixed layer costs far less than repainting them every frame */}
    <div className="absolute inset-0 pointer-events-none" style={{background:'radial-gradient(ellipse at center,transparent 45%,rgba(5,8,25,.55)),linear-gradient(135deg,rgba(255,140,60,.08),rgba(20,110,255,.1))'}}></div>
    {screen!=='menu'&&<React.Fragment>
      {screen==='play'&&<div className="absolute inset-0" onContextMenu={e=>e.preventDefault()}
        onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);steerTouch(e.pointerId,e.clientX<e.currentTarget.clientWidth/2?'left':'right');}}
        onPointerMove={e=>{if(keys.current.touches?.has(e.pointerId))steerTouch(e.pointerId,e.clientX<e.currentTarget.clientWidth/2?'left':'right');}}
        onPointerUp={e=>steerTouch(e.pointerId)} onPointerCancel={e=>steerTouch(e.pointerId)}></div>}
      <div id="hurt" className="absolute inset-0 pointer-events-none opacity-0" style={{boxShadow:'inset 0 0 90px 40px rgba(255,0,30,.85)',background:'rgba(255,0,30,.18)'}}></div>
      <div className="absolute top-3 w-full text-center text-white pointer-events-none">
        <div className="race text-5xl tabular-nums">{fmt(hud.time)}</div>
        <div className="mx-auto mt-1 w-40 h-3 rounded-full bg-black/50 overflow-hidden"><div className={`h-full ${hud.p.hp<=30?'bg-red-500':'bg-green-500'}`} style={{width:Math.max(0,hud.p.hp)+'%'}}></div></div>
        {hud.prevBest>0&&<div className="text-xs font-bold mt-1">{hud.time>hud.prevBest?'New record!':(hud.prevBest-hud.time).toFixed(1)+'s to beat your best'}</div>}</div>
      <div id="coinbox" className="absolute top-3 right-3 bg-black/50 rounded-full px-3 py-1 text-white font-bold"><i className="fa-solid fa-coins text-amber-300 mr-2"></i>{num(hud.coins)}</div>
      <div className="absolute top-3 left-3 flex gap-2 text-white">
        <button aria-label="Pause" className="w-9 h-9 rounded-full bg-black/50" onClick={()=>go(screen==='pause'?'play':'pause')}><i className="fa-solid fa-pause"></i></button>
        <button aria-label="Sound" className="w-9 h-9 rounded-full bg-black/50" onClick={()=>saveProfile({sound:!profile.sound})}><i key={String(profile.sound)} className={`fa-solid ${profile.sound?'fa-volume-high':'fa-volume-xmark'}`}></i></button></div>
      {(hud.count>0||hud.time<.7)&&screen!=='over'&&<div key={Math.ceil(hud.count)} className="race absolute top-1/4 w-full text-center text-8xl text-amber-300 pointer-events-none animate-bounce">{hud.count>0?Math.ceil(hud.count):'GO!'}</div>}
      {hud.msg&&hud.time-hud.msg.t<1.5&&<div className="race absolute top-1/3 w-full text-center text-2xl text-white pointer-events-none">{hud.msg.text}</div>}
      {screen==='play'&&hud.p.hp<=30&&<div className="absolute inset-0 pointer-events-none animate-pulse" style={{boxShadow:'inset 0 0 80px 25px rgba(255,0,30,.7)'}}></div>}
      {screen==='play'&&['left','right'].map(side=>{const L=side==='left';
        const hold=name=>{const set=v=>e=>{e.preventDefault();keys.current[name]=v;};
          return {onPointerDown:set(true),onPointerUp:set(false),onPointerCancel:set(false),onPointerLeave:set(false),onContextMenu:e=>e.preventDefault()};};
        return <div key={side} className={`absolute flex flex-col items-center gap-3 ${L?'left-3':'right-3'}`} style={{bottom:'calc(16px + env(safe-area-inset-bottom, 0px))'}}>
          <button aria-label={`Boost, ${side}`} {...hold(L?'bl':'br')} className="w-16 h-16 rounded-full border-4 border-white/70 text-white text-xl font-bold active:scale-90 transition-transform"
            style={{background:`conic-gradient(${hud.empty?'#6b7280':'#f97316'} ${hud.nitro}%,#1f2937 0)`}}><i className="fa-solid fa-fire block"></i><span className="block text-[10px]">BOOST</span></button>
          <button aria-label="Drift" {...hold(L?'dl':'dr')} className="w-24 h-24 rounded-full border-4 border-white/70 bg-red-700/90 text-white text-3xl font-bold active:scale-90 transition-transform">
            <i className={`fa-solid ${'fa-rotate'} block`}></i><span className="block text-xs">DRIFT</span></button>
        </div>;})}
    </React.Fragment>}
    {screen!=='play'&&<Menu screen={screen} profile={profile} user={user} error={error} paints={PAINTS} drawCar={drawCar} hud={hud} fmt={fmt}
      onStart={start} onResume={()=>go('play')} onHome={()=>{game.current=fresh();game.current.paint=profile.paint;go('menu');}}>
      <ShareCard game={hud} best={profile.best}/></Menu>}
  </div>;
}
export default App;