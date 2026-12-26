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

export const DEFAULTS={name:'Driver',best:0,score:0,coins:0,paint:0,sound:true,insta:'',photo:''};
const clean=n=>(n||'').trim().slice(0,16)||'Driver';
let profile={...DEFAULTS},user=null,stop=null,error='';
const listeners=new Set();
const emit=()=>listeners.forEach(cb=>cb({profile,user,error}));
const fail=(what,e)=>{error=what+': '+(e?.code||e?.message||e);console.error('[firebase]',what,e);emit();};

let signedIn;
const whenSignedIn=new Promise(res=>{signedIn=res;});

// copy the Google account photo to the profile and the ranks entry
async function syncPhoto(u){
  const photo=u?.providerData.find(p=>p.providerId==='google.com')?.photoURL;
  if(!photo)return;
  try{
    await update(ref(db,'users/'+u.uid),{photo});
    const s=await get(ref(db,'leaderboard/'+u.uid));
    if(s.exists())await update(ref(db,'leaderboard/'+u.uid),{photo});
  }catch(e){fail('Photo not saved',e);}
}

if(!ready){error='Not saving. Missing Firebase config: '+missing.join(', ');console.error('[firebase]',error);}
else{
  let connected=false;
  onValue(ref(db,'.info/connected'),s=>{connected=s.val()===true;if(connected&&error.startsWith('No database')){error='';emit();}});
  setTimeout(()=>{if(!connected)fail('No database connection, check databaseURL',config.databaseURL);},10000);

  onAuthStateChanged(auth,u=>{
    user=u;if(stop)stop();stop=null;profile={...DEFAULTS};emit();
    if(!u){signInAnonymously(auth).catch(e=>fail('Sign-in failed, enable Anonymous in Authentication',e));return;}
    const me=ref(db,'users/'+u.uid);
    update(me,{lastLogin:serverTimestamp()}).then(()=>{error='';emit();}).catch(e=>fail('Cannot write, publish the database rules',e));
    stop=onValue(me,s=>{profile={...DEFAULTS,...s.val()};emit();},e=>fail('Cannot read, publish the database rules',e));
    signedIn(u);syncPhoto(u);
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

export async function submitRun(time,score,coins=0){
  const add=old=>({...DEFAULTS,...old,
    best:Math.max(time||0,old?.best||0),
    score:Math.max(score||0,old?.score||0),
    coins:(old?.coins||0)+(coins||0)});
  if(!ready){profile=add(profile);emit();return;}
  const u=user||await whenSignedIn; // a run finished before sign-in is saved once sign-in completes
  try{
    const res=await runTransaction(ref(db,'users/'+u.uid),add);
    const p=res.snapshot.val();
    await set(ref(db,'leaderboard/'+u.uid),{name:clean(p.name),best:p.best,score:p.score,insta:p.insta||'',photo:p.photo||''});
  }catch(e){fail('Score not saved',e);}
}

export function watchRanks(cb,onError){
  return onValue(query(ref(db,'leaderboard'),orderByChild('best'),limitToLast(20)),snap=>{
    const rows=[];snap.forEach(c=>{rows.push({id:c.key,...c.val()});});cb(rows.reverse());
  },e=>onError(e.message));
}

export async function loginGoogle(){
  try{await linkWithPopup(auth.currentUser,new GoogleAuthProvider());await syncPhoto(auth.currentUser);emit();}
  catch(e){
    if(e.code!=='auth/credential-already-in-use')throw e;
    await signInWithCredential(auth,GoogleAuthProvider.credentialFromError(e));
  }
}
export const logout=()=>signOut(auth);