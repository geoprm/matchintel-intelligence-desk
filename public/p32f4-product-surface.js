/* MATCHINTEL P32F.4 — CANONICAL PRODUCT SCHEMA BINDING
 * Presentation/read-only only.
 * Canonical Product Relay shapes:
 * - /product-output: analyses.rows + tickets.rows
 * - /product-intelligence: analysisBoard + tickets
 * Never creates/promotes tickets. Never POSTs. Never calls provider.
 */
(()=>{'use strict';
if(window.__MATCHINTEL_P32F4_PRODUCT_SURFACE__)return;
window.__MATCHINTEL_P32F4_PRODUCT_SURFACE__=true;
/* Prevent an old P32F.2 surface from booting if a stale HTML still references it. */
window.__MATCHINTEL_P32F2_PRODUCT_SURFACE__=true;

const VERSION='P32F.4';
const RELAY='http://127.0.0.1:8788';
const RELAY_TIMEOUT_MS=2400;
const CLOUD_TIMEOUT_MS=6500;
const REFRESH_MS=45000;
const PAGE_SIZE=8;
const MAX_VISIBLE=64;

const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const text=(...xs)=>xs.find(v=>typeof v==='string'&&v.trim())?.trim()||null;
const num=(...xs)=>{const v=xs.find(x=>x!==null&&x!==undefined&&x!==''&&Number.isFinite(Number(x)));return v===undefined?null:Number(v)};
const list=v=>Array.isArray(v)?v:[];
const pct=v=>{
  if(v==null||!Number.isFinite(Number(v)))return '—';
  const n=Number(v);return `${(n>0&&n<=1?n*100:n).toFixed(1)}%`;
};
const timestamp=v=>{
  if(v==null||v==='')return null;
  const n=Number(v);
  if(Number.isFinite(n)){
    const ms=n<1e12?n*1000:n;
    return Number.isFinite(new Date(ms).getTime())?new Date(ms):null;
  }
  const d=new Date(v);return Number.isFinite(d.getTime())?d:null;
};
const time=v=>{const d=timestamp(v);if(!d)return '—';try{return d.toLocaleString('pt-BR',{timeZone:'America/Bahia',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}catch{return '—'}};

let state={
  mode:'checking',source:'',payload:null,analyses:[],tickets:[],
  reportedReady:null,productMode:null,transportMode:null,error:null,at:0
};
let visible=PAGE_SIZE;
let busy=false;

function canonicalAnalyses(root){
  if(!root||typeof root!=='object')return [];
  if(Array.isArray(root?.analyses?.rows))return root.analyses.rows;
  if(Array.isArray(root?.analysisBoard))return root.analysisBoard;
  if(Array.isArray(root?.intelligence?.analysisBoard))return root.intelligence.analysisBoard;
  if(Array.isArray(root?.analyses))return root.analyses;
  if(Array.isArray(root?.analysis_feed))return root.analysis_feed;
  if(Array.isArray(root?.analysisFeed))return root.analysisFeed;
  if(Array.isArray(root?.insights))return root.insights;
  return [];
}
function canonicalTickets(root){
  if(!root||typeof root!=='object')return [];
  if(Array.isArray(root?.tickets?.rows))return root.tickets.rows;
  if(Array.isArray(root?.tickets))return root.tickets;
  if(Array.isArray(root?.intelligence?.tickets))return root.intelligence.tickets;
  if(Array.isArray(root?.product_tickets))return root.product_tickets;
  if(Array.isArray(root?.productTickets))return root.productTickets;
  return [];
}
function reportedReady(root){
  const v=num(
    root?.tickets?.ready,
    root?.summary?.readyTickets,
    root?.intelligence?.summary?.readyTickets,
    root?.ready,
    root?.ready_count,
    root?.readyCount
  );
  return v==null?null:Math.max(0,Math.trunc(v));
}
function modes(root){
  return {
    product:text(root?.mode,root?.state),
    transport:text(root?._relay?.mode,root?._relay?.relay)
  };
}
function readyDerived(tickets){
  return tickets.filter(t=>['READY','LOCKED'].includes(String(t?.status||'').toUpperCase())).length;
}
function uniqRows(rows){
  const seen=new Set(),out=[];
  for(const row of list(rows)){
    const key=text(row?.decisionId,row?.decision_id,row?.analysisId,row?.analysis_id,row?.id)
      ||JSON.stringify([
        row?.matchId,row?.match_id,row?.home,row?.away,row?.market,row?.marketLabel,
        row?.recordedAt,row?.observedAt,row?.updated_at
      ]);
    if(seen.has(key))continue;
    seen.add(key);out.push(row);
  }
  return out;
}
function normalizeAnalysis(a,i){
  const home=text(a?.home,a?.home_name,a?.homeName,a?.homeTeam?.name,a?.teams?.home?.name,a?.fixture?.teams?.home?.name);
  const away=text(a?.away,a?.away_name,a?.awayName,a?.awayTeam?.name,a?.teams?.away?.name,a?.fixture?.teams?.away?.name);
  const fixture=home&&away?`${home} × ${away}`:null;
  const title=text(a?.title,a?.label,a?.name,a?.match_name,a?.matchName,a?.fixture_name,a?.fixtureName,fixture)||`Análise ${i+1}`;
  const market=text(a?.marketLabel,a?.market_label,a?.market,a?.selection,a?.outcome,a?.best_market,a?.bestMarket);
  const level=text(a?.level,a?.classification,a?.status,a?.decision,a?.best_level,a?.bestLevel);
  const productState=text(a?.productState,a?.product_state);
  const evidenceState=text(a?.evidenceState,a?.evidence_state);
  const explanation=text(a?.explanation,a?.summary,a?.reason,a?.rationale,a?.why,a?.best_explanation,a?.bestExplanation);
  const probability=num(a?.probability,a?.model_probability,a?.modelProbability,a?.best_probability,a?.bestProbability);
  const quality=num(a?.quality,a?.data_quality,a?.dataQuality);
  const sources=num(a?.sources,a?.independent_sources,a?.independentSources,a?.sources_count,a?.sourcesCount);
  const phase=text(a?.phase,a?.state);
  const minute=num(a?.minute);
  const league=text(a?.league,a?.competition);
  const promoted=a?.promoted===true;
  const capReason=text(a?.capReason,a?.cap_reason);
  const at=a?.observedAt??a?.observed_at??a?.recordedAt??a?.recorded_at??a?.updated_at??a?.updatedAt??a?.created_at??a?.createdAt??null;
  return {title,market,level,productState,evidenceState,explanation,probability,quality,sources,phase,minute,league,promoted,capReason,at};
}
function productSummary(rows){
  const normalized=rows.map(normalizeAnalysis);
  const promoted=normalized.filter(x=>x.promoted).length;
  const observational=normalized.filter(x=>String(x.productState||'').toUpperCase()==='OBSERVATIONAL').length;
  const historical=normalized.filter(x=>String(x.productState||'').toUpperCase()==='HISTORICAL').length;
  return {promoted,observational,historical};
}

function mount(){
  let el=$('#p32f2ProductSurface');
  if(el)return el;
  const anchor=$('#dailyDecisionCenter')||$('#ticketExecutionCenter')||$('#home');
  if(!anchor)return null;
  el=document.createElement('section');
  el.id='p32f2ProductSurface';
  el.className='p32f2-product-surface p32f4-product-surface';
  el.hidden=true;
  if(anchor.id==='home')anchor.prepend(el);else anchor.insertAdjacentElement('afterend',el);
  return el;
}
function sourceMeta(){
  if(state.mode==='relay'){
    const product=state.productMode||'PRODUCT';
    const transport=state.transportMode||'LIVE_GATEWAY';
    return {
      label:`${VERSION} · ${transport} · ${product}`,
      cls:'relay',
      copy:'Contrato canônico do Product Relay. OBSERVATIONAL/HISTORICAL são exibidos como contexto, nunca como entrada promovida.'
    };
  }
  if(state.mode==='cloud')return {
    label:'CLOUD · LIFECYCLE',cls:'cloud',
    copy:'Fallback remoto com dados reais já sincronizados. Não é apresentado como equivalente ao Product Relay.'
  };
  return {label:'SEM FONTE',cls:'off',copy:'Nenhuma fonte publicou análise agora.'};
}
function render(){
  const el=mount();if(!el)return;
  if(state.mode==='checking'){el.hidden=true;return;}
  if(state.mode==='unavailable'&&!state.analyses.length){el.hidden=true;return;}
  el.hidden=false;

  const sm=sourceMeta();
  const summary=productSummary(state.analyses);
  const rows=state.analyses.slice(0,Math.min(visible,MAX_VISIBLE)).map(normalizeAnalysis);
  const ready=state.tickets.length?readyDerived(state.tickets):(state.reportedReady??0);

  const cards=rows.length?rows.map(a=>{
    const meta=[];
    if(a.market)meta.push(`<span>${esc(a.market)}</span>`);
    if(a.probability!=null)meta.push(`<span>Prob. ${esc(pct(a.probability))}</span>`);
    if(a.quality!=null)meta.push(`<span>DQ ${esc(String(a.quality))}${Number(a.quality)<=100?'%':''}</span>`);
    if(a.sources!=null)meta.push(`<span>${esc(String(a.sources))} fonte${Number(a.sources)===1?'':'s'}</span>`);
    if(a.phase)meta.push(`<span>${esc(a.phase)}${a.minute!=null?` · ${esc(String(a.minute))}'`:''}</span>`);
    if(a.league)meta.push(`<span>${esc(a.league)}</span>`);
    if(a.at)meta.push(`<span>${esc(time(a.at))}</span>`);
    const stateLabel=a.promoted?'PROMOVIDA':(a.productState||'OBSERVACIONAL');
    const stateClass=a.promoted?'promoted':'observational';
    const explanation=a.explanation||a.capReason||'Sem explicação textual publicada nesta linha.';
    return `<article class="p32f2-card p32f4-card ${stateClass}">
      <header><strong>${esc(a.title)}</strong><div class="p32f4-badges">${a.level?`<em>${esc(a.level)}</em>`:''}<span class="p32f4-state ${stateClass}">${esc(stateLabel)}</span></div></header>
      ${meta.length?`<div class="p32f2-meta">${meta.join('')}</div>`:''}
      <p${a.explanation||a.capReason?'':' class="p32f2-muted"'}>${esc(explanation)}</p>
      ${a.evidenceState?`<small class="p32f4-evidence">Evidência: ${esc(a.evidenceState)}</small>`:''}
    </article>`;
  }).join(''):'<div class="p32f2-empty">Fonte disponível, mas nenhuma análise foi publicada nesta resposta.</div>';

  const more=state.analyses.length>rows.length&&rows.length<MAX_VISIBLE;
  const statusLine=summary.promoted
    ?`${summary.promoted} promovida${summary.promoted===1?'':'s'} · ${state.analyses.length} observadas`
    :`${state.analyses.length} observadas · nenhuma promoção artificial`;

  el.innerHTML=`
    <div class="section-title p32f2-title"><h2>Product Intelligence</h2><span>${esc(sm.label)}</span></div>
    <div class="p32f2-shell">
      <div class="p32f2-head">
        <div><small>CANONICAL PRODUCT SCHEMA · READ ONLY</small><strong>${esc(statusLine)}</strong><p>${esc(sm.copy)}</p></div>
        <div class="p32f2-actions"><span class="p32f2-source ${sm.cls}">${esc(sm.label)}</span><button type="button" data-p32f4-refresh>↻ Atualizar</button></div>
      </div>
      <div class="p32f2-kpis p32f4-kpis">
        <span><small>Análises recebidas</small><b>${state.analyses.length}</b></span>
        <span><small>Promovidas</small><b>${summary.promoted}</b></span>
        <span><small>Perfis de bilhete</small><b>${state.tickets.length||'—'}</b></span>
        <span><small>READY</small><b>${ready}</b></span>
      </div>
      <div class="p32f2-grid">${cards}</div>
      <div class="p32f2-foot"><span>Exibindo ${rows.length} de ${state.analyses.length} · ordem do Relay preservada.</span>${more?'<button type="button" data-p32f4-more>Ver mais</button>':''}</div>
    </div>`;
  $('[data-p32f4-refresh]',el)?.addEventListener('click',()=>refresh(true));
  $('[data-p32f4-more]',el)?.addEventListener('click',()=>{visible=Math.min(MAX_VISIBLE,visible+PAGE_SIZE);render();});
}

async function getJson(url,timeout){
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),timeout);
  try{
    const r=await fetch(url,{method:'GET',cache:'no-store',headers:{Accept:'application/json'},signal:ctl.signal});
    if(!r.ok)throw new Error(`HTTP ${r.status}`);
    const j=await r.json();
    if(!j||typeof j!=='object')throw new Error('JSON inválido');
    return j;
  }finally{clearTimeout(timer)}
}
async function loadRelay(){
  let output=null,intel=null,ticketPayload=null,reachable=false;
  try{output=await getJson(`${RELAY}/product-output?ts=${Date.now()}`,RELAY_TIMEOUT_MS);reachable=true}catch{}

  let analyses=output?canonicalAnalyses(output):[];
  let tickets=output?canonicalTickets(output):[];
  let sourceForMode=output;

  if(!analyses.length){
    try{
      intel=await getJson(`${RELAY}/product-intelligence?ts=${Date.now()}`,RELAY_TIMEOUT_MS);
      reachable=true;
      const extra=canonicalAnalyses(intel);
      analyses=uniqRows([...analyses,...extra]);
      if(!sourceForMode)sourceForMode=intel;
    }catch{}
  }
  if(!tickets.length){
    try{
      ticketPayload=await getJson(`${RELAY}/product-tickets?ts=${Date.now()}`,RELAY_TIMEOUT_MS);
      reachable=true;
      tickets=canonicalTickets(ticketPayload);
      if(!sourceForMode)sourceForMode=ticketPayload;
    }catch{}
  }
  if(!reachable)throw new Error('Relay 8788 indisponível');

  const m=modes(sourceForMode||{});
  state={
    mode:'relay',source:'product-relay',payload:sourceForMode,
    analyses:uniqRows(analyses),tickets:list(tickets),
    reportedReady:reportedReady(output||ticketPayload||intel),
    productMode:m.product,transportMode:m.transport,error:null,at:Date.now()
  };
  try{
    const summary=productSummary(state.analyses);
    window.dispatchEvent(new CustomEvent('matchintel:p32f4',{detail:{
      mode:'relay',analyses:state.analyses.length,promoted:summary.promoted,
      tickets:state.tickets.length,ready:state.tickets.length?readyDerived(state.tickets):(state.reportedReady??0),
      productMode:state.productMode,transportMode:state.transportMode
    }}));
  }catch{}
  return true;
}
async function loadCloudFallback(){
  const c=window.MATCHINTEL_CONFIG;if(!c)return false;
  const params='select=home,away,competition,best_market,best_level,best_probability,best_explanation,data_quality,independent_sources,updated_at,provider_fetched_at&lifecycle_state=eq.ATIVO&best_explanation=not.is.null&order=updated_at.desc&limit=24';
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),CLOUD_TIMEOUT_MS);
  try{
    const r=await fetch(`${c.SUPABASE_URL}/rest/v1/matchintel_match_lifecycle?${params}`,{
      method:'GET',headers:{apikey:c.SUPABASE_KEY,Authorization:`Bearer ${c.SUPABASE_KEY}`},
      cache:'no-store',signal:ctl.signal
    });
    if(!r.ok)throw new Error(`cloud HTTP ${r.status}`);
    const rows=list(await r.json());
    if(!rows.length)return false;
    state={
      mode:'cloud',source:'lifecycle',payload:null,
      analyses:rows.map(x=>({
        home:x.home,away:x.away,market:x.best_market,level:x.best_level,
        probability:x.best_probability,explanation:x.best_explanation,
        quality:x.data_quality,sources:x.independent_sources,
        observedAt:x.updated_at||x.provider_fetched_at,productState:'CLOUD_LIFECYCLE',promoted:false
      })),
      tickets:[],reportedReady:null,productMode:'CLOUD_LIFECYCLE',transportMode:'CLOUD',
      error:null,at:Date.now()
    };
    return true;
  }finally{clearTimeout(timer)}
}
async function refresh(force=false){
  if(busy||(!force&&document.hidden))return;
  busy=true;
  try{
    try{await loadRelay();render();return}catch(e){state.error=String(e?.message||e)}
    try{if(await loadCloudFallback()){render();return}}catch(e){state.error=String(e?.message||e)}
    state={mode:'unavailable',source:'',payload:null,analyses:[],tickets:[],reportedReady:null,productMode:null,transportMode:null,error:state.error,at:Date.now()};
    render();
  }finally{busy=false}
}

window.MATCHINTEL_P32F4_CONTRACT={
  analysesFrom:canonicalAnalyses,
  ticketsFrom:canonicalTickets,
  readyFrom:reportedReady,
  modesFrom:modes
};

function boot(){
  mount();
  setTimeout(()=>refresh(true),900);
  setInterval(()=>refresh(false),REFRESH_MS);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(()=>refresh(true),250)});
  window.addEventListener('matchintel:contingency',()=>setTimeout(()=>refresh(true),400));
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
