/* MATCHINTEL P32F.8 — INSTALLED PWA UPDATE PROPAGATION
 * Client-only release handshake.
 * - reuses /sw.js
 * - no provider calls
 * - no MatchIntel POSTs
 * - reloads at most once when a new Service Worker takes control
 */
(()=>{'use strict';
if(window.__MATCHINTEL_P32F8_PWA_UPDATE__)return;
window.__MATCHINTEL_P32F8_PWA_UPDATE__=true;

const RELEASE='P32F.8';
const SW_URL='/sw.js';
const RELEASE_KEY='matchintel-pwa-release';
const RELOAD_KEY='matchintel-p32f8-controller-reload';
const CHECK_MS=30*60*1000;
let busy=false;

const standalone=()=>(
  window.matchMedia?.('(display-mode: standalone)')?.matches ||
  window.matchMedia?.('(display-mode: fullscreen)')?.matches ||
  navigator.standalone===true
);

function publish(state,extra={}){
  const detail={
    release:RELEASE,
    state,
    installed:standalone(),
    controller:!!navigator.serviceWorker?.controller,
    at:new Date().toISOString(),
    ...extra
  };
  window.MATCHINTEL_PWA_RELEASE=detail;
  try{window.dispatchEvent(new CustomEvent('matchintel:pwa-release',{detail}))}catch{}
}

function installControllerHandshake(){
  if(!('serviceWorker' in navigator))return;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    publish('controller-changed');
    try{
      if(sessionStorage.getItem(RELOAD_KEY)===RELEASE)return;
      sessionStorage.setItem(RELOAD_KEY,RELEASE);
    }catch{}
    setTimeout(()=>location.reload(),180);
  });
}

async function checkUpdate(reason='boot'){
  if(busy||!('serviceWorker' in navigator))return;
  busy=true;
  try{
    let reg=await navigator.serviceWorker.getRegistration('/');
    if(!reg){
      reg=await navigator.serviceWorker.register(SW_URL,{updateViaCache:'none'});
    }
    await reg.update();
    try{localStorage.setItem(RELEASE_KEY,RELEASE)}catch{}
    publish('checked',{
      reason,
      installing:!!reg.installing,
      waiting:!!reg.waiting,
      active:!!reg.active
    });
  }catch(e){
    publish('check-error',{reason,error:String(e?.message||e)});
  }finally{busy=false}
}

function boot(){
  publish('boot');
  installControllerHandshake();
  setTimeout(()=>checkUpdate('boot'),350);
  window.addEventListener('online',()=>setTimeout(()=>checkUpdate('online'),250));
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden)setTimeout(()=>checkUpdate('visible'),300);
  });
  setInterval(()=>{if(!document.hidden)checkUpdate('periodic')},CHECK_MS);
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});
else boot();
})();
