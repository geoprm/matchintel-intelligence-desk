/* MATCHINTEL P31F — ticket truth inspector / presentation-only */
(()=>{
'use strict';
if(window.__MATCHINTEL_P31F__)return;window.__MATCHINTEL_P31F__=true;
const q=(s,r=document)=>r.querySelector(s),qa=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const day=()=>{const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bahia',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()),o=Object.fromEntries(p.map(x=>[x.type,x.value]));return `${o.year}-${o.month}-${o.day}`};
const C=()=>window.MATCHINTEL_CONFIG||null,H=c=>({apikey:c.SUPABASE_KEY,Authorization:`Bearer ${c.SUPABASE_KEY}`});
async function ask(c,t,p){const r=await fetch(`${c.SUPABASE_URL}/rest/v1/${t}?${p}`,{headers:H(c),cache:'no-store',signal:AbortSignal.timeout(7000)});if(!r.ok)throw new Error(`${t}: HTTP ${r.status}`);return r.json()}
const num=v=>Number.isFinite(Number(v))?Number(v):0;
function ensure(){
 const center=q('#ticketExecutionCenter');if(!center)return null;
 let el=q('#p31fTicketTruth');if(el)return el;
 el=document.createElement('section');el.id='p31fTicketTruth';
 center.parentNode.insertBefore(el,center);return el;
}
function profileMeta(t){
 const p=t?.metadata?.profile||{},h=t?.metadata?.history||{};
 const obs=num(t?.metadata?.observedOddsLegs),pos=num(t?.metadata?.positiveValueLegs);
 const minP=p.minP!=null?Math.round(num(p.minP)*100):null,minQ=p.minQ!=null?num(p.minQ):null;
 let extra=[];if(minP!=null)extra.push(`P≥${minP}%`);if(minQ!=null)extra.push(`DQ≥${minQ}`);if(p.legs)extra.push(`${p.legs} pernas`);if(p.requireObserved)extra.push(`odd real obrigatória`);if(p.minEdgePP)extra.push(`edge≥${p.minEdgePP} p.p.`);
 return {type:t.ticket_type,status:t.status||'—',sample:num(t.sample_size),obs,pos,history:num(h.fixtures),desc:extra.join(' · ')}
}
function stateText(d){
 if(d.ready>0)return {state:'READY',cls:'ready',title:`${d.ready} perfil${d.ready>1?'s':''} liberado${d.ready>1?'s':''}`,copy:'Há perfil READY/LOCKED. Revise os critérios no Ticket Release antes de qualquer execução.'};
 if(d.audit<d.required)return {state:'BLOQUEADO POR AMOSTRA',cls:'',title:`Amostra auditável ${d.audit}/${d.required}`,copy:'A base bruta já é grande, mas o gate não usa simplesmente o número total de fixtures. Ele exige previsões auditáveis anteriores ao evento, sem duplicata e sem lookahead.'};
 if(d.promotions===0)return {state:'SEM PROMOÇÃO',cls:'',title:`${d.candidates} regras testadas · 0 promovidas`,copy:'O replay ainda não aprovou uma regra. Forçar bilhete aqui quebraria o gate de calibração.'};
 return {state:'AGUARDANDO PERFIL',cls:'',title:'Perfis ainda não atingiram READY',copy:'Os critérios do composer continuam ativos e não serão afrouxados pela camada visual.'};
}
function tone(v,target,reverse=false){if(reverse)return v<=target?'good':v<=target*1.5?'warn':'bad';return v>=target?'good':v>=target*.6?'warn':'bad'}
function annotateCards(d){
 const by=Object.fromEntries(d.profiles.map(x=>[x.type,x]));
 for(const card of qa('#ticketExecutionCenter .p10-card')){
  const name=(q('header b',card)?.textContent||'').trim().toLowerCase();
  const type=name.includes('seguran')?'SAFETY':name.includes('equil')?'BALANCED':name.includes('valor')?'VALUE':name.includes('bingo')?'BINGO':null;
  if(!type||!by[type])continue;
  const p=by[type],wait=q('.p10-w',card);if(!wait)continue;
  let reason=`Amostra auditável global ${d.audit}/${d.required}; este perfil está ${esc(p.status)} com amostra ${p.sample}.`;
  if(type==='VALUE'&&p.obs===0)reason+=` VALUE também está sem pernas com odd observada elegível.`;
  let box=q('.p31f-ticket-reason',card);if(!box){box=document.createElement('div');box.className='p31f-ticket-reason';wait.appendChild(box)}
  box.innerHTML=`<b>Por que ainda não liberou:</b> ${reason}`;
 }
}
function render(el,d){
 const st=stateText(d),profiles=d.profiles;
 el.innerHTML=`<div class="p31f-truth-head"><div><small>P31F · TICKET TRUTH</small><strong>Por que os bilhetes ainda não aparecem</strong><p>Leitura direta dos estados do histórico, replay e composer. Esta camada não cria palpites nem afrouxa thresholds.</p></div><span class="p31f-truth-state ${st.cls}">${esc(st.state)}</span></div>
 <div class="p31f-gates">
  <div class="p31f-gate good"><small>Base histórica bruta</small><b>${d.fixtures}</b><span>marco 80 já superado</span></div>
  <div class="p31f-gate ${tone(d.depth,35)}"><small>Cobertura temporal</small><b>${d.depth}/35</b><span>dias preenchidos</span></div>
  <div class="p31f-gate ${tone(d.audit,d.required)}"><small>Amostra auditável</small><b>${d.audit}/${d.required}</b><span>após higiene do replay</span></div>
  <div class="p31f-gate ${d.wf>0?'info':'bad'}"><small>Walk-forward</small><b>${d.wf}</b><span>previsões cronológicas</span></div>
  <div class="p31f-gate ${d.promotions>0?'good':'warn'}"><small>Promoções</small><b>${d.promotions}/${d.candidates}</b><span>regras aprovadas</span></div>
  <div class="p31f-gate ${d.quota>20?'info':'warn'}"><small>Quota provider</small><b>${d.quota??'—'}</b><span>${d.quota<=20?'reserva crítica':'disponível'}</span></div>
 </div>
 <div class="p31f-blockers"><div class="p31f-blocker-main"><small>Bloqueador principal</small><strong>${esc(st.title)}</strong><p>${esc(st.copy)}</p><p>Hoje: ${d.valueTotal} oportunidades VALUE, ${d.auditRaw} liquidados brutos, ${d.audit} auditáveis e ${d.postExcluded} pós-evento excluídos. O sistema está recusando preencher espaço — isso é comportamento deliberado, não ausência de UI.</p></div>
 <div class="p31f-profile-box"><small>Perfis do composer</small><div class="p31f-profile-list">${profiles.map(p=>`<span><b>${esc(p.type)} · ${esc(p.status)}</b><em>${esc(p.desc||'sem critérios publicados')}</em></span>`).join('')}</div></div></div>`;
 annotateCards(d);
}
async function load(){
 const c=C(),el=ensure();if(!el||!c)return setTimeout(load,900);
 try{
  const [tickets,hx,bt,vals]=await Promise.all([
   ask(c,'matchintel_daily_tickets',`select=*&ticket_day=eq.${day()}&order=ticket_type.asc`),
   ask(c,'matchintel_history_progress','select=*&limit=1'),
   ask(c,'matchintel_backtest_runs','select=generated_at,sample_state,promotion_state,candidate_count,promotion_count,summary&order=generated_at.desc&limit=1'),
   ask(c,'matchintel_value_opportunities',`select=status&opportunity_day=eq.${day()}`)
  ]);
  const h=hx[0]||{},b=bt[0]||{},s=b.summary||{},sq=s.source_quality||{},meta=s.metadata||{};
  const minTxt=String(meta.candidate_minimum||'120 total / 80 train / 36 validation'),mm=minTxt.match(/(\d+)\s*total/i),required=mm?num(mm[1]):120;
  const profiles=tickets.map(profileMeta),ready=tickets.filter(t=>['READY','LOCKED'].includes(String(t.status).toUpperCase())).length;
  render(el,{profiles,ready,fixtures:num(h.fixtures),depth:num(h.backfilled_days),wf:num(s?.walk_forward?.prediction_count||h.walkforward_predictions),candidates:num(b.candidate_count||h.candidate_count),promotions:num(b.promotion_count||h.promotion_count),audit:num(sq.audit_eligible),auditRaw:num(sq.raw_settled),postExcluded:num(sq.post_event_excluded),required,quota:h.quota_daily_remaining==null?null:num(h.quota_daily_remaining),valueTotal:vals.length});
 }catch(e){el.innerHTML=`<div class="p31f-truth-head"><div><small>P31F · TICKET TRUTH</small><strong>Diagnóstico indisponível</strong><p>${esc(e.message)}</p></div></div>`}
}
window.addEventListener('DOMContentLoaded',()=>{setTimeout(load,700);setInterval(load,30000)});
})();