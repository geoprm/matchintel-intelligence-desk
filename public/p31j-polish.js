/* MATCHINTEL P31J — NAVIGATION + PRODUCT POLISH / PRESENTATION ONLY */
(()=>{'use strict';
if(window.__MATCHINTEL_P31J__)return;
window.__MATCHINTEL_P31J__=true;

const q=(s,r=document)=>r.querySelector(s);
const qa=(s,r=document)=>[...r.querySelectorAll(s)];
const clean=s=>String(s||'').replace(/\s+/g,' ').trim();

function goHome(){
  const homeBtn=q('.navbtn[data-screen="home"]');
  if(homeBtn){
    homeBtn.click();
    requestAnimationFrame(()=>window.scrollTo({top:0,left:0,behavior:'instant'}));
    setTimeout(()=>window.scrollTo({top:0,left:0,behavior:'instant'}),80);
  }
}

function installHomeAction(){
  const top=q('.topbar');
  const util=q('#p31gUtilities');
  if(!top||!util)return;

  let btn=q('#p31jHomeAction');
  if(!btn){
    btn=document.createElement('button');
    btn.id='p31jHomeAction';
    btn.type='button';
    btn.className='p31j-home-action';
    btn.innerHTML='<span aria-hidden="true">⌂</span><b>Início</b>';
    btn.setAttribute('aria-label','Voltar para o início');
    btn.title='Voltar para o início';
    btn.addEventListener('click',goHome);
    util.prepend(btn);
  }

  const brand=q('.brand');
  if(brand&&!brand.dataset.p31jHome){
    brand.dataset.p31jHome='1';
    brand.setAttribute('role','button');
    brand.setAttribute('tabindex','0');
    brand.setAttribute('aria-label','MatchIntel — voltar para o início');
    brand.title='Voltar para o início';
    brand.addEventListener('click',goHome);
    brand.addEventListener('keydown',e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();goHome();}
    });
  }
}

function navLabels(){
  const names={home:'Início',live:'Ao Vivo',signals:'Sinais',history:'Histórico'};
  qa('.navbtn[data-screen]').forEach(btn=>{
    const screen=btn.dataset.screen;
    const label=names[screen]||screen;
    btn.setAttribute('aria-label',label);
    btn.title=label;
    btn.dataset.p31jLabel=label;
    const spans=qa(':scope > span',btn);
    if(spans[1])spans[1].textContent=label;
  });
}

function navState(){
  const active=q('.screen.active')?.id||'home';
  document.body.dataset.p31jScreen=active;
  qa('.navbtn[data-screen]').forEach(btn=>{
    const on=btn.dataset.screen===active;
    btn.classList.toggle('p31j-current',on);
    if(on)btn.setAttribute('aria-current','page');
    else btn.removeAttribute('aria-current');
  });
  q('#p31jHomeAction')?.classList.toggle('active',active==='home');
}

function diagnosticsAccordions(){
  const root=q('#p31iSignalDiagnostics');
  if(!root||root.dataset.p31jAccordions==='1')return;

  const pairs=[
    ['Backend Smart Alerts','backendAlertCenter',true],
    ['Smart Alert Center','smartAlertCenter',false],
    ['Telegram × Dados','telegramConvergence',false],
    ['Fontes / Status','sourceList',false]
  ];

  for(const [label,id,open] of pairs){
    const panel=q('#'+id,root);
    if(!panel||panel.closest('.p31j-diagnostic'))continue;
    let title=panel.previousElementSibling;
    if(!title?.classList.contains('section-title'))continue;

    const details=document.createElement('details');
    details.className='p31j-diagnostic';
    details.open=open;

    const summary=document.createElement('summary');
    summary.innerHTML=`<span><b>${label}</b><small>${clean(q('span',title)?.textContent)||'detalhes técnicos'}</small></span><em>abrir</em>`;

    title.replaceWith(details);
    details.appendChild(summary);
    details.appendChild(panel);

    details.addEventListener('toggle',()=>{
      const em=q('summary em',details);
      if(em)em.textContent=details.open?'fechar':'abrir';
    });
  }

  root.dataset.p31jAccordions='1';
}

function compactEmptyStates(){
  qa('.p31g-empty-state,.lo-empty,.p29-mafia-empty').forEach(el=>{
    el.classList.add('p31j-empty');
  });

  qa('#signalList,#homeSignals,#homeLive,#homePrelive').forEach(el=>{
    const text=clean(el.textContent).toLowerCase();
    const sparse=el.children.length<=1 && (
      !text || text.includes('sem ') || text.includes('nenhum') ||
      text.includes('aguard') || text.includes('indispon')
    );
    el.classList.toggle('p31j-sparse',sparse);
  });
}

function improveHome(){
  const home=q('#home');
  if(!home)return;
  home.classList.add('p31j-home');

  const command=q('#p27CommandCenter');
  command?.classList.add('p31j-command');

  q('#p27TicketPane')?.classList.add('p31j-ticket-zone');

  qa('#ticketExecutionCenter .p10-card').forEach((card,i)=>{
    card.style.setProperty('--p31j-order',i);
  });
}

function polishLive(){
  q('#liveOperationsCenter')?.classList.add('p31j-live-grid');
  q('#p29LiveRadar')?.classList.add('p31j-radar');
  q('#liveOpportunityEngine')?.classList.add('p31j-opportunity');
}

function polishHistory(){
  q('#historyList')?.classList.add('p31j-ledger');
}

function sync(){
  installHomeAction();
  navLabels();
  navState();
  diagnosticsAccordions();
  compactEmptyStates();
  improveHome();
  polishLive();
  polishHistory();
}

function boot(){
  sync();
  let busy=false;
  const schedule=()=>{
    if(busy)return;
    busy=true;
    setTimeout(()=>{busy=false;sync()},140);
  };
  new MutationObserver(schedule).observe(document.body,{
    subtree:true,childList:true,characterData:true,
    attributes:true,attributeFilter:['class','hidden']
  });
  document.addEventListener('click',e=>{
    if(e.target.closest('.navbtn[data-screen]'))setTimeout(sync,80);
  },true);
  window.addEventListener('matchintel:contingency',schedule);
  setInterval(sync,3500);
}

if(document.readyState==='loading'){
  document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,1000),{once:true});
}else setTimeout(boot,1000);
})();