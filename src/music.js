// Background music made with Web Audio, so there are no sound files to download.
// Chords are MIDI note numbers: Am, F, C, G.
const CHORDS=[[57,60,64],[53,57,60],[48,52,55],[55,59,62]];
const TRACKS={lobby:{bpm:84,vol:.5},race:{bpm:142,vol:.4}};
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
  }else{ // race: driving bass, hard drums, fast arpeggio
    if(s%4===0)kick(t,.7);
    if(s===4||s===12)hiss(t,.16,.35,1500);
    if(s%2===1)hiss(t,.035,.12,8000);
    if(s%2===0)note(chord[0]-(s%4===2?12:24),t,len*1.8,'sawtooth',.26,700);
    note(chord[[0,1,2,1][s%4]]+(s<8?12:24),t,len*.9,'square',.05,2600);
  }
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
// browsers only allow sound after a tap or key press
const unlock=()=>{
  if(!track)return;
  const wanted=track;
  if(!ctx||!out){track=null;playMusic(wanted);}else start();
};
addEventListener('pointerdown',unlock);addEventListener('keydown',unlock);
document.addEventListener('visibilitychange',()=>{if(!ctx)return;if(document.hidden)ctx.suspend();else ctx.resume();});
