/* MATCHINTEL P31I — APP SCREEN ARCHITECTURE LOCK / PRESENTATION ONLY */
(()=>{'use strict';
if(window.__MATCHINTEL_P31I__)return;
window.__MATCHINTEL_P31I__=true;

const q=(s,r=document)=>r.querySelector(s);
const qa=(s,r=document)=>[...r.querySelectorAll(s)];
const clean=s=>String(s||'').replace(/\s+/g,' ').trim();

function forceUtilities(){
  const top=q('.topbar'),box=q('#p31gUtilities');
  if(top&&box&&box.parentElement!==top)top.appendChild(box);
  const status=q('#alertsStatus');
  const alerts=q('#alertsBtn');
  if(alerts&&status)alerts.title=clean(status.textContent)||'Status das notificações';
}

function setTab(group,value){
  document.documentElement.dataset[group]=value;
  qa(`[data-p31i-group="${group}"]`).forEach(btn=>{
    const on=btn.dataset.p31iTab===value;
    btn.classList.toggle('active',on);
    btn.setAttribute('aria-selected',on?'true':'false');
  });
  qa(`[data-p31i-panel-group="${group}"]`).forEach(panel=>{
    const on=panel.dataset.p31iPanel===value;
    panel.hidden=!on;
    panel.classList.toggle('active',on);
  });
  requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
}

function bindTabs(){
  qa('[data-p31i-group]').forEach(btn=>{
    if(btn.dataset.p31iBound)return;
    btn.dataset.p31iBound='1';
    btn.addEventListener('click',()=>{
      setTab(btn.dataset.p31iGroup,btn.dataset.p31iTab);
      const screen=btn.closest('.screen');
      if(screen){
        const head=q(':scope>.p31h-screen-head',screen);
        const nav=q(':scope>.p31i-subnav',screen);
        const y=(head?.offsetTop||screen.offsetTop)+(nav?.offsetHeight||0)-12;
        window.scrollTo({top:Math.max(0,y),behavior:'smooth'});
      }
    });
  });
}

function hardTop(){
  window.scrollTo({top:0,left:0,behavior:'instant'});
  document.documentElement.scrollTop=0;
  document.body.scrollTop=0;
  const main=q('main'); if(main)main.scrollTop=0;
}
function bindPrimaryNav(){
  qa('.navbtn[data-screen]').forEach(btn=>{
    if(btn.dataset.p31iBound)return;
    btn.dataset.p31iBound='1';
    btn.addEventListener('click',()=>{
      hardTop();
      requestAnimationFrame(hardTop);
      setTimeout(hardTop,70);
      setTimeout(hardTop,180);
    },true);
  });
}

function dedupeOperations(){
  const seen=new Set();
  qa('#liveOperationsCenter .lo-match').forEach(card=>{
    const key=clean(
      card.dataset.matchKey||
      card.dataset.match||
      q('.lo-head strong',card)?.textContent
    ).toLowerCase();
    if(!key)return;
    const duplicate=seen.has(key);
    card.hidden=duplicate;
    card.dataset.p31iDuplicate=duplicate?'1':'0';
    if(!duplicate)seen.add(key);
  });
}

function tidySignals(){
  const list=q('#signalList');
  if(!list)return;
  const rows=qa('.signal,.signal-card,article',list);
  const seen=new Set();
  rows.forEach(row=>{
    const provider=clean(q('strong',row)?.textContent||'');
    const summary=clean(q('p',row)?.textContent||row.textContent);
    const key=`${provider}|${summary}`.toLowerCase();
    if(!summary||seen.has(key)){
      if(seen.has(key))row.hidden=true;
      return;
    }
    seen.add(key);
  });
}

function historyPolish(){
  const tabs=q('#historyLedgerTabs');
  if(tabs){
    tabs.classList.add('p31i-ledger-tabs');
    tabs.setAttribute('role','tablist');
    qa('button',tabs).forEach(b=>b.setAttribute('role','tab'));
  }
  q('#historyList')?.classList.add('p31i-history-list');
  q('#signalHistoryPanel')?.classList.add('p31i-signal-ledger');
}

function liveHealth(){
  const badge=clean(q('#liveOperationsBadge')?.textContent);
  const mode=q('#p31iLiveHealth');
  if(!mode)return;
  let live='0',fresh='0',risk='0';
  const m=badge.match(/(\d+)\s*LIVE.*?(\d+)\s*fresh.*?(\d+)\s*degrad.*?(\d+)\s*stale/i);
  if(m){live=m[1];fresh=m[2];risk=String(Number(m[3])+Number(m[4]));}
  else{
    const x=badge.match(/(\d+)\s*LIVE/i); if(x)live=x[1];
  }
  mode.innerHTML=`<span><b>${live}</b><small>LIVE</small></span><span><b>${fresh}</b><small>FRESH</small></span><span><b>${risk}</b><small>RISCO</small></span>`;
}

function homeDensity(){
  const root=q('#p27CommandCenter');
  if(!root)return;
  root.classList.add('p31i-home');
  q('#p27TicketPane')?.classList.add('p31i-ticket-pane');
  q('#ticketExecutionCenter')?.classList.add('p31i-ticket-desk');
}

function intelligencePolish(){
  const hub=q('#intelligence');
  if(!hub)return;
  hub.classList.add('p31i-intelligence');
  const top=q('.hub-top',hub);
  if(top&&!q('.p31i-hub-kicker',top)){
    const kicker=document.createElement('span');
    kicker.className='p31i-hub-kicker';
    kicker.textContent='ANALYTICS WORKSPACE';
    top.prepend(kicker);
  }
}

function stamp(){
  document.body.dataset.p31iScreen=q('.screen.active')?.id||'home';
}

function sync(){
  forceUtilities();
  bindTabs();
  bindPrimaryNav();
  dedupeOperations();
  tidySignals();
  historyPolish();
  liveHealth();
  homeDensity();
  intelligencePolish();
  stamp();
}

function boot(){
  setTab('live','operations');
  setTab('signals','feed');
  sync();

  let busy=false;
  const schedule=()=>{
    if(busy)return;
    busy=true;
    setTimeout(()=>{busy=false;sync()},160);
  };
  new MutationObserver(schedule).observe(document.body,{
    subtree:true,childList:true,characterData:true,
    attributes:true,attributeFilter:['class','hidden']
  });
  window.addEventListener('matchintel:contingency',schedule);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule()});
  setInterval(sync,4000);
}

if(document.readyState==='loading'){
  document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,1150),{once:true});
}else setTimeout(boot,1150);
})();