const dcCfg=()=>window.MATCHINTEL_CONFIG||null;
const dcEsc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const dcPct=v=>v==null||!Number.isFinite(Number(v))?'—':`${Number(v).toFixed(1)}%`;
const dcOdd=v=>v==null||!Number.isFinite(Number(v))?'—':Number(v).toFixed(2);
const dcHeaders=c=>({apikey:c.SUPABASE_KEY,Authorization:`Bearer ${c.SUPABASE_KEY}`});
const dcDay=()=>{const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bahia',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const o=Object.fromEntries(p.map(x=>[x.type,x.value]));return `${o.year}-${o.month}-${o.day}`};
async function dcQ(c,table,params){const r=await fetch(`${c.SUPABASE_URL}/rest/v1/${table}?${params}`,{headers:dcHeaders(c),cache:'no-store'});if(!r.ok)throw new Error(`${table}: HTTP ${r.status}`);return r.json()}
/* P8_1_DECISION_SAFETY_GATE */
/* P11_0_2_PROVIDER_FRESHNESS */
/* P11_0_5_3_P8_FRESHNESS_AUTHORITY */
function dcIsLive(m){const s=`${m?.state||''} ${m?.phase||''}`.toUpperCase();return /\b(LIVE|ACTIVE|1H|HT|2H|ET|P|BT)\b/.test(s)&&!/\b(FT|AET|PEN)\b|FINISHED/.test(s)}
/* P31F13_TERMINAL_ARBITRATION */
function dcTerminalToken(v){return /FINISHED|FINALIZADO|HISTORICO|EXPIRADO|\bFT\b|\bAET\b|\bPEN\b|CANC|ABD|PST/.test(String(v||'').toUpperCase())}
function dcLatestObservation(m){
  const obs=Array.isArray(m?.source_matrix?.observations)?m.source_matrix.observations:[];
  return [...obs].sort((a,b)=>{
    const ta=new Date(a?.fetchedAt||a?.fetched_at||a?.observedAt||a?.timestamp||0).getTime()||0;
    const tb=new Date(b?.fetchedAt||b?.fetched_at||b?.observedAt||b?.timestamp||0).getTime()||0;
    return tb-ta;
  })[0]||null
}
function dcTerminal(m){
  const mi=m?.stats?._matchintel||{};
  const sm=m?.source_matrix||{};
  const latest=dcLatestObservation(m);
  const tokens=[
    m?.state,m?.phase,m?.lifecycle_state,
    mi?.sourceState,
    sm?.fields?.phase?.value,
    sm?.fields?.state?.value,
    latest?.phase,latest?.state,latest?.lifecycle_state,
    latest?.fields?.phase?.value,
    latest?.fields?.state?.value,
    latest?.stats?._matchintel?.sourceState
  ];
  return tokens.some(dcTerminalToken)
}
function dcScheduledAt(m){const raw=m?.stats?._matchintel?.scheduledAt||m?.source_matrix?.fields?.kickoff?.value||m?.stats?.scheduled_at||m?.stats?.fixture?.date||null;if(!raw)return null;const t=new Date(raw).getTime();return Number.isFinite(t)?t:null}
function dcKickoffTooOld(m,maxMs=4*60*60*1000){
  const t=dcScheduledAt(m);
  return t!=null&&Date.now()-t>maxMs
}
function dcOperational(m){
  if(String(m?.lifecycle_state||'').toUpperCase()!=='ATIVO')return false;
  if(dcTerminal(m))return false;
  if(dcKickoffTooOld(m))return false;
  if(dcIsLive(m))return true;
  const t=dcScheduledAt(m);
  if(t!=null){
    const delta=t-Date.now();
    if(delta<-15*60*1000||delta>14*24*60*60*1000)return false
  }
  return true
}
function dcProviderTime(m){const mi=m?.stats?._matchintel||{},sm=m?.source_matrix||{},raw=[m?.provider_fetched_at,mi.providerFetchedAt,sm.providerFetchedAt,sm.provider_fetched_at,...(Array.isArray(sm.observations)?sm.observations.flatMap(o=>[o?.fetchedAt,o?.fetched_at,o?.observedAt,o?.timestamp]):[])];const xs=raw.map(v=>new Date(typeof v==='number'&&v<1e12?v*1000:v||0).getTime()).filter(Number.isFinite);return xs.length?new Date(Math.max(...xs)).toISOString():null}
function dcFresh(m,maxMs=4*60*1000){if(dcIsLive(m)){const basis=String(m?.freshness_basis||m?.stats?._matchintel?.freshnessBasis||'').toUpperCase();if(basis!=='PROVIDER')return false}const raw=dcIsLive(m)?dcProviderTime(m):m?.updated_at;const t=new Date(raw||0).getTime();const age=Date.now()-t;return Number.isFinite(t)&&t>0&&age>=-120000&&age<=maxMs}
function dcActiveScore(m){const p=Number(m.best_probability||0),dq=Number(m.data_quality||0),pri=Number(m.priority||0),src=Math.min(3,Number(m.independent_sources||0)),conf=Number(m.conflicts||0),live=dcIsLive(m)?12:0;return p*.38+dq*.28+pri*.18+src*7+live-conf*12}
function dcWatchEligible(m){const dq=Number(m?.data_quality||0),src=Number(m?.independent_sources||0),conf=Number(m?.conflicts||0),hasRead=!!m?.best_market||Number(m?.best_probability||0)>=55;return String(m?.lifecycle_state||'ATIVO').toUpperCase()==='ATIVO'&&dcFresh(m)&&dq>=50&&src>=1&&conf===0&&(dcIsLive(m)||hasRead)}
function dcMarketLabel(m){return m.best_market||'Sem mercado validado'}
function dcTime(m){try{return new Date(dcIsLive(m)?dcProviderTime(m):m.updated_at).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}catch{return '—'}}
function dcEligible(m){return dcFresh(m)&&Number(m.data_quality||0)>=60&&Number(m.best_probability||0)>=65&&Number(m.independent_sources||0)>=1&&Number(m.conflicts||0)===0}
function dcBestIndividual(matches){return [...matches].filter(dcEligible).sort((a,b)=>dcActiveScore(b)-dcActiveScore(a))[0]||null}
function dcBestWatch(matches){return [...matches].filter(dcWatchEligible).sort((a,b)=>{const al=dcIsLive(a)?1:0,bl=dcIsLive(b)?1:0;if(al!==bl)return bl-al;return dcActiveScore(b)-dcActiveScore(a)})[0]||null}
function dcBestValue(values){return [...values].filter(v=>['STRONG_VALUE','VALUE'].includes(v.status)).sort((a,b)=>Number(b.score||0)-Number(a.score||0))[0]||null}
function dcTicketOrder(t){return ({SAFETY:0,BALANCED:1,VALUE:2,BINGO:3})[t.ticket_type]??9}
function dcReadyTickets(tickets){return [...tickets].filter(t=>['READY','LOCKED'].includes(t.status)).sort((a,b)=>dcTicketOrder(a)-dcTicketOrder(b))}
function dcRecommendedTicket(tickets){const ready=dcReadyTickets(tickets);return ready.find(t=>t.ticket_type==='SAFETY')||ready.find(t=>t.ticket_type==='BALANCED')||ready.find(t=>t.ticket_type==='VALUE')||ready[0]||null}
function dcBingo(tickets){return dcReadyTickets(tickets).find(t=>t.ticket_type==='BINGO')||null}
function dcAvoid(matches){return [...matches].filter(m=>!dcFresh(m)||Number(m.conflicts||0)>0||Number(m.data_quality||0)<50||Number(m.independent_sources||0)<1).sort((a,b)=>Number(a.data_quality||0)-Number(b.data_quality||0)).slice(0,3)}
function dcReasonAvoid(m){const r=[];if(!dcFresh(m))r.push('dado esportivo atrasado');if(Number(m.conflicts||0)>0)r.push(`${Number(m.conflicts)} conflito(s)`);if(Number(m.data_quality||0)<50)r.push(`DQ ${Number(m.data_quality||0)}%`);if(Number(m.independent_sources||0)<1)r.push('sem fonte independente');return r.join(' · ')||'dados insuficientes'}
function dcCard(title,icon,body,cls='') {return `<article class="dc-card ${cls}"><div class="dc-title"><span>${icon}</span><strong>${dcEsc(title)}</strong></div>${body}</article>`}
function dcMatchBody(m,emptyText){if(!m)return `<div class="dc-empty">${dcEsc(emptyText)}</div>`;return `<div class="dc-main"><strong>${dcEsc(m.home)} × ${dcEsc(m.away)}</strong><small>${dcEsc(m.competition||'')} · ${dcEsc(dcMarketLabel(m))}</small></div><div class="dc-kpis"><span><small>Prob.</small><b>${dcPct(m.best_probability)}</b></span><span><small>DQ</small><b>${m.data_quality==null?'—':`${Number(m.data_quality)}%`}</b></span><span><small>Fontes</small><b>${Number(m.independent_sources||0)}</b></span><span><small>Atualizado</small><b>${dcTime(m)}</b></span></div>`}
function dcValueBody(v){if(!v)return '<div class="dc-empty">Nenhum VALUE/STRONG_VALUE validado agora.</div>';return `<div class="dc-main"><strong>${dcEsc(v.home)} × ${dcEsc(v.away)}</strong><small>${dcEsc(v.market_label||v.market||'')}</small></div><div class="dc-kpis"><span><small>MatchIntel</small><b>${dcPct(v.model_probability)}</b></span><span><small>Odd feed</small><b>${dcOdd(v.observed_odds)}</b></span><span><small>Edge</small><b>${v.edge_pp==null?'—':`${Number(v.edge_pp)>=0?'+':''}${Number(v.edge_pp).toFixed(1)} p.p.`}</b></span><span><small>Status</small><b>${dcEsc(v.status)}</b></span></div>`}
function dcTicketBody(t,emptyText){if(!t)return `<div class="dc-empty">${dcEsc(emptyText)}</div>`;const legs=Array.isArray(t.selections)?t.selections.length:Number(t.legs||0);return `<div class="dc-main"><strong>${dcEsc(t.title||t.ticket_type)}</strong><small>${legs} pernas · ${dcEsc(t.status)}</small></div><div class="dc-kpis"><span><small>Prob. comb.</small><b>${dcPct(t.combined_probability)}</b></span><span><small>Odd justa</small><b>${dcOdd(t.fair_odds)}</b></span><span><small>Odd observ.</small><b>${dcOdd(t.observed_odds)}</b></span><span><small>DQ</small><b>${t.data_quality==null?'—':`${Number(t.data_quality)}%`}</b></span></div>`}
function dcAvoidBody(rows){if(!rows.length)return '<div class="dc-empty">Nenhum jogo ativo marcado para evitar por baixa qualidade/conflito.</div>';return `<div class="dc-avoid-list">${rows.map(m=>`<div><strong>${dcEsc(m.home)} × ${dcEsc(m.away)}</strong><small>${dcEsc(dcReasonAvoid(m))}</small></div>`).join('')}</div>`}
function dcReadiness(tickets,history){const by=Object.fromEntries(tickets.map(t=>[t.ticket_type,t]));const meta=[['SAFETY','Segurança','🛡️'],['BALANCED','Equilíbrio','⚖️'],['VALUE','Valor','🔥'],['BINGO','Bingo','🎯']];const f=Number(history?.fixtures||0);return `<div class="dc-readiness">${meta.map(([k,n,i])=>{const t=by[k];const ready=t&&['READY','LOCKED','SETTLED'].includes(t.status);const status=ready?t.status:(f<80?'AQUECENDO':(t?.status||'ANALISANDO'));return `<span class="${ready?'ready':''}"><b>${i} ${n}</b><small>${dcEsc(status)}</small></span>`}).join('')}</div>`}
async function dcLoad(){const c=dcCfg(),el=document.querySelector('#dailyDecisionCenter');if(!el)return;if(!c){setTimeout(dcLoad,900);return}try{const day=dcDay();const [matches,values,tickets,hx]=await Promise.all([dcQ(c,'matchintel_match_lifecycle','select=*&lifecycle_state=eq.ATIVO&order=updated_at.desc&limit=500'),dcQ(c,'matchintel_value_opportunities',`select=*&opportunity_day=eq.${day}&status=in.(STRONG_VALUE,VALUE,WATCH_VALUE)&order=score.desc&limit=40`),dcQ(c,'matchintel_daily_tickets',`select=*&ticket_day=eq.${day}&order=ticket_type.asc`),dcQ(c,'matchintel_history_progress','select=*&limit=1')]);const rawHistory=hx[0]||{},ticketHist=tickets.map(t=>t?.metadata?.history||{}),ticketFixtures=Math.max(0,...ticketHist.map(x=>Number(x?.fixtures||0))),ticketDepth=Math.max(0,...ticketHist.map(x=>Number(x?.backfilledDays??x?.backfilled_days??0))),history={...rawHistory,fixtures:Number(rawHistory.fixtures||0)>0?Number(rawHistory.fixtures):ticketFixtures,backfilled_days:Number(rawHistory.backfilled_days||0)>0?Number(rawHistory.backfilled_days):ticketDepth},current=matches.filter(dcOperational),excluded=matches.length-current.length;const best=dcBestIndividual(current),watch=dcBestWatch(current),value=dcBestValue(values),rec=dcRecommendedTicket(tickets),bingo=dcBingo(tickets),avoid=dcAvoid(current);const badge=document.querySelector('#dailyDecisionBadge');if(badge)badge.textContent=`SHADOW · ${current.length} atuais · ${excluded} encerrados filtrados · base ${Number(history.fixtures||0)}`;el.innerHTML=`<div class="dc-hero"><div><small>P8 · DAILY DECISION CENTER</small><strong>${best||value||rec?'Leitura operacional do dia':'Aguardando base e sinais elegíveis'}</strong><span>Nenhuma entrada é criada para preencher espaço. Critérios e dados ausentes permanecem explícitos.</span></div><span class="dc-shadow">SHADOW</span></div>${dcReadiness(tickets,history)}<div class="dc-grid">${dcCard('Melhor oportunidade individual','⭐',dcMatchBody(best,'Nenhuma oportunidade individual atingiu probabilidade ≥65%, DQ ≥60 e zero conflitos.'),'best')}${dcCard('Melhor jogo para acompanhar','◉',dcMatchBody(watch,'Nenhum jogo qualificado agora · exige DQ ≥50, fonte independente, zero conflitos, freshness válida e leitura mínima quando pré-live.'),'watch')}${dcCard('Melhor value','🔥',dcValueBody(value),'value')}${dcCard('Bilhete recomendado','🎫',dcTicketBody(rec,'Nenhum bilhete Segurança/Equilíbrio/Valor está READY.'),'ticket')}${dcCard('Bingo do dia','🎯',dcTicketBody(bingo,'Bingo ainda não liberado pelo motor.'),'bingo')}${dcCard('Jogos a evitar','⛔',dcAvoidBody(avoid),'avoid')}</div><p class="dc-note">Centro de decisão = síntese do estado atual do MatchIntel. Não altera probabilidades, não cria odds e não libera bilhete sem passar pelos módulos originais.</p>`;}catch(e){el.innerHTML=`<div class="dc-empty">Daily Decision Center indisponível · ${dcEsc(e.message)}</div>`}}
window.addEventListener('DOMContentLoaded',()=>{dcLoad();setInterval(dcLoad,30000)});
