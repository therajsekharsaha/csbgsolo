import React,{useEffect,useRef} from 'react';
import {playMusic} from './music.js';

const W=360,H=640,END=31;
// [time, speaker, line, voice pitch]
const LINES=[[.5,'Guard','Lights out. And no funny business tonight.',.8],[4,'Prisoner','Sleep well, officer.',.55],
  [8.2,'Prisoner','Five years. I am not waiting one more night.',.55],[13.8,'Guard','Stop! Prisoner loose! Sound the alarm!',1],
  [18,'Prisoner',"The warden's car. And I have his key.",.55],[24.5,'Guard','He broke the gate! Call every unit!',1]];

const clamp=v=>Math.max(0,Math.min(1,v));
const ease=(t,a,b)=>{const k=clamp((t-a)/(b-a));return k*k*(3-2*k);};
const mix=(a,b,k)=>a+(b-a)*k;

// all sounds are generated, so there are no files to download
function makeSound(on){
  const AC=window.AudioContext||window.webkitAudioContext;
  if(!on||!AC)return{hit(){},tone(){},siren(){},engine(){},pause(){},close(){}};
  const ctx=new AC();ctx.resume();
  const noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate),d=noise.getChannelData(0);
  for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const gain=(v=0)=>{const g=ctx.createGain();g.gain.value=v;g.connect(ctx.destination);return g;};
  const osc=(type,f,to)=>{const o=ctx.createOscillator();o.type=type;o.frequency.value=f;o.connect(to);o.start();return o;};
  const fade=(g,vol,len)=>{g.gain.setValueAtTime(vol,ctx.currentTime);g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+len);};
  const sv=gain(),siren=osc('sawtooth',700,sv),lfo=ctx.createOscillator(),depth=ctx.createGain();
  lfo.frequency.value=.7;depth.gain.value=250;lfo.connect(depth).connect(siren.frequency);lfo.start();
  const ev=gain(),low=ctx.createBiquadFilter();low.type='lowpass';low.frequency.value=600;low.connect(ev);
  const motor=osc('sawtooth',40,low);
  return{
    hit(freq,len,vol){const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=gain();s.buffer=noise;f.type='bandpass';f.frequency.value=freq;f.Q.value=1.2;fade(g,vol,len);s.connect(f).connect(g);s.start();s.stop(ctx.currentTime+len);},
    tone(f,len,vol){const g=gain(),o=osc('triangle',f,g);fade(g,vol,len);o.stop(ctx.currentTime+len);},
    siren(v){sv.gain.setTargetAtTime(v,ctx.currentTime,.2);},
    engine(v,rpm){ev.gain.setTargetAtTime(v,ctx.currentTime,.1);motor.frequency.setTargetAtTime(rpm,ctx.currentTime,.1);},
    pause(p){p?ctx.suspend():ctx.resume();},
    close(){ctx.close();}
  };
}

export default function Story({profile,paints,drawCar,onFinish}){
  const cv=useRef(),done=useRef(onFinish);
  useEffect(()=>{
    const c=cv.current.getContext('2d');c.setTransform(2,0,0,2,0,0);
    playMusic(null);
    const snd=makeSound(profile.sound),talk=profile.sound&&profile.voice!==false&&window.speechSynthesis;
    const say=(words,pitch)=>{if(!talk)return;const u=new SpeechSynthesisUtterance(words);u.lang='en-US';u.pitch=pitch;talk.cancel();talk.speak(u);};
    const box=(x,y,w,h,col,r=0)=>{c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();};
    const dot=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,7);c.fill();};
    // a block seen from above with the game's thick dark outline and drop shadow
    const block=(x,y,w,h,col)=>{box(x+6,y+8,w,h,'#0006',8);box(x-3,y-3,w+6,h+6,'#0d1020',9);box(x,y,w,h,col,7);box(x+4,y+4,w-8,4,'#ffffff22',2);};
    // same road colour and speckles as the race
    const tile=document.createElement('canvas');tile.width=tile.height=240;
    {const q=tile.getContext('2d');q.fillStyle='#24283e';q.fillRect(0,0,240,240);
      for(let n=0;n<1300;n++){q.fillStyle=n%2?'rgba(255,255,255,.07)':'rgba(0,0,0,.18)';q.fillRect((n*97.3)%240,(n*61.7+n*n*.13)%240,n%90?1.5:6,n%90?1.5:4);}}
    const ground=top=>{c.fillStyle=c.createPattern(tile,'repeat');c.fillRect(0,top,W,H);};
    // top-down person: feet step and arms swing opposite while walking
    function man(x,y,a,t,walking,shirt,stripes){
      const s=walking?Math.sin(t*11):0;
      c.save();c.translate(x,y);c.rotate(a);c.scale(1.6,1.6);
      dot(-3,3,12,'#0006');
      box(-3+s*8,-8,10,6,'#0d1020',3);box(-3-s*8,2,10,6,'#0d1020',3);
      box(-9,-14,17,28,'#0d1020',8);box(-7,-12,13,24,shirt,6);
      if(stripes){box(-4,-11,2.5,22,'#222');box(1,-11,2.5,22,'#222');}
      dot(-s*8+3,-13,3,'#d9a077');dot(s*8+3,13,3,'#d9a077');
      dot(2,0,8,'#0d1020');dot(2,0,6.5,'#d9a077');dot(.5,0,5.5,stripes?'#3b2417':'#16213f');
      c.restore();
    }
    const car=(x,y,a,t,col,cop)=>drawCar(c,{x,y,a,sc:1.5,bare:true},col,cop,t);
    const police=(x,y,a,t)=>{car(x,y,a,t,['#0b0d14','#3a4052'],true);dot(x,y,38,t%.4<.2?'#ff223344':'#2266ff44');};
    const keys=(x,y)=>{dot(x,y,3.5,'#ffd34d');box(x+2,y-1,9,2.5,'#ffd34d');};
    const line2=(pts,col,w=2)=>{c.strokeStyle=col;c.lineWidth=w;c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();};
    const glow=(x,y,r,col)=>{const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'transparent');dot(x,y,r,g);};
    const barrel=(x,y,col)=>{dot(x+4,y+6,17,'#0006');dot(x,y,18,'#0d1020');dot(x,y,15,col);dot(x,y,9,'#0003');dot(x+5,y-4,3,'#ccd');};
    function cellProps(t){
      for(let y=96;y<325;y+=32)for(let x=44;x<316;x+=32)box(x,y,30,30,(x+y)%64?'#ffffff08':'#0000001a',2); // floor tiles
      c.fillStyle='#8fb8ff22';c.beginPath();c.moveTo(170,94);c.lineTo(220,94);c.lineTo(285,230);c.lineTo(190,230);c.fill(); // moonlight
      box(170,80,50,14,'#9cc4ff');for(let x=180;x<220;x+=10)box(x,80,3,14,'#0d1020');
      block(268,108,40,16,'#dde');dot(288,142,15,'#0d1020');dot(288,142,12,'#e8ecf5');dot(288,142,6,'#7ab'); // toilet
      block(272,182,34,28,'#c9ced8');dot(289,196,9,'#567');const drip=t*1.3%1;dot(289,188+drip*9,2*(1-drip)+1,'#9cf'); // tap
      block(140,108,46,34,'#7a4a24');dot(153,124,7,'#ccd');dot(153,124,4,'#420');box(164,115,16,20,'#eee',2); // table, mug, book
      for(let i=0;i<18;i++)line2([[62+i*5+(i/5|0)*5,250],[62+i*5+(i/5|0)*5,262]],'#dde8',1.5); // days counted
      const rx=((t*55)%520)-60;if(rx<300){dot(rx,296,5,'#777');dot(rx+5,296,3,'#999');line2([[rx-4,296],[rx-10,296+Math.sin(t*30)*4],[rx-16,296]],'#c99');}
      // guard side: desk with lamp and screen, lockers, wall clock
      block(20,440,90,50,'#6a4526');box(34,450,34,22,'#0d1020',3);box(37,453,28,16,t%1<.5?'#3d8':'#2a6',2);dot(90,462,9,'#222');glow(90,462,60,'#ffd97a55');
      for(let i=0;i<3;i++){block(270+i*28,470,22,56,'#46607a');dot(285+i*28,498,2,'#ddd');}
      dot(310,385,22,'#0d1020');dot(310,385,19,'#eee');line2([[310,385],[310+Math.sin(t*1.5)*15,385-Math.cos(t*1.5)*15]],'#c22');line2([[310,385],[318,378]],'#222',3);
      // his trick: a pillow under the blanket looks like a sleeping man
      if(t>8){block(62,145,56,88,'#5a6590');box(74,150,32,70,'#6d78a5',16);dot(90,146,10,'#3b2417');}
      glow(180,200,170,`rgba(255,214,140,${.16+(Math.sin(t*37)>.96?.1:0)})`);
    }
    function yardProps(t){
      for(let y=70;y<640;y+=22){line2([[12,y],[32,y+22]],'#9aa');line2([[32,y],[12,y+22]],'#9aa');dot(22,y,3,'#555a75');} // fence
      line2(Array.from({length:60},(_,i)=>[22+(i%2?7:-7),70+i*10]),'#ccd',1);
      barrel(75,190,'#2d6a8a');barrel(105,215,'#8a3b2d');barrel(72,228,'#2d6a8a');
      block(140,470,80,26,'#7a4a24');line2([[145,483],[215,483]],'#0005');
      for(const [x,y] of [[250,200],[120,560],[290,390]]){c.fillStyle='#6fa8ff22';c.beginPath();c.ellipse(x,y,32,18,.4,0,7);c.fill();
        const k=(t+x*.01)%1;c.strokeStyle=`rgba(200,225,255,${.5*(1-k)})`;c.beginPath();c.ellipse(x,y,k*24,k*13,.4,0,7);c.stroke();}
      const a=1.9+Math.sin(t*1.4)*.6;block(112,42,20,20,'#333');line2([[122,58],[122+Math.cos(a)*22,58+Math.sin(a)*22]],'#ccd',7);dot(122,52,3,t%1<.5?'#f33':'#600'); // camera
      // guard dog: sleeps, then wakes at the alarm and gives chase
      const go=ease(t,15.6,17.5),x=mix(285,300,go),y=mix(150,600,go),w=go?Math.sin(t*22)*6:0;
      block(272,112,40,28,'#8a3b2d');c.save();c.translate(x,y);if(t>13.5)c.rotate(Math.PI/2);
      for(const [px,py] of [[-9,-9],[9,-9],[-9,9],[9,9]])dot(px+(px>0?w:-w),py,4,'#4a2c14');
      box(-15,-8,30,16,'#8a5a2b',8);dot(17,0,8,'#8a5a2b');dot(23,0,3,'#111');dot(15,-7,3,'#4a2c14');dot(15,7,3,'#4a2c14');line2([[-14,0],[-24,Math.sin(t*(t>13.5?18:2))*6]],'#8a5a2b',4);c.restore();
      if(t>13.5&&t%.6<.3){c.fillStyle='#fff';c.font="16px 'Racing Sans One',sans-serif";c.fillText('Woof!',x-62,y);}
    }
    function lotProps(t,cam){
      for(let y=300;y<640;y+=70){box(18,y,90,3,'#dde6');box(252,y,90,3,'#dde6');}
      for(const [x,y] of [[30,300],[330,470],[30,130],[330,-60]]){glow(x,y,90,'#ffe9a044');dot(x,y,7,'#0d1020');dot(x,y,4,'#fff6c4');}
      block(272,268,58,54,'#46607a');box(280,276,42,20,'#ffd97a',3); // guard booth
      const arm=ease(t,24,24.3);c.save();c.translate(266,292);c.rotate(Math.PI-arm*2.3);for(let i=0;i<8;i++)box(i*11,-4,11,8,i%2?'#eee':'#d22');c.restore();
      for(const [i,x] of [[0,120],[1,245],[2,135]]){const hit=t>23.9+i*.2,k=hit?ease(t,23.9+i*.2,24.8+i*.2):0;
        c.save();c.translate(x+(x<180?-1:1)*k*80,340-i*22-k*60);c.rotate(k*9);box(-9,-9,18,18,'#0d1020',3);dot(0,0,7,'#ff7a1a');dot(0,0,3,'#fff');c.restore();}
      block(22,360,34,44,'#2d6a4a');block(304,380,34,44,'#2d6a4a');
      for(let i=0;i<12;i++){const y=cam+((i*137+t*40)%700),x=(i*89+Math.sin(t*2+i)*30+360)%360;box(x,y,6,4,'#b8862e',2);} // blowing leaves
    }
    function cell(t){
      ground(0);box(40,90,280,240,'#3a3e55');
      block(40,80,280,14,'#555a75');block(30,90,12,240,'#555a75');block(318,90,12,240,'#555a75');
      cellProps(t);
      block(55,105,70,140,'#6b6f8a');box(65,112,50,30,'#dde',6);
      const door=ease(t,9.5,10.6)*80;
      for(let x=44;x<318;x+=16)if(x<138||x>220)block(x,325,5,12,'#aab');
      for(let x=142;x<218;x+=16)block(x+door,327,5,12,'#dde');
      const sit=ease(t,2.5,5),gx=mix(mix(-30,250,ease(t,0,3)),235,sit),gy=mix(400,365,sit);
      if(sit>.5)block(gx-18,gy-18,36,36,'#7a4a24');
      man(gx,gy,sit>.5?Math.PI/2:0,t,t<3,'#27408b');
      if(t>5.5){c.fillStyle='#fff';c.font="18px 'Racing Sans One',sans-serif";c.fillText('z z z',gx+30,gy-20-Math.sin(t*2)*5);}
      const reach=ease(t,6,7.4),out=ease(t,10.6,12);
      const px=mix(mix(90,215,reach),180,ease(t,8,9.4)),py=mix(mix(180,312,reach),600,out);
      man(px,py,Math.PI/2,t,(t>6&&t<7.4)||(t>8&&t<9.4)||out>0,'#e8821e',true);
      if(t<7.4)keys(gx-8,gy-14);else if(out===0)keys(px+14,py+18);
    }
    function yard(t){
      ground(0);block(0,0,150,62,'#555a75');block(210,0,150,62,'#555a75');
      block(40,300,90,70,'#7a4a24');block(240,470,60,60,'#7a4a24');
      yardProps(t);
      const run=ease(t,15,17.4),first=ease(t,12,13.2),seen=t>13.5;
      const px=mix(mix(180,145,first),300,run),py=mix(mix(60,270,first),690,run);
      man(px,py,run?1.2:Math.PI/2,t,(t<13.2)||run>0,'#e8821e',true);
      const lx=seen?px:180+Math.sin((t-12)*2.4)*170,ly=seen?py:330;
      c.fillStyle='#fff6a022';c.beginPath();c.moveTo(330,90);c.lineTo(lx-55,ly);c.lineTo(lx+55,ly);c.fill();dot(lx,ly,55,'#fff6a044');
      block(312,72,36,36,'#555a75');dot(330,90,10,'#fff6c4');
      man(mix(180,px,ease(t,14,18)*.7),mix(20,py-110,ease(t,14,18)),Math.PI/2,t+1,t>14,'#27408b');
      if(seen&&t%.8<.4)box(0,0,W,H,'#ff000022');
    }
    const parts=Array.from({length:24},(_,i)=>({x:100+i*7,y:250,vx:(i-12)*14,vy:-90-(i%5)*50,a:i,w:i%2?9:-7}));
    const skids=[];
    function escape(t,dt){
      const drive=Math.max(0,t-23),y=470-75*drive*drive,cam=Math.min(0,y-380); // constant acceleration
      c.save();c.translate(0,-cam);ground(cam);
      for(let ly=240;ly>cam-60;ly-=60)box(177,ly,6,30,'#ffd23f',3);
      lotProps(t,cam);
      block(0,238,96,20,'#555a75');block(264,238,96,20,'#555a75');
      if(y>=285)for(let x=102;x<258;x+=17)block(x,240,7,16,'#c9ced8');
      else{
        for(const p of parts){p.x+=p.vx*dt;p.y+=p.vy*dt;p.a+=p.w*dt;const drag=Math.exp(-2.2*dt);p.vx*=drag;p.vy*=drag;p.w*=drag;
          c.save();c.translate(p.x,p.y);c.rotate(p.a);box(-3,-12,6,24,'#c9ced8',2);c.restore();}
        for(let i=0;i<40;i++){const k=(t*1.6+i*.137)%1; // flames at the broken gate
          dot(262+Math.sin(i*7+t*3)*14*(1-k),246-k*55,13*(1-k)+2,`rgba(255,${Math.round(220-k*180)},40,${1-k})`);}
      }
      const sway=drive>1.4?(drive-1.4)*5:0,x=180+Math.sin(sway)*22;
      if(drive>0&&(drive<.9||drive>1.5))skids.push([x,y]);
      for(const [sx,sy] of skids){box(sx-19,sy+18,7,10,'#0007');box(sx+12,sy+18,7,10,'#0007');}
      police(70,520,-Math.PI/2,t);
      if(t>22){c.fillStyle='#fff6c422';c.beginPath();c.moveTo(x-16,y-40);c.lineTo(x-70,y-220);c.lineTo(x+70,y-220);c.lineTo(x+16,y-40);c.fill();
        for(let i=0;i<9;i++){const k=(t*2+i/9)%1;dot(x+14+Math.sin(i*5+t)*6,y+48+k*50,4+k*10,`rgba(200,205,220,${.3*(1-k)})`);}}
      car(x,y,-Math.PI/2+(sway?Math.cos(sway)*.3:0),t,paints[profile.paint||0].col,false);
      if(t>25){const d=65*(t-25)**2;police(145,650-d,-Math.PI/2,t);police(218,730-d,-Math.PI/2,t+.2);}
      const walk=ease(t,17.5,21),door=ease(t,20.6,21)-ease(t,21.4,21.8);
      if(door>0){c.save();c.translate(x+24,y-14);c.rotate(-door*1.1);box(-3,0,7,34,'#0d1020',3);box(-2,1,5,32,paints[profile.paint||0].col[1],2);c.restore();}
      if(t<21.4)man(mix(360,214,walk),mix(600,472,walk),Math.PI+.6*walk,t,walk<1,'#e8821e',true);
      c.restore();
    }
    let t=0,last=performance.now(),raf,line=0,until=0,cap=null;
    const cues=[[3.2,()=>snd.tone(160,.25,.2)],[7.4,()=>snd.hit(5000,.35,.4)],[9.5,()=>{snd.tone(900,.15,.15);snd.hit(2500,1,.25);}],
      [13.5,()=>snd.siren(.07)],[21.4,()=>snd.hit(300,.2,.9)],[22,()=>snd.hit(200,.8,.8)],[23,()=>snd.hit(1800,.9,.5)],
      [24.15,()=>{snd.hit(600,.9,1);snd.hit(3000,.6,.7);snd.tone(110,.7,.5);}],[24.9,()=>snd.hit(1600,1,.4)]];
    let cue=0,stepAt=0;
    function frame(now){
      const dt=Math.min(.05,(now-last)/1000);last=now;t+=dt;
      while(cue<cues.length&&t>=cues[cue][0])cues[cue++][1]();
      while(line<LINES.length&&t>=LINES[line][0]){const [at,who,words,pitch]=LINES[line++];cap={who,words};until=at+3.6;say(words,pitch);}
      if((t<3||(t>10.6&&t<13.2)||(t>15&&t<17.4)||(t>17.5&&t<21))&&t>stepAt){snd.hit(220,.09,.35);stepAt=t+.3;}
      if(t>22)snd.engine(.12,t<23?45+Math.random()*12:Math.min(190,60+(t-23)*40));
      c.clearRect(0,0,W,H);
      const zoom=t<12?1+.12*ease(t,5,9):t<17.5?1.08-.08*ease(t,12,15):1;
      c.save();c.translate(W/2,H/2);c.scale(zoom,zoom);c.translate(-W/2,-H/2);
      t<12?cell(t):t<17.5?yard(t):escape(t,dt);
      c.restore();
      const edge=c.createRadialGradient(W/2,H/2,180,W/2,H/2,390);edge.addColorStop(0,'transparent');edge.addColorStop(1,'#000c');box(0,0,W,H,edge);
      const black=Math.max(...[0,12,17.5,END].map(x=>clamp(1-Math.abs(t-x)/.5)),ease(t,28,29));
      box(0,0,W,H,`rgba(0,0,0,${black})`);
      c.textAlign='center';
      if(cap&&t<until&&t<28){box(10,H-150,W-20,58,'#0d1020dd',12);
        c.fillStyle='#fbbf24';c.font="15px 'Racing Sans One',sans-serif";c.fillText(cap.who,W/2,H-128);
        c.fillStyle='#fff';c.font='700 14px Barlow,sans-serif';c.fillText(cap.words,W/2,H-106,W-36);}
      if(t>28.5){c.fillStyle='#fbbf24';c.font="36px 'Racing Sans One',Impact,sans-serif";c.fillText('The chase begins',W/2,H/2);}
      c.textAlign='left';
      if(t<END)raf=requestAnimationFrame(frame);else done.current();
    }
    raf=requestAnimationFrame(frame);
    const vis=()=>{last=performance.now();snd.pause(document.hidden);if(talk)document.hidden?talk.pause():talk.resume();};
    document.addEventListener('visibilitychange',vis);
    return()=>{cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',vis);snd.close();if(talk)talk.cancel();
      if(profile.sound&&profile.music)playMusic('lobby');};
  },[]);
  return <div className="fixed inset-0 z-50 bg-black text-white">
    <canvas ref={cv} width={W*2} height={H*2} role="img" aria-label="Story: a prisoner escapes and steals a car" className="w-full h-full object-contain"/>
    <button onClick={onFinish} className="race absolute right-4 bottom-6 rounded-full border-2 border-white/60 bg-black/60 px-6 py-2 text-xl">Skip story <i className="fa-solid fa-forward ml-1"></i></button>
  </div>;
}