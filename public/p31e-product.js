/* MATCHINTEL P31E — executive clarity / presentation-only */
(()=>{
'use strict';
if(window.__MATCHINTEL_P31E__)return;
window.__MATCHINTEL_P31E__=true;

const q=(s,r=document)=>r.querySelector(s);
const qa=(s,r=document)=>[...r.querySelectorAll(s)];
const clean=s=>String(s||'').replace(/\s+/g,' ').trim();

function activeScreen(){return q('.screen.active')?.id||'home'}

function providerQuota(){
  const pill=qa('#statusPills .pill').find(x=>/Provider/i.test(x.textContent||''));
  const m=clean(pill?.textContent).match(/(\d{1,4})/);
  return m?Number(m[1]):null;
}

function polishProvider(){
  const pill=qa('#statusPills .pill').find(x=>/Provider/i.test(x.textContent||''));
  if(!pill)return;
  const original=pill.dataset.miOriginalText||clean(pill.textContent);
  pill.dataset.miOriginalText=original;
  const quota=(original.match(/(\d{1,4})/)||[])[1];
  const low=/CR[IÍ]TICA|LOW|BAIXA/i.test(original)||(quota&&Number(quota)<=20);
  if(quota){
    pill.textContent=`Provider ON · ${quota}`;
    pill.dataset.miLowQuota=low?'1':'0';
    pill.title=low?`Provider online. Quota diária baixa: ${quota} chamadas restantes.`:`Provider online. ${quota} chamadas restantes.`;
  }
}

function resetScrollOnNavigation(){
  if(document.documentElement.dataset.p31eNavBound==='1')return;
  document.documentElement.dataset.p31eNavBound='1';

  document.addEventListener('click',e=>{
    const btn=e.target.closest('.navbtn[data-screen],[data-go-filter]');
    if(!btn)return;
    setTimeout(()=>{
      const id=btn.dataset.screen;
      const screen=id?q(`#${CSS.escape(id)}`):q('.screen.active');
      if(screen?.classList.contains('active')){
        window.scrollTo({top:0,left:0,behavior:'instant'});
        screen.scrollIntoView({block:'start',behavior:'instant'});
        window.scrollBy(0,-82);
      }
    },60);
  },true);
}

function compactPriority(){
  const root=q('#priorityList');
  if(!root)return;
  const empty=/Sem prioridade crítica|Nenhum PINNED|Nenhum JOGO APITADO/i.test(clean(root.textContent));
  root.classList.toggle('p31e-empty-priority',empty);
}

function roleLabel(card){
  if(card.classList.contains('watch'))return 'Também é o melhor jogo para acompanhar';
  if(card.classList.contains('value'))return 'Também lidera o recorte de valor';
  if(card.classList.contains('ticket'))return 'Também aparece no bilhete recomendado';
  return 'A mesma partida aparece em outra leitura';
}

function convergeDecisionCenter(){
  const root=q('#dailyDecisionCenter');
  if(!root)return;

  // Recover cards if data refresh changed them.
  const cards=qa('.dc-card',root);
  const seen=new Map();

  for(const card of cards){
    const name=clean(q('.dc-main strong',card)?.textContent);
    if(!name)continue;

    const key=name.toLocaleLowerCase('pt-BR');
    if(!seen.has(key)){
      seen.set(key,card);
      card.classList.remove('p31e-convergence');
      continue;
    }

    if(card.dataset.p31eConvergedKey===key)continue;

    const primary=seen.get(key);
    const title=clean(q('.dc-title strong',card)?.textContent);
    const box=document.createElement('div');
    box.className='p31e-convergence-box';
    box.innerHTML=`<b>${roleLabel(card)}</b><span>O MatchIntel está apontando para o mesmo confronto em mais de uma categoria. Em vez de repetir o jogo e os mesmos KPIs, esta camada mostra a convergência.</span><span class="p31e-convergence-chip">CONVERGÊNCIA · ${title||'MESMO JOGO'}</span>`;

    q('.dc-main',card)?.remove();
    q('.dc-kpis',card)?.remove();
    card.appendChild(box);
    card.classList.add('p31e-convergence');
    card.dataset.p31eConvergedKey=key;
    if(primary)primary.dataset.p31ePrimary='1';
  }
}

function liveState(){
  const raw=clean(q('#liveOperationsBadge')?.textContent);
  const m=raw.match(/(\d+)\s*LIVE\s*·\s*(\d+)\s*fresh\s*·\s*(\d+)\s*degrad\.\s*·\s*(\d+)\s*stale/i);
  if(m)return {live:+m[1],fresh:+m[2],degraded:+m[3],stale:+m[4],raw};
  const l=raw.match(/(\d+)\s*LIVE/i);
  return {live:l?+l[1]:0,fresh:0,degraded:0,stale:0,raw:raw||'0 LIVE · aguardando'};
}

function buildLiveHero(){
  const live=q('#live');
  if(!live||q('#p31eLiveHero'))return;
  const hero=document.createElement('section');
  hero.id='p31eLiveHero';
  hero.hidden=true;
  hero.innerHTML=`
    <div class="p31e-live-top">
      <div>
        <div class="p31e-live-kicker">Live Operations · fonte autoritativa</div>
        <h2 class="p31e-live-title" data-e-live-title>Estado ao vivo</h2>
        <p class="p31e-live-copy" data-e-live-copy>Somente partidas operacionais entram nesta leitura.</p>
      </div>
      <span class="p31e-live-source" data-e-live-source>aguardando</span>
    </div>
    <div class="p31e-live-kpis">
      <span><b data-e-live>0</b><small>LIVE operacional</small></span>
      <span><b data-e-fresh>0</b><small>provider fresh</small></span>
      <span><b data-e-risk>0</b><small>degradado + stale</small></span>
      <span><b data-e-quota>—</b><small>quota restante</small></span>
    </div>`;
  live.insertBefore(hero,live.firstChild);
}

function titleFor(node){
  const prev=node?.previousElementSibling;
  return prev?.classList?.contains('section-title')?prev:null;
}

function orderLive(){
  const live=q('#live');
  if(!live)return;
  const hero=q('#p31eLiveHero');
  const ops=q('#liveOperationsCenter');
  const radar=q('#liveList');
  const filters=q('#liveFilters');
  const opp=q('#liveOpportunityEngine');
  if(!ops||!radar||!opp)return;

  const opsTitle=titleFor(ops);
  const radarTitle=titleFor(filters)||titleFor(radar);
  const oppTitle=titleFor(opp);

  if(hero)live.appendChild(hero);
  if(opsTitle){opsTitle.classList.add('p31e-ops-title');live.appendChild(opsTitle)}
  live.appendChild(ops);
  if(radarTitle){radarTitle.classList.add('p31e-radar-title');live.appendChild(radarTitle)}
  if(filters)live.appendChild(filters);
  live.appendChild(radar);
  if(oppTitle){oppTitle.classList.add('p31e-opportunity-title');live.appendChild(oppTitle)}
  live.appendChild(opp);
}

function updateLiveHero(){
  const hero=q('#p31eLiveHero');
  if(!hero)return;
  const active=activeScreen()==='live';
  hero.hidden=!active;
  q('#live')?.classList.toggle('p31e-live',active);
  if(!active)return;

  const s=liveState(),quota=providerQuota();
  q('[data-e-live]',hero).textContent=s.live;
  q('[data-e-fresh]',hero).textContent=s.fresh;
  q('[data-e-risk]',hero).textContent=s.degraded+s.stale;
  q('[data-e-quota]',hero).textContent=quota??'—';
  q('[data-e-live-source]',hero).textContent=s.raw;

  if(s.live===0){
    q('[data-e-live-title]',hero).textContent='Nenhuma partida LIVE operacional agora';
    q('[data-e-live-copy]',hero).textContent='Consulta concluída. Finalizados, pré-live e dados sem freshness autoritativa permanecem fora desta fila.';
  }else if(s.fresh===0){
    q('[data-e-live-title]',hero).textContent=`${s.live} ${s.live===1?'partida LIVE':'partidas LIVE'} · aguardando freshness`;
    q('[data-e-live-copy]',hero).textContent='O sistema acompanha, mas não promove leitura operacional sem freshness válida.';
  }else{
    q('[data-e-live-title]',hero).textContent=`${s.live} ${s.live===1?'partida LIVE operacional':'partidas LIVE operacionais'} · ${s.fresh} FRESH`;
    q('[data-e-live-copy]',hero).textContent='Live Operations vem primeiro; Radar e Opportunity Engine ficam abaixo como camadas complementares.';
  }
}

function syncScreen(){
  const id=activeScreen();
  document.body.dataset.miScreen=id;
  const home=q('#p31-executive-home');
  if(home)home.hidden=id!=='home';
  const old=q('#p31c-live-command');
  if(old)old.style.setProperty('display','none','important');
}

function sync(){
  syncScreen();
  polishProvider();
  compactPriority();
  convergeDecisionCenter();
  buildLiveHero();
  orderLive();
  updateLiveHero();
}

function boot(){
  resetScrollOnNavigation();
  sync();
  let busy=false;
  const schedule=()=>{
    if(busy)return;busy=true;
    setTimeout(()=>{busy=false;sync()},180);
  };
  new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class']});
  setInterval(sync,4000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,500),{once:true});
else setTimeout(boot,500);
})();