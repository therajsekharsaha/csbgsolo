import './fa-config.js';
import '@fortawesome/fontawesome-free/js/all.js';
import React from 'react';
import {createRoot} from 'react-dom/client';
import Game from './Game.jsx';
import './index.css';
createRoot(document.getElementById('root')).render(<Game/>);

// Browsers only allow fullscreen after a tap, so enter it on the first one (and again if the player left it).
// Links and the Google button are skipped so their new tab or popup is not blocked.
addEventListener('click',e=>{
  if(e.target.closest('a,[data-nofs]')||document.fullscreenElement||document.webkitFullscreenElement)return;
  const el=document.documentElement,go=el.requestFullscreen||el.webkitRequestFullscreen;
  // then hold the screen in portrait (Android supports this; iPhone ignores it)
  if(go)Promise.resolve(go.call(el,{navigationUI:'hide'})).then(()=>screen.orientation?.lock?.('portrait')).catch(()=>{});
});