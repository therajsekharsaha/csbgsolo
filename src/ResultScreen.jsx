// front view of the car, coloured with the selected paint
function FrontCar({col:[dark,light]}){
  const lamp=<><path d="M62 92L112 104L106 116L70 110Z" fill="#12081f"/><path d="M68 97L106 107L102 111L74 106Z" fill="#e9f6ff" style={{filter:'drop-shadow(0 0 6px #7cc4ff)'}}/></>;
  return <svg viewBox="0 0 360 200" className="w-full" aria-hidden="true">
    <defs>
      <linearGradient id="paint" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={light}/><stop offset="1" stopColor={dark}/></linearGradient>
      <radialGradient id="smoke"><stop offset="0" stopColor="#e9a8ff" stopOpacity=".65"/><stop offset="1" stopColor="#a020f0" stopOpacity="0"/></radialGradient>
    </defs>
    {[[45,145,75,45],[315,145,75,45],[95,120,70,40],[265,120,70,40]].map(([x,y,rx,ry])=><ellipse key={x} cx={x} cy={y} rx={rx} ry={ry} fill="url(#smoke)"/>)}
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
    {lamp}<g transform="matrix(-1 0 0 1 360 0)">{lamp}</g>
    <path d="M70 165H290" stroke="#000" strokeWidth="6" strokeLinecap="round"/>
  </svg>;
}

function Result({game,best,error,onAgain,onHome}){
  const record=game.time>game.prevBest,time=fmt(game.time);
  best=Math.max(best||0,game.time);
  const url=useRef(''),[note,setNote]=useState(''),blob=useRef(null);
  useEffect(()=>{const cv=makeCard(game,best);url.current=cv.toDataURL('image/png');cv.toBlob(b=>blob.current=b);},[best]);
  const text=`I survived ${time} in Car Survival Battleground. Can you beat me?`;
  const share=async()=>{
    try{const file=new File([blob.current],'my-escape.png',{type:'image/png'});await navigator.share({files:[file],text});}
    catch(e){if(e.name!=='AbortError')setNote('Sharing is blocked here. Save the image and post it.');}
  };
  const saveImg=async()=>{
    try{
      const d=window.claude&&window.claude.use?await window.claude.use('downloads'):null;
      if(d)await d.save({filename:'my-escape.png',data:blob.current});
      else{const a=document.createElement('a');a.href=url.current;a.download='my-escape.png';a.click();setNote('If nothing saved, take a screenshot.');}
    }catch{setNote('Not saved. Take a screenshot instead.');}
  };
  const streaks='repeating-conic-gradient(from 3deg at 50% 50%,transparent 0 9deg,#ff1f7a99 9.5deg,transparent 10.5deg 19deg,#8b2cff99 20deg,transparent 21.5deg 30deg)';
  const fade='radial-gradient(closest-side,transparent 30%,#000 55%,transparent)';
  return <div className="scroll absolute inset-0 z-20 overflow-y-auto overflow-x-hidden text-white text-center" style={{background:'radial-gradient(ellipse at 50% 52%,#3a0d5c,#0b0414 55%,#05020a)'}}>
    <div className="min-h-full w-full max-w-md mx-auto flex flex-col items-center justify-evenly gap-2 px-6 py-4 italic font-extrabold" style={{paddingBottom:'calc(16px + env(safe-area-inset-bottom, 0px))'}}>
      <div>
        <span key={String(record)}><i className={`fa-solid ${record?'fa-trophy text-amber-300':'fa-handcuffs'} text-5xl`}></i></span>
        <h2 className="text-5xl mt-2 -rotate-3">{record?'New record!':'Busted!'}</h2>
        <div className="h-1.5 w-44 mx-auto -rotate-3 rounded-full bg-gradient-to-r from-purple-500 to-transparent"></div>
      </div>
      <div className="w-full -skew-x-6 rounded-3xl border-2 border-purple-400/25 bg-white/5 py-3">
        <div className="skew-x-6"><p className="text-lg text-purple-300">Survived for</p>
          <p className="text-7xl tabular-nums leading-none">{time.slice(0,-1)}<span className="text-purple-500">{time.slice(-1)}</span></p></div>
      </div>
      <div className="relative w-full">
        <div className="absolute -inset-x-16 -inset-y-12 pointer-events-none" style={{background:streaks,WebkitMaskImage:fade,maskImage:fade}}></div>
        <div className="relative mx-auto" style={{maxWidth:'min(100%,44vh)'}}><FrontCar col={PAINTS[game.paint].col}/></div>
      </div>
      <div>
        <i className="fa-solid fa-crown text-2xl text-purple-500"></i>
        <p className="text-3xl">Can you beat me?</p>
        <p className="inline-block mt-2 rounded-full border-2 border-purple-500/60 px-8 py-1 text-2xl text-purple-400 tabular-nums"><i className="fa-solid fa-stopwatch text-white mr-3"></i>{time}</p>
      </div>
      <div className="w-full flex flex-col gap-3 text-xl">
        {(note||error)&&<p role="status" className="text-sm text-amber-300">{note||error}</p>}
        <button onClick={share} className="w-full rounded-full border-2 border-fuchsia-400/70 bg-gradient-to-r from-fuchsia-600 to-indigo-600 py-4 italic font-extrabold shadow-lg shadow-purple-600/50"><i className="fa-solid fa-share-nodes mr-3"></i>Share result</button>
        <button onClick={onAgain} className="w-full rounded-full border-2 border-white/20 bg-white/5 py-3 italic font-extrabold"><i className="fa-solid fa-rotate-left mr-3"></i>Play again</button>
        <div className="flex justify-center gap-8 text-sm text-purple-300">
          <button onClick={onHome} className="py-2"><i className="fa-solid fa-house mr-2"></i>Main menu</button>
          <button onClick={saveImg} className="py-2"><i className="fa-solid fa-download mr-2"></i>Save image</button>
        </div>
      </div>
    </div>
  </div>;
}
