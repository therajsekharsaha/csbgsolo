// Background music made with Web Audio, so there are no sound files to download.
// Chords are MIDI note numbers: Am, F, C, G.
const CHORDS=[[57,60,64],[53,57,60],[48,52,55],[55,59,62]];
const TRACKS={lobby:{bpm:84,vol:.5},race:{bpm:160,vol:.38}};
const freq=n=>440*Math.pow(2,(n-69)/12);
let ctx,out,noise,timer,track=null,step=0,next=0;

function note(n,t,len,type,vol,cut=4000,attack=.01){
  const o=ctx.createOscillator(),f=ctx.createBiquadFilter(),v=ctx.createGain();
  o.type=type;o.frequency.value=freq(n);f.type='lowpass';f.frequency.value=cut;
  v.gain.setValueAtTime(.001,t);v.gain.exponentialRampToValueAtTime(vol,t+attack);v.gain.exponentialRampToValueAtTime(.001,t+len);
  o.connect(f).connect(v).connect(out);o.start(t);o.stop(t+len+.02);
}
function kick(t,vol){
  const o=ctx.createOscillator(),v=ctx.createGain();
  o.frequency.setValueAtTime(140,t);o.frequency.exponentialRampToValueAtTime(40,t+.14);
  v.gain.setValueAtTime(vol,t);v.gain.exponentialRampToValueAtTime(.001,t+.16);
  o.connect(v).connect(out);o.start(t);o.stop(t+.18);
}
function hiss(t,len,vol,high){
  const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),v=ctx.createGain();
  s.buffer=noise;f.type='highpass';f.frequency.value=high;
  v.gain.setValueAtTime(vol,t);v.gain.exponentialRampToValueAtTime(.001,t+len);
  s.connect(f).connect(v).connect(out);s.start(t);s.stop(t+len);
}
// one sixteenth note of the current track; a bar is 16 steps, one chord per bar
function playStep(i,t,len){
  const chord=CHORDS[Math.floor(i/16)%4],s=i%16;
  if(track==='lobby'){ // calm: soft pads, slow bells, light beat
    if(s===0){chord.forEach(n=>note(n,t,len*16,'triangle',.11,1500,.4));note(chord[0]-12,t,len*14,'sine',.3);}
    if(s%2===0)note(chord[[0,1,2,1,0,2,1,2][s/2]]+12,t,len*3,'sine',.09);
    if(s===0||s===10)kick(t,.3);
    if(s%4===2)hiss(t,.05,.06,7000);
  }else race(i,t,len);
}
// dark revenge theme: Am, Am, F, E (root notes), with a hook over it
const ROOTS=[33,33,29,28];
const HOOK=[69,0,69,72,0,69,0,76,74,0,72,0,71,0,68,0];
let grit;
function dirty(){ // overdrive for the bass and guitar-like stabs
  if(grit&&grit.to===out)return grit;
  grit=ctx.createWaveShaper();grit.to=out;
  const curve=new Float32Array(512);for(let i=0;i<512;i++)curve[i]=Math.tanh((i/256-1)*6)*.6;
  grit.curve=curve;grit.connect(out);return grit;
}
function saw(n,t,len,vol,cut){
  const f=ctx.createBiquadFilter(),v=ctx.createGain();
  f.type='lowpass';f.Q.value=6;f.frequency.setValueAtTime(cut,t);f.frequency.exponentialRampToValueAtTime(cut*.3,t+len);
  v.gain.setValueAtTime(vol,t);v.gain.exponentialRampToValueAtTime(.001,t+len);
  f.connect(v).connect(dirty());
  for(const d of [-9,9]){const o=ctx.createOscillator();o.type='sawtooth';o.frequency.value=freq(n);o.detune.value=d;o.connect(f);o.start(t);o.stop(t+len+.02);}
}
function race(i,t,len){
  const bar=Math.floor(i/16),s=i%16,root=ROOTS[bar%4],drop=bar%8===7;
  if(s%4===0||s===14)kick(t,.85);
  if(s===4||s===12){hiss(t,.18,.45,1200);note(50,t,.1,'triangle',.25,2000,.002);} // hard snare
  hiss(t,s%4===2?.09:.025,s%4===2?.16:.08,8500);
  if(s%4!==0)saw(root+(s%8===7?12:0),t,len*.95,.34,900); // galloping bass
  if(s===0||s===3||s===6||s===10){saw(root+24,t,len*2,.16,2600);saw(root+31,t,len*2,.13,2600);} // power chords
  if(bar%8>=4&&HOOK[s])note(HOOK[s]+(bar%4===3?-1:0),t,len*1.8,'square',.09,3200); // the hook joins halfway
  if(bar%4===0&&s===0){hiss(t,.9,.25,3500);kick(t,.6);} // crash
  if(drop&&s>=8){hiss(t,len*.9,.08+(s-8)*.04,2000);note(57+s,t,len,'sawtooth',.1,3000,.002);} // rising build-up
}
function tick(){
  if(!track||ctx.state!=='running')return;
  const len=60/TRACKS[track].bpm/4;
  if(next<ctx.currentTime)next=ctx.currentTime+.05; // after a stall, do not play missed notes in a burst
  while(next<ctx.currentTime+.15){playStep(step,next,len);next+=len;step++;}
}
function start(){
  if(!track)return;
  if(!ctx){
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    ctx=new AC();
    noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
    const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    timer=setInterval(tick,30);
  }
  if(!document.hidden)ctx.resume();
}
// 'lobby', 'race' or null for silence
export function playMusic(name){
  if(name===track)return;
  track=name;step=0;next=0;
  if(out){const old=out;old.gain.setTargetAtTime(0,ctx.currentTime,.08);setTimeout(()=>old.disconnect(),600);out=null;}
  if(!name)return;
  start();
  if(!ctx)return;
  out=ctx.createGain();out.gain.value=TRACKS[name].vol;out.connect(ctx.destination);
}
// turn the music down while the police radio talks
export const duck=on=>{if(out&&track)out.gain.setTargetAtTime(TRACKS[track].vol*(on?.35:1),ctx.currentTime,.1);};
// browsers only allow sound after a tap or key press
const unlock=()=>{
  if(!track)return;
  const wanted=track;
  if(!ctx||!out){track=null;playMusic(wanted);}else start();
};
addEventListener('pointerdown',unlock);addEventListener('keydown',unlock);
document.addEventListener('visibilitychange',()=>{if(!ctx)return;if(document.hidden)ctx.suspend();else ctx.resume();});