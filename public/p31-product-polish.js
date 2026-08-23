/* MATCHINTEL P31D — semantic UI + defensive DOM dedupe */
(()=>{
'use strict';
if(window.__MATCHINTEL_P31D_POLISH__)return;
window.__MATCHINTEL_P31D_POLISH__=true;

const q=(s,r=document)=>r.querySelector(s);
const qa=(s,r=document)=>[...r.querySelectorAll(s)];
const clean=s=>String(s||'').replace(/\s+/g,' ').trim();

function classifyStatus(){
  for(const pill of qa('#statusPills .pill')){
    const s=clean(pill.textContent);
    let tone='operation';
    if(/Telegram/i.test(s))tone='data';
    else if(/SHADOW/i.test(s))tone='intel';
    else if(/Provider/i.test(s)&&/(CR[IÍ]TICA|quota|restante|\b(?:[0-9]|1[0-9]|20)\b)/i.test(s))tone='warning';
    else if(/OFF|falha|indispon/i.test(s))tone='bad';
    else if(/Gateway/i.test(s))tone='operation';
    pill.dataset.miTone=tone;
  }
}
function activeScreen(){
  const id=q('.screen.active')?.id||'home';
  document.body.dataset.miScreen=id;
  const home=q('#p31-executive-home');
  if(home)home.hidden=id!=='home';
  const live=q('#p31c-live-brief');
  if(live)live.hidden=id!=='live';
  // Old synthetic P31C must never reappear.
  const old=q('#p31c-live-command');
  if(old)old.style.setProperty('display','none','important');
}
function dedupeAuthoritativeCards(){
  const seen=new Set();
  for(const card of qa('#liveOperationsCenter .lo-match')){
    const key=clean(card.dataset.match||'');
    if(!key)continue;
    if(seen.has(key)){
      card.hidden=true;
      card.dataset.miDuplicate='1';
    }else{
      seen.add(key);
      card.hidden=false;
      delete card.dataset.miDuplicate;
    }
  }
}
function dedupeRadarStableIds(){
  const root=q('#liveList');if(!root)return;
  const seen=new Set();
  for(const row of qa('[data-match-key],[data-match-id],[data-match]',root)){
    const key=row.dataset.matchKey||row.dataset.matchId||row.dataset.match||'';
    if(!key)continue;
    if(seen.has(key)){row.hidden=true;row.dataset.miDuplicate='1'}
    else{seen.add(key);row.hidden=false;delete row.dataset.miDuplicate}
  }
}
function stamp(){
  document.documentElement.dataset.matchintelUi='P31D';
}
function sync(){
  classifyStatus();activeScreen();dedupeAuthoritativeCards();dedupeRadarStableIds();stamp();
}
function boot(){
  sync();
  let busy=false;
  const schedule=()=>{if(busy)return;busy=true;setTimeout(()=>{busy=false;sync()},160)};
  new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class']});
  setInterval(sync,4000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,350),{once:true});
else setTimeout(boot,350);
})();