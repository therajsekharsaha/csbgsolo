// Police walkie-talkie: recorded voice clips with radio beeps and static.
import {duck} from './music.js';
import clips from './radioVoices.js';
const C='Chief',O='Officer 07';
// each entry is one call: [speaker, line] pairs played in turn
const CALLS={
  start:[[[C,'All units! A gangster has escaped from prison. Officer zero seven, this task is yours. Catch him, any way you can!'],[O,'Copy that, Chief. Zero seven in pursuit.']]],
  level:[[[C,'Zero seven, he is still free! I am sending more units.'],[O,'Roger. Send everything.']],[[C,'Wanted level is up. Faster cars are on the way.']]],
  wreck:[[[O,'Chief, we lost a unit! He wrecked it!']],[[O,'Officer down, car destroyed. This guy is crazy!'],[C,'Do not let him get away!']],[[C,'Another car gone? Zero seven, get it together!']]],
  hit:[[[O,'Got him! I hit his car!']],[[O,'Contact! He is taking damage.']],[[O,'Rammed him, Chief!'],[C,'Good. Hit him again.']]],
  low:[[[O,'His car is smoking, Chief. He is almost finished!'],[C,'Close in now! Finish it!']]],
  near:[[[O,'Missed him by inches!']],[[O,'He slipped past me!']]],
  drift:[[[O,'He is drifting! I cannot hold the corner!']],[[O,'This gangster can really drive.']]],
  boost:[[[O,'He hit the nitro! I am losing him!'],[C,'Floor it, zero seven!']],[[O,'Suspect is boosting. Top speed!']]],
  swarm:[[[O,'We have him surrounded!'],[C,'Box him in. No way out.']]],
  shield:[[[O,'He has a shield up. Our hits are not working!']]],
  freeze:[[[O,'My car is frozen! I cannot move!']]],
  oil:[[[O,'Oil on the road! I am spinning!']]],
  bomb:[[[O,'Blast! He is attacking the units!'],[C,'Take cover and stay on him!']]],
  repair:[[[O,'Chief, he just repaired his car.']]],
  chase:[[[C,'Zero seven, report!'],[O,'Still on his tail, Chief.']],[[C,'That prisoner does not leave this city. Understood?'],[O,'Understood.']],[[O,'Suspect is heading down the main road.']]],
  busted:[[[O,'Suspect is down! We got him, Chief!'],[C,'Great work, zero seven. Take him back to prison.']]]
};
// how urgent a call is, and how long before the same kind may play again
const RANK={start:4,busted:4,low:3,level:2,wreck:2,swarm:2,bomb:2,freeze:2,oil:2,shield:1,repair:1,hit:1,near:1,drift:1,boost:1,chase:0};
const WAIT={wreck:16,hit:18,near:22,drift:25,boost:22,swarm:28,low:35};

let ctx,noise,hum,voice,show=()=>{},muted=false,token=0,rank=-1,quiet=0,last={},picked={},timer,state;
export const onRadio=cb=>{show=cb;};

function beep(f,at=0){
  const t=ctx.currentTime+at,o=ctx.createOscillator(),v=ctx.createGain();
  o.type='square';o.frequency.value=f;v.gain.setValueAtTime(.06,t);v.gain.exponentialRampToValueAtTime(.001,t+.07);
  o.connect(v).connect(ctx.destination);o.start(t);o.stop(t+.08);
}
function hiss(on){
  if(hum){hum.stop();hum=null;}
  if(!on)return;
  hum=ctx.createBufferSource();const f=ctx.createBiquadFilter(),v=ctx.createGain();
  hum.buffer=noise;hum.loop=true;f.type='bandpass';f.frequency.value=1200;f.Q.value=.6;v.gain.value=.13;
  hum.connect(f).connect(v).connect(ctx.destination);hum.start();
}
export function stopRadio(){
  token++;rank=-1;clearTimeout(timer);if(voice){voice.stop();voice=null;}if(ctx)hiss(false);duck(false);show(null);
}
export function muteRadio(v){muted=v;if(v)stopRadio();}
// voice off: the radio text still types out, without talking or static
let talking=true;
export function setVoice(on){if(talking!==on){talking=on;stopRadio();}}

// short digital blip for the terminal text
export function blip(){
  if(muted||!ctx)return;
  const t=ctx.currentTime,o=ctx.createOscillator(),v=ctx.createGain();
  o.type='square';o.frequency.value=1400+Math.random()*2200;
  v.gain.setValueAtTime(.025,t);v.gain.exponentialRampToValueAtTime(.001,t+.025);
  o.connect(v).connect(ctx.destination);o.start(t);o.stop(t+.03);
}
const decoded={};
const load=text=>decoded[text]||(decoded[text]=ctx.decodeAudioData(Uint8Array.from(atob(clips[text]),c=>c.charCodeAt(0)).buffer));
async function speak(lines,n,mine){
  if(mine!==token)return;
  if(n>=lines.length){if(talking){beep(700);beep(500,.09);}hiss(false);duck(false);show(null);rank=-1;quiet=Date.now()+4000;return;}
  const [who,text]=lines[n];show({who,text});
  if(talking){beep(1200);beep(1600,.08);hiss(true);}
  const next=()=>{if(mine!==token)return;voice=null;hiss(false);timer=setTimeout(()=>speak(lines,n+1,mine),350);};
  if(!talking){timer=setTimeout(next,1200+text.length*40);return;}
  try{
    const buffer=await load(text);if(mine!==token)return;
    voice=ctx.createBufferSource();const loud=ctx.createGain();loud.gain.value=1.3;
    voice.buffer=buffer;voice.onended=next;voice.connect(loud).connect(ctx.destination);voice.start(ctx.currentTime+.18);
  }catch{timer=setTimeout(next,2500);} // no sound: still show the text
}
export function call(kind){
  if(muted||!ctx)return;
  const now=Date.now(),r=RANK[kind];
  if(r<4&&now<(last[kind]||0)+(WAIT[kind]||8)*1000)return;
  if(rank>=0?r<=rank||r<3:r<3&&now<quiet)return; // do not talk over a call unless this one is urgent
  const list=CALLS[kind];let i=Math.floor(Math.random()*list.length);
  if(list.length>1&&i===picked[kind])i=(i+1)%list.length;
  stopRadio();picked[kind]=i;last[kind]=now;rank=r;duck(talking);speak(list[i],0,token);
}
// call from the Race button, so the phone allows sound
export function startRadio(){
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  if(!ctx){ctx=new AC();noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;}
  ctx.resume();stopRadio();state=null;last={};quiet=0;call('start');
}
// run every frame of the race: compares with the last frame to see what just happened
export function watchRadio(g){
  const now={hp:g.p.hp,stars:g.stars,wrecks:g.wrecks,near:g.near,shield:g.time>4&&g.shield>0,freeze:g.freeze>0,oil:g.oil>0,bomb:g.beams.length>0,heal:g.heal>0,drift:g.combo>=2,boost:(g.burn||0)>1.5,swarm:!!g.swarm};
  const was=state;state=now;if(!was)return;
  const began=k=>now[k]&&!was[k];
  if(now.hp<=0){if(was.hp>0)call('busted');return;}
  if(now.hp<=30&&was.hp>30)call('low');else if(now.hp<was.hp)call('hit');
  if(now.stars>was.stars)call('level');
  if(now.wrecks>was.wrecks)call('wreck');
  if(now.near>was.near)call('near');
  for(const [k,kind] of [['swarm'],['bomb'],['freeze'],['oil'],['shield'],['heal','repair'],['drift'],['boost']])if(began(k))call(kind||k);
  if(Date.now()>quiet+9000)call('chase');
}