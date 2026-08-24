/* MATCHINTEL P31H — PRODUCT EXPERIENCE FOUNDATION / PRESENTATION ONLY */
(()=>{'use strict';
if(window.__MATCHINTEL_P31H__)return;
window.__MATCHINTEL_P31H__=true;

const q=(s,r=document)=>r.querySelector(s);
const qa=(s,r=document)=>[...r.querySelectorAll(s)];
const clean=s=>String(s||'').replace(/\s+/g,' ').trim();

const META={
  home:{
    eyebrow:'MATCHINTEL · CONTROL ROOM',
    title:'Visão operacional',
    copy:'O que merece atenção agora, o que está bloqueado e onde o sistema encontrou contexto acionável.',
    tone:'emerald',
    badge:'COMANDO'
  },
  live:{
    eyebrow:'MATCHINTEL · LIVE DESK',
    title:'Operação ao vivo',
    copy:'Partidas em execução, freshness, risco operacional e sinais que realmente atravessaram os gates.',
    tone:'cyan',
    badge:'TEMPO REAL'
  },
  signals:{
    eyebrow:'MATCHINTEL · SIGNAL DESK',
    title:'Sinais operacionais',
    copy:'Evidências recentes, convergência entre fontes e alertas organizados por utilidade — não por ruído.',
    tone:'violet',
    badge:'EVIDÊNCIA'
  },
  history:{
    eyebrow:'MATCHINTEL · LEDGER',
    title:'Histórico & aprendizado',
    copy:'Partidas, sinais e resultados anteriores reunidos para revisão, auditoria e evolução do sistema.',
    tone:'slate',
    badge:'MEMÓRIA'
  }
};

function activeScreen(){
  return q('.screen.active')?.id||'home';
}

function ensureShell(){
  const app=q('.app');
  if(!app)return;

  app.classList.add('p31h-app');

  let glow=q('#p31hAmbient');
  if(!glow){
    glow=document.createElement('div');
    glow.id='p31hAmbient';
    glow.className='p31h-ambient';
    document.body.prepend(glow);
  }

  const nav=q('nav.bottom');
  if(nav){
    nav.classList.add('p31h-nav');
    nav.setAttribute('aria-label','Navegação principal');
  }

  qa('.navbtn[data-screen]').forEach(btn=>{
    const screen=btn.dataset.screen;
    btn.dataset.p31hLabel=META[screen]?.title||screen;
    btn.setAttribute('aria-label',META[screen]?.title||screen);
  });

  const plus=q('#plusBtn');
  if(plus){
    plus.setAttribute('aria-label','Ações rápidas');
    plus.title='Ações rápidas';
  }
}

function ensureScreenHead(screen){
  const root=q('#'+screen);
  const meta=META[screen];
  if(!root||!meta)return;

  root.dataset.p31hTone=meta.tone;
  root.classList.add('p31h-screen');

  let head=q(':scope > .p31h-screen-head',root);
  if(!head){
    head=document.createElement('header');
    head.className='p31h-screen-head';
    head.innerHTML=`
      <div class="p31h-screen-copy">
        <small>${meta.eyebrow}</small>
        <h1>${meta.title}</h1>
        <p>${meta.copy}</p>
      </div>
      <div class="p31h-screen-tools">
        <span class="p31h-mode">${meta.badge}</span>
        <span class="p31h-now" data-p31h-now>—</span>
      </div>`;
    root.prepend(head);
  }
}

function systemState(){
  const pills=qa('#statusPills .pill');
  const gateway=clean(pills.find(p=>/Gateway/i.test(p.textContent))?.textContent);
  const provider=clean(pills.find(p=>/Provider/i.test(p.textContent))?.textContent);
  const telegram=clean(pills.find(p=>/Telegram/i.test(p.textContent))?.textContent);
  const source=clean(q('#p27SourceMode')?.textContent);
  const sync=clean(q('#lastSync')?.textContent);
  return {gateway,provider,telegram,source,sync};
}

function updateScreenHead(){
  const screen=activeScreen();
  const root=q('#'+screen);
  const now=q('[data-p31h-now]',root||document);
  if(!now)return;

  const s=systemState();
  if(screen==='home'){
    now.textContent=s.source||s.sync||'sincronizando';
  }else if(screen==='live'){
    now.textContent=clean(q('#liveOperationsBadge')?.textContent)||s.provider||'aguardando LIVE';
  }else if(screen==='signals'){
    now.textContent=clean(q('#signalCount')?.textContent)
      ? `${clean(q('#signalCount')?.textContent)} sinais`
      : (s.telegram||'Telegram');
  }else{
    now.textContent=s.sync||'ledger';
  }
}

function decorateSections(){
  qa('.section-title').forEach(t=>{
    if(t.closest('.p31h-screen-head'))return;
    t.classList.add('p31h-section-title');
    const h=q('h2',t);
    if(h){
      const tx=clean(h.textContent);
      if(/Daily Decision Center/i.test(tx))t.dataset.p31hKind='decision';
      else if(/Bilhetes|Ticket Release/i.test(tx))t.dataset.p31hKind='ticket';
      else if(/Live Operations/i.test(tx))t.dataset.p31hKind='live';
      else if(/Opportunity/i.test(tx))t.dataset.p31hKind='opportunity';
      else if(/Sinais/i.test(tx))t.dataset.p31hKind='signal';
      else if(/Hist[oó]rico/i.test(tx))t.dataset.p31hKind='history';
      else t.dataset.p31hKind='neutral';
    }
  });
}

function decorateCards(){
  [
    '#priorityList','#dailyDecisionCenter','#p31fTicketTruth','#ticketExecutionCenter',
    '#homePrelive','#homeLive','#p29LiveRadar','#liveOperationsCenter','#liveOpportunityEngine',
    '#signalList','#historyList','#p31gLiveSecondary','#p31gSignalDiagnostics'
  ].forEach(sel=>q(sel)?.classList.add('p31h-surface'));

  qa('#ticketExecutionCenter .p10-card').forEach(c=>c.classList.add('p31h-ticket-card'));
  qa('#liveOperationsCenter .lo-match').forEach(c=>c.classList.add('p31h-live-card'));
}

function screenAccent(){
  const screen=activeScreen();
  document.body.dataset.p31hScreen=screen;
  const meta=META[screen];
  if(meta)document.body.dataset.p31hTone=meta.tone;

  qa('.navbtn[data-screen]').forEach(b=>{
    b.classList.toggle('p31h-current',b.dataset.screen===screen);
  });
}

function humanizeHeader(){
  const brand=q('.brand');
  if(brand){
    brand.classList.add('p31h-brand');
    const small=q('small',brand);
    if(small)small.textContent='Evidence → Consensus → Scenario';
  }

  const status=q('#statusPills');
  if(status)status.classList.add('p31h-status');

  q('#p31gUtilities')?.classList.add('p31h-utilities');
}

function enhanceHome(){
  const home=q('#home');
  const cc=q('#p27CommandCenter');
  if(!home||!cc)return;

  cc.classList.add('p31h-command-center');
  q('.p27-overview',cc)?.classList.add('p31h-hero');
  q('.p27-core-grid',cc)?.classList.add('p31h-core-grid');
  q('.p27-action-grid',cc)?.classList.add('p31h-action-grid');
  q('.p27-market-grid',cc)?.classList.add('p31h-market-grid');

  const h=q('.p27-overview-copy h2',cc);
  if(h)h.textContent='Decisão clara. Ação somente quando houver contexto.';
  const p=q('.p27-overview-copy p',cc);
  if(p)p.textContent='A Home funciona como uma tela de comando: resume saúde, READY, radar e próxima ação sem transformar tudo em uma parede de dados.';
}

function enhanceLive(){
  const live=q('#live');
  if(!live)return;
  q('#p31gLiveSummary')?.classList.add('p31h-live-hero');
  q('#liveOperationsCenter')?.classList.add('p31h-live-list');
  q('#p29LiveRadar')?.classList.add('p31h-radar');
}

function enhanceSignals(){
  const signals=q('#signals');
  if(!signals)return;
  q('#signalFilters')?.classList.add('p31h-segmented');
  q('#signalList')?.classList.add('p31h-feed');
}

function enhanceHistory(){
  const history=q('#history');
  if(!history)return;
  q('#historyLedgerTabs')?.classList.add('p31h-segmented','p31h-history-tabs');
  q('#historyList')?.classList.add('p31h-ledger');
}

function compactEmpty(){
  qa('.p31g-empty-state').forEach(n=>n.classList.add('p31h-empty'));
}

function ensureVersionBadge(){
  const brand=q('.brand');
  if(!brand)return;
  let b=q('#p31hBuildBadge');
  if(!b){
    b=document.createElement('span');
    b.id='p31hBuildBadge';
    b.className='p31h-build';
    b.textContent='P31H · PREVIEW';
    brand.appendChild(b);
  }
}

function sync(){
  ensureShell();
  Object.keys(META).forEach(ensureScreenHead);
  humanizeHeader();
  decorateSections();
  decorateCards();
  screenAccent();
  enhanceHome();
  enhanceLive();
  enhanceSignals();
  enhanceHistory();
  compactEmpty();
  ensureVersionBadge();
  updateScreenHead();
}

function boot(){
  sync();
  let busy=false;
  const schedule=()=>{
    if(busy)return;
    busy=true;
    setTimeout(()=>{busy=false;sync()},180);
  };
  new MutationObserver(schedule).observe(document.body,{
    subtree:true,childList:true,characterData:true,
    attributes:true,attributeFilter:['class','hidden','data-screen']
  });
  document.addEventListener('click',e=>{
    if(e.target.closest('.navbtn[data-screen]'))setTimeout(()=>{
      window.scrollTo({top:0,left:0,behavior:'instant'});
      sync();
    },80);
  },true);
  window.addEventListener('matchintel:contingency',schedule);
  setInterval(sync,4000);
}

if(document.readyState==='loading'){
  document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,1050),{once:true});
}else setTimeout(boot,1050);
})();