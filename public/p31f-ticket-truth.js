/* MATCHINTEL P31F.2.1 — Ticket Truth Data Binding Recovery / presentation-only */
(()=>{
'use strict';
if(window.__MATCHINTEL_P31F1__)return;
window.__MATCHINTEL_P31F1__=true;

const q=(s,r=document)=>r.querySelector(s),qa=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const num=v=>Number.isFinite(Number(v))?Number(v):0;
const day=()=>{
  const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bahia',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const o=Object.fromEntries(p.map(x=>[x.type,x.value]));
  return `${o.year}-${o.month}-${o.day}`;
};

function config(){return window.MATCHINTEL_CONFIG||null}
function headers(c){return {apikey:c.SUPABASE_KEY,Authorization:`Bearer ${c.SUPABASE_KEY}`}}
async function ask(c,table,params){
  const ctl=new AbortController();
  const timer=setTimeout(()=>ctl.abort(),8000);
  try{
    const r=await fetch(`${c.SUPABASE_URL}/rest/v1/${table}?${params}`,{
      headers:headers(c),cache:'no-store',signal:ctl.signal
    });
    if(!r.ok)throw new Error(`${table}: HTTP ${r.status}`);
    return await r.json();
  } finally { clearTimeout(timer) }
}

function mount(){
  let el=q('#p31fTicketTruth');
  if(el)return el;
  const center=q('#ticketExecutionCenter');
  if(!center)return null;
  el=document.createElement('section');
  el.id='p31fTicketTruth';
  el.innerHTML='<div class="p31f-truth-head"><div><small>P31F.2.1 · TICKET TRUTH</small><strong>Carregando diagnóstico dos bilhetes…</strong><p>Consultando histórico, replay e composer.</p></div><span class="p31f-truth-state">CARREGANDO</span></div>';
  center.parentNode.insertBefore(el,center);
  return el;
}

function profileMeta(t){
  const p=t?.metadata?.profile||{},h=t?.metadata?.history||{};
  const obs=num(t?.metadata?.observedOddsLegs),pos=num(t?.metadata?.positiveValueLegs);
  const minP=p.minP!=null?Math.round(num(p.minP)*100):null,minQ=p.minQ!=null?num(p.minQ):null;
  const extra=[];
  if(minP!=null)extra.push(`P≥${minP}%`);
  if(minQ!=null)extra.push(`DQ≥${minQ}`);
  if(p.legs)extra.push(`${p.legs} pernas`);
  if(p.requireObserved)extra.push('odd real obrigatória');
  if(p.minEdgePP)extra.push(`edge≥${p.minEdgePP} p.p.`);
  return {type:t.ticket_type,status:t.status||'—',sample:num(t.sample_size),obs,pos,history:num(h.fixtures),desc:extra.join(' · ')};
}

function stateText(d){
  if(d.ready>0)return {state:'READY',cls:'ready',title:`${d.ready} perfil${d.ready>1?'s':''} liberado${d.ready>1?'s':''}`,copy:'Há perfil READY/LOCKED. Revise os critérios no Ticket Release antes de qualquer execução.'};
  if(d.audit<d.required)return {state:'BLOQUEADO POR AMOSTRA',cls:'',title:`Amostra auditável ${d.audit}/${d.required}`,copy:'A base bruta já é grande, mas o gate exige previsões auditáveis anteriores ao evento, sem duplicata e sem lookahead.'};
  if(d.promotions===0)return {state:'SEM PROMOÇÃO',cls:'',title:`${d.candidates} regras testadas · 0 promovidas`,copy:'O replay ainda não aprovou uma regra. Forçar bilhete aqui quebraria o gate de calibração.'};
  return {state:'AGUARDANDO PERFIL',cls:'',title:'Perfis ainda não atingiram READY',copy:'Os critérios do composer continuam ativos e não serão afrouxados pela camada visual.'};
}
function tone(v,target){return v>=target?'good':v>=target*.6?'warn':'bad'}

function annotateCards(d){
  const by=Object.fromEntries(d.profiles.map(x=>[x.type,x]));
  for(const card of qa('#ticketExecutionCenter .p10-card')){
    const name=(q('header b',card)?.textContent||'').trim().toLowerCase();
    const type=name.includes('seguran')?'SAFETY':name.includes('equil')?'BALANCED':name.includes('valor')?'VALUE':name.includes('bingo')?'BINGO':null;
    if(!type||!by[type])continue;
    const p=by[type],wait=q('.p10-w',card)||card;
    let reason=`Amostra auditável global ${d.audit}/${d.required}; perfil ${p.status}, amostra ${p.sample}.`;
    if(type==='VALUE'&&p.obs===0)reason+=' VALUE sem pernas com odd observada elegível.';
    let box=q('.p31f-ticket-reason',card);
    if(!box){box=document.createElement('div');box.className='p31f-ticket-reason';wait.appendChild(box)}
    box.innerHTML=`<b>Por que ainda não liberou:</b> ${esc(reason)}`;
  }
}

function render(el,d){
  const st=stateText(d),profiles=d.profiles;
  el.innerHTML=`<div class="p31f-truth-head"><div><small>P31F.2.1 · TICKET TRUTH</small><strong>Por que os bilhetes ainda não aparecem</strong><p>Leitura direta dos estados do histórico, replay e composer. Esta camada não cria palpites nem afrouxa thresholds.</p></div><span class="p31f-truth-state ${st.cls}">${esc(st.state)}</span></div>
  <div class="p31f-gates">
    <div class="p31f-gate good"><small>Base histórica bruta</small><b>${d.fixtures}</b><span>volume armazenado</span></div>
    <div class="p31f-gate ${tone(d.depth,35)}"><small>Cobertura temporal</small><b>${d.depth}/35</b><span>dias preenchidos</span></div>
    <div class="p31f-gate ${tone(d.audit,d.required)}"><small>Amostra auditável</small><b>${d.audit}/${d.required}</b><span>após higiene do replay</span></div>
    <div class="p31f-gate ${d.wf>0?'info':'bad'}"><small>Walk-forward</small><b>${d.wf}</b><span>previsões cronológicas</span></div>
    <div class="p31f-gate ${d.promotions>0?'good':'warn'}"><small>Promoções</small><b>${d.promotions}/${d.candidates}</b><span>regras aprovadas</span></div>
    <div class="p31f-gate ${d.quota!=null&&d.quota>20?'info':'warn'}"><small>Quota provider</small><b>${d.quota??'—'}</b><span>${d.quota!=null&&d.quota<=20?'reserva crítica':'disponível'}</span></div>
  </div>
  <div class="p31f-blockers">
    <div class="p31f-blocker-main"><small>Bloqueador principal</small><strong>${esc(st.title)}</strong><p>${esc(st.copy)}</p><p>Hoje: ${d.valueTotal} oportunidades VALUE, ${d.auditRaw} liquidados brutos, ${d.audit} auditáveis e ${d.postExcluded} pós-evento excluídos.</p></div>
    <div class="p31f-profile-box"><small>Perfis do composer</small><div class="p31f-profile-list">${profiles.map(p=>`<span><b>${esc(p.type)} · ${esc(p.status)}</b><em>${esc(p.desc||'sem critérios publicados')}</em></span>`).join('')}</div></div>
  </div>`;
  annotateCards(d);
}

function renderError(el,e){
  el.innerHTML=`<div class="p31f-truth-head"><div><small>P31F.2.1 · TICKET TRUTH</small><strong>Diagnóstico carregado parcialmente</strong><p>${esc(e?.message||String(e))}</p></div><span class="p31f-truth-state">ERRO VISÍVEL</span></div>`;
}

async function load(){
  const el=mount();
  if(!el)return setTimeout(load,600);
  const c=config();
  if(!c){
    el.innerHTML='<div class="p31f-truth-head"><div><small>P31F.2.1 · TICKET TRUTH</small><strong>Aguardando configuração do app…</strong><p>O painel tentará novamente automaticamente.</p></div><span class="p31f-truth-state">AGUARDANDO</span></div>';
    return setTimeout(load,700);
  }
  try{
    const [tickets,hx,bt,vals,sys]=await Promise.all([
      ask(c,'matchintel_daily_tickets',`select=*&ticket_day=eq.${day()}&order=ticket_type.asc`),
      ask(c,'matchintel_history_progress','select=*&limit=1'),
      ask(c,'matchintel_backtest_runs','select=generated_at,sample_state,promotion_state,candidate_count,promotion_count,summary&order=generated_at.desc&limit=1'),
      ask(c,'matchintel_value_opportunities',`select=status&opportunity_day=eq.${day()}`),
      ask(c,'matchintel_system_status','select=id,quota_daily_remaining,last_sync_at&id=eq.main&limit=1').catch(()=>[])
    ]);
    const h=hx[0]||{},system=sys[0]||{},b=bt[0]||{},s=b.summary||{},sq=s.source_quality||{},meta=s.metadata||{};
    const minTxt=String(meta.candidate_minimum||'120 total / 80 train / 36 validation');
    const mm=minTxt.match(/(\d+)\s*total/i),required=mm?num(mm[1]):120;
    const profiles=tickets.map(profileMeta);
    const ready=tickets.filter(t=>['READY','LOCKED'].includes(String(t.status).toUpperCase())).length;

    // P31F.2.1 — fallbacks publicados para Preview/RLS
    const ticketHist=tickets.map(t=>t?.metadata?.history||{});
    const ticketFixtures=Math.max(0,...ticketHist.map(x=>num(x.fixtures)));
    const ticketDepth=Math.max(0,...ticketHist.map(x=>num(x.backfilledDays??x.backfilled_days)));
    const backtestFixtures=num(s?.walk_forward?.fixture_count||s?.fixture_count);
    const providerPill=qa('#statusPills .pill').map(x=>x.textContent||'').find(x=>/provider/i.test(x))||'';
    const pillMatch=providerPill.match(/(\d+)\s*$/);
    const pillQuota=pillMatch?num(pillMatch[1]):null;
    const fixtures=Math.max(num(h.fixtures),ticketFixtures,backtestFixtures);
    const depth=Math.max(num(h.backfilled_days),ticketDepth);
    const quotaRaw=h.quota_daily_remaining??system.quota_daily_remaining??pillQuota;
    const quota=quotaRaw==null?null:num(quotaRaw);
    render(el,{
      profiles,ready,fixtures,depth,
      wf:num(s?.walk_forward?.prediction_count||h.walkforward_predictions),
      candidates:num(b.candidate_count||h.candidate_count),
      promotions:num(b.promotion_count||h.promotion_count),
      audit:num(sq.audit_eligible),auditRaw:num(sq.raw_settled),
      postExcluded:num(sq.post_event_excluded),required,
      quota,
      valueTotal:vals.length
    });
  }catch(e){renderError(el,e)}
}

function boot(){
  mount();
  load();
  setInterval(load,30000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});
else boot();
})();