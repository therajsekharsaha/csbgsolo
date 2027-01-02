import React,{useRef,useState,useEffect} from 'react';
import Menu,{num} from './Menu.jsx';
import {playMusic} from './music.js';
import {startRadio,stopRadio,muteRadio,setVoice,watchRadio,onRadio,blip} from './radio.js';
import {submitRun,saveProfile,watchProfile,startDuel,winDuel,loseDuel,DEFAULTS} from './firebase.js';
const scoreOf=g=>Math.floor(g.time*10)+g.coins+g.wrecks*100;
const rnd=(a,b)=>a+Math.random()*(b-a);
const fmt=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0');
const TYPES={
 police:{name:'Police',from:0,hp:100,v:860,turn:2.7,sc:1,dmg:12,col:['#07080c','#2a3040']},
 interceptor:{name:'Interceptor',from:20,hp:110,v:950,turn:2.9,sc:1,dmg:14,col:['#2a0750','#8b35e0']},
 racer:{name:'Street racer',from:40,hp:120,v:1030,turn:3.1,sc:.95,dmg:16,col:['#0f4a1c','#39e05a']},
 hyper:{name:'Hypercar',from:60,hp:130,v:1100,turn:3.3,sc:.95,dmg:18,col:['#7a7f8c','#f2f5ff']},
 rocket:{name:'Rocket car',from:90,hp:100,v:1190,turn:3,sc:.95,dmg:20,col:['#8a2f00','#ff8a1f']}};
const ITEMS={repair:['#2ee67a','Repair','wrench'],nitro:['#2f9bff','Nitro','bolt'],shield:['#5ff0ff','Shield','shield-halved'],bomb:['#ff4fa3','Bomb','bomb'],coin:['#ffc928','+10','coins'],magnet:['#ff5a5f','Magnet','magnet'],freeze:['#9fd8ff','Freeze','snowflake'],oil:['#b98cff','Oil slick','droplet']};
const POWERS=['repair','nitro','shield','bomb','magnet','freeze','oil'];
const paths={};
function icon(c,name,x,y,size){
  if(!paths[name]){const d=window.FontAwesome&&window.FontAwesome.findIconDefinition({prefix:'fas',iconName:name});if(!d)return;paths[name]=[d.icon[0],d.icon[1],new Path2D(d.icon[4])];}
  const [w,h,p]=paths[name],k=size/Math.max(w,h);c.save();c.translate(x-w*k/2,y-h*k/2);c.scale(k,k);c.fill(p);c.restore();
}
const RANKS=[['#b3121f','#ff4a3d'],['#b86a00','#ffc02e'],['#00695c','#19e0b8'],['#0d47a1','#3fa9ff'],['#5b0f8a','#e255ff']];
const PAINTS=[{name:'Red',cost:0,col:['#8e0c18','#ff4538']},{name:'Blue',cost:300,col:['#0a2f75','#2f8fff']},{name:'Gold',cost:900,col:['#8a5a00','#ffcb30']},{name:'Black',cost:2000,col:['#000000','#4a4d5a']}];
// the chosen paint for the player's car
const dress=(g,profile)=>{g.paint=PAINTS[profile.paint]?profile.paint:0;};
const MISSIONS=[['got',15,'coins'],['wrecks',3,'wrecks'],['picks',6,'pickups'],['got',40,'coins'],['wrecks',8,'wrecks']];
const say=(g,x,y,text,col)=>g.floats.push({x,y,text,col,l:1});
// Shouts are tied to what just happened. rank: a bigger moment may cut off a smaller one. wait: seconds before that moment can shout again.
const SHOUTS={
  chain:{rank:5,wait:15,col:'#39ff88',big:true,say:['Untouchable!','King of the road!','Who can stop me?','Bow down!']},
  trap:{rank:4,wait:12,col:'#ffcb30',big:true,say:['Played you!','Outsmarted!','Do your homework!','Too easy!']},
  double:{rank:4,wait:12,col:'#ff5a5f',big:true,say:['Two for one!','Boss mode!','Know my name!']},
  danger:{rank:4,wait:12,col:'#ff3b3b',say:['Not today!','Still standing!','Is that all?']},
  wreck:{rank:3,wait:14,col:'#ff8a1f',say:['Sit down!','Next!','Sorry, not sorry!']},
  swarm:{rank:3,wait:18,col:'#ff66c4',say:['All this for me?','Come get some!','Party time!']},
  hit:{rank:2,wait:10,col:'#ff6b4a',say:['Big mistake!','You’ll pay!','Just a scratch!']},
  near:{rank:2,wait:12,col:'#c58bff',say:['Too slow!','Not even close!','Nice try!']},
  drift:{rank:1,wait:10,col:'#5ff0ff',say:['Pure style!','Own the street!','Watch and learn!']},
  jump:{rank:3,wait:6,col:'#ff8a1f',big:true,say:['Big air!','Flying!','Hot wheels!']},
  boost:{rank:1,wait:14,col:'#7db4ff',say:['Eat my dust!','Bye bye!','Catch me if you can!']}};
const shout=(g,kind)=>{
  const S=SHOUTS[kind],last=g.praise,age=last?g.time-last.t:99;
  if(g.time<(g.wait[kind]||0))return;
  if(age<(S.rank>last?.rank?2.5:7))return; // keep quiet time between shouts
  const pool=S.say.filter(x=>x!==g.said[kind]),text=pool[Math.floor(Math.random()*pool.length)];
  g.said[kind]=text;g.wait[kind]=g.time+S.wait;g.dirty=true;
  g.praise={t:g.time,text,col:S.col,big:!!S.big,rank:S.rank};
};
// camera slam: zooms in and gets knocked in the direction of the impact
const slam=(g,power,x=0,y=0)=>{g.punch=Math.min(1,Math.max(g.punch||0,power));g.kx=x*power*120;g.ky=y*power*120;};
// every knock leaves a mark: a scratch, and now and then a dent
const scratch=o=>{
  const d=o.dents?.[o.dents.length-1],x=d?d.x*.8+rnd(-3,3):rnd(-19,18),y=d?d.y*.8+rnd(-2,2):rnd(-10,10),a=rnd(-.6,.6),len=rnd(5,11);
  (o.marks=o.marks||[]).push({x,y,dx:Math.cos(a)*len/2,dy:Math.sin(a)*len/2,dent:Math.random()<.35});
  if(o.marks.length>6)o.marks.shift();
};
// a crumple on the side that was actually hit
function dent(o,fx,fy){
  const dx=fx-o.x,dy=fy-o.y,cs=Math.cos(o.a),sn=Math.sin(o.a),lx=dx*cs+dy*sn,ly=dy*cs-dx*sn;
  const k=1/Math.max(Math.abs(lx)/24,Math.abs(ly)/12,.001);
  const hx=lx*k,hy=ly*k;
  if(Math.abs(hx)>12){const end=hx>0?'f':'r',b=o.broken={...o.broken};
    if(hy<4)b[end+'l']=true;if(hy>-4)b[end+'r']=true;} // dead centre takes out both
  (o.dents=o.dents||[]).push({x:lx*k+rnd(-3,3),y:ly*k+rnd(-2,2),r:rnd(6,9),seed:rnd(0,7)});
  if(o.dents.length>5)o.dents.shift();
}
// glass, paint and trim that burst off a crash, drop and stay on the road
function shatter(g,x,y,...cols){
  for(let n=0,N=Q().lite?14:30;n<N;n++){const glass=n%2===0,a=rnd(0,7),v=rnd(40,330);
    g.debris.push({x,y,z:rnd(6,22),vz:rnd(60,260),vx:Math.cos(a)*v,vy:Math.sin(a)*v,a:rnd(0,7),va:rnd(-16,16),glass,w:glass?rnd(2,5):rnd(4,10),col:glass?'#cfefff':cols[n%cols.length],l:rnd(3,6)});}
}
function drawDamage(c,o){
  if(o.dents)for(const d of o.dents){
    c.save();c.translate(d.x,d.y);
    const shape=R=>{c.beginPath();for(let n=0;n<9;n++){const a=n*.698+d.seed,r=R*(n%2?.5:1+.25*Math.sin(n*3+d.seed));c.lineTo(Math.cos(a)*r,Math.sin(a)*r);}c.closePath();};
    c.fillStyle='rgba(8,8,10,.85)';shape(d.r);c.fill(); // crushed hole
    c.strokeStyle='#c3cad6';c.lineWidth=1;c.stroke(); // bare torn metal
    c.fillStyle='#3b3f48';shape(d.r*.45);c.fill();
    c.strokeStyle='rgba(0,0,0,.7)';c.beginPath();for(let n=0;n<3;n++){const a=d.seed+n*2.1;c.moveTo(0,0);c.lineTo(Math.cos(a)*d.r*1.7,Math.sin(a)*d.r*1.7);}c.stroke();
    c.restore();
  }
  const out=o.broken||{};
  for(const [key,x,y] of [['fl',22,-8],['fr',22,8],['rl',-22.7,-6.5],['rr',-22.7,6.5]])if(out[key]){
    c.fillStyle='#0b0c10';c.beginPath();c.ellipse(x,y,3.2,2.8,0,0,7);c.fill();
    c.strokeStyle='#8d96a8';c.lineWidth=.6;c.beginPath();c.moveTo(x-2,y-2);c.lineTo(x+1,y);c.lineTo(x-1,y+2);c.moveTo(x+1,y);c.lineTo(x+3,y-1);c.stroke();}
  if(o.hp<o.max*.45&&o.dents?.some(d=>d.x<-12)){c.save();c.translate(-25,9);c.rotate(.5);c.fillStyle='#22242b';c.fillRect(-2,-13,4,17);c.restore();} // bumper hanging loose
  if(o.marks)for(const m of o.marks){
    if(m.dent){c.fillStyle='rgba(0,0,0,.5)';c.beginPath();c.ellipse(m.x,m.y,4,2.6,m.dy,0,7);c.fill();}
    c.lineWidth=1.5;c.strokeStyle='rgba(10,10,14,.75)';c.beginPath();c.moveTo(m.x-m.dx,m.y-m.dy+1);c.lineTo(m.x+m.dx,m.y+m.dy+1);c.stroke();
    c.lineWidth=.7;c.strokeStyle='#d5dbe6';c.beginPath();c.moveTo(m.x-m.dx,m.y-m.dy);c.lineTo(m.x+m.dx,m.y+m.dy);c.stroke();
  }
  if(o.hp<o.max*.5&&o.dents?.some(d=>d.x>4)){ // cracked windscreen
    c.lineWidth=.8;c.strokeStyle='rgba(255,255,255,.9)';c.beginPath();
    for(const [x,y] of [[6,-7],[5,1],[9,7],[14,4],[15,-4]]){c.moveTo(10,-1);c.lineTo((10+x)/2+1,(y-1)/2-1);c.lineTo(x,y);}
    c.stroke();
  }
}
// Fog is painted once into a tile that repeats without a seam, then slid across the screen.
let mist;
function fogTile(){
  if(mist)return mist;
  mist=document.createElement('canvas');mist.width=mist.height=256;const q=mist.getContext('2d');
  for(let n=0;n<16;n++){const x=(n*97+31)%256,y=(n*151+67)%256,R=34+(n*29)%40;
    for(const ox of [-256,0,256])for(const oy of [-256,0,256]){
      const g=q.createRadialGradient(x+ox,y+oy,0,x+ox,y+oy,R);g.addColorStop(0,'rgba(190,205,235,.2)');g.addColorStop(1,'rgba(190,205,235,0)');
      q.fillStyle=g;q.fillRect(x+ox-R,y+oy-R,R*2,R*2);}}
  return mist;
}
const AIR=1.1; // seconds in the air after a ramp
const fresh=()=>({ramps:[],rdrop:2,beams:[],magnet:0,freeze:0,oil:0,oils:[],oilT:0,heal:0,power:0,raise:0,air:0,praise:null,wait:{},said:{},punch:0,kx:0,ky:0,maxDrift:0,nearAt:0,p:{x:0,y:0,a:-Math.PI/2,vx:0,vy:0,sp:0,turn:0,hold:0,hp:100,max:100,sc:1,len:260,tail:[]},got:0,paint:0,coins:0,near:0,picks:0,mi:0,base:0,floats:[],rings:[],debris:[],shield:3,obs:[],odrop:6,chain:0,chainT:0,stars:1,streak:0,streakT:0,beat:0,prevBest:0,count:3,ev:[],hits:[],stop:0,flash:0,lv:1,items:[],drop:1,msg:null,seen:1,cam:{x:0,y:0},safe:0,shake:0,feed:[],wrecks:0,cops:[],skids:[],puffs:[],time:0,nitro:100,combo:0,spawn:2,drifting:false,boosting:false});

const sprites={};
function glow(c,type,x,y,r,a){
  if(!sprites[type]){
    const col={smoke:'140,140,145',hot:'255,200,110',fire:'255,110,20',ember:'190,35,5',shade:'0,0,0',soot:'3,3,5',red:'255,30,60',blue:'30,110,255',lamp:'255,225,160',green:'60,255,140',mist:'150,170,215'}[type];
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
const LEVELS=[{res:1.5,puffs:220,fancy:true},{res:1.1,puffs:80,fancy:false},{res:1,puffs:140,lite:true},{res:.75,puffs:80,lite:true}];
const phone=typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches;
let level=weak||phone?3:0; // phones always start in performance mode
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
let soft,ball;
function makeFx(){
  if(soft)return;
  soft=document.createElement('canvas');soft.width=192;soft.height=144;let q=soft.getContext('2d');
  // draw the shape far off the image and keep only its blurred shadow
  q.shadowColor='rgba(0,0,0,.85)';q.shadowBlur=22;q.shadowOffsetX=400;q.fillStyle='#000';q.beginPath();q.roundRect(21-400,27,150,90,34);q.fill();
  ball=document.createElement('canvas');ball.width=ball.height=128;q=ball.getContext('2d');
  const g=q.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'#fff');g.addColorStop(.22,'#ffe68a');g.addColorStop(.5,'rgba(255,120,20,.85)');g.addColorStop(.78,'rgba(150,30,5,.4)');g.addColorStop(1,'rgba(60,10,0,0)');
  q.fillStyle=g;q.fillRect(0,0,128,128);
}
// one rounded tyre, painted once and copied to all four corners
let tyre;
function wheelSprite(){
  if(tyre)return tyre;
  tyre=document.createElement('canvas');tyre.width=128;tyre.height=72;const q=tyre.getContext('2d');q.scale(8,8);
  const g=q.createLinearGradient(0,0,0,9);g.addColorStop(0,'#050608');g.addColorStop(.45,'#3a3e48');g.addColorStop(1,'#050608');
  q.fillStyle=g;q.beginPath();q.roundRect(0,0,16,9,4.2);q.fill();
  q.strokeStyle='rgba(0,0,0,.7)';q.lineWidth=.7;q.beginPath();for(let x=3.5;x<14;x+=2.2){q.moveTo(x,.8);q.lineTo(x-1,4.5);q.lineTo(x,8.2);}q.stroke();
  q.strokeStyle='rgba(200,210,230,.55)';q.lineWidth=.6;q.beginPath();q.roundRect(.5,.5,15,8,3.8);q.stroke();
  return tyre;
}
let flame,beam;
function extras(){
  if(flame)return;
  const make=(w,h,draw)=>{const s=document.createElement('canvas');s.width=w;s.height=h;draw(s.getContext('2d'));return s;};
  flame=make(96,32,q=>{const g=q.createLinearGradient(96,0,0,0);g.addColorStop(0,'#fff');g.addColorStop(.25,'#ffd45a');g.addColorStop(.6,'rgba(255,90,10,.8)');g.addColorStop(1,'rgba(150,15,0,0)');
    q.fillStyle=g;q.beginPath();q.moveTo(96,7);q.quadraticCurveTo(60,0,0,16);q.quadraticCurveTo(60,32,96,25);q.fill();});
  beam=make(150,96,q=>{const g=q.createRadialGradient(0,48,4,0,48,150);g.addColorStop(0,'rgba(255,240,200,.6)');g.addColorStop(.45,'rgba(255,240,200,.22)');g.addColorStop(1,'rgba(255,240,200,0)');
    q.fillStyle=g;q.beginPath();q.moveTo(0,41);q.lineTo(150,0);q.lineTo(150,96);q.lineTo(0,55);q.fill();});
}
// two white racing lines down the middle: hood, roof and boot
function stripes(c){
  c.fillStyle='#fff';
  for(const y of [-4.5,1.5]){c.fillRect(13,y,13,3);c.fillRect(-8,y,12,3);c.fillRect(-23,y,9,3);}
}
function paintBody(c,body,cop){
  const gr=c.createLinearGradient(0,-13,0,13);gr.addColorStop(0,body[0]);gr.addColorStop(.28,body[1]);gr.addColorStop(.5,body[1]);gr.addColorStop(1,body[0]);
  c.beginPath();c.moveTo(-23,-10);c.quadraticCurveTo(-15,-15,-5,-12);c.quadraticCurveTo(6,-11,13,-13);c.quadraticCurveTo(26,-12,27,0);
  c.quadraticCurveTo(26,12,13,13);c.quadraticCurveTo(6,11,-5,12);c.quadraticCurveTo(-15,15,-23,10);c.quadraticCurveTo(-27,0,-23,-10);c.closePath();
  c.fillStyle=gr;c.fill();c.strokeStyle='rgba(0,0,0,.55)';c.lineWidth=1;c.stroke();
  c.save();c.clip(); // keep arches and reflections inside the body
  for(const x of [-15,14])for(const y of [-13,13]){
    c.fillStyle='rgba(0,0,0,.35)';c.beginPath();c.ellipse(x,y,9,5.5,0,0,7);c.fill();
    c.strokeStyle='rgba(255,255,255,.4)';c.lineWidth=.8;c.beginPath();c.ellipse(x,y,9.5,6,0,0,7);c.stroke();}
  const gloss=c.createLinearGradient(0,-12,0,-2);gloss.addColorStop(0,'rgba(255,255,255,0)');gloss.addColorStop(.45,'rgba(255,255,255,.45)');gloss.addColorStop(1,'rgba(255,255,255,0)');
  c.fillStyle=gloss;c.fillRect(-27,-12,54,10);
  c.restore();
  c.fillStyle=body[0];c.fillRect(2,-15,4,3);c.fillRect(2,12,4,3);
  const glass=c.createLinearGradient(-14,-9,12,9);glass.addColorStop(0,'#0b1220');glass.addColorStop(.6,'#2b4362');glass.addColorStop(1,'#0b1220');
  c.fillStyle=glass;c.beginPath();c.moveTo(12,-8);c.quadraticCurveTo(16,0,12,8);c.lineTo(-13,7);c.quadraticCurveTo(-16,0,-13,-7);c.closePath();c.fill();
  c.fillStyle=cop?'#eef1f5':gr;c.beginPath();c.roundRect(-8,-7.5,12,15,3);c.fill();
  c.strokeStyle='rgba(255,255,255,.35)';c.beginPath();c.moveTo(14,-7);c.lineTo(23,-5);c.moveTo(14,7);c.lineTo(23,5);c.moveTo(-18,-10);c.lineTo(8,-10.5);c.stroke();
  if(!cop){stripes(c);c.fillStyle='#111';c.fillRect(-25,-11,4,22);}
  c.fillStyle='#fff6c4';c.beginPath();c.ellipse(22,-8,3,2,.4,0,7);c.ellipse(22,8,3,2,-.4,0,7);c.fill();
  c.fillStyle='#ff1f3d';c.fillRect(-24,-9,2.5,5);c.fillRect(-24,4,2.5,5);
}

// blue at first, then purple, then yellow when boost is held long
const HEAT=[[40,130,255],[170,60,255],[255,205,40]];
function drawFlame(c,p,burn,time,fire){
  if(p.tail.length<2)return;
  const h=Math.min(2,burn/.9),i=Math.min(1,Math.floor(h)),f=h-i,col=HEAT[i].map((v,n)=>Math.round(v+(HEAT[i+1][n]-v)*f));
  c.save();c.globalCompositeOperation='lighter';
  const head=p.tail[0],fresh1=Math.max(0,1-head.age/head.life); // fades once boost is released
  glow(c,h<.5?'blue':h<1.5?'mist':'hot',head.x,head.y,70+12*h,.35*fresh1);
  // wide soft outside, brighter middle, short white-hot core
  [[1,14,`rgba(${col},.45)`],[.7,9,`rgba(${col},.85)`],[.25,3.5,'rgba(235,245,255,.9)']].forEach(([reach,width,fill])=>{
    const n=Math.max(2,Math.ceil(p.tail.length*reach)),flick=1+.1*Math.sin(time*47+width)+.05*Math.sin(time*83);
    c.fillStyle=fill;
    for(const side of [-6,6]){
      const left=[],right=[];
      for(let k=0;k<n;k++){const t=p.tail[k],w=width*flick*Math.pow(1-k/n,.8)*(k===0?.55:k===1?1.15:1),x=t.x+t.nx*side,y=t.y+t.ny*side;
        left.push([x+t.nx*w,y+t.ny*w]);right.push([x-t.nx*w,y-t.ny*w]);}
      c.beginPath();left.concat(right.reverse()).forEach(([x,y],k)=>k?c.lineTo(x,y):c.moveTo(x,y));c.fill();
    }
  });
  c.fillStyle='rgba(255,255,255,.8)';
  for(const k of [1,3,5]){const t=p.tail[k];if(!t)break;const R=(3.2-k*.4)*fresh1;
    for(const side of [-6,6]){c.beginPath();c.arc(t.x+t.nx*side,t.y+t.ny*side,R,0,7);c.fill();}}
  if(fire>0){const R=20+60*(1-fire);c.globalAlpha=fire;c.drawImage(ball,head.x-R,head.y-R,R*2,R*2);c.globalAlpha=1;}
  c.restore();
}

// height and one full spin for a car that is in the air
const lifted=(o,left)=>{const t=1-left/AIR,up=Math.sin(Math.PI*t);return {...o,y:o.y-60*up,sc:o.sc*(1+.7*up),a:o.a+Math.PI*2*t};};
function drawCar(c,o,body,cop,t){
  extras();
  c.save();c.translate(o.x,o.y);
  c.save();c.rotate(o.a);c.scale(o.sc,o.sc);
  if(o.bump>0){const w=Math.sin(o.bump*16)*o.bump;c.rotate(w*.18);c.scale(1-w*.28,1+w*.28);} // crumple and wobble
  if(!cop){c.scale(o.boosting?1.08:1,1-Math.abs(o.steer||0)*.08);}
  if(o.boosting&&o.bare){
    c.globalCompositeOperation='lighter';
    for(const y of [-6,6]){const len=rnd(60,90);c.drawImage(flame,-23-len,y-8,len,16);}
    c.globalCompositeOperation='source-over';
  }
  if(!o.bare&&(cop?!Q().lite:!o.vol)){ // headlights (skipped when the volumetric beam is drawn)
    c.globalCompositeOperation='lighter';c.globalAlpha=cop?.45:1;
    const l=!o.broken?.fl,r=!o.broken?.fr;
    if(l&&r)c.drawImage(beam,22,-80,250,160);else if(l)c.drawImage(beam,22,-64,250,100);else if(r)c.drawImage(beam,22,-36,250,100);
    c.globalAlpha=1;c.globalCompositeOperation='source-over';
  }
  const wheel=wheelSprite();c.drawImage(wheel,-23,-18,16,9);c.drawImage(wheel,-23,9,16,9);
  for(const y of [-13.5,13.5]){c.save();c.translate(14,y);c.rotate((o.steer||0)*.45);c.drawImage(wheel,-8,-4.5,16,9);c.restore();}
  // the menu and share card draw big cars, so they use sharp paths instead of the small image
  c.save();
  const s=o.sus;
  if(s){c.translate(s.x,s.y);c.scale(1+s.z*.09-Math.abs(s.x)*.006,1+s.z*.09-Math.abs(s.y)*.014);}
  if(o.bare)paintBody(c,body,cop);else{c.drawImage(carSprite(body,cop),-32,-18,64,36);drawDamage(c,o);}
  if(cop){const n=Math.floor(t*8)%2;
    c.fillStyle=n?'#ff2b3d':'#2b7bff';c.fillRect(-4,-7,5,7);c.fillStyle=n?'#2b7bff':'#ff2b3d';c.fillRect(-4,0,5,7);}
  c.restore();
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
  const inv=1/ma+1/mb,j=1.5*close/inv,slip=ry*nx-rx*ny,jt=Math.sign(slip)*Math.min(Math.abs(slip)/inv,j*.3);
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
// one spring each for pitch (x), roll (y) and bounce (z)
const clamp=(v,m)=>Math.max(-m,Math.min(m,v));
function suspend(o,speed,dt){
  const s=o.sus||(o.sus={x:0,y:0,z:0,vx:0,vy:0,vz:0,sp:speed,a:o.a});
  if(!(dt>0))return;
  const push=(speed-s.sp)/dt,turn=Math.atan2(Math.sin(o.a-s.a),Math.cos(o.a-s.a))/dt;s.sp=speed;s.a=o.a;
  const spring=(k,v,to)=>{s[v]+=((to-s[k])*170-s[v]*10)*dt;s[k]=clamp(s[k]+s[v]*dt,6);};
  s.vz+=rnd(-1,1)*speed*.25*dt; // road bumps
  spring('x','vx',clamp(-push*.005,4)); // squats on boost, dives on braking
  spring('y','vy',clamp(-turn*speed*.0011,4.5)); // leans out of the corner
  spring('z','vz',0);
}
// tyre dust has its own list, so sparks and fire can never push it out early
const clouds=[];
function cloudSprite(n){
  if(clouds[n])return clouds[n];
  const s=clouds[n]=document.createElement('canvas');s.width=s.height=64;const q=s.getContext('2d');
  for(let i=0;i<12;i++){const a=rnd(0,7),d=Math.sqrt(Math.random())*18,R=rnd(7,13),x=32+Math.cos(a)*d,y=32+Math.sin(a)*d;
    const g=q.createRadialGradient(x,y,0,x,y,R);g.addColorStop(0,'rgba(150,150,154,.28)');g.addColorStop(1,'rgba(150,150,154,0)');
    q.fillStyle=g;q.fillRect(x-R,y-R,R*2,R*2);}
  return s;
}
function addDust(g,x,y,vx,vy){
  const life=rnd(1.2,1.6);
  (g.dust=g.dust||[]).push({x,y,vx:vx+rnd(-20,20),vy:vy+rnd(-20,20),r:rnd(5,7),n:Math.floor(rnd(0,3)),l:life,max:life});
}
function stepDust(g,dt){
  const list=g.dust||(g.dust=[]),drag=Math.exp(-3*dt);let n=0;
  for(const f of list){f.x+=f.vx*dt;f.y+=f.vy*dt;f.vx*=drag;f.vy*=drag;f.r+=16*dt;if((f.l-=dt)>0)list[n++]=f;}
  list.length=n;
  const most=96;if(n>most)list.splice(0,n-most);
}
function drawDust(c,g,seen){
  for(const f of g.dust||[]){
    if(!seen(f))continue;
    c.globalAlpha=.65*Math.sqrt(f.l/f.max);
    c.drawImage(cloudSprite(f.n),f.x-f.r*1.5,f.y-f.r*1.5,f.r*3,f.r*3);
  }
  c.globalAlpha=1;
}
// ---- crash physics: shockwaves, burnt wrecks and bouncing wreckage ----
const GRAVITY=900;
// a blast shoves everything nearby outward, harder the closer it is
function shock(g,x,y,R,power){
  const push=(o,scale,apply)=>{const dx=o.x-x,dy=o.y-y,d=Math.hypot(dx,dy);if(d>=R||d<1)return;
    const f=power*(1-d/R)*scale;apply(dx/d*f,dy/d*f,f);};
  const car=(o,scale)=>push(o,scale/(o.sc||1),(ix,iy,f)=>{o.kx=(o.kx||0)+ix;o.ky=(o.ky||0)+iy;o.spin=(o.spin||0)+rnd(-1,1)*f/110;});
  g.cops.forEach(o=>{if(o.hp>0&&!(o.air>0))car(o,1);});
  if(g.dead===undefined&&!(g.air>0))car(g.p,.3); // only a nudge for the player, so steering stays fair
  g.obs.forEach(b=>{if(b.type!=='rock')push(b,.8,(ix,iy)=>{b.vx+=ix;b.vy+=iy;});});
  (g.hulks||[]).forEach(h=>push(h,.9,(ix,iy,f)=>{h.vx+=ix;h.vy+=iy;h.spin+=rnd(-1,1)*f/80;h.vz+=f*.25;}));
  g.debris.forEach(d=>push(d,1.2,(ix,iy,f)=>{d.vx+=ix;d.vy+=iy;d.vz=(d.vz||0)+f*.4;}));
}
// a destroyed car keeps its momentum: it hops, spins, skids and burns
function addHulk(g,o,body,cop,vx,vy){
  (g.hulks=g.hulks||[]).push({x:o.x,y:o.y,a:o.a,sc:o.sc,body,cop,vx:vx*.7,vy:vy*.7,spin:(Math.random()<.5?-1:1)*rnd(5,10),z:0,vz:rnd(240,340),l:9,fire:0});
  if(g.hulks.length>6)g.hulks.shift();
  (g.scorch=g.scorch||[]).push({x:o.x,y:o.y,r:rnd(55,75),born:g.time});if(g.scorch.length>10)g.scorch.shift();
  for(let n=0;n<4;n++)g.debris.push({x:o.x,y:o.y,vx:vx*.5+rnd(-320,320),vy:vy*.5+rnd(-320,320),a:rnd(0,7),va:rnd(-14,14),w:12,wheel:true,l:3});
}
function stepWreckage(g,dt){
  g.debris=g.debris.filter(d=>{
    if(d.z===undefined){d.z=1;d.vz=d.vz||rnd(120,380);d.l+=1;}
    d.vz-=GRAVITY*dt;d.z+=d.vz*dt;
    if(d.z<=0){d.z=0;d.vz=d.vz<-60?-d.vz*.45:0;const grip=d.vz?.75:Math.exp(-(d.wheel?1.2:4)*dt);d.vx*=grip;d.vy*=grip;d.va*=grip;}
    d.x+=d.vx*dt;d.y+=d.vy*dt;d.a+=d.va*dt;return (d.l-=dt)>0;});
  const most=Q().lite?90:180;if(g.debris.length>most)g.debris.splice(0,g.debris.length-most);
  g.hulks=(g.hulks||[]).filter(h=>{
    h.vz-=GRAVITY*dt;h.z+=h.vz*dt;
    if(h.z<=0){h.z=0;h.vz=h.vz<-90?-h.vz*.35:0;const f=Math.exp(-2.2*dt);h.vx*=f;h.vy*=f;h.spin*=f;}
    h.x+=h.vx*dt;h.y+=h.vy*dt;h.a+=h.spin*dt;
    if(h.z<20)for(const o of g.dead===undefined?[g.p,...g.cops]:g.cops){ // solid: live cars shove it aside
      const dx=h.x-o.x,dy=h.y-o.y,d=Math.hypot(dx,dy),min=36*h.sc;
      if(o.air>0||d>=min||d<1)continue;
      const nx=dx/d,ny=dy/d,cv=o.sp!==undefined?[o.vx,o.vy]:[Math.cos(o.a)*o.s,Math.sin(o.a)*o.s];
      const close=(cv[0]-h.vx)*nx+(cv[1]-h.vy)*ny;
      h.x+=nx*(min-d);h.y+=ny*(min-d);
      if(close>0){h.vx+=nx*close*.9;h.vy+=ny*close*.9;h.spin+=rnd(-1,1)*close/90;o.kx=(o.kx||0)-nx*close*.25;o.ky=(o.ky||0)-ny*close*.25;}
    }
    if((h.fire-=dt)<=0){h.fire=.07;
      if(h.l>3)part(g,'fire',h.x,h.y-h.z,rnd(-20,20),rnd(-50,-10),rnd(7,12),8,rnd(.2,.45));
      part(g,'smoke',h.x,h.y-h.z,rnd(-15,15),rnd(-55,-20),rnd(6,10),26,rnd(.6,1.2));}
    return (h.l-=dt)>0;});
}
const charred={};
function charSprite(body,cop){
  const key=body.join()+cop;
  if(!charred[key]){const s=document.createElement('canvas');s.width=192;s.height=108;const q=s.getContext('2d');
    q.drawImage(carSprite(body,cop),0,0);q.globalCompositeOperation='source-atop';q.fillStyle='rgba(8,6,6,.68)';q.fillRect(0,0,192,108);charred[key]=s;}
  return charred[key];
}
function drawHulk(c,h){
  const lift=1+h.z/160;
  c.save();c.globalAlpha=Math.min(1,h.l);
  c.drawImage(soft,h.x-32,h.y-20,64,48);
  c.translate(h.x,h.y-h.z);c.rotate(h.a);c.scale(h.sc*lift,h.sc*lift);c.drawImage(charSprite(h.body,h.cop),-32,-18,64,36);
  c.restore();
}

// black smoke has its own list, so phones keep it even with the particle limit low
const SMOKE=1; // thickness: 0 is off, 1.5 is heavy
function stepSoot(g,dt){
  const list=g.soot||(g.soot=[]);
  g.sootT=(g.sootT||0)-dt;
  if(g.sootT<=0){g.sootT=Q().lite?.07:.04;
    const puff=(x,y,r,dark,life)=>list.push({x:x+rnd(-3,3),y:y+rnd(-3,3),vx:rnd(-22,22),vy:rnd(-22,22),r,dark,l:life,max:life});
    for(const o of g.dead===undefined?[g.p,...g.cops]:g.cops){
      if(o.air>0||o.ice>0)continue;
      const hurt=1-Math.max(0,o.hp/o.max),x=o.x-Math.cos(o.a)*28*o.sc,y=o.y-Math.sin(o.a)*28*o.sc;
      puff(x,y,o.boosting?8:5,Math.min(.85,(o===g.p?.4:.25)+hurt*.6+(o.boosting?.25:0)),.5+hurt*.7);
      if(hurt>.5)puff(o.x+Math.cos(o.a)*15,o.y+Math.sin(o.a)*15,8,.75,1.1); // engine burning oil
    }
    for(const h of g.hulks||[])puff(h.x,h.y-h.z,11,.8,1.5);
  }
  g.soot=list.filter(f=>{f.x+=f.vx*dt;f.y+=f.vy*dt;f.r+=26*dt;return (f.l-=dt)>0;}).slice(Q().lite?-110:-260);
}

// self-repair: starts a while after the last hit
const HEAL_WAIT=3,HEAL_RATE=4; // seconds without a hit, then HP restored per second
function selfHeal(g,hp0,dt){
  const p=g.p;
  if(p.hp<hp0)g.hurtAt=g.time;
  g.regen=p.hp>0&&p.hp<p.max&&g.time-(g.hurtAt??0)>=HEAL_WAIT;
  if(!g.regen)return;
  p.hp=Math.min(p.max,p.hp+HEAL_RATE*dt);
  if(p.hp>=p.max)p.broken={};
  // dents and scratches shrink steadily, so every one is gone by the time health is full
  const keep=p.hp>=p.max?0:Math.max(0,1-dt*HEAL_RATE/(p.max-p.hp+HEAL_RATE*dt));
  p.dents?.forEach(d=>d.r*=keep);p.marks?.forEach(m=>{m.dx*=keep;m.dy*=keep;});
  p.dents=p.dents?.filter(d=>d.r>1.5);p.marks=p.marks?.filter(m=>Math.hypot(m.dx,m.dy)>.8);
  if(p.dents?.length&&Math.random()<dt*12){ // welding sparks where a part is being fixed
    const d=p.dents[Math.floor(Math.random()*p.dents.length)],cs=Math.cos(p.a),sn=Math.sin(p.a);
    part(g,'spark',p.x+d.x*cs-d.y*sn,p.y+d.x*sn+d.y*cs,p.vx+rnd(-120,120),p.vy+rnd(-120,120),1.5,0,rnd(.1,.25));
  }
}

// fair obstacle spacing
const GAP=340,CROWD=3; // least distance between two obstacles, and the most allowed within 750 of each other
const roomFor=(g,x,y)=>g.obs.every(b=>Math.hypot(b.x-x,b.y-y)>GAP)&&g.obs.filter(b=>Math.hypot(b.x-x,b.y-y)<750).length<CROWD;

function update(g,k,dt){
  const p=g.p; g.time+=dt;
  const hp0=p.hp;
  g.punch*=Math.exp(-6*dt);g.kx*=Math.exp(-9*dt);g.ky*=Math.exp(-9*dt);
  [p,...g.cops].forEach(o=>{if(o.bump>0)o.bump=Math.max(0,o.bump-dt*2.5);});
  const input=(k.right?1:0)-(k.left?1:0); // only screen touches and arrow keys steer
  p.turn+=(input-p.turn)*Math.min(1,(input?9:14)*dt);p.hold=Math.abs(input)>.95?p.hold+dt:0;
  const steer=p.turn,dk=k.drift||k.dl||k.dr; // drift only while a drift button (or Space) is held
  g.drifting=dk&&Math.abs(steer)>.4;
  if(g.nitro<=0)g.empty=true;else if(g.nitro>=20)g.empty=false;
  g.boosting=(k.boost||k.bl||k.br)&&!g.empty&&g.nitro>0;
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
    const a=p.a+rnd(-1,1),d=rnd(550,900),x=p.x+Math.cos(a)*d,y=p.y+Math.sin(a)*d,kinds=POWERS;
    g.items.push({type:kinds[Math.floor(Math.random()*kinds.length)],x,y});
    const b=a+rnd(-.5,.5);for(let n=0;n<5;n++)g.items.push({type:'coin',x:x+Math.cos(b)*(n+2)*65,y:y+Math.sin(b)*(n+2)*65});
    g.drop=2.5;
  }
  g.items=g.items.filter(i=>{
    if(g.magnet>0&&i.type==='coin'){const dx=p.x-i.x,dy=p.y-i.y,d=Math.hypot(dx,dy);
      if(d<450){const k=Math.min(1,2100*dt/(d||1));i.x+=dx*k;i.y+=dy*k;}}
    if(Math.hypot(i.x-p.x,i.y-p.y)>46)return Math.hypot(i.x-p.x,i.y-p.y)<1500;
    if(i.type==='repair'){p.hp=Math.min(p.max,p.hp+35);p.marks=[];p.dents=[];p.broken={};g.heal=1.6;}
    if(i.type==='nitro'){g.nitro=100;g.empty=false;g.power=1.8;g.shake=8;}
    if(i.type==='shield'){g.shield=6;g.raise=.5;}
    if(i.type==='magnet')g.magnet=8;
    if(i.type==='freeze'){g.freeze=3.5;g.cops.forEach(o=>{if(Math.hypot(o.x-p.x,o.y-p.y)<900)o.ice=3.5;});g.rings.push({x:p.x,y:p.y,col:'#fff',l:.5});g.ev.push({type:'zap'});}
    if(i.type==='oil')g.oil=3;
    if(i.type==='bomb'){
      const near=g.cops.filter(o=>Math.hypot(o.x-p.x,o.y-p.y)<700);
      // a ray to every police car in range; with none around, the rays fire outward
      const aims=near.length?near:Array.from({length:8},(_,n)=>({x:p.x+Math.cos(n*.785)*350,y:p.y+Math.sin(n*.785)*350}));
      aims.forEach(o=>g.beams.push({o,t:0,done:false}));g.shake=14;g.ev.push({type:'zap'});
    }
    if(i.type==='coin'){g.chain=g.chainT>0?g.chain+1:1;g.chainT=1.6;
      const val=10*Math.min(5,1+Math.floor(g.chain/5));g.coins+=val;g.got++;say(g,i.x,i.y,'+'+val,'#ffc928');g.ev.push({type:'coin',x:i.x,y:i.y,chain:g.chain});return false;}g.picks++;g.ev.push({type:'pickup'});say(g,i.x,i.y,ITEMS[i.type][1],ITEMS[i.type][0]);g.rings.push({x:i.x,y:i.y,col:ITEMS[i.type][0],l:.5});return false;
  });
  g.magnet-=dt;g.freeze-=dt;g.oil-=dt;g.oilT-=dt;
  if(g.oil>0&&g.oilT<0){g.oilT=.12;g.oils.push({x:p.x-Math.cos(p.a)*45,y:p.y-Math.sin(p.a)*45,a:rnd(0,3),dir:p.a+rnd(-.3,.3),born:g.time});}
  g.oils=g.oils.filter(q=>g.time-q.born<6).slice(-30);
  g.cops.forEach(o=>{if(!(o.air>0)&&!(o.slick>g.time)&&g.oils.some(q=>Math.hypot(q.x-o.x,q.y-o.y)<38)){
    o.slick=g.time+1.5;o.spin=(Math.random()<.5?-1:1)*11;o.s*=.3;o.stun=1.4;o.hp-=40;}});
  g.heal-=dt;g.power-=dt;g.raise-=dt;
  g.beams=g.beams.filter(b=>{b.t+=dt;
    if(!b.done&&b.t>=.22){b.done=true;if(g.cops.includes(b.o))b.o.hp=0;else g.rings.push({x:b.o.x,y:b.o.y,col:'#ff4fa3',l:.5});}
    return b.t<.5;});
  const grip=1-Math.exp(-(dk?3:9)*dt);
  p.vx+=(Math.cos(p.a)*p.sp-p.vx)*grip;
  p.vy+=(Math.sin(p.a)*p.sp-p.vy)*grip;
  p.x+=p.vx*dt;p.y+=p.vy*dt;slide(p,dt);
  g.nitro=Math.max(0,Math.min(100,g.nitro+(g.boosting?-35:g.drifting?22:4)*dt));
  const held=g.combo;g.combo=g.drifting?g.combo+dt:0;
  g.maxDrift=Math.max(g.maxDrift,g.combo);
  if(held<2&&g.combo>=2)shout(g,'drift');
  // near miss: a police car comes very close and leaves without touching you
  g.cops.forEach(o=>{const d=Math.hypot(o.x-p.x,o.y-p.y);
    if(d<85&&g.safe<=0)o.close=true;
    else if(o.close&&d>140){o.close=false;if(g.safe<=0&&g.time>g.nearAt){g.near++;g.nearAt=g.time+4;shout(g,'near');}}});
  p.boosting=g.boosting;p.kmh=Math.hypot(p.vx,p.vy)*.6;
  suspend(p,p.sp,dt);g.cops.forEach(o=>suspend(o,o.s,dt));
  g.safe-=dt;g.shake=Math.max(0,g.shake-dt*30);
  g.emitT=(g.emitT||0)-dt;const emit=g.emitT<=0;if(emit)g.emitT+=1/30;
  const sc=p.sc||1,bx=p.x-Math.cos(p.a)*15*sc,by=p.y-Math.sin(p.a)*15*sc,sx=-Math.sin(p.a)*13*sc,sy=Math.cos(p.a)*13*sc;
  if(g.drifting&&emit){const now=[bx+sx,by+sy,bx-sx,by-sy];
    if(g.mark)g.skids.push([...g.mark,g.time,...now]);g.mark=now;if(g.skids.length>240)g.skids.shift();
    if(p.sp>200)for(const n of [1,-1])addDust(g,bx+sx*n,by+sy*n,p.vx*.1,p.vy*.1);}
  else if(!g.drifting)g.mark=null;
  g.burn=g.boosting?Math.min(2.4,(g.burn||0)+dt):Math.max(0,(g.burn||0)-dt*3); // how long boost has been held
  const life=.14+.07*g.burn;
  p.lights=(p.lights||[]).filter(t=>(t.age+=dt)<.28);
  if(p.sp>300)p.lights.unshift({x:p.x-Math.cos(p.a)*23,y:p.y-Math.sin(p.a)*23,nx:-Math.sin(p.a)*7,ny:Math.cos(p.a)*7,age:0});
  p.braking=k.brake||g.drifting;
  p.tail.forEach(t=>{t.age+=dt;t.x+=t.vx*dt;t.y+=t.vy*dt;});
  p.tail=p.tail.filter(t=>t.age<t.life);
  if(g.boosting){
    const cs=Math.cos(p.a),sn=Math.sin(p.a);
    p.tail.unshift({x:p.x-cs*24,y:p.y-sn*24,vx:-cs*260,vy:-sn*260,nx:-sn,ny:cs,age:0,life});
    if(emit&&Math.random()<.6)part(g,'spark',p.x-cs*40,p.y-sn*40,-cs*200+rnd(-110,110),-sn*200+rnd(-110,110),1.5,0,rnd(.15,.4));
  }
  if(emit)[p,...g.cops].forEach(o=>{const q=o.hp/o.max;
    if(q<.45&&Math.random()<.5)part(g,'smoke',o.x+Math.cos(o.a)*14,o.y+Math.sin(o.a)*14,rnd(-30,30),rnd(-30,30),8,45,rnd(.6,1.1));
    if(q<.25&&Math.random()<.4)part(g,'fire',o.x+Math.cos(o.a)*14,o.y+Math.sin(o.a)*14,rnd(-20,20),rnd(-20,20),9,-8,rnd(.15,.35));});
  g.odrop-=dt;
  if(g.odrop<0){const a=p.a+rnd(-1,1),d=(g.view||900)+rnd(40,300),roll=Math.random(),type=roll<.3?'tyre':roll<.55?'barrel':'rock',head=p.a+(Math.random()<.5?1:-1)*rnd(1.3,2.6),v=type==='tyre'?rnd(180,320):type==='barrel'?rnd(80,160):0;
    const x=p.x+Math.cos(a)*d,y=p.y+Math.sin(a)*d;
    if(roomFor(g,x,y))g.obs.push({type,x,y,r:type==='rock'?rnd(22,44):type==='tyre'?22:18,seed:rnd(0,7),vx:Math.cos(head)*v,vy:Math.sin(head)*v});
    g.odrop=Math.max(.55,1.3-g.time/80);}
  // rolling tyres and barrels steer away instead of bunching up
  for(const b of g.obs)if(b.type!=='rock')for(const q of g.obs){const dx=b.x-q.x,dy=b.y-q.y,d=Math.hypot(dx,dy);if(q!==b&&d>1&&d<220){b.x+=dx/d*150*dt;b.y+=dy/d*150*dt;}}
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
    if(o.ice>0){o.ice-=dt;o.s=0;o.kmh=0;slide(o,dt);return;} // frozen solid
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
  });
  const boom=(x,y,n)=>{
    if(n>=20)shock(g,x,y,120+n*4,n*16);
    g.hits.push({x,y,l:.3});g.rings.push({x,y,col:'#ffb15c',l:.5});
    (g.blasts=g.blasts||[]).push({x,y,size:30+n*2.2,age:0});if(g.blasts.length>8)g.blasts.shift();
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
    const rel=g.air>0||o.air>0?-1:touch(p,o); // police pass under a jumping car
    if(rel>=0){
      o.close=false; // any contact cancels a near miss
      for(let n=0;n<4;n++)part(g,'spark',(o.x+p.x)/2,(o.y+p.y)/2,rnd(-380,380),rnd(-380,380),2,0,rnd(.12,.35));
      if(rel>150){const d=Math.hypot(o.x-p.x,o.y-p.y)||1;p.bump=o.bump=Math.min(1,rel/800);slam(g,Math.min(1,rel/1100),(p.x-o.x)/d,(p.y-o.y)/d);}
      if(g.safe<=0&&rel>150&&!(o.ice>0)){const dmg=Math.round(o.dmg*Math.max(.4,Math.min(1.6,rel/900)));
      if(g.shield<=0)p.hp-=dmg;g.shake=Math.max(g.shake,Math.min(18,rel/90));o.hp-=34;{const hx=(o.x+p.x)/2,hy=(o.y+p.y)/2,hurt=g.shield<=0;
        g.ev.push({type:'hit',hurt,x:hx,y:hy});g.hits.push({x:hx,y:hy,l:.3});g.stop=.12;g.flash=.18;
        if(hurt)dent(p,hx,hy);dent(o,hx,hy);shatter(g,hx,hy,TYPES[o.kind].col[1],PAINTS[g.paint].col[1]);
        if(hurt)say(g,p.x,p.y,'-'+dmg*10+' HP','#ff4d4d');
        for(let n=0;n<28;n++)part(g,'spark',hx,hy,rnd(-600,600),rnd(-600,600),2,0,rnd(.2,.6));
        for(let n=0;n<8;n++)g.debris.push({x:hx,y:hy,vx:rnd(-300,300),vy:rnd(-300,300),a:rnd(0,7),va:rnd(-15,15),w:rnd(3,9),col:n%2?'#aab':TYPES[o.kind].col[1],l:rnd(.6,1.4)});}o.close=false;o.stun=1.2;g.safe=.8;g.shake=10;boom((o.x+p.x)/2,(o.y+p.y)/2,28);}
    }
    g.cops.slice(i+1).forEach(q=>{
      if(!(o.air>0||q.air>0)&&touch(o,q)>=0){
        if(o.stun<=0||q.stun<=0){o.hp-=70;q.hp-=70;o.stun=q.stun=1.4;
          const x=(o.x+q.x)/2,y=(o.y+q.y)/2,near=Math.hypot(p.x-x,p.y-y),trap=near<220&&g.drifting;
          boom(x,y,40);dent(o,x,y);dent(q,x,y);shatter(g,x,y,TYPES[o.kind].col[1],TYPES[q.kind].col[1]);g.ev.push({type:'boom',x,y},{type:'hit',x,y});if(near<700){g.ev.push({type:'blast'});g.shake=20;}g.rings.push({x,y,col:'#fff',l:.5});
          if(near<700){g.shake=trap?20:14;g.stop=trap?.45:.2;g.flash=.2;}
          for(const car of [o,q])car.spin=(Math.random()<.5?-1:1)*rnd(7,10);
          if(!trap&&near<500)shout(g,'trap');
          if(trap){g.coins+=100;g.nitro=Math.min(100,g.nitro+40);shout(g,'trap');say(g,x,y,'CRASH!','#ffcb30');}}
      }
    });
  });
  g.obs=g.obs.filter(b=>{
    b.x+=b.vx*dt;b.y+=b.vy*dt;
    const bv=Math.hypot(b.vx,b.vy);if(b.cruise===undefined)b.cruise=bv;
    if(bv>b.cruise+1){const f=Math.max(b.cruise,bv*Math.exp(-1.6*dt))/bv;b.vx*=f;b.vy*=f;}
    for(const o of [p,...g.cops]){
      if((o===p?g.air:o.air)>0)continue;
      const dx=o.x-b.x,dy=o.y-b.y,d=Math.hypot(dx,dy)||1,min=b.r*.8+12*o.sc;
      if(d>=min)continue;
      const mine=o===p,hurt=mine&&g.shield<=0&&g.safe<=0,dmg=b.type==='barrel'?20:12;
      if(hurt){dent(p,b.x,b.y);shatter(g,b.x,b.y,PAINTS[g.paint].col[1]);p.hp-=dmg;g.safe=.8;g.ev.push({type:'hit',hurt:true});say(g,p.x,p.y,'-'+dmg*10+' HP','#ff4d4d');g.shake=12;g.stop=.08;}
      if(b.type==='barrel'){if(!mine)o.hp-=100;boom(b.x,b.y,22);g.rings.push({x:b.x,y:b.y,col:'#ff8a1f',l:.5});g.ev.push({type:'boom',x:b.x,y:b.y},{type:'blast'});g.shake=18;return false;}
      if(b.type==='tyre'){const v=Math.max(Math.hypot(b.vx,b.vy),(o===p?p.sp:o.s||0)*.8);b.vx=-dx/d*v;b.vy=-dy/d*v;}
      o.x=b.x+dx/d*min;o.y=b.y+dy/d*min;
      if(mine){if(hurt){kick(p,dx/d,dy/d,Math.max(600,p.sp*.8));p.sp*=.35;p.vx*=.2;p.vy*=.2;}}else if(!(o.ocd>g.time)){o.ocd=g.time+1;o.hp-=50;o.s*=.3;kick(o,dx/d,dy/d,800);boom(o.x,o.y,8);}
    }
    return true;});
  g.cops.forEach(o=>{
    if(o.hp<=0){
      for(let n=0;n<6;n++)g.items.push({type:'coin',x:o.x+rnd(-90,90),y:o.y+rnd(-90,90)});
      g.items.push({type:POWERS[Math.floor(Math.random()*POWERS.length)],x:o.x,y:o.y});
      g.coins+=50;g.ev.push({type:'boom',x:o.x,y:o.y});
      g.streak=g.streakT>0?g.streak+1:1;g.streakT=6;
      if(g.streak>1){const bonus=50*(g.streak-1);g.coins+=bonus;shout(g,g.streak>2?'chain':'double');}for(let n=0;n<5;n++)g.ev.push({type:'coin',x:o.x+rnd(-30,30),y:o.y+rnd(-30,30),quiet:n>0});say(g,o.x,o.y,'Wrecked +50','#ff8a5c');g.rings.push({x:o.x,y:o.y,col:'#ffb15c',l:.5});
      for(let n=0;n<14;n++)g.debris.push({x:o.x,y:o.y,vx:rnd(-260,260),vy:rnd(-260,260),a:rnd(0,7),va:rnd(-12,12),w:rnd(4,11),col:TYPES[o.kind].col[1],l:rnd(1,2)});}
  });
  g.cops.forEach(o=>{if(o.hp<(o.last??o.max))scratch(o);o.last=o.hp;});
  if(p.hp<hp0){scratch(p);p.bump=1;slam(g,.6);shout(g,p.hp>0&&p.hp<=30&&hp0>30?'danger':'hit');}
  selfHeal(g,hp0,dt);
  const swarm=g.cops.filter(o=>Math.hypot(o.x-p.x,o.y-p.y)<550).length>=4;
  if(swarm&&!g.swarm)shout(g,'swarm');g.swarm=swarm;
  if((g.burn||0)>1.7)shout(g,'boost');
  g.floats=g.floats.filter(x=>(x.l-=dt)>0);g.rings=g.rings.filter(x=>(x.l-=dt)>0);
  stepWreckage(g,dt);stepSoot(g,dt);stepDust(g,dt);
  g.cops.forEach(o=>{if(o.hp<=0){const h=o.m??o.a;boom(o.x,o.y,26);addHulk(g,o,TYPES[o.kind].col,true,Math.cos(h)*o.s+(o.kx||0),Math.sin(h)*o.s+(o.ky||0));g.wrecks++;if(Math.hypot(o.x-p.x,o.y-p.y)<800)g.ev.push({type:'blast'});g.feed.push({t:g.time,n:g.wrecks});slam(g,.8);g.shake=Math.max(g.shake,16);shout(g,'wreck');}});
  g.feed=g.feed.filter(x=>g.time-x.t<3).slice(-2);
  g.cops.forEach(w=>{if(w.hp>0)return;g.cops.forEach(o=>{const dx=o.x-w.x,dy=o.y-w.y,d=Math.hypot(dx,dy);
    if(o.hp>0&&d<220){kick(o,dx/(d||1),dy/(d||1),900*(1-d/260));o.bump=1;o.stun=.8;}});});
  g.cops=g.cops.filter(o=>o.hp>0&&Math.hypot(o.x-p.x,o.y-p.y)<2800);
  g.puffs.forEach(f=>{f.l-=dt;f.r=Math.max(1,f.r+f.grow*dt);f.x+=f.vx*dt;f.y+=f.vy*dt;f.vx*=1-2*dt;f.vy*=1-2*dt;});
  g.puffs=g.puffs.filter(f=>f.l>0);
  if(g.puffs.length>Q().puffs)g.puffs.splice(0,g.puffs.length-Q().puffs);
  g.skids=g.skids.filter(s=>g.time-s[4]<8);
}

// camera feel: leans into turns and hums at high speed
const calm=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function lean(cv,g,dt){
  const p=g.p,turn=dt>0?Math.atan2(Math.sin(p.a-(g.pa??p.a)),Math.cos(p.a-(g.pa??p.a)))/dt:0;g.pa=p.a;
  g.roll=(g.roll||0)+(Math.max(-.05,Math.min(.05,-turn*.02))-(g.roll||0))*ease(5,dt);
  const fast=calm||g.dead!==undefined?0:Math.max(0,p.sp-600)/280;
  const t=calm||Q().lite?'':`translate(${Math.sin(g.time*41)*fast}px,${Math.sin(g.time*53)*fast}px) rotate(${g.roll+rnd(-.0016,.0016)*g.shake}rad) scale(1.13)`;
  cv.style.transform=t;
}
// procedural instancing: a few small stamps, placed endlessly over the road from a hash of each map cell
let stamps;
function makeStamps(){
  return [q=>{q.fillStyle='#4a4f66';for(const [x,y,r] of [[18,22,6],[34,30,4],[28,14,3]]){q.beginPath();q.ellipse(x,y,r,r*.7,x,0,7);q.fill();}},
    q=>{q.strokeStyle='#0c0e18';q.lineWidth=2;q.beginPath();q.moveTo(4,10);q.lineTo(20,22);q.lineTo(26,40);q.lineTo(44,46);q.moveTo(20,22);q.lineTo(40,18);q.stroke();},
    q=>{q.fillStyle='#343949';q.beginPath();q.arc(24,24,18,0,7);q.fill();q.strokeStyle='#151826';q.lineWidth=3;q.stroke();q.lineWidth=2;for(let y=14;y<36;y+=7){q.beginPath();q.moveTo(12,y);q.lineTo(36,y);q.stroke();}},
    q=>{q.fillStyle='#8f8a78';q.fillRect(14,18,14,10);q.fillStyle='#7a4a24';q.beginPath();q.ellipse(34,32,7,3,.7,0,7);q.fill();}
  ].map(draw=>{const s=document.createElement('canvas');s.width=s.height=48;draw(s.getContext('2d'));return s;});
}
const hash=(x,y,n)=>{const v=Math.sin(x*127.1+y*311.7+n*74.7)*43758.5453;return v-Math.floor(v);};
function drawScatter(c,m,w,h){
  if(!stamps)stamps=makeStamps();
  const S=130;
  for(let i=Math.floor((m.x-w/2)/S)-1;i<=(m.x+w/2)/S;i++)for(let j=Math.floor((m.y-h/2)/S)-1;j<=(m.y+h/2)/S;j++){
    const pick=hash(i,j,0),kind=pick<.5?0:pick<.75?1:pick<.8?2:3,size=26+22*hash(i,j,3);
    c.save();c.translate((i+hash(i,j,1))*S,(j+hash(i,j,2))*S);c.rotate(hash(i,j,4)*6.283);c.drawImage(stamps[kind],-size/2,-size/2,size,size);c.restore();
  }
}
// volumetric headlight: drifting mist that shows only inside the beam, with shadows behind whatever blocks it
// low-end version: the beam, its light shafts and mist are painted once, then copied each frame
let cheapBeam;
function beamSprite(){
  if(cheapBeam)return cheapBeam;
  cheapBeam=document.createElement('canvas');cheapBeam.width=260;cheapBeam.height=200;
  const q=cheapBeam.getContext('2d');q.translate(0,100);q.scale(.5,.5); // car at (0,0), facing right
  const fade=a=>{const g=q.createRadialGradient(0,0,20,0,0,520);g.addColorStop(0,`rgba(255,235,190,${a})`);g.addColorStop(.5,`rgba(255,235,190,${a*.4})`);g.addColorStop(1,'rgba(255,235,190,0)');return g;};
  const wedge=(y,a,b,alpha)=>{q.fillStyle=fade(alpha);q.beginPath();q.moveTo(20,y);q.lineTo(520,a);q.lineTo(520,b);q.fill();};
  wedge(0,-190,190,.3);
  q.globalCompositeOperation='source-atop';q.globalAlpha=.6;q.fillStyle=q.createPattern(fogTile(),'repeat');q.fillRect(0,-200,520,400);
  return cheapBeam;
}
function drawBeam(c,p){
  c.save();c.translate(p.x,p.y);c.rotate(p.a);c.globalCompositeOperation='lighter';c.drawImage(beamSprite(),0,-200,520,400);c.restore();
}
let air;
function drawVolume(c,g,p){
  if(!air){air=document.createElement('canvas');air.width=260;air.height=200;}
  const q=air.getContext('2d'),R=520,k=air.width/R;
  q.setTransform(1,0,0,1,0,0);q.globalCompositeOperation='source-over';q.clearRect(0,0,air.width,air.height);
  q.setTransform(k,0,0,k,0,air.height/2); // the car is at (0,0) and faces right
  const cone=q.createRadialGradient(0,0,20,0,0,R);cone.addColorStop(0,'rgba(255,235,190,.34)');cone.addColorStop(.5,'rgba(255,235,190,.13)');cone.addColorStop(1,'rgba(255,235,190,0)');
  q.fillStyle=cone;const l=!p.broken?.fl,r=!p.broken?.fr;
  q.beginPath();q.moveTo(20,l?-10:0);q.lineTo(R,l?-190:-25);q.lineTo(R,r?190:25);q.lineTo(20,r?10:0);if(l||r)q.fill();
  // mist stays fixed to the road and drifts slowly
  q.globalCompositeOperation='source-atop';
  const fog=q.createPattern(fogTile(),'repeat'),cs=Math.cos(p.a),sn=Math.sin(p.a);
  q.save();q.rotate(-p.a);q.translate(-p.x+g.time*18,-p.y+g.time*7);q.fillStyle=fog;
  q.fillRect(p.x-g.time*18-R,p.y-g.time*7-R,R*2,R*2);q.restore();
  q.globalCompositeOperation='destination-out';q.fillStyle='rgba(0,0,0,.85)';
  for(const b of [...g.obs,...g.cops]){
    const dx=b.x-p.x,dy=b.y-p.y,x=dx*cs+dy*sn,y=dy*cs-dx*sn,d=Math.hypot(x,y),r=b.r||20;
    if(x<30||d>R||d<=r)continue;
    const a=Math.atan2(y,x),half=Math.asin(r/d);
    q.beginPath();for(const [ang,len] of [[a-half,d],[a-half,R*1.3],[a+half,R*1.3],[a+half,d]])q.lineTo(Math.cos(ang)*len,Math.sin(ang)*len);q.fill();
  }
  c.save();c.translate(p.x,p.y);c.rotate(p.a);c.globalCompositeOperation='lighter';c.drawImage(air,0,-air.height/k/2,R,air.height/k);c.restore();
}

// The road is drawn once and then copied as tiles.
let road,paving;
function roadTile(){
  if(road)return road;
  road=document.createElement('canvas');road.width=road.height=480;const c=road.getContext('2d');
  for(let i=0;i<2;i++)for(let j=0;j<2;j++){
    c.fillStyle='#24283e';c.fillRect(i*240,j*240,240,240);
    for(let n=0;n<7;n++){const x=i*240+8+(n*97+i*53+j*131)%224,y=j*240+8+(n*61+i*89+j*37)%224;
      c.fillStyle=n%2?'rgba(255,255,255,.07)':'rgba(0,0,0,.15)';c.beginPath();c.ellipse(x,y,3+n%4,2+n%3,n,0,7);c.fill();}
  }
  for(let n=0;n<5000;n++){c.fillStyle=n%2?'rgba(255,255,255,.035)':'rgba(0,0,0,.11)';c.fillRect(Math.random()*480,Math.random()*480,1.5,1.5);}
  c.strokeStyle='rgba(0,0,0,.22)';c.lineWidth=1;
  for(let n=0;n<6;n++){let x=rnd(40,440),y=rnd(40,440);c.beginPath();c.moveTo(x,y);for(let i=0;i<5;i++){x+=rnd(-14,14);y+=rnd(2,14);c.lineTo(x,y);}c.stroke();}
  bakePBR(c,480);
  return road;
}
// PBR road texture, baked once: the painted tile is the albedo, noise gives height and roughness, GGX does the lighting
function bakePBR(c,N){
  const img=c.getImageData(0,0,N,N),px=img.data,H=new Float32Array(N*N),R=new Float32Array(N*N);
  const rand=(x,y)=>{const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v);};
  const noise=(x,y,f)=>{const u=x*f/N,v=y*f/N,i=u|0,j=v|0,a=u-i,b=v-j,at=(m,n)=>rand(m%f,n%f); // repeats without a seam
    return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b;};
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=y*N+x;
    H[i]=noise(x,y,160)*.6+noise(x,y,64)*.7+noise(x,y,16)*1.2;R[i]=.3+.6*noise(x+37,y+91,8);}
  const at=(x,y)=>H[((y+N)%N)*N+(x+N)%N];
  const len=Math.hypot(-.5,-.6,.62),lx=-.5/len,ly=-.6/len,lz=.62/len; // light from the top left
  const hl=Math.hypot(lx,ly,lz+1),hx=lx/hl,hy=ly/hl,hz=(lz+1)/hl;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=y*N+x;
    let nx=at(x-1,y)-at(x+1,y),ny=at(x,y-1)-at(x,y+1),nz=1.4;const l=Math.hypot(nx,ny,nz);nx/=l;ny/=l;nz/=l;
    const nl=Math.max(0,nx*lx+ny*ly+nz*lz),nh=Math.max(0,nx*hx+ny*hy+nz*hz),a2=R[i]**4,den=nh*nh*(a2-1)+1;
    const spec=Math.min(1.5,a2/(Math.PI*den*den))*nl*26,diff=.4+.96*nl;
    for(let k=0;k<3;k++)px[i*4+k]=px[i*4+k]*diff+spec*(k===2?1.2:1);
  }
  c.putImageData(img,0,0);
}
// smoothing that looks the same at 30, 60 or 120 frames per second
const ease=(rate,dt)=>1-Math.exp(-rate*dt);

// Everything below is painted once into small images and then only copied, which keeps phones fast.
const art={};
const paint=(key,size,draw)=>{if(!art[key]){const s=document.createElement('canvas');s.width=s.height=size;draw(s.getContext('2d'));art[key]=s;}return art[key];};
const badge=type=>paint(type,128,q=>{const [col,,name]=ITEMS[type];
  const body=q.createRadialGradient(48,40,4,64,64,60);body.addColorStop(0,'#4a5270');body.addColorStop(.6,'#1b1f30');body.addColorStop(1,'#0a0c14');
  q.fillStyle=body;q.beginPath();q.arc(64,64,58,0,7);q.fill();
  q.strokeStyle=col;q.lineWidth=7;q.stroke();q.strokeStyle='rgba(255,255,255,.35)';q.lineWidth=2;q.beginPath();q.arc(64,64,50,0,7);q.stroke();
  q.fillStyle=col;icon(q,name,64,66,62);
  const shine=q.createLinearGradient(0,10,0,62);shine.addColorStop(0,'rgba(255,255,255,.5)');shine.addColorStop(1,'rgba(255,255,255,0)');
  q.fillStyle=shine;q.beginPath();q.ellipse(64,34,38,22,0,0,7);q.fill();});
const dome=()=>paint('dome',256,q=>{
  q.beginPath();q.arc(128,128,124,0,7);q.clip();
  const g=q.createRadialGradient(128,128,50,128,128,124);g.addColorStop(0,'rgba(95,240,255,0)');g.addColorStop(.75,'rgba(60,190,255,.18)');g.addColorStop(1,'rgba(190,255,255,.85)');
  q.fillStyle=g;q.fillRect(0,0,256,256);
  q.strokeStyle='rgba(190,250,255,.35)';q.lineWidth=1.5;
  for(let row=0;row<10;row++)for(let n=0;n<10;n++){const x=n*33+(row%2)*16.5,y=row*28.5;q.beginPath();
    for(let k=0;k<=6;k++){const a=k*1.047+.524;q.lineTo(x+Math.cos(a)*19,y+Math.sin(a)*19);}q.stroke();}});
// a crackling bolt: wide coloured line with a white core
function bolt(c,x1,y1,x2,y2,col,w,jag){
  const pts=[[x1,y1]],len=Math.hypot(x2-x1,y2-y1)||1,nx=(y1-y2)/len,ny=(x2-x1)/len;
  for(let n=1;n<6;n++){const k=n/6,o=rnd(-jag,jag);pts.push([x1+(x2-x1)*k+nx*o,y1+(y2-y1)*k+ny*o]);}
  pts.push([x2,y2]);
  for(const [style,width] of [[col,w],['#fff',w*.35]]){c.strokeStyle=style;c.lineWidth=width;c.beginPath();pts.forEach(([x,y])=>c.lineTo(x,y));c.stroke();}
}
function drawPowers(c,g,at){
  const t=g.time,{x,y}=at,lite=Q().lite;
  c.save();c.lineCap='round';c.lineJoin='round';
  for(const o of g.cops)if(o.ice>0){ // ice shell and frost crystals
    c.globalAlpha=Math.min(1,o.ice*2);c.fillStyle='rgba(150,215,255,.38)';c.strokeStyle='#e6f7ff';c.lineWidth=2;c.beginPath();
    for(let n=0;n<10;n++){const a=n*.628+o.a,r=n%2?27:40;c.lineTo(o.x+Math.cos(a)*r,o.y+Math.sin(a)*r);}c.closePath();c.fill();c.stroke();}
  c.globalAlpha=1;c.globalCompositeOperation='lighter';
  for(const b of g.beams){ // plasma strike
    const k=Math.min(1,b.t/.22),bx=x+(b.o.x-x)*k,by=y+(b.o.y-y)*k,fade=Math.max(0,Math.min(1,(.5-b.t)*4));
    c.globalAlpha=fade;bolt(c,x,y,bx,by,'#ff2f92',11,16);if(!lite)bolt(c,x,y,bx,by,'#8a5cff',4,30);
    glow(c,'red',bx,by,42,fade);glow(c,'hot',bx,by,22,fade);c.globalAlpha=1;}
  if(g.heal>0){ // green sparks spiral up around the car while a scan line sweeps it
    const fade=Math.min(1,g.heal*2);
    for(let n=0,N=lite?10:18;n<N;n++){const k=(t*.9+n/N)%1,a=n*2.4+t*5,px=x+Math.cos(a)*(34-14*k),py=y+Math.sin(a)*16+22-k*70;
      glow(c,'green',px,py,9-5*k,fade*(1-k));c.fillStyle=`rgba(210,255,225,${fade*(1-k)})`;c.fillRect(px-1,py-4,2,8);c.fillRect(px-4,py-1,8,2);}
    c.save();c.translate(x,y);c.rotate(at.a);const sx=-28+((t*1.7)%1)*56;
    c.fillStyle=`rgba(80,255,150,${.7*fade})`;c.fillRect(sx-2,-17,4,34);c.fillStyle=`rgba(80,255,150,${.2*fade})`;c.fillRect(sx-9,-17,18,34);c.restore();}
  if(g.regen){ // gentle pulse and small rising crosses while self-repairing
    glow(c,'green',x,y,44,.3+.12*Math.sin(t*6));
    for(let n=0;n<6;n++){const k=(t*.7+n/6)%1,px=x+Math.sin(n*2.4)*22,py=y+12-k*46;
      c.fillStyle=`rgba(150,255,185,${1-k})`;c.fillRect(px-1.2,py-4,2.4,8);c.fillRect(px-4,py-1.2,8,2.4);}}
  if(g.power>0){ // bolts arc over the body while energy streaks rush in
    const fade=Math.min(1,g.power*2);c.globalAlpha=fade;
    for(let n=0;n<(lite?2:4);n++){const a=rnd(0,7),b=a+rnd(1,2.5);bolt(c,x+Math.cos(a)*30,y+Math.sin(a)*30,x+Math.cos(b)*30,y+Math.sin(b)*30,'#2f9bff',5,10);}
    c.lineWidth=2.5;c.strokeStyle='#ffe28a';c.beginPath();
    for(let n=0;n<14;n++){const a=n*.449,k=(t*2.4+n*.37)%1,r=100-72*k;c.moveTo(x+Math.cos(a)*r,y+Math.sin(a)*r);c.lineTo(x+Math.cos(a)*(r+22*(1-k)),y+Math.sin(a)*(r+22*(1-k)));}
    c.stroke();glow(c,'blue',x,y,46,.6*fade);c.globalAlpha=1;}
  if(g.magnet>0){ // field rings pulled inward
    for(let n=0;n<3;n++){const k=(t*1.4+n/3)%1;c.strokeStyle=`rgba(255,90,95,${k*.8*Math.min(1,g.magnet)})`;c.lineWidth=3;
      for(const side of [0,Math.PI]){c.beginPath();c.arc(x,y,130-95*k,side+t-.7,side+t+.7);c.stroke();}}}
  if(g.shield>0){ // glassy hex dome
    const R=(46+Math.sin(t*5)*1.5)*(1+Math.max(0,g.raise)*1.6);
    c.globalAlpha=g.shield<1.5&&Math.floor(t*10)%2?.3:1;
    c.save();c.translate(x,y);c.rotate(t*.6);c.drawImage(dome(),-R,-R,R*2,R*2);c.restore();
    c.strokeStyle='rgba(255,255,255,.85)';c.lineWidth=3;c.beginPath();c.arc(x,y,R-5,3.6,4.7);c.stroke();}
  c.restore();
}

// oil spills: ragged puddles with drips and a rainbow sheen, painted once
const spills=[];
function oilSprite(n){
  if(spills[n])return spills[n];
  const s=spills[n]=document.createElement('canvas');s.width=s.height=128;const q=s.getContext('2d');q.translate(64,64);
  const pts=Array.from({length:13},(_,i)=>{const a=i/13*6.283,r=rnd(20,44);return [Math.cos(a)*r*1.15,Math.sin(a)*r*.75];});
  const mid=i=>{const a=pts[i%13],b=pts[(i+1)%13];return [(a[0]+b[0])/2,(a[1]+b[1])/2];};
  q.beginPath();q.moveTo(...mid(12));pts.forEach((pt,i)=>q.quadraticCurveTo(...pt,...mid(i)));
  q.fillStyle='rgba(6,5,9,.9)';q.fill();q.save();q.clip();
  [['120,70,255',-14,-6],['0,200,170',12,4],['255,150,60',2,12]].forEach(([col,x,y])=>{const g=q.createRadialGradient(x,y,0,x,y,26);g.addColorStop(0,`rgba(${col},.28)`);g.addColorStop(1,`rgba(${col},0)`);q.fillStyle=g;q.fillRect(-64,-64,128,128);});
  q.restore();
  q.fillStyle='rgba(6,5,9,.85)';for(let i=0;i<12;i++){const a=rnd(0,7),d=rnd(38,58);q.beginPath();q.ellipse(Math.cos(a)*d,Math.sin(a)*d*.75,rnd(1.5,6),rnd(1,3),a,0,7);q.fill();}
  q.strokeStyle='rgba(230,240,255,.4)';q.lineWidth=2;q.lineCap='round';q.beginPath();q.moveTo(-22,-8);q.quadraticCurveTo(-12,-20,6,-17);q.stroke();
  return s;
}
// planar road reflection: a soft, faint mirror image of each car just below it
const DARK=.75; // night vignette: 0 is off, .9 is very dark
const REFLECT=.32; // strength: 0 is off, .35 looks wet
const glossy={};
function glossSprite(body,cop){
  const key=body.join()+cop;
  if(!glossy[key]){ // shrunk once; stretching it back up softens it without a costly blur filter
    const s=document.createElement('canvas');s.width=48;s.height=27;s.getContext('2d').drawImage(carSprite(body,cop),0,0,48,27);glossy[key]=s;
  }
  return glossy[key];
}
function drawReflection(c,o,body,cop,t){
  const up=o.air>0?Math.sin(Math.PI*(1-o.air/AIR)):0; // a jumping car's image drops away and fades
  c.save();c.translate(o.x,o.y+(24+60*up)*o.sc);
  c.globalAlpha=REFLECT*(1-.7*up);
  c.save();c.rotate(o.a);c.scale(o.sc*1.04,o.sc*1.04);c.drawImage(glossSprite(body,cop),-32,-18,64,36);c.restore();
  if(!Q().lite){ // lights smear into long streaks on a smooth road
    c.globalCompositeOperation='lighter';
    const back=-24*o.sc,colour=cop&&Math.floor(t*8)%2===0?'blue':'red';
    c.translate(cop?0:Math.cos(o.a)*back,cop?0:Math.sin(o.a)*back);c.scale(.5,1.7);
    glow(c,colour,0,0,22,REFLECT*(cop?1.6:1.2));
  }
  c.restore();
}
function render(cv,g,dt){
  const c=cv.getContext('2d',{alpha:false}),r=Math.min(window.devicePixelRatio||1,Q().res),W=cv.clientWidth,H=cv.clientHeight;
  if(cv.width!==Math.round(W*r))cv.width=Math.round(W*r);
  if(cv.height!==Math.round(H*r))cv.height=Math.round(H*r);
  let z=Math.max(1,Math.min(1.2,Math.min(W,H)/600))*.82,p=g.p;
  if(g.count>0){const q=1-Math.min(1,g.count/3);g.zoom=.6+q*q*(3-2*q)*.85;}
  else g.zoom=(g.zoom||1)+((1.1-p.sp/5500-(p.boosting?.11+.045*(g.burn||0):0))-(g.zoom||1))*ease(2.5,dt);
  if(Math.min(W,H)<600)z*=.76; // phones: camera sits higher, so more road is visible
  z*=g.zoom*(1+(g.punch||0)*.24)*1.15; // 1.15 = camera closer
  g.view=Math.hypot(W,H)/2/z;
  c.setTransform(r,0,0,r,0,0);
  const m=g.cam,k=ease(6,dt);
  m.x+=(p.x+p.vx*.32-m.x)*k;m.y+=(p.y+p.vy*.32-m.y)*k;
  lean(cv,g,dt);
  g.tf={z,W,H,x:m.x,y:m.y};
  const jolt=g.shake*(calm?.4:2.4);c.translate(W/2+rnd(-1,1)*jolt+g.kx,H/2+rnd(-1,1)*jolt+g.ky);c.scale(z,z);c.translate(-m.x,-m.y);
  const w=W/z,h=H/z;
  if(!paving)paving=c.createPattern(roadTile(),'repeat');
  c.fillStyle=paving;c.fillRect(m.x-w/2-60,m.y-h/2-60,w+120,h+120);
  if(!Q().lite)drawScatter(c,m,w,h);
  (g.scorch||[]).forEach(q=>glow(c,'shade',q.x,q.y,q.r,.75*Math.min(1,(20-(g.time-q.born))/5)));
  const seen=o=>Math.abs(o.x-m.x)<w/2+120&&Math.abs(o.y-m.y)<h/2+120; // skip what is off screen
  makeFx();
  const blasts=g.blasts=(g.blasts||[]).filter(b=>(b.age+=dt)<3);
  blasts.forEach(b=>{if(Q().lite||!seen(b))return;const R=b.size;c.globalAlpha=.7*Math.min(1,(3-b.age));c.drawImage(soft,b.x-R,b.y-R*.9,R*2,R*1.8);});
  c.globalAlpha=1;
  c.strokeStyle='rgba(0,0,0,.6)';c.lineWidth=7;c.lineCap='round';c.beginPath();
  g.skids.forEach(k=>{if(!seen({x:k[0],y:k[1]}))return;c.moveTo(k[0],k[1]);c.lineTo(k[5],k[6]);c.moveTo(k[2],k[3]);c.lineTo(k[7],k[8]);});c.stroke();c.lineCap='butt';
  // planar reflections: drawn on the road first, so every solid object sits on top of its own image
  c.globalAlpha=REFLECT;
  g.obs.forEach(b=>{if(!seen(b))return;c.fillStyle=b.type==='tyre'?'#000':b.type==='rock'?'#a39d92':'#ff4a3d';
    c.beginPath();c.ellipse(b.x,b.y+b.r*1.15,b.r*.95,b.r*.7,0,0,7);c.fill();});
  g.items.forEach(i=>{if(!seen(i))return;c.fillStyle=ITEMS[i.type][0];c.beginPath();c.ellipse(i.x,i.y+34,i.type==='coin'?12:18,7,0,0,7);c.fill();});
  c.globalAlpha=1;
  if(g.dead===undefined&&seen(p))drawReflection(c,p,PAINTS[g.paint].col,false,g.time);
  g.cops.forEach(o=>{if(seen(o))drawReflection(c,o,TYPES[o.kind].col,true,g.time);});
  (g.soot||[]).forEach(f=>{if(seen(f))glow(c,'soot',f.x,f.y,f.r,f.dark*SMOKE*f.l/f.max);});
  g.puffs.forEach(f=>{if(f.type==='smoke'&&seen(f))glow(c,'smoke',f.x,f.y,f.r,.75*f.l/f.max);});
  c.globalCompositeOperation='lighter';
  g.puffs.forEach(f=>{if(!seen(f))return;const q=f.l/f.max;
    if(f.type==='fire')glow(c,q>.7?'hot':q>.35?'fire':'ember',f.x,f.y,f.r,q*.9);
    else if(f.type==='spark'){c.strokeStyle=`rgba(255,${Math.round(100+140*q)},60,${q})`;c.lineWidth=1.5;c.beginPath();c.moveTo(f.x,f.y);c.lineTo(f.x-f.vx*.03,f.y-f.vy*.03);c.stroke();}
  });
  c.globalCompositeOperation='source-over';
  drawDust(c,g,seen);
  g.items.forEach(i=>{if(!seen(i))return;const [col,,name]=ITEMS[i.type],coin=i.type==='coin',R=coin?15:25;
    if(coin){c.fillStyle=col;c.beginPath();c.arc(i.x,i.y,R,0,7);c.fill();c.strokeStyle='#a87400';c.lineWidth=3;c.stroke();c.fillStyle='#6b4a00';icon(c,name,i.x,i.y,17);return;}
    const bob=Math.sin(g.time*3.5+i.x),y=i.y-8+bob*6,turn=Math.cos(g.time*2.2+i.y);
    c.fillStyle='rgba(0,0,0,.4)';c.beginPath();c.ellipse(i.x,i.y+26,19+bob*3,6+bob,0,0,7);c.fill();
    c.save();c.translate(i.x,y);c.scale(Math.max(.18,Math.abs(turn)),1);c.drawImage(badge(i.type),-29,-29,58,58);c.restore();
    c.fillStyle=col;for(const o of [0,Math.PI]){const a=g.time*3+o;c.beginPath();c.arc(i.x+Math.cos(a)*36,y+Math.sin(a)*13,3,0,7);c.fill();}});
  g.oils.forEach(q=>{if(!seen(q))return;const age=g.time-q.born,R=40*Math.min(1,.45+age*1.6); // spreads as it lands
    c.save();c.globalAlpha=Math.max(0,Math.min(1,6-age));c.translate(q.x,q.y);c.rotate(q.dir??q.a);c.drawImage(oilSprite(Math.floor(q.a*997)%4),-R*1.15,-R,R*2.3,R*2);c.restore();});
  g.obs.forEach(b=>{if(!seen(b))return;c.save();c.translate(b.x,b.y);
    c.drawImage(soft,9-b.r*1.3,11-b.r*1.4,b.r*2.6,b.r*2.8);
    if(b.type==='tyre'){c.rotate(g.time*9+b.seed);c.fillStyle='#101114';c.beginPath();c.arc(0,0,b.r,0,7);c.fill();
      c.strokeStyle='#3a3d44';c.lineWidth=4;for(let n=0;n<10;n++){const a=n*.628;c.beginPath();c.moveTo(Math.cos(a)*b.r*.72,Math.sin(a)*b.r*.72);c.lineTo(Math.cos(a+.2)*b.r,Math.sin(a+.2)*b.r);c.stroke();}
      c.fillStyle='#9aa0aa';c.beginPath();c.arc(0,0,b.r*.5,0,7);c.fill();c.fillStyle='#33363d';for(let n=0;n<5;n++){c.beginPath();c.arc(Math.cos(n*1.257)*b.r*.28,Math.sin(n*1.257)*b.r*.28,3,0,7);c.fill();}
    }else if(b.type==='rock'){c.rotate(b.seed);
      c.fillStyle='#7d786f';
      c.beginPath();for(let n=0;n<8;n++){const R=b.r*(.82+.26*Math.abs(Math.sin(n*2.7+b.seed)));c.lineTo(Math.cos(n*.785)*R,Math.sin(n*.785)*R);}c.closePath();c.fill();c.strokeStyle='#22201d';c.lineWidth=2;c.stroke();
    }else{c.rotate((b.x+b.y)/40);c.fillStyle='#d4241f';c.beginPath();c.arc(0,0,b.r,0,7);c.fill();c.strokeStyle='#ffd23f';c.lineWidth=4;c.beginPath();c.arc(0,0,b.r*.65,0,7);c.stroke();c.fillStyle='#ffd23f';icon(c,'fire',0,0,15);}
    c.restore();});
  makeFx();(g.hulks||[]).forEach(h=>drawHulk(c,h));
  [p,...g.cops].forEach((o,i)=>{
    if(!seen(o))return;
    c.save();c.translate(o.x+7,o.y+10);c.rotate(o.a);c.scale(o.sc,o.sc);
    c.drawImage(soft,-32,-24,64,48);c.restore();
  });
  p.vol=g.dead===undefined&&!(g.air>0);
  if(p.vol){if(Q().lite)drawBeam(c,p);else drawVolume(c,g,p);}
  g.cops.forEach(o=>{if(seen(o))drawCar(c,o.air>0?lifted(o,o.air):o,TYPES[o.kind].col,true,g.time);});
  g.fx=(g.fx||0)+((p.boosting?1:0)-(g.fx||0))*ease(8,dt);
  // motion blur: faded copies of the car trail behind it, longer and stronger the faster it goes
  const speed=Math.hypot(p.vx,p.vy),want=Math.max(0,Math.min(1,(speed-400)/1000));
  g.blur=(g.blur||0)+(want-(g.blur||0))*ease(6,dt);
  if(g.blur>.05&&(!Q().lite||g.fx>.1)){ // slower devices: only while boosting
    const smear=(img,o,dx,dy,length,count,strength,stretch)=>{
      for(let n=count;n>0;n--){const f=n/count; // farthest copy first, so it is the faintest
        c.save();c.globalAlpha=strength*(1.05-f)*(4/(count+2));c.translate(o.x-dx*length*f,o.y-dy*length*f);c.rotate(o.a);c.scale(o.sc*(1+stretch*f),o.sc*(1-.12*f));
        c.drawImage(img,-32,-18,64,36);c.restore();}
    };
    const dx=p.vx/(speed||1),dy=p.vy/(speed||1);
    if(g.dead===undefined&&!(g.air>0))smear(carSprite(PAINTS[g.paint].col,false),p,dx,dy,(80+(120+40*(g.burn||0))*g.fx)*g.blur,Q().lite?4:12,g.blur,.3*g.blur);
    if(!Q().lite)g.cops.forEach(o=>{if(seen(o)&&o.s>600)smear(carSprite(TYPES[o.kind].col,true),o,Math.cos(o.m??o.a),Math.sin(o.m??o.a),o.s*.045,4,.45,.15);});
  }
  if(p.boosting&&!g.was)g.fire=1;g.was=p.boosting;g.fire=Math.max(0,(g.fire||0)-dt*4);
  drawFlame(c,p,g.burn||0,performance.now()/1000,g.fire);
  const L=p.lights||[];
  c.strokeStyle='#ff2440';c.lineCap='round';
  for(let part3=0;part3<3;part3++){ // three pieces, each fainter than the last
    const from=Math.floor(L.length*part3/3),to=Math.min(L.length,Math.floor(L.length*(part3+1)/3)+1);
    if(to-from<2)continue;
    c.globalAlpha=(p.braking?.75:.5)*(1-part3*.32);c.lineWidth=3.2-part3*.8;c.beginPath();
    for(const side of [-1,1])if(!p.broken?.[side<0?'rl':'rr'])for(let i=from;i<to;i++){const t=L[i];c[i===from?'moveTo':'lineTo'](t.x+t.nx*side,t.y+t.ny*side);}
    c.stroke();}
  c.lineCap='butt';c.globalAlpha=1;
  if(g.dead===undefined){drawCar(c,g.air>0?lifted(p,g.air):p,PAINTS[g.paint].col,false,g.time);
  c.globalCompositeOperation='lighter';
  for(const side of [-1,1])if(!p.broken?.[side<0?'rl':'rr'])glow(c,'red',p.x-Math.cos(p.a)*24-Math.sin(p.a)*7*side,p.y-Math.sin(p.a)*24+Math.cos(p.a)*7*side,p.braking?16:9,p.braking?1:.7);
  c.globalCompositeOperation='source-over';}
  const rush=Math.max(g.fx*(.8+.25*(g.burn||0)),(g.blur-.3)*.9); // streaks show at high speed, strongest on boost
  if(rush>.05&&(!Q().lite||g.fx>.1)){ // speed lines
    c.save();c.setTransform(r,0,0,r,0,0);
    const R=Math.hypot(W,H)/2,v=Math.hypot(p.vx,p.vy)||1,dx=p.vx/v,dy=p.vy/v,now=performance.now()/1000;
    const tint=g.fx>.3?HEAT[Math.min(2,Math.round((g.burn||0)/.9))]:[200,225,255];
    c.strokeStyle=`rgba(${tint},${Math.min(.6,rush*.5)})`;c.lineWidth=2.5;c.beginPath();
    for(let n=0;n<(Q().fancy?24:Q().lite?10:12);n++){const side=((n*37)%100/100-.5)*R*1.5,along=R-((now*(1500+n*37)+n*211)%(R*2)),x=W/2-dy*side+dx*along,y=H/2+dx*side+dy*along,L=(35+(n*53)%70)*(.5+rush*.6);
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
  if(g.dead===undefined)drawPowers(c,g,g.air>0?lifted(p,g.air):p);
  g.debris.forEach(d=>{const z=d.z||0;c.save();c.globalAlpha=Math.min(1,d.l);
    if(z>4){c.fillStyle='rgba(0,0,0,.35)';c.fillRect(d.x-d.w/2,d.y-2,d.w,4);}
    c.translate(d.x,d.y-z);c.rotate(d.a);
    if(d.wheel)c.drawImage(wheelSprite(),-8,-4.5,16,9);else if(d.glass){c.fillStyle=d.col;c.beginPath();c.moveTo(-d.w,0);c.lineTo(d.w*.6,-d.w*.7);c.lineTo(d.w*.3,d.w*.8);c.fill();}
    else{c.fillStyle=d.col;c.fillRect(-d.w/2,-2,d.w,4);}
    c.restore();});
  g.rings.forEach(x=>{c.globalAlpha=x.l*2;c.strokeStyle=x.col;const t=Math.max(0,Math.min(1,1-x.l*2));c.lineWidth=1+7*(1-t);c.beginPath();c.arc(x.x,x.y,20+120*(1-(1-t)*(1-t)),0,7);c.stroke();});
  c.globalCompositeOperation='lighter';
  blasts.forEach(b=>{if(b.age<0||b.age>.45||!seen(b))return;const t=b.age/.45,R=b.size*(.5+1.7*(1-Math.pow(1-t,3)));
    c.globalAlpha=Math.pow(1-t,1.4);c.drawImage(ball,b.x-R,b.y-R,R*2,R*2);});
  c.globalAlpha=1;c.globalCompositeOperation='source-over';
  g.hits=g.hits.filter(h=>(h.l-=dt)>0);
  g.hits.forEach(h=>{const q=h.l/.3,R=25+(1-q)*70;c.save();c.translate(h.x,h.y);c.globalCompositeOperation='lighter';
    glow(c,'hot',0,0,R,q);c.strokeStyle=`rgba(255,240,200,${q})`;c.lineWidth=4*q+1;
    for(let n=0;n<10;n++){const a=n*.628+(n%2)*.2,L=R*(n%2?1:1.5);c.beginPath();c.moveTo(Math.cos(a)*R*.4,Math.sin(a)*R*.4);c.lineTo(Math.cos(a)*L,Math.sin(a)*L);c.stroke();}
    c.restore();});
  g.flash-=dt;if(g.flash>0){c.globalCompositeOperation='lighter';glow(c,'hot',p.x,p.y,45,g.flash*5);c.globalCompositeOperation='source-over';}
  g.floats.forEach(x=>{c.globalAlpha=Math.min(1,x.l*2);c.fillStyle=x.col;c.font=`700 ${Math.round(18/z)}px Barlow,sans-serif`;c.textAlign='center';c.fillText(x.text,x.x,x.y-50-(1-x.l)*50);});
  c.globalAlpha=1;
}

// share image: the same layout as the result screen, without the buttons
async function makeCard(g,svg){
  const art=svg.cloneNode(true);art.setAttribute('width','860');art.setAttribute('height','478');
  const car=new Image();car.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(art));
  await Promise.all([car.decode(),document.fonts?.load("italic 800 100px Barlow").catch(()=>{})]);
  const cv=document.createElement('canvas');cv.width=1080;cv.height=1620;const c=cv.getContext('2d');
  const record=g.time>g.prevBest,time=fmt(g.time);
  c.fillStyle='#0b0414';c.fillRect(0,0,1080,1620);
  const text=(t,x,y,size,color,align='center')=>{c.fillStyle=color;c.textAlign=align;c.font=`italic 800 ${size}px Barlow,sans-serif`;c.fillText(t,x,y);};
  const box=(x,y,w,h,r,fill,line)=>{c.beginPath();c.roundRect(x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill();}c.strokeStyle=line;c.lineWidth=5;c.stroke();};
  const tilt=(y,angle,draw)=>{c.save();c.translate(540,y);c.rotate(angle);draw();c.restore();};
  c.fillStyle=record?'#fcd34d':'#fff';icon(c,record?'trophy':'handcuffs',540,130,130);
  tilt(325,-.052,()=>{text(record?'New record!':'Busted!',0,0,132,'#fff');
    const q=c.createLinearGradient(-220,0,220,0);q.addColorStop(0,'#a855f7');q.addColorStop(1,'transparent');
    c.fillStyle=q;c.beginPath();c.roundRect(-220,30,440,16,8);c.fill();});
  c.save();c.translate(540,545);c.transform(1,0,-.105,1,0,0);box(-470,-135,940,270,60,'rgba(255,255,255,.05)','rgba(192,132,252,.25)');c.restore();
  text('Survived for',540,480,46,'#d8b4fe');
  c.font='italic 800 190px Barlow,sans-serif';
  const main=time.slice(0,-1),last=time.slice(-1),left=540-c.measureText(time).width/2;
  text(main,left,650,190,'#fff','left');const wide=c.measureText(main).width;text(last,left+wide,650,190,'#a855f7','left');
  c.drawImage(car,110,741,860,478);
  [[g.wrecks,'Cops destroyed',110],[g.coins,'Coins stolen',555]].forEach(([n,label,x])=>{
    box(x,1260,415,230,48,'rgba(255,255,255,.05)','rgba(168,85,247,.6)');
    text(String(n),x+207,1385,110,'#fff');text(label,x+207,1450,42,'#d8b4fe');});
  text('Drift Police Chase',540,1580,40,'#aab3cf');
  return cv;
}

// front view of the car, coloured with the selected paint
function FrontCar({col:[dark,light]}){
  const lamp=<><path d="M62 92L112 104L106 116L70 110Z" fill="#12081f"/><path d="M68 97L106 107L102 111L74 106Z" fill="#e9f6ff" style={{filter:'drop-shadow(0 0 6px #7cc4ff)'}}/></>;
  return <svg viewBox="0 0 360 200" className="w-full" aria-hidden="true">
    <defs>
      <linearGradient id="paint" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={light}/><stop offset="1" stopColor={dark}/></linearGradient>
    </defs>
    <ellipse cx="180" cy="172" rx="135" ry="10" fill="#000" opacity=".7"/>
    <g fill="#08060d"><rect x="54" y="122" width="40" height="50" rx="10"/><rect x="266" y="122" width="40" height="50" rx="10"/></g>
    <g fill="url(#paint)" stroke={light} strokeWidth="1.5">
      <path d="M100 82L128 36Q132 30 142 29Q180 23 218 29Q228 30 232 36L260 82Z"/>
      <path d="M92 72L66 68Q58 70 62 79L88 85ZM268 72L294 68Q302 70 298 79L272 85Z"/>
      <path d="M50 108Q55 88 100 79Q180 66 260 79Q305 88 310 108L314 142Q312 160 292 162L68 162Q48 160 46 142Z"/>
    </g>
    <path d="M113 76L136 40Q180 32 224 40L247 76Q180 66 113 76Z" fill="#150f26"/>
    <path d="M140 42L120 72H142L170 38Z" fill="#fff" opacity=".12"/>
    <g fill="#12081f"><path d="M143 73L156 72L165 97L152 97ZM217 73L204 72L195 97L208 97Z"/>
      <path d="M122 108H238L226 129H134Z"/><path d="M112 138H248L262 157H98Z"/><path d="M56 134L92 140L100 156L62 154ZM304 134L268 140L260 156L298 154Z"/></g>
    <g fill="#fff"><path d="M168 73H176L175 108H166ZM184 73H192L194 108H185ZM167 27H176V35H166ZM184 27H193L194 35H184Z"/></g>
    {lamp}<g transform="matrix(-1 0 0 1 360 0)">{lamp}</g>
    <path d="M70 165H290" stroke="#000" strokeWidth="6" strokeLinecap="round"/>
  </svg>;
}

function Result({game,best,error,onAgain,onHome}){
  const record=game.time>game.prevBest,time=fmt(game.time);
  best=Math.max(best||0,game.time);
  const [note,setNote]=useState(''),blob=useRef(null);
  const carBox=useRef();
  useEffect(()=>{makeCard(game,carBox.current.querySelector('svg')).then(cv=>{cv.toBlob(b=>blob.current=b);})
    .catch(()=>setNote('Could not make the image. Take a screenshot instead.'));},[]);
  const text=`I survived ${time} in Drift Police Chase. Can you beat me? ${location.origin+location.pathname}?ref=1`;
  const share=async()=>{
    try{const file=new File([blob.current],'my-escape.png',{type:'image/png'});await navigator.share({files:[file],text});}
    catch(e){if(e.name!=='AbortError')setNote('Sharing is blocked here. Take a screenshot and post it.');}
  };
  return <div className="scroll absolute inset-0 z-20 overflow-y-auto overflow-x-hidden text-white text-center" style={{background:'#0b0414'}}>
    <button aria-label="Main menu" onClick={onHome} className="toon toon-sm absolute left-3 w-11 h-11 z-10 bg-slate-900/40" style={{position:'absolute',top:'calc(12px + env(safe-area-inset-top, 0px))'}}><i className="fa-solid fa-house"></i></button>
    <div className="min-h-full w-full max-w-md mx-auto flex flex-col items-center justify-evenly gap-2 px-6 pt-14 pb-4 italic font-extrabold" style={{paddingBottom:'calc(16px + env(safe-area-inset-bottom, 0px))'}}>
      <div>
        <span key={String(record)}><i className={`fa-solid ${record?'fa-trophy text-amber-300':'fa-handcuffs'} text-5xl`}></i></span>
        <h2 className="text-5xl mt-2 -rotate-3">{record?'New record!':'Busted!'}</h2>
        <div className="h-1.5 w-44 mx-auto -rotate-3 rounded-full bg-gradient-to-r from-purple-500 to-transparent"></div>
      </div>
      {game.duel&&<p role="status" className={`w-full rounded-2xl border-2 px-3 py-2 text-xl ${game.duel.won?'border-emerald-400 bg-emerald-600/30':'border-rose-400 bg-rose-600/30'}`}>
        {game.duel.won?`Challenge won! You beat ${game.duel.name}`:`Challenge lost. ${game.duel.name} survived ${fmt(game.duel.target)}`}</p>}
      <div className="w-full -skew-x-6 rounded-3xl border-2 border-purple-400/25 bg-white/5 py-3">
        <div className="skew-x-6"><p className="text-lg text-purple-300">Survived for</p>
          <p className="text-7xl tabular-nums leading-none">{time.slice(0,-1)}<span className="text-purple-500">{time.slice(-1)}</span></p></div>
      </div>
      <div className="w-full grid grid-cols-3 divide-x divide-purple-400/25 rounded-2xl border-2 border-purple-400/25 bg-white/5">
        {[['fa-car-burst','Cops destroyed',game.wrecks||0],['fa-coins','Coins stolen',game.coins||0],['fa-trophy','Best survival',fmt(best)]].map(([icon,label,value])=>
          <div key={label} className="px-1 py-1.5">
            <i className={`fa-solid ${icon} text-sm text-amber-300`}></i>
            <p className="text-base tabular-nums leading-tight">{value}</p>
            <p className="text-[10px] text-purple-300">{label}</p>
          </div>)}
      </div>
      <div className="relative w-full">
        <div ref={carBox} className="relative mx-auto" style={{maxWidth:'min(100%,44vh)'}}><FrontCar col={PAINTS[game.paint].col}/></div>
      </div>
      <div className="w-full grid grid-cols-2 gap-3 hidden">
        {[['fa-car-burst',game.wrecks,'Cops destroyed'],['fa-coins text-amber-300',game.coins,'Coins stolen']].map(([icon,n,label])=>
          <div key={label} className="rounded-3xl border-2 border-purple-500/60 bg-white/5 py-3">
            <i className={`fa-solid ${icon} text-2xl`}></i>
            <p className="text-4xl tabular-nums">{n}</p>
            <p className="text-sm text-purple-300">{label}</p>
          </div>)}
      </div>
      <div className="w-full flex flex-col gap-3 text-xl">
        {(note||error)&&<p role="status" className="text-sm text-amber-300">{note||error}</p>}
        <button onClick={share} className="w-full rounded-full border-2 border-fuchsia-400/70 bg-gradient-to-r from-fuchsia-600 to-indigo-600 py-4 italic font-extrabold shadow-lg shadow-purple-600/50"><i className="fa-solid fa-share-nodes mr-3"></i>Share result</button>
        <button onClick={onAgain} className="w-full rounded-full border-2 border-white/20 bg-white/5 py-3 italic font-extrabold"><i className="fa-solid fa-rotate-left mr-3"></i>Play again</button>
      </div>
    </div>
  </div>;
}

const sfx={muted:false,
  init(){
    if(this.a){this.a.resume();return;}
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    const a=this.a=new AC();this.out=a.createGain();this.out.gain.value=this.muted?0:.6;this.out.connect(a.destination);
    const press=a.createDynamicsCompressor();this.out.disconnect();this.out.connect(press).connect(a.destination); // keeps big hits loud without distorting
    const tail=a.createBuffer(2,a.sampleRate*1.2,a.sampleRate);for(let ch=0;ch<2;ch++){const e=tail.getChannelData(ch);for(let i=0;i<e.length;i++)e[i]=(Math.random()*2-1)*Math.pow(1-i/e.length,3);}
    this.verb=a.createConvolver();this.verb.buffer=tail;const wet=a.createGain();wet.gain.value=.35;this.verb.connect(wet).connect(this.out); // street echo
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
  // a 3D point in the sound field; dx,dy are world distances from the player
  panner(model){const n=this.a.createPanner();n.panningModel=model;n.refDistance=2;n.rolloffFactor=.8;n.connect(this.out);return n;},
  place(n,dx,dy){n.positionX.value=dx/120;n.positionZ.value=dy/120;},
  sirens(on,g){
    if(!this.sir)this.sir=[0,1,2].map(()=>{const o=this.a.createOscillator(),v=this.a.createGain(),n=this.panner('equalpower');o.type='triangle';v.gain.value=0;o.connect(v).connect(n);o.start();return{o,v,n};});
    const p=g.p,d=q=>Math.hypot(q.x-p.x,q.y-p.y),near=[...g.cops].sort((a,b)=>d(a)-d(b)),t=this.a.currentTime;
    this.sir.forEach((s,i)=>{const q=near[i];s.v.gain.setTargetAtTime(on&&q&&!(q.ice>0)?.11:0,t,.08);
      if(q){this.place(s.n,q.x-p.x,q.y-p.y);s.o.frequency.setTargetAtTime(760+260*Math.sin(g.time*(5+i)+i*2),t,.05);}});
  },
  drive(on,g){if(!this.a)return;const t=this.a.currentTime;this.sirens(on,g);
    if(on&&this.boosted&&!g.boosting)this.pops();this.boosted=on&&g.boosting;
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
    v.gain.setValueAtTime(vol,t);v.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(v).connect(this.bus||this.out);o.start(t);o.stop(t+len);},
  burst(freq,len,vol){const a=this.a;if(!a)return;const t=a.currentTime,n=a.createBufferSource(),lp=a.createBiquadFilter(),v=a.createGain();
    n.buffer=this.noise;lp.type='lowpass';lp.frequency.value=freq;v.gain.setValueAtTime(vol,t);v.gain.exponentialRampToValueAtTime(.001,t+len);
    n.connect(lp).connect(v).connect(this.bus||this.out);n.start(t);n.stop(t+len);},
  coin(n=0){const f=990*Math.pow(1.06,Math.min(n,18));this.tone(f,f,.08,'square',.12);this.tone(f*1.5,f*1.5,.16,'square',.12,.07);},
  zap(){this.tone(1800,160,.35,'sawtooth',.22);this.burst(3000,.3,.4);},
  pickup(){this.tone(400,1200,.25,'triangle',.3);},
  whoosh(){this.burst(1800,.6,.55);this.tone(120,520,.5,'sawtooth',.12);},
  // one filtered noise layer whose pitch sweeps from f1 to f2
  layer(type,f1,f2,len,vol,delay=0,q=.7,echo=false){const a=this.a;if(!a)return;const t=a.currentTime+delay,n=a.createBufferSource(),f=a.createBiquadFilter(),v=a.createGain();
    n.buffer=this.noise;n.loop=true;f.type=type;f.Q.value=q;f.frequency.setValueAtTime(f1,t);f.frequency.exponentialRampToValueAtTime(f2,t+len);
    v.gain.setValueAtTime(.001,t);v.gain.exponentialRampToValueAtTime(vol,t+.004);v.gain.exponentialRampToValueAtTime(.001,t+len);
    n.connect(f).connect(v).connect(this.bus||this.out);if(echo)v.connect(this.verb);n.start(t,Math.random()*.9);n.stop(t+len);},
  hit(){const a=this.a;if(!a||a.currentTime-(this.lastHit||0)<.07)return;this.lastHit=a.currentTime;
    this.tone(150,38,.28,'sine',1); // body thud
    this.layer('lowpass',3800,300,.3,1,0,.7,true); // impact
    for(let n=0;n<7;n++)this.layer('bandpass',rnd(700,2600),rnd(300,900),rnd(.03,.09),rnd(.4,.9),n*.022+rnd(0,.02),3); // metal crunching
    for(const f of [317,523,839,1367])this.tone(f*rnd(.9,1.1),f*.97,rnd(.18,.4),'triangle',.07); // panel ring
    for(let n=0;n<9;n++){const f=rnd(2800,7500);this.tone(f,f*.96,rnd(.03,.12),'sine',.07,.05+rnd(0,.45));}}, // falling glass
  boom(){const a=this.a;if(!a||a.currentTime-(this.lastBoom||0)<.09)return;this.lastBoom=a.currentTime;
    this.tone(95,24,1,'sine',1);
    this.layer('highpass',1200,3000,.08,.8); // crack
    this.layer('lowpass',2400,70,1.4,1,0,.8,true); // rolling fireball
    for(let n=0;n<10;n++)this.layer('bandpass',rnd(900,4000),rnd(500,1500),rnd(.02,.05),rnd(.15,.45),.12+rnd(0,.9),4,n%3===0);}, // crackle and clatter
  pops(){for(let n=0;n<4;n++)this.layer('bandpass',rnd(250,800),150,.06,.55,n*.09+rnd(0,.04),2,true);}, // exhaust backfire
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

// white-orange flash plus a hard shake. At most about twice a second, so it never strobes.
let flashed=0;
function blastFx(){
  const now=performance.now();if(now-flashed<450)return;flashed=now;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  document.getElementById('blast')?.animate([{opacity:.85},{opacity:.35,offset:.3},{opacity:0}],{duration:420,easing:'ease-out'});
  document.getElementById('root').animate([0,-20,17,-13,10,-6,3,0].map((v,i)=>({transform:`translate(${v}px,${i%2?-v/2:v/2}px)`})),450);
  navigator.vibrate?.(180);
}
// the player's own car blowing up; runs for a moment before the result screen
function wreckPlayer(g){
  const p=g.p;g.dead=2.4;g.shake=24;g.flash=.2;
  addHulk(g,p,PAINTS[g.paint].col,false,p.vx||0,p.vy||0);shock(g,p.x,p.y,320,650);
  Object.assign(p,{vx:0,vy:0,sp:0,boosting:false,tail:[],lights:[]});g.fx=0;g.blur=0;
  g.blasts=[...(g.blasts||[]),{x:p.x,y:p.y,size:110,age:0},{x:p.x+18,y:p.y-14,size:65,age:-.12},{x:p.x-20,y:p.y+16,size:55,age:-.22}];
  g.rings.push({x:p.x,y:p.y,col:'#fff',l:.5},{x:p.x,y:p.y,col:'#ffb15c',l:.7});
  for(let n=0;n<16;n++)g.debris.push({x:p.x,y:p.y,vx:rnd(-380,380),vy:rnd(-380,380),a:rnd(0,7),va:rnd(-15,15),w:rnd(5,13),col:n%2?'#2a2d35':PAINTS[g.paint].col[1],l:rnd(.8,1.6)});
  for(let n=0;n<14;n++)part(g,'spark',p.x,p.y,rnd(-500,500),rnd(-500,500),2,0,rnd(.3,.8));
}
function wreckStep(g,dt){
  g.dead-=dt;g.shake=Math.max(0,g.shake-dt*30);
  g.rings=g.rings.filter(x=>(x.l-=dt)>0);
  g.cops.forEach(o=>slide(o,dt));stepWreckage(g,dt);stepSoot(g,dt);stepDust(g,dt);
  g.puffs=g.puffs.filter(f=>{f.x+=f.vx*dt;f.y+=f.vy*dt;f.r=Math.max(1,f.r+f.grow*dt);return (f.l-=dt)>0;});
}

function effects(g){
  g.ev.splice(0).forEach(e=>{
    if(e.type==='blast'){blastFx();return;}
    if(e.type==='coin'){const t=g.tf;if(t)flyCoin((e.x-t.x)*t.z+t.W/2,(e.y-t.y)*t.z+t.H/2);if(!e.quiet)sfx.coin(e.chain);return;}
    if(sfx.a&&e.x!==undefined){sfx.bus=sfx.panner('equalpower');sfx.place(sfx.bus,e.x-g.p.x,e.y-g.p.y);}
    sfx[e.type]();sfx.bus=null;
    if(e.type==='hit'&&e.hurt){
      const red=document.getElementById('hurt');if(red)red.animate([{opacity:1},{opacity:0}],600);
      const root=document.getElementById('root');root.animate([0,-14,12,-9,7,-4,0].map(v=>({transform:`translate(${v}px,${v/2}px)`})),380);
      if(navigator.vibrate)navigator.vibrate(120);
    }
  });
}

// one line of the radio terminal, typed out letter by letter
function TermLine({who,text}){
  const full=`${who==='Chief'?'CHIEF':'UNIT-07'}> ${text.replace(/zero seven/gi,'07')}`;
  const [n,setN]=useState(0),done=n>=full.length;
  useEffect(()=>{if(done)return;const t=setTimeout(()=>{setN(n+1);if(n%2===0&&full[n]!==' ')blip();},32);return()=>clearTimeout(t);},[n,done]);
  return <p className="mb-1 break-words">{full.slice(0,n)}<span className="animate-pulse">{done?'':'█'}</span></p>;
}

// shared look for the panels at the top of the race screen
const HUD='rounded-xl border-[3px] border-slate-950 bg-gradient-to-b from-[#343f72] to-[#1b2140] shadow-[0_4px_0_#070a16]';
// race clock as minutes and seconds
const clock=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0');

// the health bar is a car that fills with green; the fill drops as the car is damaged
function CarHealth({hp,max}){
  const pct=Math.max(0,Math.min(100,Math.ceil(hp/max*100))),col=pct>50?'#22c55e':pct>25?'#f59e0b':'#ef4444';
  const shape='M4 30Q3 22 12 20L26 18L38 7Q41 4 47 4H67Q72 4 76 8L86 18L98 21Q105 23 104 31Q104 35 99 35H93A11 11 0 0 0 71 35H39A11 11 0 0 0 17 35H9Q4 35 4 30Z';
  return <div role="img" aria-label={`Car health ${pct}%`} className={`${HUD} h-11 flex items-center gap-1.5 px-2`}>
    <svg viewBox="0 0 108 46" className="w-12 shrink-0" aria-hidden="true">
      <clipPath id="carfill"><rect x="0" y="0" width={4+pct} height="46"/></clipPath>
      <path d={shape} fill="rgba(0,0,0,.55)"/>
      <path d={shape} fill={col} clipPath="url(#carfill)"/>
      <path d={shape} fill="none" stroke="#fff" strokeWidth="2"/>
      {[28,82].map(x=><circle key={x} cx={x} cy="36" r="7.5" fill="#111827" stroke="#fff" strokeWidth="2"/>)}
    </svg>
    <span className="race w-11 text-right text-base tabular-nums" style={{color:col}}>{pct}%</span>
  </div>;
}

// fills up as the race gets closer to the time to beat
function ChallengeBar({time,goal,done,label,win}){
  const pct=done?100:Math.min(100,time/goal*100);
  return <div className="mt-3 w-28">
    <div role="progressbar" aria-label={done?win:label} aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(pct)} className="relative h-3 rounded-full border-2 border-slate-950 bg-black/60">
      <div className={`h-full rounded-full bg-gradient-to-r ${done?'from-amber-300 to-yellow-500 animate-pulse':'from-sky-400 to-fuchsia-500'}`} style={{width:pct+'%',transition:'width .4s linear'}}></div>
      <i className={`fa-solid fa-trophy absolute -right-2 -top-1 text-sm ${done?'text-amber-300':'text-slate-400'}`}></i>
    </div>
    <p className={`mt-1 truncate text-center text-[10px] font-bold ${done?'text-amber-300':''}`}>{done?win:label}</p>
  </div>;
}

// time left on each power-up, as rings around a boost button with matching icons above
function PowerRings({g}){
  const on=[['shield',6],['magnet',8],['freeze',3.5],['oil',3]].filter(([k])=>g[k]>0);
  if(!on.length)return null;
  return <React.Fragment>
    <svg viewBox="-62 -62 124 124" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[124px] h-[124px] max-w-none -rotate-90 pointer-events-none" aria-hidden="true">
      {on.map(([k,full],n)=>{const r=45.5+n*4.5;return <g key={k} fill="none" strokeWidth="3.5">
        <circle r={r} stroke="rgba(0,0,0,.45)"/>
        <circle r={r} stroke={ITEMS[k][0]} strokeLinecap="round" pathLength="100" strokeDasharray={`${Math.min(100,g[k]/full*100)} 100`} style={{transition:'stroke-dasharray .4s linear'}}/></g>;})}
    </svg>
    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-7 flex gap-2 text-base pointer-events-none">
      {on.map(([k])=><span key={k} role="img" aria-label={ITEMS[k][1]} style={{color:ITEMS[k][0]}}><i className={`fa-solid fa-${ITEMS[k][2]}`}></i></span>)}
    </div>
  </React.Fragment>;
}

function App(){
  
  const danger=useRef(),shade=useRef(),meter=useRef(),showFps=location.hash==='#fps',cv=useRef(),game=useRef(fresh()),keys=useRef({}),mode=useRef('menu');
  const [screen,setScreen]=useState('menu');
  const [hud,setHud]=useState(fresh());
  const [account,setAccount]=useState({profile:DEFAULTS,user:null,error:''});
  const {profile,user,error}=account,live=useRef(profile);live.current=profile;
  useEffect(()=>watchProfile(setAccount),[]);
  const [log,setLog]=useState([]),lineNo=useRef(0);
  useEffect(()=>{onRadio(m=>{const id=++lineNo.current;setLog(l=>m?[...l,{...m,id}].slice(-3):[]);});return stopRadio;},[]);
  useEffect(()=>muteRadio(!profile.sound),[profile.sound]);
  useEffect(()=>setVoice(profile.voice!==false),[profile.voice]);
  useEffect(()=>{if(screen==='menu'||screen==='pause')stopRadio();},[screen]);
  // lobby tune on the menu and result screen, race tune while driving, quiet when paused
  useEffect(()=>playMusic(!profile.sound||!profile.music||screen==='pause'?null:screen==='play'?'race':'lobby'),[screen,profile.sound,profile.music]);
  useEffect(()=>{sfx.muted=!profile.sound;if(sfx.out)sfx.out.gain.value=profile.sound?.6:0;
    if(mode.current==='menu')dress(game.current,profile);},[profile]);
  const steerTouch=(id,side)=>{
    const t=keys.current.touches||(keys.current.touches=new Map());
    if(side)t.set(id,side);else t.delete(id);
    const last=[...t.values()].pop(); // the newest finger wins
    keys.current.left=last==='left';keys.current.right=last==='right';
  };
  const press=e=>{
    const side=e.clientX<e.currentTarget.clientWidth/2?'left':'right';
    e.currentTarget.setPointerCapture(e.pointerId);steerTouch(e.pointerId,side);
  };
  const release=e=>steerTouch(e.pointerId);
  const go=m=>{mode.current=m;setScreen(m);keys.current={};};
  const start=()=>{sfx.init();startRadio();game.current=fresh();dress(game.current,live.current);game.current.prevBest=live.current.best;
    sfx.tone(520,520,.18,'square',.2);setHud({...game.current});go('play');};

  // a challenge race: beat the friend's best time in this one run
  const startChallenge=duel=>{start();game.current.duel={...duel};startDuel(game.current.duel);setHud({...game.current});};

  useEffect(()=>{
    let id,last=performance.now(),tick=0,avg=16,held=0,frames=0,since=last,heard=0,was='';
    const loop=now=>{
      const ms=now-last,dt=Math.max(0,Math.min(.05,ms/1000));last=now;
      const g=game.current;
      if(mode.current==='play'&&g.count>0){
        const before=Math.ceil(g.count);g.count-=dt;const n=Math.ceil(g.count);
        if(n!==before){const hz=n>0?520:1040;sfx.tone(hz,hz,n>0?.18:.5,'square',.2);setHud({...g});}
      } else if(mode.current==='play'&&g.dead!==undefined){
        wreckStep(g,dt);
        if(g.dead<=0){setHud({...g});go('over');}
      } else if(mode.current==='play'){
        // short physics steps keep movement even when a frame arrives late
        const steps=Math.max(1,Math.ceil(dt*60-.2)),h=dt/steps;
        for(let i=0;i<steps&&g.p.hp>0;i++){
          const slow=g.stop>0;if(slow)g.stop=Math.min(g.stop,.06)-h;
          update(g,keys.current,slow?h*.5:h);
        }
        tick+=dt;effects(g);watchRadio(g);
        const d=g.duel;
        if(d&&!d.won&&Math.floor(g.time*10)/10>d.target){d.won=true;winDuel(d);g.msg={t:g.time,text:'You beat '+d.name+'!'};g.dirty=true;sfx.pickup();}
        g.beat-=dt;
        if(g.beat<=0){const low=g.p.hp<=30;g.beat=low?.7:.56-g.stars*.06;
          sfx.tone(low?75:120,40,.14,'sine',low?.8:.45);if(low)sfx.tone(65,35,.14,'sine',.6,.18);else if(g.stars>2)sfx.tone(1600,900,.04,'square',.05,g.beat/2);}
        g.alarm=(g.alarm||0)-dt;
        if(g.p.hp>0&&g.p.hp<=30&&g.alarm<=0){g.alarm=1.1;sfx.tone(620,1150,.45,'sawtooth',.14);sfx.tone(1150,620,.45,'sawtooth',.14,.45);}
        if(g.p.hp<=0){
          g.p.hp=0;sfx.over();if(g.duel&&!g.duel.won)loseDuel(g.duel);submitRun(Math.floor(g.time*10)/10,scoreOf(g),g.coins,g.wrecks).catch(e=>setAccount(a=>({...a,error:'Score not saved: '+e.message})));
          sfx.boom();wreckPlayer(g);blastFx();setHud({...g});
        } else if(tick>(Q().lite?.5:.2)||g.dirty){tick=0;g.dirty=false;setHud({...g});}
        // if frames stay slow for 2 seconds, lower the quality one step
        if(ms<200){avg+=(ms-avg)*.05;held=avg>20?held+dt:0;if(held>1&&level<LEVELS.length-1){level++;held=0;avg=16;}}
      }
      const alarm=danger.current; // red and blue glow at the edges, stronger as police close in
      if(alarm){
        let near=0;
        if(mode.current==='play'&&g.dead===undefined&&!(g.count>0))for(const o of g.cops)near=Math.max(near,1-Math.hypot(o.x-g.p.x,o.y-g.p.y)/420);
        const red=Math.floor(g.time*4)%2===0,level2=Math.round(near*10)/10,key=level2+'|'+red;
        if(alarm.dataset.k!==key){alarm.dataset.k=key;alarm.style.opacity=level2;
          alarm.style.background=`radial-gradient(ellipse at center,transparent 55%,rgba(${red?'255,20,50':'30,90,255'},.6))`;}
      }
      const el2=shade.current,strength=Math.round(Math.max((g.blur||0)*.8,g.fx||0)*10)/10;
      if(el2){
        const stage=(g.fx||0)>.3?1+Math.min(2,Math.floor((g.burn||0)/.8)):0,key=stage+'|'+strength;
        if(el2.dataset.k!==key){el2.dataset.k=key;el2.style.display=strength>.1?'block':'none';el2.style.opacity=strength;
          if(el2.dataset.s!==String(stage)){el2.dataset.s=stage;const rgb=['3,4,18','40,130,255','170,60,255','255,190,40'][stage];
            el2.style.background=`radial-gradient(ellipse at center,transparent 40%,rgba(${rgb},.5))`;
            el2.style.boxShadow=stage&&!Q().lite?`inset 0 0 60px 12px rgba(${rgb},.65)`:'none';}}
      }
      frames++;if(now-since>=500){if(meter.current)meter.current.textContent=Math.round(frames*1000/(now-since))+' fps, quality '+(LEVELS.length-level);frames=0;since=now;}
      if(mode.current!==was||now-heard>50){was=mode.current;heard=now;sfx.drive(was==='play'&&g.dead===undefined,g);}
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
    <canvas ref={cv} className="w-full h-full block"></canvas>
    <div className="absolute inset-0 pointer-events-none" style={{background:`radial-gradient(ellipse at center,rgba(6,8,30,${DARK*.2}) 20%,rgba(3,4,18,${DARK*.7}) 60%,rgba(0,0,6,${Math.min(1,DARK*1.2)}) 100%)`}}></div>
    <div ref={danger} className="absolute inset-0 pointer-events-none" style={{opacity:0}}></div>
    <div ref={shade} className="absolute inset-0 pointer-events-none" style={{display:'none'}}></div>
    {showFps&&<div ref={meter} className="absolute left-2 top-16 z-10 text-xs font-bold text-lime-300 pointer-events-none"></div>}
    {screen!=='menu'&&<React.Fragment>
      {screen==='play'&&<div className="absolute inset-0" onContextMenu={e=>e.preventDefault()}
        onPointerDown={press}
        onPointerMove={e=>{if(keys.current.touches?.has(e.pointerId))steerTouch(e.pointerId,e.clientX<e.currentTarget.clientWidth/2?'left':'right');}}
        onPointerUp={release} onPointerCancel={release}></div>}
      <div id="blast" className="absolute inset-0 pointer-events-none opacity-0" style={{background:'radial-gradient(circle,#fff,#ffd27a 45%,#ff6a1f)'}}></div>
      <div id="hurt" className="absolute inset-0 pointer-events-none opacity-0" style={{boxShadow:'inset 0 0 90px 40px rgba(255,0,30,.85)',background:'rgba(255,0,30,.18)'}}></div>
      {/* top bar: health on the left, clock in the middle, coins and controls on the right */}
      <div className="absolute inset-x-2 grid grid-cols-[1fr_auto_1fr] items-start gap-2 text-white pointer-events-none" style={{top:'calc(10px + env(safe-area-inset-top, 0px))'}}>
        <div className="justify-self-start flex flex-col items-start gap-3">
          <CarHealth hp={hud.p.hp} max={hud.p.max}/>
          <div role="img" aria-label={`Police cars destroyed: ${hud.wrecks}`} className={`${HUD} h-10 min-w-[88px] flex items-center justify-between gap-2 px-3 font-bold`}><i className="fa-solid fa-car-burst text-lg text-rose-400"></i><span className="race text-lg tabular-nums">{num(hud.wrecks)}</span></div>
        </div>
        <div className="flex flex-col items-center">
          <div className={`${HUD} px-3 h-11 flex items-center`}><span className="race hud-time text-3xl leading-none tabular-nums">{clock(hud.time)}</span></div>
          {hud.duel?<ChallengeBar time={hud.time} goal={hud.duel.target} done={hud.duel.won} label={'Beat '+hud.duel.name} win="Challenge won!"/>
            :hud.prevBest>0&&<ChallengeBar time={hud.time} goal={hud.prevBest} done={hud.time>hud.prevBest} label="Your best" win="New record!"/>}
        </div>
        <div className="justify-self-end flex flex-col items-end gap-3">
          <div id="coinbox" className={`${HUD} h-11 min-w-[88px] flex items-center justify-between gap-2 px-3 font-bold`}><i className="fa-solid fa-coins text-lg text-amber-300"></i><span className="race text-lg tabular-nums">{num(hud.coins)}</span></div>
          <div className="flex gap-2 pointer-events-auto">
            <button aria-label="Pause" className={`${HUD} w-10 h-10`} onClick={()=>go(screen==='pause'?'play':'pause')}><i className="fa-solid fa-pause"></i></button>
            <button aria-label="Sound" className={`${HUD} w-10 h-10`} onClick={()=>saveProfile({sound:!profile.sound})}><i key={String(profile.sound)} className={`fa-solid ${profile.sound?'fa-volume-high':'fa-volume-xmark'}`}></i></button>
          </div>
        </div>
      </div>
      {screen==='play'&&hud.dead!==undefined&&<div role="alert" className="absolute inset-x-0 top-[30%] text-center pointer-events-none" style={{animation:'busted .45s .8s cubic-bezier(.2,1.5,.4,1) both'}}>
        <style>{'@keyframes busted{from{opacity:0;transform:scale(2.6) rotate(-14deg)}to{opacity:1;transform:rotate(-6deg)}}'}</style>
        <i className="fa-solid fa-handcuffs text-5xl text-white"></i>
        <p className="race text-7xl text-red-500" style={{WebkitTextStroke:'2px #fff'}}>BUSTED!</p>
      </div>}
      {(hud.count>0||hud.time<.7)&&screen!=='over'&&<div key={Math.ceil(hud.count)} className="race absolute top-1/4 w-full text-center text-8xl text-amber-300 pointer-events-none animate-bounce">{hud.count>0?Math.ceil(hud.count):'GO!'}</div>}
      {screen==='play'&&hud.praise&&hud.time-hud.praise.t<1.2&&<div key={hud.praise.t} className={`praise race absolute top-[22%] w-full px-4 text-center leading-none pointer-events-none ${hud.praise.big?'praise-big text-5xl':'text-3xl'}`} style={{color:hud.praise.col}}>{hud.praise.text}</div>}
      {screen==='play'&&log.length>0&&<div role="log" className="absolute mx-auto max-w-[240px] text-center font-bold font-mono text-[9px] leading-tight text-green-400 pointer-events-none" style={{left:116,right:116,bottom:'calc(16px + env(safe-area-inset-bottom, 0px))',textShadow:'0 0 4px #22c55e,0 1px 2px #000'}}>
        {log.slice(-2).map(m=><TermLine key={m.id} who={m.who} text={m.text}/>)}</div>}
      {hud.msg&&hud.time-hud.msg.t<1.5&&<div className="race absolute top-1/3 w-full text-center text-2xl text-white pointer-events-none">{hud.msg.text}</div>}
      {screen==='play'&&hud.p.hp<=30&&<div className="absolute inset-0 pointer-events-none animate-pulse" style={{boxShadow:'inset 0 0 80px 25px rgba(255,0,30,.7)'}}></div>}
      {screen==='play'&&hud.p.hp>0&&hud.p.hp<=30&&<div role="alert" className="race absolute bottom-[32%] w-full text-center text-3xl text-red-500 animate-pulse pointer-events-none">
        <i className="fa-solid fa-triangle-exclamation mr-2"></i>Low health!</div>}
      {screen==='play'&&['left','right'].map(side=>{const L=side==='left';
        const hold=name=>{const set=v=>e=>{e.preventDefault();keys.current[name]=v;};
          return {onPointerDown:set(true),onPointerUp:set(false),onPointerCancel:set(false),onPointerLeave:set(false),onContextMenu:e=>e.preventDefault()};};
        return <div key={side} className={`absolute w-24 flex flex-col items-center gap-8 ${L?'left-3':'right-3'}`} style={{bottom:'calc(16px + env(safe-area-inset-bottom, 0px))'}}>
          <div className="relative">
            <PowerRings g={hud}/>
          <button aria-label={`Boost, ${side}`} {...hold(L?'bl':'br')} className="toon block w-[72px] h-[72px] text-xl"
            style={{background:`conic-gradient(${hud.empty?'rgba(148,163,184,.6)':'rgba(255,170,20,.75)'} ${hud.nitro}%,rgba(15,23,42,.35) 0)`}}><i className="fa-solid fa-fire block"></i><span className="block text-[10px]">BOOST</span></button>
          </div>
          <button aria-label="Drift" {...hold(L?'dl':'dr')} className="toon w-24 h-24 bg-rose-500/55 text-3xl">
            <i className={`fa-solid ${'fa-rotate'} block`}></i><span className="block text-xs">DRIFT</span></button>
        </div>;})}
    </React.Fragment>}
    {screen==='over'&&<Result game={hud} best={profile.best} error={error} onAgain={start} onHome={()=>{game.current=fresh();dress(game.current,profile);go('menu');}}/>}
    {(screen==='menu'||screen==='pause')&&<Menu screen={screen} profile={profile} user={user} error={error} paints={PAINTS} drawCar={drawCar} hud={hud} fmt={fmt}
      onStart={start} onChallenge={startChallenge} onResume={()=>go('play')} onHome={()=>{game.current=fresh();dress(game.current,profile);go('menu');}}></Menu>}
  </div>;
}
export default App;