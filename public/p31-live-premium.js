/* MATCHINTEL P31C.1 — visual truth: never reconstruct match data */
(()=>{
'use strict';
if(window.__MATCHINTEL_P31C1_TRUTH__)return;
window.__MATCHINTEL_P31C1_TRUTH__=true;

const q=(s,r=document)=>r.querySelector(s);
const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
function activeScreen(){return q('.screen.active')?.id||null}
function quota(){
  const p=[...document.querySelectorAll('#statusPills .pill')].find(x=>/Provider/i.test(x.textContent||''));
  const m=clean(p?.textContent).match(/(\d{1,4})/);return m?Number(m[1]):null;
}
function badgeState(){
  const s=clean(q('#liveOperationsBadge')?.textContent);
  const m=s.match(/(\d+)\s*LIVE\s*·\s*(\d+)\s*fresh\s*·\s*(\d+)\s*degrad\.\s*·\s*(\d+)\s*stale/i);
  if(m)return {live:Number(m[1]),fresh:Number(m[2]),degraded:Number(m[3]),stale:Number(m[4]),raw:s};
  const n=s.match(/(\d+)\s*LIVE/i);
  return {live:n?Number(n[1]):0,fresh:0,degraded:0,stale:0,raw:s||'aguardando'};
}
function reorderOnce(){
  const live=q('#live');
  if(!live||live.dataset.p31cReordered==='1')return;
  const opp=q('#liveOpportunityEngine');
  const oppTitle=opp?.previousElementSibling?.classList?.contains('section-title')?opp.previousElementSibling:null;
  if(opp&&oppTitle){
    live.appendChild(oppTitle);
    live.appendChild(opp);
  }
  live.dataset.p31cReordered='1';
}
function build(){
  const live=q('#live');
  if(!live||q('#p31c-live-brief'))return;
  const sec=document.createElement('section');
  sec.id='p31c-live-brief';
  sec.hidden=true;
  sec.innerHTML=`
    <div class="p31c1-head">
      <div>
        <div class="p31c1-kicker">Live Operations</div>
        <h2 class="p31c1-title" data-title>Estado ao vivo</h2>
        <p class="p31c1-copy" data-copy>Leitura baseada no Live Operations original.</p>
      </div>
      <span class="p31c1-badge" data-badge>fonte oficial da tela</span>
    </div>
    <div class="p31c1-grid">
      <div class="p31c1-metric"><b class="green" data-live>0</b><span>live operacional</span></div>
      <div class="p31c1-metric"><b data-fresh>0</b><span>provider fresh</span></div>
      <div class="p31c1-metric"><b data-degraded>0</b><span>degradado / stale</span></div>
      <div class="p31c1-metric"><b data-quota>—</b><span>quota restante</span></div>
    </div>`;
  live.insertBefore(sec,live.firstChild);
}
function update(){
  const liveScreen=q('#live'),brief=q('#p31c-live-brief');
  if(!liveScreen||!brief)return;
  const active=activeScreen()==='live';
  brief.hidden=!active;
  liveScreen.classList.toggle('p31c-live-enhanced',active);
  if(!active)return;

  reorderOnce();
  const st=badgeState(),qt=quota();
  q('[data-live]',brief).textContent=st.live;
  q('[data-fresh]',brief).textContent=st.fresh;
  q('[data-degraded]',brief).textContent=st.degraded+st.stale;
  q('[data-quota]',brief).textContent=qt??'—';
  q('[data-quota]',brief).classList.toggle('amber',qt!=null&&qt<=20);
  q('[data-badge]',brief).textContent=st.raw;

  if(st.live===0){
    q('[data-title]',brief).textContent='Nenhuma partida LIVE operacional agora.';
    q('[data-copy]',brief).textContent='A tela permanece limpa. Finalizados, pré-live e dados sem freshness autoritativa não são promovidos para LIVE.';
  }else if(st.fresh===0){
    q('[data-title]',brief).textContent=`${st.live} ${st.live===1?'partida LIVE operacional':'partidas LIVE operacionais'}, sem FRESH confirmada.`;
    q('[data-copy]',brief).textContent='Acompanhe o Live Operations original; nenhuma recomendação é criada pela camada visual.';
  }else{
    q('[data-title]',brief).textContent=`${st.live} ${st.live===1?'partida LIVE operacional':'partidas LIVE operacionais'} · ${st.fresh} FRESH.`;
    q('[data-copy]',brief).textContent='Placar, minuto, DQ, estatísticas e freshness abaixo vêm diretamente do Live Operations original.';
  }
}
function boot(){
  build();update();
  let busy=false;
  const schedule=()=>{if(busy)return;busy=true;setTimeout(()=>{busy=false;update()},180)};
  new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class']});
  setInterval(update,3000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,400),{once:true});
else setTimeout(boot,400);
})();