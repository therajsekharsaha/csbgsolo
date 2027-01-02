import {initializeApp} from 'firebase/app';
import {getAuth,GoogleAuthProvider,signInAnonymously,linkWithPopup,signInWithCredential,signOut,onAuthStateChanged} from 'firebase/auth';
import {getDatabase,ref,onValue,update,set,runTransaction,get,query,orderByChild,limitToLast,serverTimestamp} from 'firebase/database';

// Fill these from .env, or paste your values from Firebase console > Project settings in place of each env.* entry.
const env=import.meta.env;
const config={
  apiKey:env.VITE_FIREBASE_API_KEY,
  authDomain:env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId:env.VITE_FIREBASE_PROJECT_ID,
  appId:env.VITE_FIREBASE_APP_ID,
  databaseURL:env.VITE_FIREBASE_DATABASE_URL, // Realtime Database page, e.g. https://xxxx-default-rtdb.firebaseio.com
};
const missing=Object.keys(config).filter(k=>!config[k]);
export const ready=!missing.length;
const app=ready?initializeApp(config):null;
const auth=app&&getAuth(app), db=app&&getDatabase(app);

export const DEFAULTS={name:'Driver',best:0,score:0,coins:0,paint:0,sound:true,music:true,voice:true,insta:'',photo:'',runs:0,wrecks:0,wins:0,losses:0,streak:0,bestKills:0,bestCoins:0};
const clean=n=>(n||'').trim().slice(0,16)||'Driver';
let profile={...DEFAULTS},user=null,stop=null,stopDuels=null,error='';
const listeners=new Set();
const emit=()=>listeners.forEach(cb=>cb({profile,user,error}));
const fail=(what,e)=>{error=what+': '+(e?.code||e?.message||e);console.error('[firebase]',what,e);emit();};

let signedIn;
const whenSignedIn=new Promise(res=>{signedIn=res;});

// extra numbers shown on a driver's public profile
const STATS=['joined','runs','wins','losses','streak'];
// written apart from the score, so a rules problem here never stops a score from being saved
async function publishStats(uid,p){
  const stats=Object.fromEntries(STATS.filter(k=>p?.[k]!=null).map(k=>[k,p[k]]));
  try{await update(ref(db,'leaderboard/'+uid),stats);}catch(e){console.warn('[firebase] profile stats not published',e);}
}

// most kills and most coins in a single match. Written apart, so old database rules cannot break the other stats
async function publishRecords(uid,p){
  try{await update(ref(db,'leaderboard/'+uid),{bestKills:p?.bestKills||0,bestCoins:p?.bestCoins||0});}
  catch(e){console.warn('[firebase] match records not published, check the database rules',e);}
}

// copy the Google account photo, joining date and stats to the profile and the ranks entry
async function syncPublic(u){
  const photo=u?.providerData.find(p=>p.providerId==='google.com')?.photoURL;
  const joined=Date.parse(u?.metadata?.creationTime)||0;
  if(joined)await update(ref(db,'users/'+u.uid),{joined}).catch(e=>console.warn('[firebase] joining date not saved',e));
  try{
    if(photo)await update(ref(db,'users/'+u.uid),{photo});
    const s=await get(ref(db,'leaderboard/'+u.uid));
    if(!s.exists())return;
    if(photo)await update(ref(db,'leaderboard/'+u.uid),{photo});
    const mine=(await get(ref(db,'users/'+u.uid))).val();
    await publishStats(u.uid,mine);
    await publishRecords(u.uid,mine);
  }catch(e){fail('Photo not saved',e);}
}

if(!ready){error='Not saving. Missing Firebase config: '+missing.join(', ');console.error('[firebase]',error);}
else{
  let connected=false;
  onValue(ref(db,'.info/connected'),s=>{connected=s.val()===true;if(connected&&error.startsWith('No database')){error='';emit();}});
  setTimeout(()=>{if(!connected)fail('No database connection, check databaseURL',config.databaseURL);},10000);

  onAuthStateChanged(auth,u=>{
    user=u;if(stop)stop();stop=null;if(stopDuels)stopDuels();stopDuels=null;profile={...DEFAULTS};emit();
    if(!u){signInAnonymously(auth).catch(e=>fail('Sign-in failed, enable Anonymous in Authentication',e));return;}
    const me=ref(db,'users/'+u.uid);
    update(me,{lastLogin:serverTimestamp()}).then(()=>{error='';emit();}).catch(e=>fail('Cannot write, publish the database rules',e));
    stop=onValue(me,s=>{profile={...DEFAULTS,...s.val()};emit();},e=>fail('Cannot read, publish the database rules',e));
    signedIn(u);syncPublic(u);
    stopDuels=onValue(ref(db,'duelResults/'+u.uid),s=>claimDefences(u.uid,s.val()),e=>console.warn('[firebase] challenge results not read, check the database rules',e));
  });
}

export function watchProfile(cb){listeners.add(cb);cb({profile,user,error});return()=>listeners.delete(cb);}

export async function saveProfile(changes){
  if(changes.name!==undefined)changes={...changes,name:clean(changes.name)};
  if(!ready){profile={...profile,...changes};emit();return;}
  const u=user||await whenSignedIn;
  try{
    await update(ref(db,'users/'+u.uid),changes);
    const pub=Object.fromEntries(['name','insta'].filter(k=>k in changes).map(k=>[k,changes[k]]));
    if(Object.keys(pub).length&&profile.best>0)await update(ref(db,'leaderboard/'+u.uid),pub);
  }catch(e){fail('Save failed',e);throw e;}
}

export async function submitRun(time,score,coins=0,wrecks=0){
  const add=old=>({...DEFAULTS,...old,
    best:Math.max(time||0,old?.best||0),
    score:Math.max(score||0,old?.score||0),
    coins:(old?.coins||0)+(coins||0),
    runs:(old?.runs||0)+1,
    totalTime:(old?.totalTime??old?.best??0)+(time||0), // older players start from their best run
    wrecks:(old?.wrecks||0)+(wrecks||0),
    bestKills:Math.max(wrecks||0,old?.bestKills||0),
    bestCoins:Math.max(coins||0,old?.bestCoins||0)});
  if(!ready){profile=add(profile);emit();return;}
  const u=user||await whenSignedIn; // a run finished before sign-in is saved once sign-in completes
  try{
    const res=await runTransaction(ref(db,'users/'+u.uid),add);
    const p=res.snapshot.val();
    await set(ref(db,'leaderboard/'+u.uid),{name:clean(p.name),best:p.best,score:p.score,insta:p.insta||'',photo:p.photo||''});
    await publishStats(u.uid,p);
    await publishRecords(u.uid,p);
  }catch(e){fail('Score not saved',e);}
}

// ---- friend challenges: one run to beat the friend's best time ----
// reads the friend's time from the ranks, so it cannot be edited in the link
export async function readChallenge(id){
  if(!ready||!/^[\w-]{1,128}$/.test(id))return null;
  const u=user||await whenSignedIn;
  if(id===u.uid)return{own:true};
  const friend=(await get(ref(db,'leaderboard/'+id))).val();
  if(!friend?.best)return null;
  const tried=(await get(ref(db,'users/'+u.uid+'/duels/'+id))).val();
  if(tried>=friend.best)return{played:true,name:clean(friend.name)}; // a new try needs a better time from the friend
  return{id,name:clean(friend.name),target:friend.best};
}

async function changeRecord(change){
  const u=user||await whenSignedIn;
  const res=await runTransaction(ref(db,'users/'+u.uid),old=>{const p={...DEFAULTS,...old};return{...p,...change(p)};});
  // a new player has no ranks entry yet; the stats go up with the first saved score
  if((await get(ref(db,'leaderboard/'+u.uid))).exists())await publishStats(u.uid,res.snapshot.val());
}

// ---- the challenger's side: a friend who fails to beat your time gives you a challenge point ----
// a run that never reported back (game closed) counts as failed after the target time plus 30 minutes
let clockOffset=0;
if(db)onValue(ref(db,'.info/serverTimeOffset'),s=>{clockOffset=s.val()||0;});
async function claimDefences(uid,results){
  const lost=Object.entries(results||{}).filter(([,r])=>!r.beaten&&(r.done||Date.now()+clockOffset-r.at>(r.target+1800)*1000));
  if(!lost.length)return;
  try{
    const res=await runTransaction(ref(db,'users/'+uid),old=>{
      const p={...DEFAULTS,...old},claimed={...p.claimed};let wins=p.wins;
      for(const [rival,r] of lost)if(claimed[rival]!==r.target){claimed[rival]=r.target;wins++;} // each attempt counts once
      return{...p,wins,claimed};
    });
    if((await get(ref(db,'leaderboard/'+uid))).exists())await publishStats(uid,res.snapshot.val());
  }catch(e){console.warn('[firebase] challenge point not added',e);}
}

// tells the challenger how the attempt went; kept in order so a late first write cannot undo the result
function report(duel,change){
  duel.sent=(duel.sent||Promise.resolve()).then(async()=>{
    const u=user||await whenSignedIn,at=ref(db,'duelResults/'+duel.id+'/'+u.uid);
    await(change.target?set(at,change):update(at,change));
  }).catch(e=>console.warn('[firebase] challenge result not sent, check the database rules',e));
}
export const loseDuel=duel=>report(duel,{done:true});

// counted as lost as soon as the race starts, so quitting or closing the game cannot dodge it
export function startDuel(duel){
  report(duel,{target:duel.target,at:serverTimestamp(),done:false,beaten:false});
  duel.saved=changeRecord(p=>{duel.before=p.streak;return{losses:p.losses+1,streak:0,duels:{...p.duels,[duel.id]:duel.target}};})
    .then(()=>true).catch(e=>{fail('Challenge not saved',e);return false;});
}

// turns that loss into a win
export async function winDuel(duel){
  report(duel,{done:true,beaten:true});
  if(!await duel.saved)return;
  await changeRecord(p=>({losses:Math.max(0,p.losses-1),wins:p.wins+1,streak:duel.before+1})).catch(e=>fail('Challenge win not saved',e));
}

// ---- direct challenges: send one to a friend's player ID, no link needed ----
export async function sendChallenge(id){
  if(!ready)throw new Error('Not connected to the database.');
  const u=user||await whenSignedIn;
  if(id===u.uid)throw new Error('That is your own ID.');
  if(!/^[\w-]{1,128}$/.test(id)||!(await get(ref(db,'leaderboard/'+id))).exists())throw new Error('No player found with this ID.');
  await set(ref(db,'invites/'+id+'/'+u.uid),{at:serverTimestamp()});
}
// calls cb with the ID of a player who has challenged you
export function watchInvites(cb){
  if(!ready||!user)return()=>{};
  return onValue(ref(db,'invites/'+user.uid),s=>{const id=Object.keys(s.val()||{})[0];if(id)cb(id);},e=>console.warn('[firebase] challenges not read, check the database rules',e));
}
export function clearInvite(id){
  if(ready&&user)set(ref(db,'invites/'+user.uid+'/'+id),null).catch(e=>console.warn('[firebase] challenge not cleared',e));
}

export function watchRanks(cb,onError,count=20){
  return onValue(query(ref(db,'leaderboard'),orderByChild('best'),limitToLast(count)),snap=>{
    const rows=[];snap.forEach(c=>{rows.push({id:c.key,...c.val()});});cb(rows.reverse());
  },e=>onError(e.message));
}

// the player holding each record; cb gets {best,bestKills,bestCoins}, updated live
export function watchTops(cb){
  if(!ready)return()=>{};
  const tops={};
  const stops=['best','bestKills','bestCoins'].map(key=>onValue(query(ref(db,'leaderboard'),orderByChild(key),limitToLast(1)),snap=>{
    let top=null;snap.forEach(c=>{const v=c.val();if(v[key]>0)top={id:c.key,name:clean(v.name),photo:v.photo||'',value:v[key]};});
    tops[key]=top;cb({...tops});
  },e=>console.warn('[firebase] record not read',e)));
  return()=>stops.forEach(s=>s());
}

export async function loginGoogle(){
  try{await linkWithPopup(auth.currentUser,new GoogleAuthProvider());await syncPublic(auth.currentUser);emit();}
  catch(e){
    if(e.code!=='auth/credential-already-in-use')throw e;
    await signInWithCredential(auth,GoogleAuthProvider.credentialFromError(e));
  }
}
export const logout=()=>signOut(auth);