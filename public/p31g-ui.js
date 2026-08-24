/* MATCHINTEL P31G — UI ARCHITECTURE CONSOLIDATION / PRESENTATION ONLY */
(()=>{'use strict';
if(window.__MATCHINTEL_P31G__)return;
window.__MATCHINTEL_P31G__=true;
const q=(s,r=document)=>r.querySelector(s);
const qa=(s,r=document)=>[...r.querySelectorAll(s)];
const clean=s=>String(s||'').replace(/\s+/g,' ').trim();

function activeScreen(){return q('.screen.active')?.id||'home'}
function titleBy(pattern,root=document){return qa('.section-title',root).find(x=>pattern.test(clean(q('h2',x)?.textContent)))}
function moveNode(n,p){if(n&&p&&n.parentElement!==p)p.appendChild(n)}
function sequence(parent,nodes){
  const wanted=nodes.filter(Boolean); if(!parent||!wanted.length)return;
  const actual=[...parent.children].filter(x=>wanted.includes(x));
  if(actual.length===wanted.length&&wanted.every((n,i)=>actual[i]===n))return;
  wanted.forEach(n=>parent.appendChild(n));
}
function emptyish(n){
  if(!n)return true; const s=clean(n.textContent); if(!s)return true;
  return /nenhum|aguardando|indispon[ií]vel|sem .*valid|0 oportunidades|0 value/i.test(s)&&!q('article,.p10-card,.value-card,.opportunity-card,.lo-match',n);
}
function classifyStatus(){
  qa('#statusPills .pill').forEach(p=>{
    const s=clean(p.textContent);let tone='neutral';
    if(/Gateway/i.test(s))tone=/OFF|FAIL|ERRO|indispon/i.test(s)?'bad':'green';
    else if(/Telegram/i.test(s))tone=/OFF|FAIL|ERRO|indispon/i.test(s)?'bad':'cyan';
    else if(/Provider/i.test(s)){const m=s.match(/(\d{1,4})/);tone=(m&&+m[1]<=20)?'amber':'green'}
    else if(/SHADOW/i.test(s))tone='violet';
    p.dataset.p31gTone=tone;
  });
}
function utilities(){
  const top=q('.topbar');if(!top)return;
  let box=q('#p31gUtilities');
  if(!box){box=document.createElement('div');box.id='p31gUtilities';box.className='p31g-utilities';top.appendChild(box)}
  const install=q('#installBtn'),alerts=q('#alertsBtn'),status=q('#alertsStatus');
  moveNode(install,box);moveNode(alerts,box);
  if(status){if(alerts)alerts.title=clean(status.textContent);moveNode(status,box)}
}
function ticketPane(){
  const pane=q('#p27TicketPane'),truth=q('#p31fTicketTruth'),center=q('#ticketExecutionCenter');
  if(!pane||!center)return;
  const title=titleBy(/Ticket Release|Bilhetes|Execution Center/i,q('#home')||document);
  if(title){const h=q('h2',title);if(h)h.textContent='Bilhetes & critérios de liberação'}
  [title,truth,center].filter(Boolean).forEach(n=>moveNode(n,pane));
  sequence(pane,[title,truth,center]);
  pane.dataset.p31gTicket='1';
}
function marketGrid(){
  const root=q('#p27CommandCenter'),pane=q('.p27-value-pane',root||document),board=q('#valueBoard');
  if(!root||!pane||!board)return;
  const empty=emptyish(board);root.classList.toggle('p31g-value-empty',empty);pane.hidden=empty;
}
function labDeck(){
  const home=q('#home'),command=q('#p27CommandCenter');if(!home||!command)return;
  let deck=q('#p31gLabDeck');
  if(!deck){deck=document.createElement('details');deck.id='p31gLabDeck';deck.className='p31g-lab-deck';
    deck.innerHTML='<summary><span><b>Diagnóstico, aprendizado e auditoria</b><small>Performance, replay, lifecycle, expansão histórica e sinais secundários</small></span><em>abrir</em></summary><div class="p31g-lab-content"></div>';
    command.insertAdjacentElement('afterend',deck)}
  const c=q('.p31g-lab-content',deck);
  const groups=[
    ['settlementBankrollCenter',/Settlement, Performance & Bankroll/i,[]],
    ['performanceLab',/Performance confiável/i,['performanceToggle']],
    ['backtestLab',/Replay & Calibration Lab/i,['backtestToggle']],
    ['learningLoopCenter',/Intelligence Learning Loop/i,[]],
    ['lifecycleSummary',/Lifecycle operacional/i,[]],
    ['historyExpansion',/Expansão histórica/i,[]],
    ['radarCards',/^Radar$/i,[]],
    ['homeSignals',/Sinais recentes/i,[]]
  ];
  for(const [id,pat,extras] of groups){
    const n=q('#'+id);if(!n)continue;const t=titleBy(pat,home);moveNode(t,c);moveNode(n,c);extras.forEach(x=>moveNode(q('#'+x),c));
  }
}
function liveBadge(){
  const s=clean(q('#liveOperationsBadge')?.textContent);
  let m=s.match(/(\d+)\s*LIVE\s*·\s*(\d+)\s*fresh\s*·\s*(\d+)\s*degrad\.\s*·\s*(\d+)\s*stale/i);
  if(m)return {live:+m[1],fresh:+m[2],risk:+m[3]+ +m[4]};
  m=s.match(/(\d+)\s*LIVE/i);return {live:m?+m[1]:0,fresh:0,risk:0};
}
function quota(){const p=qa('#statusPills .pill').find(x=>/Provider/i.test(x.textContent||''));const m=clean(p?.textContent).match(/(\d{1,4})/);return m?+m[1]:null}
function liveSummary(){
  const live=q('#live');if(!live)return null;let s=q('#p31gLiveSummary');
  if(!s){s=document.createElement('section');s.id='p31gLiveSummary';s.className='p31g-live-summary';
    s.innerHTML='<div class="p31g-live-copy"><small>LIVE OPERATIONS · VERDADE AUTORITATIVA</small><strong data-g-title>Carregando estado ao vivo…</strong><span data-g-copy>Partidas encerradas e pré-live não entram nesta fila.</span></div><div class="p31g-live-metrics"><span><b data-g-live>0</b><small>LIVE</small></span><span><b data-g-fresh>0</b><small>FRESH</small></span><span><b data-g-risk>0</b><small>RISCO</small></span><span><b data-g-quota>—</b><small>QUOTA</small></span></div>'}
  return s;
}
function updateLiveSummary(){
  const s=liveSummary();if(!s)return;const st=liveBadge(),qt=quota();
  q('[data-g-live]',s).textContent=st.live;q('[data-g-fresh]',s).textContent=st.fresh;q('[data-g-risk]',s).textContent=st.risk;q('[data-g-quota]',s).textContent=qt??'—';
  if(st.live===0){q('[data-g-title]',s).textContent='Nenhuma partida LIVE operacional agora';q('[data-g-copy]',s).textContent='A fila está limpa. Pré-live, finalizados e dados sem freshness autoritativa ficam fora.'}
  else{q('[data-g-title]',s).textContent=`${st.live} ${st.live===1?'partida LIVE operacional':'partidas LIVE operacionais'}`;q('[data-g-copy]',s).textContent=st.fresh?`${st.fresh} com freshness FRESH confirmada.`:'Aguardando freshness autoritativa antes de qualquer leitura operacional.'}
  q('#live')?.classList.toggle('p31g-no-live',st.live===0);
}
function dedupeLive(){
  const seen=new Set();qa('#liveOperationsCenter .lo-match').forEach(card=>{const key=clean(card.dataset.match||q('.lo-head strong',card)?.textContent).toLowerCase();if(!key)return;const dup=seen.has(key);card.hidden=dup;card.dataset.p31gDuplicate=dup?'1':'0';if(!dup)seen.add(key)})
}
function liveFlow(){
  const live=q('#live');if(!live)return;let flow=q('#p31gLiveFlow');
  if(!flow){flow=document.createElement('div');flow.id='p31gLiveFlow';flow.className='p31g-live-flow';live.appendChild(flow)}
  const summary=liveSummary(),ops=q('#liveOperationsCenter'),radar=q('#p29LiveRadar'),filters=q('#liveFilters'),list=q('#liveList'),opp=q('#liveOpportunityEngine');
  const ot=titleBy(/Live Operations Center|Live Operations$/i,live),lt=titleBy(/Radar Aut[oô]nomo|Partidas monitoradas/i,live),pt=titleBy(/Live Opportunity Engine|Opportunity Engine/i,live);
  if(ot){const h=q('h2',ot);if(h)h.textContent='Live Operations'}
  if(lt){const h=q('h2',lt),sp=q('span',lt);if(h)h.textContent='Partidas monitoradas';if(sp)sp.textContent='filtros operacionais'}
  if(pt){const h=q('h2',pt),sp=q('span',pt);if(h)h.textContent='Opportunity Engine';if(sp)sp.textContent='leitura secundária · SHADOW'}
  const wanted=[summary,ot,ops,radar,lt,filters,list,pt,opp].filter(Boolean);wanted.forEach(n=>moveNode(n,flow));sequence(flow,wanted);dedupeLive();
}
function signals(){
  const root=q('#signals'),source=q('#sourceList');if(!root||!source)return;let d=q('#p31gSourceDetails');
  if(!d){d=document.createElement('details');d.id='p31gSourceDetails';d.className='p31g-source-details';d.innerHTML='<summary><span><b>Fontes & diagnóstico técnico</b><small>conexões, cadastros e status detalhados</small></span><em>abrir</em></summary><div class="p31g-source-content"></div>';root.appendChild(d)}
  const c=q('.p31g-source-content',d),t=titleBy(/Fontes \/ Status|Fontes.*Status/i,root);moveNode(t,c);moveNode(source,c);
}
function legacy(){['#p31-executive-home','#p31c-live-brief','#p31eLiveHero','#p31c-live-command'].forEach(s=>q(s)?.remove())}
function empties(){['#priorityList','#liveOperationsCenter','#liveOpportunityEngine','#liveList','#signalList','#backendAlertCenter','#smartAlertCenter','#telegramConvergence'].forEach(s=>{const n=q(s);if(n)n.classList.toggle('p31g-empty-state',emptyish(n))})}
function sync(){
  document.body.dataset.p31gScreen=activeScreen();classifyStatus();utilities();legacy();ticketPane();marketGrid();labDeck();liveFlow();updateLiveSummary();signals();empties();
}
function boot(){
  sync();let busy=false;const schedule=()=>{if(busy)return;busy=true;setTimeout(()=>{busy=false;sync()},220)};
  new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class','hidden']});
  document.addEventListener('click',e=>{if(e.target.closest('.navbtn[data-screen]'))setTimeout(()=>{window.scrollTo({top:0,left:0,behavior:'instant'});sync()},90)},true);
  window.addEventListener('matchintel:contingency',schedule);setInterval(sync,5000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,850),{once:true});else setTimeout(boot,850);
})();