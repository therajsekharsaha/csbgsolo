import React,{useEffect,useState,useRef} from 'react';
import {ready,watchRanks,watchTops,readChallenge,sendChallenge,watchInvites,clearInvite,saveProfile,loginGoogle,logout} from './firebase.js';
import Story from './Story.jsx';

// 950, 1k, 1.5k, 1M (rounds down, so a balance never looks bigger than it is)
const compact=new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1,roundingMode:'trunc'});
export const num=n=>compact.format(n||0).replace('K','k');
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
  return <button disabled={st==='busy'} onClick={go} className={`race rounded-xl border-b-4 px-4 py-2 min-w-[4.5rem] text-lg ${st==='done'?'pop bg-emerald-500 border-emerald-800':st==='fail'?'pop bg-red-600 border-red-900':'bg-gradient-to-b from-orange-500 to-red-700 border-red-950'} ${className}`}>
    {st==='busy'?<span className="spin"></span>:st==='done'?'✓ Done':st==='fail'?'✕ Failed':children}</button>;
}
function Garage({profile,paints,drawCar}){
  const [n,setN]=useState(profile.paint||0),[note,setNote]=useState(''),cv=useRef(),startX=useRef(null);
  useEffect(()=>setN(profile.paint||0),[profile.paint]);
  const q=paints[n],open=profile.coins>=q.cost;
  useEffect(()=>{const c=cv.current.getContext('2d');c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,480,440);
    c.translate(240,222);c.scale(6.4,6.4);
    drawCar(c,{x:0,y:0,a:-Math.PI/2,sc:1,bare:true},q.col,false,0);},[n]);
  const move=d=>{const k=(n+d+paints.length)%paints.length,next=paints[k];setN(k);setNote('');
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){ // new car drives in from the side you pressed
      cv.current.animate([{transform:`translateX(${d*120}px) rotate(${d*18}deg) scale(.7)`,opacity:0},{transform:`translateX(${-d*10}px) rotate(${-d*4}deg) scale(1.08)`,opacity:1,offset:.7},{transform:'none'}],{duration:380,easing:'ease-out'});
      cv.current.parentNode.nextSibling.animate([{transform:'scale(1.4)',opacity:0},{transform:'scale(1)',opacity:1}],{duration:300});
    }
    if(profile.coins>=next.cost)saveProfile({paint:k}).catch(e=>setNote(e.message));};
  const arrow=(d,icon,label)=><button aria-label={label} onClick={()=>move(d)} className="toon toon-sm shrink-0 w-14 h-14 text-2xl bg-slate-900/70"><i className={`fa-solid ${icon}`}></i></button>;
  return <div className="w-full">
    <div className="flex items-center justify-between">
      {arrow(-1,'fa-chevron-left','Previous car')}
      <canvas ref={cv} width="480" height="440" role="img" aria-label={q.name+' car'} className={`w-56 min-w-0 [@media(max-height:700px)]:w-44 ${open?'':'opacity-40'}`} style={{background:'radial-gradient(ellipse 50% 17% at 50% 82%,#fbbf2466,#fbbf2422 70%,transparent 72%),radial-gradient(closest-side,#7c93ff33,transparent)'}}
        onTouchStart={e=>startX.current=e.touches[0].clientX} onTouchEnd={e=>{const d=e.changedTouches[0].clientX-startX.current;if(Math.abs(d)>40)move(d<0?1:-1);}}/>
      {arrow(1,'fa-chevron-right','Next car')}
    </div>
    <p className="race inline-block -skew-x-12 rounded-md border-[3px] border-slate-950 bg-amber-400 px-6 text-2xl text-slate-950 shadow-[0_5px_0_#070a16]" style={{textShadow:'none'}}>{q.name}</p>
    <p role="status" className="mt-2 min-h-5 text-sm font-bold text-amber-300">{!open&&<i className="fa-solid fa-lock mr-2"></i>}{note||(open?'':`Locked: ${num(q.cost-profile.coins)} more coins needed`)}</p>
  </div>;
}
// Google account photo, with an icon when there is none
function Pic({src,size='w-10 h-10'}){
  const [bad,setBad]=useState(false);
  return src&&!bad?<img src={src} referrerPolicy="no-referrer" onError={()=>setBad(true)} alt="" className={`shrink-0 ${size} rounded-full object-cover`}/>
    :<span className={`shrink-0 ${size} rounded-full bg-white/15 flex items-center justify-center`}><i className="fa-solid fa-user"></i></span>;
}
const Avatar=({src,size})=><Pic key={src||'none'} src={src} size={size}/>;
const handleOf=t=>{const s=t.trim().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i,'').replace(/^@/,'').split(/[/?#]/)[0].toLowerCase();
  return /^[a-z0-9._]{1,30}$/.test(s)&&!['p','reel','reels','stories','explore'].includes(s)?s:'';};
// settings look: raised garage panels with a slanted racing name plate
const Panel=({title,icon,children})=><section className="relative w-full mt-3 rounded-2xl border-[3px] border-slate-950 bg-gradient-to-b from-[#343f72] to-[#1b2140] px-4 pb-4 pt-6 text-left shadow-[0_7px_0_#070a16]">
  <h3 className="race absolute -top-4 left-3 -skew-x-12 rounded-md border-[3px] border-slate-950 bg-amber-400 px-3 text-lg text-slate-950" style={{textShadow:'none'}}><i className={`fa-solid ${icon} mr-2 text-sm`}></i>{title}</h3>
  {children}</section>;
const field='flex-1 min-w-0 rounded-xl border-[3px] border-slate-950 bg-[#0b0f22] px-3 py-2 font-bold text-white shadow-[inset_0_3px_6px_#000] focus:outline-none focus:border-amber-400';
function Insta({profile,run}){
  const [link,setLink]=useState('');
  const connect=()=>{const h=handleOf(link);if(!h)throw new Error('Type your Instagram username, like yourname');return saveProfile({insta:h,name:h});};
  return <Panel title="Instagram" icon="fa-link">
    <div className="flex gap-2"><input aria-label="Instagram username" autoCapitalize="none" autoCorrect="off" spellCheck={false} readOnly={!!profile.insta} value={profile.insta?'@'+profile.insta:link} onChange={e=>setLink(e.target.value)} placeholder="Your username" className={field}/>
      {profile.insta?<Act key="remove" onAct={run(()=>{setLink('');return saveProfile({insta:''});},'Removed')}>Remove</Act>
        :<Act key="add" onAct={run(connect,'Username added')}>Add</Act>}</div>
    {/* <p className="mt-2 text-xs text-slate-300">Players can open your Instagram from Ranks. Sign in with Google to show your photo.</p> */}
  </Panel>;
}

const Stat=({icon,label,value})=><div className="min-w-0 -skew-x-6 rounded-xl border-[3px] border-slate-950 bg-gradient-to-b from-[#343f72] to-[#1b2140] px-1 py-1.5 shadow-[0_5px_0_#070a16]">
  <div className="race text-lg leading-tight tabular-nums"><i className={`fa-solid ${icon} mr-1 text-sm text-amber-300`}></i>{value}</div><div className="text-[11px] text-slate-300">{label}</div></div>;
// rounded floating navbar, shown on the lobby, ranks, profile and settings pages
const Nav=({page,onGo,onPlay})=>{
  const tab=(id,icon,label)=><button onClick={()=>onGo(id)} aria-current={page===id?'page':undefined} className={`flex-1 min-w-0 flex flex-col items-center gap-0.5 rounded-full py-2 ${page===id?'bg-amber-400 text-slate-950':'text-slate-300'}`} style={page===id?{textShadow:'none'}:undefined}>
    <i className={`fa-solid ${icon} text-xl`}></i><span className="text-[10px] font-bold leading-none">{label}</span></button>;
  return <nav className="fixed inset-x-0 z-30 mx-auto max-w-md px-3" style={{bottom:'calc(12px + env(safe-area-inset-bottom, 0px))'}}>
    <div className="flex items-center gap-1 rounded-full border-[3px] border-slate-950 bg-gradient-to-b from-[#343f72] to-[#1b2140] p-1.5 shadow-[0_6px_0_#070a16]">
      {tab('home','fa-house','Lobby')}
      {tab('ranks','fa-ranking-star','Ranks')}
      <button aria-label="Start race" onClick={onPlay} className="toon shrink-0 w-20 h-20 -mt-9 mx-1 bg-gradient-to-b from-orange-500 to-red-700">
        <i className="fa-solid fa-play block text-2xl"></i><span className="race text-sm"></span></button>
      {tab('profile','fa-user','Profile')}
      {tab('settings','fa-gear','Settings')}
    </div>
  </nav>;
};
// shared header for Ranks and Settings: back key, racing title and hazard stripe
const Page=({title,icon,onBack,children})=><div className="w-full max-w-sm flex flex-col gap-5 pb-6">
  <div className="flex items-center gap-3">
    <button aria-label="Back" onClick={onBack} className="toon toon-sm w-11 h-11 bg-rose-500/80"><i className="fa-solid fa-arrow-left"></i></button>
    <h2 className="race flex-1 -skew-x-6 text-4xl text-amber-300">{title}</h2><i className={`fa-solid ${icon} text-3xl text-slate-400`}></i></div>
  <div className="h-2 w-full rounded-full" style={{background:'repeating-linear-gradient(-45deg,#fbbf24 0 12px,#0b0f22 12px 24px)'}}></div>
  {children}
</div>;

const plate='border-[3px] border-slate-950 shadow-[0_5px_0_#070a16]';
// position badges: gold, silver and bronze for the top three
const MEDALS=['bg-amber-400 text-slate-950','bg-slate-300 text-slate-950','bg-orange-500 text-slate-950'];
const Notice=({icon,children})=><div className={`${plate} rounded-2xl bg-gradient-to-b from-[#343f72] to-[#1b2140] px-4 py-6 font-bold`}>
  <i className={`fa-solid ${icon} block mb-2 text-3xl text-amber-300`}></i>{children}</div>;

const day=t=>t?new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'—';

// full screen driver card, opened from Ranks or from your own name on the menu
function Profile({data,rank,onClose}){
  const [copied,setCopied]=useState('');
  const copy=async()=>{try{await navigator.clipboard.writeText(data.id);setCopied('ID copied');}catch{setCopied('Could not copy. Press and hold to copy: '+data.id);}};
  useEffect(()=>{const key=e=>{if(e.key==='Escape')onClose();};addEventListener('keydown',key);return()=>removeEventListener('keydown',key);},[]);
  const stats=[
    ['fa-flag-checkered','Matches played',data.runs?num(data.runs):'—'],
    ['fa-trophy','Challenges won',num(data.wins)],['fa-heart-crack','Challenges lost',num(data.losses)]];
  return <div role="dialog" aria-modal="true" aria-label={`${data.name} profile`} className="scroll menu-bg fixed inset-0 z-[25] overflow-y-auto text-white text-center">
    <div className="mx-auto p-5" style={{maxWidth:424,paddingBottom:'calc(130px + env(safe-area-inset-bottom, 0px))'}}>
      <Page title="Profile" icon="fa-id-card" onBack={onClose}>
        <div className="flex flex-col items-center gap-2">
          <Avatar src={data.photo} size="w-24 h-24 text-4xl border-[3px] border-amber-400"/>
          <p className="race max-w-full truncate text-3xl">{data.name}</p>
          <p className="text-sm text-slate-300"><i className="fa-solid fa-calendar-days mr-2 text-amber-300"></i>Joined {day(data.joined)}</p>
          {rank&&<p className="race -skew-x-12 rounded-md border-[3px] border-slate-950 bg-amber-400 px-4 text-lg text-slate-950" style={{textShadow:'none'}}>Rank #{rank}</p>}
          <div className="flex justify-center gap-4 mt-1">
            {data.insta?<a href={'https://www.instagram.com/'+encodeURIComponent(data.insta)+'/'} target="_blank" rel="noopener noreferrer" aria-label={`Open ${data.name}’s Instagram`} className={`${plate} w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-500 via-pink-600 to-purple-600 flex items-center justify-center text-3xl`}><i className="fa-brands fa-instagram"></i></a>
              :<span role="img" aria-label="No Instagram added" className={`${plate} w-14 h-14 rounded-2xl bg-slate-700 opacity-40 flex items-center justify-center text-3xl`}><i className="fa-brands fa-instagram"></i></span>}
            {data.id&&<button onClick={copy} aria-label="Copy player ID" className={`${plate} w-14 h-14 rounded-2xl bg-amber-400 text-2xl text-slate-950`} style={{textShadow:'none'}}><i className="fa-solid fa-copy"></i></button>}
          </div>
          {copied&&<p role="status" className="text-sm font-bold text-emerald-400 break-all" style={{userSelect:'text',WebkitUserSelect:'text'}}>{copied}</p>}
        </div>
        <div className={`${plate} rounded-2xl bg-gradient-to-b from-orange-500 to-red-700 py-3`}>
          <p className="race text-4xl"><i className="fa-solid fa-fire mr-2 text-amber-300"></i>{num(data.streak)}</p>
          <p className="text-sm font-bold">Challenge win streak</p></div>
        <div>
          <h3 className="race mb-2 text-xl text-amber-300"><i className="fa-solid fa-crown mr-2"></i>Best in one match</h3>
          <div className="grid grid-cols-3 gap-2">
            <Stat icon="fa-stopwatch" label="Survival" value={data.best?mmss(data.best):'—'}/>
            <Stat icon="fa-car-burst" label="Kills" value={num(data.bestKills)}/>
            <Stat icon="fa-coins" label="Coins" value={num(data.bestCoins)}/>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">{stats.map(([icon,label,value])=><Stat key={label} icon={icon} label={label} value={value}/>)}</div>
      </Page>
    </div>
  </div>;
}

// minutes and seconds, 00:00
const mmss=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0');

// the three all-time records and who holds them
function TopChips({user}){
  const [tops,setTops]=useState({});
  useEffect(()=>{if(ready&&user)return watchTops(setTops);},[user?.uid]);
  return <div className="grid grid-cols-3 gap-2">
    {[['best','fa-stopwatch','Survival',mmss],['bestKills','fa-car-burst','Kills',num],['bestCoins','fa-coins','Coins',num]].map(([key,icon,label,show])=>{const top=tops[key],me=top&&top.id===user?.uid;
      return <div key={key} className={`${plate} min-w-0 flex flex-col items-center gap-1 rounded-2xl bg-gradient-to-b px-1 py-2 ${me?'from-orange-500 to-red-700':'from-[#343f72] to-[#1b2140]'}`}>
        <p className="text-[11px] font-bold"><i className={`fa-solid ${icon} mr-1 text-amber-300`}></i>Top {label.toLowerCase()}</p>
        <Avatar src={top?.photo}/>
        <p className="race text-lg leading-tight tabular-nums text-amber-300">{top?show(top.value):'—'}</p>
        <p className="w-full truncate text-xs font-bold">{top?(me?'You':top.name):'No record'}</p>
      </div>;})}
  </div>;
}

function Ranks({user,onBack}){
  const [rows,setRows]=useState(null),[error,setError]=useState(''),[open,setOpen]=useState(null),[count,setCount]=useState(20),[shown,setShown]=useState(0);
  const at=rows?rows.findIndex(r=>r.id===open):-1;
  useEffect(()=>{if(ready&&user)return watchRanks(r=>{setRows(r);setShown(count);},setError,count);},[user?.uid,count]);
  return <Page title="Ranks" icon="fa-ranking-star" onBack={onBack}>
    {ready&&<TopChips user={user}/>}
    {!ready?<Notice icon="fa-key">Add your Firebase keys to .env to see ranks.</Notice>
    :error?<Notice icon="fa-triangle-exclamation">{error}</Notice>
    :!rows?<Notice icon="fa-stopwatch"><span className="spin mr-2"></span>Loading ranks…</Notice>
    :!rows.length?<Notice icon="fa-flag-checkered">No runs yet. Be the first.</Notice>
    :<ol className="flex flex-col gap-3">{rows.map((r,i)=>{const me=r.id===user?.uid;
      return <li key={r.id} className={`${plate} relative flex items-center gap-2 rounded-2xl bg-gradient-to-b py-2 pl-2 pr-3 text-left ${me?'from-orange-500 to-red-700':'from-[#343f72] to-[#1b2140]'}`}>
        <button aria-label={`View ${r.name}'s profile`} onClick={()=>setOpen(r.id)} className="absolute inset-0 rounded-2xl"></button>
        <span className={`race shrink-0 w-9 -skew-x-12 rounded-md border-[3px] border-slate-950 text-center text-lg ${MEDALS[i]||'bg-[#0b0f22] text-white'}`} style={{textShadow:'none'}}>{i+1}</span>
        <Avatar src={r.photo}/>
        <span className="flex-1 min-w-0"><span className="race block truncate text-lg leading-tight">{r.name}{me&&<span className="sr-only"> (you)</span>}</span>
          {r.insta&&<small className={`block truncate ${me?'text-white':'text-slate-300'}`}>@{r.insta}</small>}</span>
        {r.insta&&<a href={'https://www.instagram.com/'+encodeURIComponent(r.insta)+'/'} target="_blank" rel="noopener noreferrer" aria-label={`Open ${r.name}'s Instagram`} className="relative shrink-0 w-9 h-9 rounded-full border-[3px] border-slate-950 bg-gradient-to-tr from-amber-500 via-pink-600 to-purple-600 flex items-center justify-center text-lg active:scale-90"><i className="fa-brands fa-instagram"></i></a>}
        <span className="shrink-0 min-w-[4.25rem] -skew-x-6 rounded-lg bg-[#0b0f22] px-2 py-1 text-right shadow-[inset_0_3px_6px_#000]">
          <b className="race block font-normal leading-tight tabular-nums text-amber-300">{mmss(r.best)}</b>
          <small className="block text-[11px] text-slate-300">{num(r.score)} pts</small></span>
      </li>;})}</ol>}
    {!error&&rows&&(shown<count||rows.length>=count)&&<Btn icon="fa-chevron-down" disabled={shown<count} onClick={()=>setCount(count+20)}>{shown<count?'Loading…':'Load more'}</Btn>}
    {at>=0&&<Profile data={rows[at]} rank={at+1} onClose={()=>setOpen(null)}/>}
  </Page>;
}

function Settings({profile,user,paints,onBack}){
  const [name,setName]=useState(profile.name),[note,setNote]=useState(null);
  useEffect(()=>setName(profile.name),[profile.name]);
  const run=(fn,done='')=>async()=>{setNote(null);try{await fn();if(done)setNote({text:done});}catch(e){setNote({text:WHY[e.code]||e.message,bad:true});throw e;}};
  const signIn=run(()=>{if(!ready)throw new Error('Add your Firebase keys to .env to sign in.');return loginGoogle();},'Signed in');
  const sound=on=>on!==profile.sound&&run(()=>saveProfile({sound:on}),on?'Sound on':'Sound off')().catch(()=>{});
  const music=on=>on!==profile.music&&run(()=>saveProfile({music:on}),on?'Music on':'Music off')().catch(()=>{});
  const voice=on=>on!==(profile.voice!==false)&&run(()=>saveProfile({voice:on}),on?'Talking voice on':'Talking voice off')().catch(()=>{});
  return <Page title="Settings" icon="fa-gear" onBack={onBack}>
    <div className="flex items-center gap-3 text-left"><Avatar src={profile.photo}/>
      <div className="min-w-0"><p className="race truncate text-2xl">{profile.name}</p>
        <p className="text-xs text-slate-300"><i className="fa-solid fa-coins text-amber-300 mr-1"></i>{num(profile.coins)} coins</p></div></div>
    <Panel title="Driver name" icon="fa-id-badge">
      <div className="flex gap-2"><input aria-label="Username" maxLength={16} value={name} onChange={e=>setName(e.target.value)} className={field}/>
        <Act onAct={run(()=>saveProfile({name}),'Name saved')}>Save</Act></div></Panel>
    <Insta profile={profile} run={run}/>
    <Panel title="Sound" icon={profile.sound?'fa-volume-high':'fa-volume-xmark'}>
      <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#0b0f22] p-1.5">
        {[[true,'On','bg-emerald-500 border-emerald-800'],[false,'Off','bg-rose-600 border-rose-900']].map(([on,label,tone])=>
          <button key={label} aria-pressed={profile.sound===on} onClick={()=>sound(on)} className={`race rounded-lg border-b-4 py-2 text-xl ${profile.sound===on?tone:'border-transparent text-slate-500'}`}>{label}</button>)}
      </div></Panel>
    <Panel title="Music" icon="fa-music">
      <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#0b0f22] p-1.5">
        {[[true,'On','bg-emerald-500 border-emerald-800'],[false,'Off','bg-rose-600 border-rose-900']].map(([on,label,tone])=>
          <button key={label} aria-label={'Music '+label} aria-pressed={profile.music===on} onClick={()=>music(on)} className={`race rounded-lg border-b-4 py-2 text-xl ${profile.music===on?tone:'border-transparent text-slate-500'}`}>{label}</button>)}
      </div></Panel>
    <Panel title="Talking voice" icon="fa-walkie-talkie">
      <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#0b0f22] p-1.5">
        {[[true,'On','bg-emerald-500 border-emerald-800'],[false,'Off','bg-rose-600 border-rose-900']].map(([on,label,tone])=>
          <button key={label} aria-label={'Talking voice '+label} aria-pressed={(profile.voice!==false)===on} onClick={()=>voice(on)} className={`race rounded-lg border-b-4 py-2 text-xl ${(profile.voice!==false)===on?tone:'border-transparent text-slate-500'}`}>{label}</button>)}
      </div></Panel>
    {(!ready||user?.isAnonymous)&&<Google onAct={signIn}/>}
    {ready&&user&&!user.isAnonymous&&<Btn icon="fa-right-from-bracket" tone="red" onClick={run(logout,'Logged out')}>Log out</Btn>}
    <Toast msg={note?.text} bad={note?.bad} onDone={()=>setNote(null)}/>
  </Page>;
}

// read once, when the game is opened
const invited=new URLSearchParams(location.search).has('ref');
// a friend's challenge link; kept here because the menu is rebuilt after each race
let incoming=new URLSearchParams(location.search).get('c');
const clearLink=()=>{incoming=null;history.replaceState(null,'',location.pathname+location.hash);};
function ChallengePrompt({duel,onAccept,onDecline}){
  return <div role="dialog" aria-modal="true" aria-labelledby="duel-title" className="fixed inset-0 z-50 flex items-center justify-center p-5 bg-black/85">
    <div className="pop w-full max-w-sm flex flex-col gap-3 rounded-2xl border-[3px] border-slate-950 bg-gradient-to-b from-[#343f72] to-[#1b2140] p-5 shadow-[0_7px_0_#070a16]">
      <i className="fa-solid fa-flag-checkered text-5xl text-amber-300"></i>
      <h2 id="duel-title" className="race text-3xl break-words">Do you accept {duel.name}’s challenge?</h2>
      <p className="font-bold">Survive longer than <span className="race text-2xl text-amber-300">{mmss(duel.target)}</span></p>
      <p className="text-sm text-slate-300">You get one race. Restarting or quitting counts as a loss.</p>
      <Btn icon="fa-play" tone="red" onClick={onAccept}>Accept</Btn>
      <button onClick={onDecline} className="py-2 text-sm text-slate-300">No thanks</button>
    </div>
  </div>;
}
// the big share button in the lobby
function Challenge({profile,user}){
  const [note,setNote]=useState(null),played=profile.best>0;
  const [open,setOpen]=useState(false),[friend,setFriend]=useState('');
  const copy=async()=>{try{await navigator.clipboard.writeText(user.uid);setNote({text:'Your ID is copied'});}catch{setNote({text:'Press and hold your ID to copy it',bad:true});}};
  const send=async()=>{
    try{await sendChallenge(friend.trim());setFriend('');setOpen(false);setNote({text:'Challenge sent'});}
    catch(e){setNote({text:e.message,bad:true});throw e;}
  };
  const show=()=>{
    if(!played)return setNote({text:'Play one race first, then challenge a friend.'});
    if(!ready||!user)return setNote({text:'Not connected yet. Try again in a moment.',bad:true});
    setNote(null);setOpen(true);
  };
  const share=async()=>{
    setNote(null);
    if(!played)return setNote({text:'Play one race first, then challenge a friend.'});
    if(!ready||!user)return setNote({text:'Not connected yet. Try again in a moment.',bad:true});
    const url=location.origin+location.pathname+'?c='+user.uid,text=`${profile.name} challenges you in CSBG : NO ESCAPE. Can you beat ${mmss(profile.best)}?`;
    try{
      if(navigator.share)await navigator.share({text,url});
      else{await navigator.clipboard.writeText(text+' '+url);setNote({text:'Challenge link copied'});}
    }catch(e){if(e.name!=='AbortError')setNote({text:'Copy this link: '+url,bad:true});}
  };
  return <>
    <button onClick={show} className="w-full flex items-center gap-3 rounded-2xl border-[3px] border-slate-950 bg-gradient-to-r from-fuchsia-600 to-indigo-600 px-4 py-3 text-left shadow-[0_6px_0_#070a16]">
      <i className="fa-solid fa-flag-checkered text-3xl text-amber-300"></i>
      <span className="flex-1 min-w-0"><span className="race block text-xl leading-tight">Challenge a friend</span>
        <span className="block text-xs font-bold">{played?`Can they beat your ${mmss(profile.best)}?`:'Race once to unlock challenges'}</span></span>
      <i className="fa-solid fa-paper-plane text-2xl"></i></button>
    {open&&<div role="dialog" aria-modal="true" aria-label="Challenge a friend" className="scroll fixed inset-0 z-40 flex overflow-y-auto p-5 bg-black/85">
      <div className="pop m-auto w-full max-w-sm flex flex-col gap-3 rounded-2xl border-[3px] border-slate-950 bg-gradient-to-b from-[#343f72] to-[#1b2140] p-5 shadow-[0_7px_0_#070a16]">
        <h2 className="race text-3xl">Challenge a friend</h2>
        <p className="text-sm font-bold text-slate-300">Your player ID</p>
        <div className="flex gap-2"><p className={field+' break-all text-xs'} style={{userSelect:'text',WebkitUserSelect:'text'}}>{user?.uid}</p>
          <button onClick={copy} aria-label="Copy your ID" className="rounded-xl border-[3px] border-slate-950 bg-amber-400 px-4 text-slate-950" style={{textShadow:'none'}}><i className="fa-solid fa-copy"></i></button></div>
        <p className="text-sm font-bold text-slate-300">Friend’s player ID</p>
        <div className="flex gap-2"><input aria-label="Friend’s player ID" value={friend} onChange={e=>setFriend(e.target.value)} placeholder="Paste ID here" autoComplete="off" className={field}/>
          <Act onAct={send}>Send</Act></div>
        <div className="grid grid-cols-2 gap-3 mt-2">
          <button onClick={share} className="race rounded-xl border-b-4 border-indigo-950 bg-gradient-to-r from-fuchsia-600 to-indigo-600 py-3 text-lg"><i className="fa-solid fa-share-nodes mr-2"></i>Share link</button>
          <button onClick={()=>setOpen(false)} className="race rounded-xl border-b-4 border-rose-950 bg-rose-600 py-3 text-lg"><i className="fa-solid fa-xmark mr-2"></i>Close</button>
        </div>
      </div>
    </div>}
    <Toast msg={note?.text} bad={note?.bad} onDone={()=>setNote(null)}/>
  </>;
}

// asked only when a player from a shared link still has the default name
function NamePrompt({onDone,onClose}){
  const [name,setName]=useState('');
  const value=name.trim(),valid=value&&value.toLowerCase()!=='driver';
  return <div role="dialog" aria-modal="true" aria-labelledby="ask-name" className="fixed inset-0 z-50 flex items-start justify-center p-5 pt-24 bg-black/80">
    <form onSubmit={e=>{e.preventDefault();if(valid)onDone(value);}} className="pop w-full max-w-sm flex flex-col gap-3 rounded-2xl bg-slate-900 border border-white/15 p-5">
      <label id="ask-name" htmlFor="player-name" className="race text-3xl">Enter your name</label>
      <input id="player-name" autoFocus maxLength={16} autoComplete="off" value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" className="rounded-lg bg-slate-950 px-3 py-3 text-center text-lg text-white"/>
      <Btn type="submit" icon="fa-play" tone="red" disabled={!valid} className={valid?'':'opacity-50'}>Start race</Btn>
      <button type="button" onClick={onClose} className="py-2 text-sm text-slate-300">Cancel</button>
    </form>
  </div>;
}

export default function Menu({screen,profile,user,error,paints,hud,fmt,onStart,onChallenge,onResume,onHome,drawCar,children}){
  const [page,setPage]=useState('home');
  const [story,setStory]=useState(false);
  useEffect(()=>setPage('home'),[screen]);
  const back=()=>setPage('home');
  const [asking,setAsking]=useState(false),[visit,setVisit]=useState(0);
  const play=()=>invited&&profile.name==='Driver'?setAsking(true):onStart();
  // start right away (sound needs the tap), and save in the background
  const startAs=name=>{setAsking(false);saveProfile({name}).catch(()=>{});accepted?onChallenge(accepted):onStart();};
  const [duel,setDuel]=useState(null),[accepted,setAccepted]=useState(null),[info,setInfo]=useState('');
  useEffect(()=>{
    if(screen!=='menu'||!incoming||!user)return;
    let live=true;
    readChallenge(incoming).then(d=>{if(!live)return;
      if(d?.target)return setDuel(d);
      clearLink();setInfo(!d?'This challenge link does not work.':d.own?'That is your own link. Send it to a friend.':`You already raced this challenge from ${d.name}.`);
    }).catch(()=>{if(live)setInfo('Could not load the challenge. Open the link again.');});
    return()=>{live=false;};
  },[screen,user?.uid]);
  useEffect(()=>{
    if(screen!=='menu'||!user)return;
    let live=true;
    const stop=watchInvites(from=>readChallenge(from).then(d=>{if(!live)return;
      if(d?.target)setDuel(now=>now||d);else clearInvite(from);
    }).catch(()=>{}));
    return()=>{live=false;stop();};
  },[screen,user?.uid]);
  const accept=()=>{clearInvite(duel.id);clearLink();setDuel(null);if(profile.name==='Driver'){setAccepted(duel);setAsking(true);}else onChallenge(duel);};
  const [warn,setWarn]=useState('');
  useEffect(()=>setWarn(error),[error]);
  return <div className={`scroll ${screen==='pause'?'':'menu-bg'} absolute inset-0 overflow-y-auto text-white text-center`} style={{background:screen==='pause'?'rgba(10,12,24,.85)':undefined}}>
    <div className={`min-h-full flex flex-col items-center gap-4 p-5 ${screen==='menu'&&page!=='home'?'justify-start':'justify-center'} ${screen==='menu'?'pb-32':''} ${screen==='menu'&&page==='home'?'!pt-3':''}`}>
      {screen==='menu'&&page==='home'&&<div className="w-full max-w-sm shrink-0 px-2 my-3 italic">
        <button aria-label="View your profile" onClick={()=>setPage('profile')} className="w-full grid grid-cols-3 divide-x-[3px] divide-slate-950 -skew-x-12 overflow-hidden rounded-2xl border-[3px] border-slate-950 bg-gradient-to-b from-[#343f72] to-[#1b2140] shadow-[0_6px_0_#070a16]">
          {[['fa-car-burst','Kills',num(profile.wrecks)],['fa-stopwatch','Total time',fmt(profile.totalTime??profile.best)],['fa-coins','Coins',num(profile.coins)]].map(([icon,label,value])=>
            <span key={label} className="min-w-0 px-1 py-4">
              <span className="block skew-x-12">
                <i className={`fa-solid ${icon} block mb-1 text-xl text-amber-300`}></i>
                <span className="race block truncate text-xl leading-tight tabular-nums">{value}</span></span></span>)}
        </button></div>}
      {screen==='menu'&&page==='home'&&<div className="w-full max-w-sm px-1"><Challenge profile={profile} user={user}/></div>}
      {story&&screen==='menu'&&<Story profile={profile} paints={paints} drawCar={drawCar} onFinish={()=>setStory(false)}/>}
      {screen==='menu'&&page==='home'&&<button onClick={()=>setStory(true)} className="toon toon-sm !fixed right-4 z-30 w-16 h-16 flex flex-col items-center justify-center bg-gradient-to-b from-fuchsia-600 to-indigo-600" style={{bottom:'calc(104px + env(safe-area-inset-bottom, 0px))'}}>
        <i className="fa-solid fa-film text-xl"></i><span className="text-[10px]">Story</span></button>}
      {screen==='menu'&&page==='ranks'?<Ranks key={visit} user={user} onBack={back}/>:screen==='menu'&&page==='profile'?<Profile data={{...profile,id:user?.uid}} onClose={back}/>:screen==='menu'&&page==='settings'?<Settings profile={profile} user={user} paints={paints} onBack={back}/>:
      <div className={`w-full max-w-sm flex flex-col items-center gap-3 ${screen==='menu'?'my-auto':''}`}>
        {screen!=='over'&&<h1 className={`race -rotate-3 ${screen==='pause'?'text-5xl':'text-4xl text-amber-300'}`} style={screen==='menu'?{WebkitTextStroke:'1.5px #0d1020',textShadow:'0 4px 0 #b91c1c,0 7px 0 #070a16'}:undefined}>{screen==='pause'?'Paused':'CSBG : NO ESCAPE'}</h1>}
        {screen==='menu'&&<Garage profile={profile} paints={paints} drawCar={drawCar}/>}
        {screen==='over'&&<><p className="race text-3xl text-amber-300">{hud.time>hud.prevBest?'New record!':'Busted!'}</p>{children}</>}
        {screen==='pause'?<><Btn icon="fa-play" tone="red" onClick={onResume}>Resume</Btn><Btn icon="fa-rotate-right" onClick={onStart}>Restart</Btn><Btn icon="fa-house" onClick={onHome}>Main menu</Btn></>:
          screen==='over'&&<Btn icon="fa-flag-checkered" tone="red" onClick={onStart}>Race again</Btn>}
        {screen==='over'&&<Btn icon="fa-house" onClick={onHome}>Main menu</Btn>}
      </div>}
      {screen==='menu'&&<Nav page={page} onGo={p=>{setPage(p);setVisit(v=>v+1);}} onPlay={play}/>}
      {duel&&screen==='menu'&&<ChallengePrompt duel={duel} onAccept={accept} onDecline={()=>{clearInvite(duel.id);clearLink();setDuel(null);}}/>}
      {asking&&<NamePrompt onDone={startAs} onClose={()=>{setAsking(false);setAccepted(null);}}/>}
      <Toast msg={info} onDone={()=>setInfo('')}/>
      <Toast msg={warn} bad onDone={()=>setWarn('')}/>
    </div>
  </div>;
}