import React,{useEffect,useState,useRef} from 'react';
import {ready,watchRanks,saveProfile,loginGoogle,logout} from './firebase.js';

// 950, 1k, 1.5k, 1M (rounds down, so a balance never looks bigger than it is)
const compact=new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1,roundingMode:'trunc'});
export const num=n=>compact.format(n||0).replace('K','k');
const card='w-full rounded-2xl bg-white/10 border border-white/10 p-4';
export const Btn=({icon,children,tone='dark',className='',...props})=>{
  const tones={red:'bg-gradient-to-b from-orange-500 to-red-700 border-red-950 text-2xl py-4 race',dark:'bg-slate-700 border-slate-950 py-3',green:'bg-emerald-600 border-emerald-900 py-3'};
  return <button {...props} className={`w-full rounded-xl font-bold px-4 border-b-4 ${tones[tone]} ${className}`}><span key={icon} className="mr-2"><i className={`fa-solid ${icon}`}></i></span>{children}</button>;
};
// shows a spinner while working, then a tick or a cross
// popup message that removes itself
function Toast({msg,bad,onDone}){
  useEffect(()=>{if(!msg)return;const t=setTimeout(onDone,3200);return()=>clearTimeout(t);},[msg,bad]);
  if(!msg)return null;
  return <div role={bad?'alert':'status'} className={`pop fixed left-4 right-4 mx-auto max-w-sm z-40 flex items-center gap-3 rounded-xl border-2 px-4 py-3 text-left font-bold shadow-2xl ${bad?'bg-red-950 border-red-500':'bg-slate-900 border-emerald-400'}`} style={{bottom:'calc(110px + env(safe-area-inset-bottom, 0px))'}}>
    <span key={String(bad)}><i className={`fa-solid ${bad?'fa-triangle-exclamation text-amber-300':'fa-circle-check text-emerald-400'}`}></i></span><span className="flex-1">{msg}</span></div>;
}
const WHY={'auth/popup-blocked':'Allow pop-ups, then try again.','auth/popup-closed-by-user':'Sign-in cancelled.','auth/cancelled-popup-request':'Sign-in cancelled.',
  'auth/unauthorized-domain':'Add this domain in Firebase > Authentication > Authorized domains.','auth/operation-not-allowed':'Enable Google sign-in in Firebase Authentication.'};
function Google({onAct}){
  const [busy,setBusy]=useState(false);
  return <button data-nofs disabled={busy} onClick={async()=>{setBusy(true);try{await onAct();}catch{}setBusy(false);}}
    className="w-full flex items-center justify-center gap-3 rounded-xl border-b-4 border-slate-400 bg-white py-3 font-bold text-slate-800" style={{textShadow:'none'}}>
    {busy?<span className="spin" style={{borderColor:'#cbd5e1',borderTopColor:'#1a73e8'}}></span>:<span><i className="fa-brands fa-google text-xl" style={{color:'#4285f4'}}></i></span>}{busy?'Signing in…':'Sign in with Google'}</button>;
}
function Act({onAct,className='',children}){
  const [st,setSt]=useState('');
  const go=async()=>{setSt('busy');try{await onAct();setSt('done');}catch{setSt('fail');}setTimeout(()=>setSt(''),1400);};
  return <button disabled={st==='busy'} onClick={go} className={`rounded-lg border-b-4 px-4 py-2 min-w-[4.5rem] font-bold ${st==='done'?'pop bg-emerald-500 border-emerald-800':st==='fail'?'pop bg-red-600 border-red-900':'bg-sky-600 border-sky-900'} ${className}`}>
    {st==='busy'?<span className="spin"></span>:st==='done'?'✓ Done':st==='fail'?'✕ Failed':children}</button>;
}
function Garage({profile,paints,drawCar}){
  const [n,setN]=useState(profile.paint||0),[note,setNote]=useState(''),cv=useRef(),startX=useRef(null);
  useEffect(()=>setN(profile.paint||0),[profile.paint]);
  const q=paints[n],open=profile.coins>=q.cost;
  useEffect(()=>{const c=cv.current.getContext('2d');c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,480,440);
    c.translate(240,250);c.scale(6.4,6.4);
    drawCar(c,{x:0,y:0,a:-Math.PI/2,sc:1,bare:true},q.col,false,0);},[n]);
  const move=d=>{const k=(n+d+paints.length)%paints.length,next=paints[k];setN(k);setNote('');
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){ // new car drives in from the side you pressed
      cv.current.animate([{transform:`translateX(${d*120}px) rotate(${d*18}deg) scale(.7)`,opacity:0},{transform:`translateX(${-d*10}px) rotate(${-d*4}deg) scale(1.08)`,opacity:1,offset:.7},{transform:'none'}],{duration:380,easing:'ease-out'});
      cv.current.parentNode.nextSibling.animate([{transform:'scale(1.4)',opacity:0},{transform:'scale(1)',opacity:1}],{duration:300});
    }
    if(profile.coins>=next.cost)saveProfile({paint:k}).catch(e=>setNote(e.message));};
  const arrow=(d,icon,label)=><button aria-label={label} onClick={()=>move(d)} className="shrink-0 w-14 h-14 rounded-full bg-slate-700 border-b-4 border-slate-950 text-2xl"><i className={`fa-solid ${icon}`}></i></button>;
  return <div className="w-full">
    <div className="flex items-center justify-between">
      {arrow(-1,'fa-chevron-left','Previous car')}
      <canvas ref={cv} width="480" height="440" role="img" aria-label={q.name+' car'} className={`w-52 ${open?'':'opacity-40'}`}
        onTouchStart={e=>startX.current=e.touches[0].clientX} onTouchEnd={e=>{const d=e.changedTouches[0].clientX-startX.current;if(Math.abs(d)>40)move(d<0?1:-1);}}/>
      {arrow(1,'fa-chevron-right','Next car')}
    </div>
    <p className="race text-3xl">{q.name}</p>
    <p role="status" className="text-sm font-bold text-amber-300">{note||(open?'':`Locked: ${num(q.cost-profile.coins)} more coins needed`)}</p>
  </div>;
}
// Google account photo, with an icon when there is none
function Pic({src}){
  const [bad,setBad]=useState(false);
  return src&&!bad?<img src={src} referrerPolicy="no-referrer" onError={()=>setBad(true)} alt="" className="shrink-0 w-10 h-10 rounded-full object-cover"/>
    :<span className="shrink-0 w-10 h-10 rounded-full bg-white/15 flex items-center justify-center"><i className="fa-solid fa-user"></i></span>;
}
const Avatar=({src})=><Pic key={src||'none'} src={src}/>;
const handleOf=t=>{const s=t.trim().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i,'').replace(/^@/,'').split(/[/?#]/)[0].toLowerCase();
  return /^[a-z0-9._]{1,30}$/.test(s)&&!['p','reel','reels','stories','explore'].includes(s)?s:'';};
function Insta({profile,run}){
  const [link,setLink]=useState('');
  const connect=()=>{const h=handleOf(link);if(!h)throw new Error('Paste a profile link like instagram.com/yourname');return saveProfile({insta:h,name:h});};
  return <div className={card+' text-left flex flex-col gap-2'}>
    <label htmlFor="ig" className="text-sm font-bold">Instagram profile link</label>
    <div className="flex gap-2"><input id="ig" value={link} onChange={e=>setLink(e.target.value)} placeholder={profile.insta?'@'+profile.insta:'instagram.com/yourname'} className="flex-1 min-w-0 rounded-lg bg-slate-950 px-3 py-2 text-white"/>
      <Act onAct={run(connect,'Username added')}>Add</Act></div>
    <div className="flex items-center gap-3">
      {profile.insta&&<button onClick={run(()=>saveProfile({insta:''}),'Removed')} className="text-sm text-slate-300">Remove</button>}</div>
    <p className="text-xs text-slate-300">Players can open your Instagram from Ranks. Sign in with Google to show your photo.</p>
  </div>;
}

const Stat=({icon,label,value})=><div className="min-w-0"><div className="race text-lg leading-tight tabular-nums"><i className={`fa-solid ${icon} mr-1 text-sm text-amber-300`}></i>{value}</div><div className="text-[11px] text-slate-300">{label}</div></div>;
// curved bottom bar with the play button sitting in its notch
const Nav=({onRanks,onPlay,onSettings})=>{
  const side=(icon,label,onClick)=><button aria-label={label} title={label} onClick={onClick} className="pointer-events-auto w-20 h-14 text-2xl text-slate-200"><i className={`fa-solid ${icon}`}></i></button>;
  return <nav className="fixed bottom-0 inset-x-0 z-30 mx-auto max-w-md pointer-events-none" style={{borderBottom:'env(safe-area-inset-bottom, 0px) solid #1b2140'}}>
    <div className="relative h-24">
      <svg viewBox="0 0 360 72" preserveAspectRatio="none" className="absolute bottom-0 w-full h-[72px] pointer-events-auto drop-shadow-2xl" aria-hidden="true">
        <path d="M0 72C0 32 36 4 84 4H118C142 4 138 50 180 50S218 4 242 4H276C324 4 360 32 360 72Z" fill="#1b2140" stroke="#ffffff33" strokeWidth="1.5"/></svg>
      <div className="absolute bottom-1 inset-x-0 flex justify-between px-6">{side('fa-ranking-star','Ranks',onRanks)}{side('fa-gear','Settings',onSettings)}</div>
      <button aria-label="Start race" title="Start race" onClick={onPlay} className="pointer-events-auto absolute left-1/2 -ml-10 -top-3 w-20 h-20 rounded-full bg-gradient-to-b from-orange-500 to-red-700 border-4 border-white/80 text-3xl shadow-lg shadow-red-600/50"><i className="fa-solid fa-play"></i></button>
    </div>
  </nav>;
};
const Page=({title,onBack,children})=><div className="w-full max-w-sm flex flex-col gap-3">
  <div className="flex items-center gap-3"><button aria-label="Back" onClick={onBack} className="w-11 h-11 rounded-full bg-white/10"><i className="fa-solid fa-arrow-left"></i></button>
    <h2 className="race text-3xl">{title}</h2></div>{children}</div>;

function Ranks({user,onBack}){
  const [rows,setRows]=useState(null),[error,setError]=useState('');
  useEffect(()=>{if(ready&&user)return watchRanks(setRows,setError);},[user?.uid]);
  const medal=['text-amber-300','text-slate-300','text-orange-400'];
  return <Page title="Ranks" onBack={onBack}>
    {!ready?<p className={card}>Add your Firebase keys to .env to see ranks.</p>:error?<p className={card}>{error}</p>:!rows?<p className={card}>Loading ranks…</p>:!rows.length?<p className={card}>No runs yet. Be the first.</p>:
    <ol className="flex flex-col gap-2">{rows.map((r,i)=><li key={r.id} className={`flex items-center gap-3 rounded-xl px-4 py-3 text-left ${r.id===user.uid?'bg-red-600':'bg-white/10'}`}>
      <span className={`race w-7 text-xl ${medal[i]||''}`}>{i+1}</span><Avatar src={r.photo}/><span className="flex-1 min-w-0 truncate font-bold">{r.name}{r.insta&&<small className="block truncate font-normal">@{r.insta}</small>}</span>
      {r.insta&&<a href={'https://www.instagram.com/'+encodeURIComponent(r.insta)+'/'} target="_blank" rel="noopener noreferrer" aria-label={`Open ${r.name}'s Instagram`} className="shrink-0 w-10 h-10 rounded-full bg-gradient-to-tr from-amber-500 via-pink-600 to-purple-600 flex items-center justify-center text-xl active:scale-90"><i className="fa-brands fa-instagram"></i></a>}
      <span className="text-right"><b>{Number(r.best).toFixed(1)}s</b><small className="block text-slate-300">{num(r.score)} pts</small></span></li>)}</ol>}
  </Page>;
}

function Settings({profile,user,paints,onBack}){
  const [name,setName]=useState(profile.name),[note,setNote]=useState(null);
  useEffect(()=>setName(profile.name),[profile.name]);
  const run=(fn,done='')=>async()=>{setNote(null);try{await fn();if(done)setNote({text:done});}catch(e){setNote({text:WHY[e.code]||e.message,bad:true});throw e;}};
  const signIn=run(()=>{if(!ready)throw new Error('Add your Firebase keys to .env to sign in.');return loginGoogle();},'Signed in');
  return <Page title="Settings" onBack={onBack}>
    <div className={card+' text-left'}><label htmlFor="name" className="text-sm font-bold">Username</label>
      <div className="flex gap-2 mt-2"><input id="name" maxLength={16} value={name} onChange={e=>setName(e.target.value)} className="flex-1 min-w-0 rounded-lg bg-slate-950 px-3 py-2 text-white"/>
        <Act onAct={run(()=>saveProfile({name}),'Name saved')}>Save</Act></div></div>
    <Insta profile={profile} run={run}/>
    <Btn icon={profile.sound?'fa-volume-high':'fa-volume-xmark'} onClick={run(()=>saveProfile({sound:!profile.sound}),profile.sound?'Sound off':'Sound on')}>Sound {profile.sound?'on':'off'}</Btn>
    {(!ready||user?.isAnonymous)&&<Google onAct={signIn}/>}
    {ready&&user&&!user.isAnonymous&&<Btn icon="fa-right-from-bracket" onClick={run(logout,'Logged out')}>Log out</Btn>}
    <Toast msg={note?.text} bad={note?.bad} onDone={()=>setNote(null)}/>
  </Page>;
}

export default function Menu({screen,profile,user,error,paints,hud,fmt,onStart,onResume,onHome,drawCar,children}){
  const [page,setPage]=useState('home');
  useEffect(()=>setPage('home'),[screen]);
  const back=()=>setPage('home');
  const [warn,setWarn]=useState('');
  useEffect(()=>setWarn(error),[error]);
  return <div className={`scroll ${screen==='pause'?'':'menu-bg'} absolute inset-0 overflow-y-auto text-white text-center`} style={{background:screen==='pause'?'rgba(10,12,24,.85)':undefined}}>
    <div className={`min-h-full flex flex-col items-center gap-4 p-5 ${screen==='menu'&&page!=='home'?'justify-start':'justify-center'} ${screen==='menu'&&page==='home'?'pb-32 !pt-3':''}`}>
      {screen==='menu'&&page==='home'&&<div className="w-full max-w-sm grid grid-cols-3 gap-1 rounded-b-3xl rounded-t-xl border border-white/15 bg-slate-900/80 px-2 py-2">
        <Stat icon="fa-star" label="Top score" value={num(profile.score)}/><Stat icon="fa-stopwatch" label="Best time" value={fmt(profile.best)}/><Stat icon="fa-coins" label="Coins" value={num(profile.coins)}/></div>}
      {screen==='menu'&&page==='ranks'?<Ranks user={user} onBack={back}/>:screen==='menu'&&page==='settings'?<Settings profile={profile} user={user} paints={paints} onBack={back}/>:
      <div className={`w-full max-w-sm flex flex-col items-center gap-3 ${screen==='menu'?'my-auto':''}`}>
        {screen==='menu'&&<div className="flex items-center gap-2 max-w-full [&>*:first-child]:w-7 [&>*:first-child]:h-7 [&>*:first-child]:text-xs"><Avatar src={profile.photo}/><span className="truncate text-sm font-bold">{profile.name}</span></div>}
        {screen!=='over'&&<h1 className={`race -rotate-3 ${screen==='pause'?'text-5xl':'text-3xl'}`}>{screen==='pause'?'Paused':'Drift Police Chase'}</h1>}
        {screen==='menu'&&<Garage profile={profile} paints={paints} drawCar={drawCar}/>}
        {screen==='over'&&<><p className="race text-3xl text-amber-300">{hud.time>hud.prevBest?'New record!':'Busted!'}</p>{children}</>}
        {screen==='pause'?<><Btn icon="fa-play" tone="red" onClick={onResume}>Resume</Btn><Btn icon="fa-rotate-right" onClick={onStart}>Restart</Btn><Btn icon="fa-house" onClick={onHome}>Main menu</Btn></>:
          screen==='over'&&<Btn icon="fa-flag-checkered" tone="red" onClick={onStart}>Race again</Btn>}
        {screen==='over'&&<Btn icon="fa-house" onClick={onHome}>Main menu</Btn>}
      </div>}
      {screen==='menu'&&page==='home'&&<Nav onRanks={()=>setPage('ranks')} onPlay={onStart} onSettings={()=>setPage('settings')}/>}
      <Toast msg={warn} bad onDone={()=>setWarn('')}/>
    </div>
  </div>;
}