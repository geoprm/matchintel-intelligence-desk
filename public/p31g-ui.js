/* MATCHINTEL P31G.2 — PRODUCT SHELL HARDENING / PRESENTATION ONLY */
(()=>{'use strict';
if(window.__MATCHINTEL_P31G2__)return;
window.__MATCHINTEL_P31G2__=true;

const q=(s,r=document)=>r.querySelector(s);
const qa=(s,r=document)=>[...r.querySelectorAll(s)];
const clean=s=>String(s||'').replace(/\s+/g,' ').trim();

function activeScreen(){return q('.screen.active')?.id||'home'}
function titleBy(pattern,root=document){
  return qa('.section-title',root).find(x=>pattern.test(clean(q('h2',x)?.textContent)));
}
function moveNode(n,p){if(n&&p&&n.parentElement!==p)p.appendChild(n)}
function sequence(parent,nodes){
  const wanted=nodes.filter(Boolean);
  if(!parent||!wanted.length)return;
  const actual=[...parent.children].filter(x=>wanted.includes(x));
  if(actual.length===wanted.length&&wanted.every((n,i)=>actual[i]===n))return;
  wanted.forEach(n=>parent.appendChild(n));
}
function moveGroup(id,dest){
  const node=q('#'+id);
  if(!node||!dest)return;
  const title=node.previousElementSibling?.classList?.contains('section-title')
    ? node.previousElementSibling : null;
  moveNode(title,dest); moveNode(node,dest);
}
function emptyish(n){
  if(!n)return true;
  const s=clean(n.textContent);
  if(!s)return true;
  return /nenhum|aguardando|indispon[ií]vel|sem .*valid|0 oportunidades|0 value/i.test(s)
    && !q('article,.p10-card,.value-card,.opportunity-card,.lo-match,.signal-card',n);
}

function classifyStatus(){
  qa('#statusPills .pill').forEach(p=>{
    const s=clean(p.textContent);let tone='neutral';
    if(/Gateway/i.test(s))tone=/OFF|FAIL|ERRO|indispon/i.test(s)?'bad':'green';
    else if(/Telegram/i.test(s))tone=/OFF|FAIL|ERRO|indispon/i.test(s)?'bad':'cyan';
    else if(/Provider/i.test(s)){
      const m=s.match(/(\d{1,4})/);
      tone=(m&&+m[1]<=20)?'amber':'green';
    }else if(/SHADOW/i.test(s))tone='violet';
    p.dataset.p31gTone=tone;
  });
}

function utilities(){
  const top=q('.topbar'),box=q('#p31gUtilities');
  if(!top||!box)return;
  const install=q('#installBtn'),alerts=q('#alertsBtn'),status=q('#alertsStatus');
  moveNode(install,box);moveNode(alerts,box);moveNode(status,box);
  if(alerts&&status)alerts.title=clean(status.textContent);
}

function ticketPane(){
  const pane=q('#p27TicketPane'),truth=q('#p31fTicketTruth'),center=q('#ticketExecutionCenter');
  if(!pane||!center)return;
  const title=titleBy(/Ticket Release|Bilhetes|Execution Center/i,q('#home')||document);
  if(title){
    const h=q('h2',title),sp=q('span',title);
    if(h)h.textContent='Bilhetes & critérios de liberação';
    if(sp)sp.textContent=clean(q('#ticketExecutionBadge')?.textContent)||'P10 · auditável';
  }
  [title,truth,center].filter(Boolean).forEach(n=>moveNode(n,pane));
  sequence(pane,[title,truth,center]);
  pane.dataset.p31gTicket='1';
}

function marketGrid(){
  const root=q('#p27CommandCenter'),pane=q('.p27-value-pane',root||document),board=q('#valueBoard');
  if(!root||!pane||!board)return;
  const empty=emptyish(board);
  root.classList.toggle('p31g-value-empty',empty);
  pane.hidden=empty;
}

function liveBadge(){
  const s=clean(q('#liveOperationsBadge')?.textContent);
  let m=s.match(/(\d+)\s*LIVE\s*·\s*(\d+)\s*fresh\s*·\s*(\d+)\s*degrad\.\s*·\s*(\d+)\s*stale/i);
  if(m)return {live:+m[1],fresh:+m[2],risk:+m[3]+ +m[4]};
  m=s.match(/(\d+)\s*LIVE/i);
  return {live:m?+m[1]:0,fresh:0,risk:0};
}
function quota(){
  const p=qa('#statusPills .pill').find(x=>/Provider/i.test(x.textContent||''));
  const m=clean(p?.textContent).match(/(\d{1,4})/);
  return m?+m[1]:null;
}
function liveSummary(){
  const live=q('#live');if(!live)return null;
  let s=q('#p31gLiveSummary');
  if(!s){
    s=document.createElement('section');
    s.id='p31gLiveSummary';
    s.className='p31g-live-summary';
    s.innerHTML='<div class="p31g-live-copy"><small>LIVE OPERATIONS · VERDADE AUTORITATIVA</small><strong data-g-title>Carregando estado ao vivo…</strong><span data-g-copy>Somente partidas operacionais com lifecycle válido permanecem nesta visão.</span></div><div class="p31g-live-metrics"><span><b data-g-live>0</b><small>LIVE</small></span><span><b data-g-fresh>0</b><small>FRESH</small></span><span><b data-g-risk>0</b><small>RISCO</small></span><span><b data-g-quota>—</b><small>QUOTA</small></span></div>';
  }
  return s;
}
function updateLiveSummary(){
  const s=liveSummary();if(!s)return;
  const st=liveBadge(),qt=quota();
  q('[data-g-live]',s).textContent=st.live;
  q('[data-g-fresh]',s).textContent=st.fresh;
  q('[data-g-risk]',s).textContent=st.risk;
  q('[data-g-quota]',s).textContent=qt??'—';
  if(st.live===0){
    q('[data-g-title]',s).textContent='Nenhuma partida LIVE operacional agora';
    q('[data-g-copy]',s).textContent='A fila está limpa. Pré-live, encerrados e dados sem lifecycle elegível ficam fora.';
  }else{
    q('[data-g-title]',s).textContent=`${st.live} ${st.live===1?'partida LIVE operacional':'partidas LIVE operacionais'}`;
    q('[data-g-copy]',s).textContent=st.fresh
      ? `${st.fresh} com freshness FRESH confirmada; ${st.risk} em atenção/degradação.`
      : 'Aguardando freshness autoritativa antes de qualquer leitura operacional.';
  }
  q('#live')?.classList.toggle('p31g-no-live',st.live===0);
}
function dedupeLive(){
  const seen=new Set();
  qa('#liveOperationsCenter .lo-match').forEach(card=>{
    const key=clean(card.dataset.match||q('.lo-head strong',card)?.textContent).toLowerCase();
    if(!key)return;
    const dup=seen.has(key);
    card.hidden=dup;
    card.dataset.p31gDuplicate=dup?'1':'0';
    if(!dup)seen.add(key);
  });
}
function liveSecondary(){
  const live=q('#live');if(!live)return null;
  let d=q('#p31gLiveSecondary');
  if(!d){
    d=document.createElement('details');
    d.id='p31gLiveSecondary';
    d.className='p31g-secondary';
    d.innerHTML='<summary><span><b>Monitoramento secundário</b><small>Filtros legados preservados sem duplicar a visão principal</small></span><em>abrir</em></summary><div class="p31g-secondary-content"></div>';
  }
  const c=q('.p31g-secondary-content',d);
  const oldTitle=titleBy(/Radar Aut[oô]nomo|Partidas monitoradas/i,live);
  if(oldTitle)oldTitle.remove();
  moveNode(q('#liveFilters'),c);
  moveNode(q('#liveList'),c);
  return d;
}
function liveFlow(){
  const live=q('#live');if(!live)return;
  let flow=q('#p31gLiveFlow');
  if(!flow){
    flow=document.createElement('div');
    flow.id='p31gLiveFlow';
    flow.className='p31g-live-flow';
    live.appendChild(flow);
  }
  const summary=liveSummary(),
        ops=q('#liveOperationsCenter'),
        radar=q('#p29LiveRadar'),
        secondary=liveSecondary(),
        opp=q('#liveOpportunityEngine');

  const ot=titleBy(/Live Operations Center|Live Operations$/i,live);
  const pt=titleBy(/Live Opportunity Engine|Opportunity Engine/i,live);
  if(ot){
    const h=q('h2',ot),sp=q('span',ot);
    if(h)h.textContent='Live Operations';
    if(sp)sp.textContent=clean(q('#liveOperationsBadge')?.textContent)||'estado operacional';
  }
  if(pt){
    const h=q('h2',pt),sp=q('span',pt);
    if(h)h.textContent='Opportunity Engine';
    if(sp)sp.textContent='leitura secundária · SHADOW';
  }
  const wanted=[summary,ot,ops,radar,secondary,pt,opp].filter(Boolean);
  wanted.forEach(n=>moveNode(n,flow));
  sequence(flow,wanted);
  dedupeLive();
}

function signalDiagnostics(){
  const root=q('#signals');if(!root)return;
  let d=q('#p31gSignalDiagnostics');
  if(!d){
    d=document.createElement('details');
    d.id='p31gSignalDiagnostics';
    d.className='p31g-secondary p31g-signal-diagnostics';
    d.innerHTML='<summary><span><b>Diagnóstico técnico</b><small>Backend alerts, convergência e status das fontes</small></span><em>abrir</em></summary><div class="p31g-secondary-content"></div>';
    root.appendChild(d);
  }
  const c=q('.p31g-secondary-content',d);
  for(const id of ['backendAlertCenter','smartAlertCenter','telegramConvergence','sourceList'])moveGroup(id,c);
}
function signals(){
  const root=q('#signals');if(!root)return;
  const t=titleBy(/Sinais \/ Telegram/i,root);
  if(t){
    const h=q('h2',t),sp=q('span',t);
    if(h)h.textContent='Sinais operacionais';
    if(sp)sp.textContent='Telegram · evidência recente';
  }
  signalDiagnostics();
}

function legacy(){
  ['#p31-executive-home','#p31c-live-brief','#p31eLiveHero','#p31c-live-command','#p29HomeRadar']
    .forEach(s=>q(s)?.remove());
}
function empties(){
  ['#priorityList','#liveOperationsCenter','#liveOpportunityEngine','#liveList','#signalList',
   '#backendAlertCenter','#smartAlertCenter','#telegramConvergence']
  .forEach(s=>{const n=q(s);if(n)n.classList.toggle('p31g-empty-state',emptyish(n))});
}
function stamp(){
  document.body.dataset.p31gScreen=activeScreen();
  document.body.dataset.p31gBuild='31g2';
}
function sync(){
  stamp();
  classifyStatus();
  const p31iLocked=document.documentElement.dataset.p31i==='1';
  if(!p31iLocked)utilities();
  legacy();
  ticketPane();
  marketGrid();
  if(!p31iLocked){
    liveFlow();
    signals();
  }else{
    dedupeLive();
  }
  updateLiveSummary();
  empties();
}
function boot(){
  sync();
  let busy=false;
  const schedule=()=>{
    if(busy)return;
    busy=true;
    setTimeout(()=>{busy=false;sync()},220);
  };
  new MutationObserver(schedule).observe(document.body,{
    subtree:true,childList:true,characterData:true,attributes:true,
    attributeFilter:['class','hidden']
  });
  document.addEventListener('click',e=>{
    if(e.target.closest('.navbtn[data-screen]')){
      setTimeout(()=>{
        window.scrollTo({top:0,left:0,behavior:'instant'});
        sync();
      },90);
    }
  },true);
  window.addEventListener('matchintel:contingency',schedule);
  setInterval(sync,5000);
}
if(document.readyState==='loading'){
  document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,900),{once:true});
}else setTimeout(boot,900);
})();