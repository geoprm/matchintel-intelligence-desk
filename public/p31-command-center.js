/* MATCHINTEL P31C.1 — Home premium using authoritative existing nodes */
(()=>{
'use strict';
if(window.__MATCHINTEL_P31_TRUTH_HOME__)return;
window.__MATCHINTEL_P31_TRUTH_HOME__=true;

const q=(s,r=document)=>r.querySelector(s);
const qa=(s,r=document)=>[...r.querySelectorAll(s)];
const clean=s=>String(s||'').replace(/\s+/g,' ').trim();

function activeScreen(){return q('.screen.active')?.id||null}
function getText(sel,f=''){return clean(q(sel)?.textContent)||f}
function count(sel){
  const m=getText(sel,'0').match(/(\d+)/);
  return m?Number(m[1]):0;
}
function readyInfo(){
  const badge=getText('#ticketExecutionBadge','');
  const m=badge.match(/(\d+)\s*\/\s*(\d+)\s*READY/i);
  if(m)return {ready:Number(m[1]),total:Number(m[2])||4};
  const cards=qa('#ticketExecutionCenter .p10-card');
  return {ready:cards.filter(x=>x.classList.contains('ready')).length,total:cards.length||4};
}
function providerQuota(){
  const pills=qa('#statusPills .pill').map(x=>clean(x.textContent));
  for(const s of pills){
    if(!/Provider/i.test(s))continue;
    const m=s.match(/(\d{1,4})/);if(m)return Number(m[1]);
  }
  return null;
}
function sourceMode(){
  const mode=window.MATCHINTEL_CONTINGENCY?.mode||'cloud';
  if(mode==='local')return ['LOCAL','Bridge/Gateway deste computador'];
  if(mode==='cache')return ['CACHE','último snapshot confiável'];
  if(mode==='cloud')return ['CLOUD','nuvem principal'];
  return ['DEGRADADO','recuperação automática'];
}
function nav(screen){q(`.navbtn[data-screen="${screen}"]`)?.click()}
function readAuthoritativeAction(){
  const root=q('#p27Attention');
  if(root){
    const eyebrow=clean(q('small',root)?.textContent);
    const title=clean(q('strong',root)?.textContent);
    const copy=clean(q('p',root)?.textContent);
    if(title)return {eyebrow:eyebrow||'ESTADO OPERACIONAL',title,copy};
  }
  const {ready}=readyInfo(),live=count('#liveCount'),pre=count('#preliveCount');
  if(ready)return {eyebrow:'AÇÃO DISPONÍVEL',title:`${ready} perfil${ready>1?'s':''} READY para revisão`,copy:'Revise os critérios originais no Ticket Release antes de qualquer execução.'};
  if(live)return {eyebrow:'MONITORAMENTO AO VIVO',title:`${live} jogo${live>1?'s':''} LIVE exigindo leitura`,copy:'Priorize freshness, contexto e qualidade dos dados.'};
  if(pre)return {eyebrow:'PRÉ-LIVE EM OBSERVAÇÃO',title:`${pre} jogo${pre>1?'s':''} no radar pré-live`,copy:'Acompanhe a transição para LIVE; nenhuma entrada é presumida.'};
  return {eyebrow:'MONITORANDO',title:'Nada exige ação agora.',copy:'O sistema continua observando sem promover estados para preencher espaço.'};
}
function operationalState(){
  const {ready}=readyInfo(),live=count('#liveCount'),pre=count('#preliveCount');
  if(ready>0)return 'REVISAR';
  if(live>0)return 'AO VIVO';
  if(pre>0)return 'OBSERVANDO';
  return 'MONITORANDO';
}

function build(){
  const home=q('#home');
  if(!home||q('#p31-executive-home'))return;
  const sec=document.createElement('section');
  sec.id='p31-executive-home';
  sec.innerHTML=`
    <div class="p31x-shell">
      <div class="p31x-main">
        <div class="p31x-topline">
          <span class="p31x-eyebrow" data-p31-eyebrow>COMMAND CENTER</span>
          <span class="p31x-mode" data-p31-mode>—</span>
        </div>
        <h1 class="p31x-title" data-p31-title>Carregando leitura operacional…</h1>
        <p class="p31x-copy" data-p31-copy>Os dados permanecem governados pelos módulos originais.</p>
        <div class="p31x-actions">
          <button class="p31x-btn primary" data-go="live">Abrir Ao Vivo</button>
          <button class="p31x-btn" data-go="signals">Ver Sinais</button>
          <button class="p31x-btn" data-go="hub">Intelligence Hub</button>
        </div>
        <div class="p31x-foot">
          <span>Última leitura <b data-p31-sync>—</b></span>
          <span>Tickets <b data-p31-ticket>—</b></span>
        </div>
      </div>
      <aside class="p31x-snapshot">
        <div class="p31x-snapshot-head">
          <strong>Estado agora</strong><span class="p31x-state" data-p31-state>MONITORANDO</span>
        </div>
        <div class="p31x-metrics">
          <div class="p31x-metric"><b class="green" data-p31-live>0</b><span>ao vivo agora</span></div>
          <div class="p31x-metric"><b data-p31-pre>0</b><span>pré-live agora</span></div>
          <div class="p31x-metric"><b data-p31-ready>0/4</b><span>perfis READY</span></div>
          <div class="p31x-metric"><b data-p31-quota>—</b><span>quota restante</span></div>
        </div>
      </aside>
    </div>`;
  home.insertBefore(sec,home.firstChild);
  sec.querySelector('[data-go="live"]')?.addEventListener('click',()=>nav('live'));
  sec.querySelector('[data-go="signals"]')?.addEventListener('click',()=>nav('signals'));
  sec.querySelector('[data-go="hub"]')?.addEventListener('click',()=>{
    if(q('#p27GoHub'))q('#p27GoHub').click();
    else q('#openIntelligenceHub')?.click();
  });
}

function update(){
  const home=q('#home'),panel=q('#p31-executive-home');
  if(!home||!panel)return;
  const isHome=activeScreen()==='home';
  panel.hidden=!isHome;
  home.classList.toggle('p31-home-active',isHome);
  if(!isHome)return;

  const action=readAuthoritativeAction();
  const [mode,modeCopy]=sourceMode();
  const {ready,total}=readyInfo();
  const live=count('#liveCount'),pre=count('#preliveCount'),quota=providerQuota();

  q('[data-p31-eyebrow]',panel).textContent=action.eyebrow;
  q('[data-p31-title]',panel).textContent=action.title;
  q('[data-p31-copy]',panel).textContent=action.copy||'';
  q('[data-p31-mode]',panel).textContent=`${mode} · ${modeCopy}`;
  q('[data-p31-state]',panel).textContent=operationalState();
  q('[data-p31-live]',panel).textContent=live;
  q('[data-p31-pre]',panel).textContent=pre;
  q('[data-p31-ready]',panel).textContent=`${ready}/${total}`;
  q('[data-p31-quota]',panel).textContent=quota??'—';
  q('[data-p31-quota]',panel).classList.toggle('amber',quota!=null&&quota<=20);
  q('[data-p31-sync]',panel).textContent=getText('#lastSync','sincronizando');
  q('[data-p31-ticket]',panel).textContent=getText('#ticketExecutionBadge','aguardando');
}

function boot(){
  build();
  update();
  let busy=false;
  const schedule=()=>{if(busy)return;busy=true;setTimeout(()=>{busy=false;update()},180)};
  new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class']});
  window.addEventListener('matchintel:contingency',schedule);
  setInterval(update,4000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,350),{once:true});
else setTimeout(boot,350);
})();