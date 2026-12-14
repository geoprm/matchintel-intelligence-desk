import {groupLiveFixtures} from "./sport-fixture-link.mjs";
import {agendaKey,agendaTransition,agendaKickoff,renderAgendaGame} from "./sport-agenda.mjs";
import {bindLocalQuestions} from "./sport-questions.mjs";
import {retainDnaSamples,describeDna} from "./sport-dna.mjs";
import {loadLiveDesk,fetchCloudFixtures,fetchFixtureMeasurement,mergeConflictEvidence,fetchCloudAgenda,agendaOffset,canReadFixture,LIVE_STATS_FAILURE_MS} from "./central-live-source.mjs";
import {renderCentral} from "./central-partida.mjs";
import {renderSport,sportEnabled,bindSportTabs,groupSportAgenda,radarSearchActive,searchSportFixtures,sportMatchCard,disposeDnaPlot,bindDnaPlot,bindGptHandoff} from "./sport-science.mjs";
import {cases as centralCases} from "./central-replays.mjs";

const SUPABASE_URL = "https://tkzfkkqcgmzqjfcokrws.supabase.co";
const SUPABASE_KEY = "sb_publishable_8l70j1YfLAOdNn2auEBYXA_tue5rP9T";
const headers = { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` };
window.MATCHINTEL_CONFIG={SUPABASE_URL,SUPABASE_KEY};
const state = { matches:[], signals:[], events:[], status:null, lifecycleSummary:{}, liveFilter:"all", signalFilter:"all", evidence:[], preliveVisible:8 };
/* P6_2_ACTIVE_MATCH_LIFECYCLE */

const $ = (s)=>document.querySelector(s);
const $$=(s)=>[...document.querySelectorAll(s)];
// The installed Desk launches at /. Keep the explicit classic URL as a reversible fallback.
const sport=sportEnabled(location.search,{defaultEnabled:true});
document.documentElement.classList.toggle("sport-science",sport);
const esc=(s)=>String(s??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
/* P11_0_5_3_SETTLED_EMPTY */
const empty=(title,body)=>`<div class="empty settled-empty"><h3>${esc(title)}</h3><p>${esc(body)}</p></div>`;
const fmtTime=(d)=>{try{return new Date(d).toLocaleString("pt-BR",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"})}catch{return "—"}};
const minuteLabel=(m,phase)=>m!=null?`${m}'`:(phase||"—");
/* P11_0_5_3_APP_LIVE_TRUTH */
const isLive=(m)=>{const s=`${m?.state||""} ${m?.phase||""}`.toUpperCase();return /\b(LIVE|1H|HT|2H|ET|P|BT)\b/.test(s)&&!/\b(FT|AET|PEN)\b|FINISHED/.test(s)};
/* P11_0_4_PRELIVE_TRUTH_GATE */
const PRELIVE_GRACE_MS=15*60*1000;
const PRELIVE_MAX_AHEAD_MS=14*24*60*60*1000;
const validPreliveKickoff=(m)=>{const raw=scheduledAt(m);if(!raw)return false;const t=new Date(raw).getTime();if(!Number.isFinite(t))return false;const d=t-Date.now();return d>=-PRELIVE_GRACE_MS&&d<=PRELIVE_MAX_AHEAD_MS};
const isPrelive=(m)=>{
  const s=String(m.state||m.phase||"").toUpperCase();
  const ls=String(m.lifecycle_state||"").toUpperCase();
  if(ls&&ls!=="ATIVO")return false;
  if(isLive(m)||/[FCA]T|FINISHED|CANC|ABD|PST/i.test(s))return false;
  const pre=["PRELIVE","PRE","NS","TBD","SCHEDULED","WATCH","UPCOMING"].includes(s)||!!scheduledAt(m);
  return pre&&validPreliveKickoff(m);
};
/* P11_0_3_PRELIVE_KICKOFF_BRASILIA */
const scheduledAt=(m)=>{const raw=m?.stats?._matchintel?.scheduledAt||m?.source_matrix?.fields?.kickoff?.value||m?.stats?.scheduled_at||m?.stats?.fixture?.date||null;if(!raw)return null;const d=new Date(raw),y=d.getUTCFullYear();return Number.isFinite(d.getTime())&&y>=2020&&y<=2100?d.toISOString():null};
const scheduledClock=(m)=>{const d=scheduledAt(m);if(!d)return "—";try{return new Intl.DateTimeFormat("pt-BR",{timeZone:"America/Sao_Paulo",hour:"2-digit",minute:"2-digit",hour12:false}).format(new Date(d))}catch{return "—"}};
const scheduledMeta=(m)=>{const d=scheduledAt(m);if(!d)return "horário pendente";try{return new Intl.DateTimeFormat("pt-BR",{timeZone:"America/Sao_Paulo",day:"2-digit",month:"2-digit"}).format(new Date(d))+" · Brasília"}catch{return "horário pendente"}};
const scheduledLabel=(m)=>scheduledClock(m);
/* P11_0_4_CLIENT_CANONICAL_IDENTITY */
function clientIdentityToken(s){return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim().replace(/\s+/g,"_")}
function clientPairKey(m){return `${clientIdentityToken(m?.home)}::${clientIdentityToken(m?.away)}`}
function clientKickoffMs(m){const raw=scheduledAt(m);if(!raw)return null;const t=new Date(raw).getTime();return Number.isFinite(t)?t:null}
function clientSameFixture(a,b){const ta=clientKickoffMs(a),tb=clientKickoffMs(b);if(ta==null)return true;if(tb==null)return false;return Math.abs(ta-tb)<=6*60*60*1000}
function canonicalizeClientMatches(rows){
  const officialByPair=new Map(),official=new Set();
  for(const m of rows){const isOfficial=!!m?.provider_match_id||String(m?.match_key||"").startsWith("api:");if(!isOfficial)continue;official.add(m);const k=clientPairKey(m);if(!officialByPair.has(k))officialByPair.set(k,[]);officialByPair.get(k).push(m)}
  const out=[],seen=new Set();
  for(const m of rows){
    const isOfficial=official.has(m),pair=clientPairKey(m);
    if(!isOfficial){
      const canon=(officialByPair.get(pair)||[]).find(o=>clientSameFixture(m,o));
      if(canon)continue;
      if(String(m?.lifecycle_state||"").toUpperCase()==="ATIVO"&&!validPreliveKickoff(m)&&!isLive(m))continue;
    }
    const key=isOfficial?`official:${m.provider_match_id||m.match_key}`:`alias:${pair}|${scheduledAt(m)||""}|${m.lifecycle_state||""}`;
    if(seen.has(key))continue;seen.add(key);out.push(m);
  }
  return out;
}
/* P4A3_FEATURED_PRELIVE */
function isFinishedMatch(m){
  const s=`${m?.state||""} ${m?.phase||""}`.toUpperCase();
  return /FINISHED|\bFT\b|\bAET\b|\bPEN\b/.test(s);
}
function preliveScore(m){
  const level=String(m?.best_level||"").toLowerCase();
  const levelBoost=/elite/.test(level)?30:/forte/.test(level)?22:/monitorar/.test(level)?10:0;
  const prob=Number.isFinite(Number(m?.best_probability))?Math.max(0,Math.min(100,Number(m.best_probability))):0;
  const dq=Number.isFinite(Number(m?.data_quality))?Math.max(0,Math.min(100,Number(m.data_quality))):0;
  const pri=Number.isFinite(Number(m?.priority))?Math.max(0,Math.min(100,Number(m.priority))):0;
  const src=Math.max(0,Math.min(3,Number(m?.independent_sources||0)))*10;
  const signalBoost=state.signals.some(s=>s.match_key===m.match_key&&isFreshSignal(s))?15:0;
  return levelBoost+prob*.25+dq*.25+pri*.15+src+signalBoost;
}
function isFeaturedPrelive(m){
  if(!isPrelive(m))return false;
  const level=String(m?.best_level||"").toLowerCase();
  const p=Number(m?.best_probability),dq=Number(m?.data_quality),src=Number(m?.independent_sources||0);
  return /elite|forte/.test(level)||(Number.isFinite(p)&&Number.isFinite(dq)&&p>=68&&dq>=60)||src>=2||preliveScore(m)>=65;
}
function preliveSort(a,b){
  const af=isFeaturedPrelive(a)?1:0,bf=isFeaturedPrelive(b)?1:0;
  if(af!==bf)return bf-af;
  const sd=preliveScore(b)-preliveScore(a);if(Math.abs(sd)>.01)return sd;
  return new Date(scheduledAt(a)||"2999-01-01")-new Date(scheduledAt(b)||"2999-01-01");
}
function preliveOperationalLabel(m){return isFeaturedPrelive(m)?"DESTAQUE":"RASTREANDO"}
function statValue(m,v){
  if(isPrelive(m)||v==null)return "—";
  if(Array.isArray(v)){
    if(!v.length||v.every(x=>x==null))return "—";
    return v.map(x=>x==null?"—":String(x)).join("–");
  }
  if(typeof v==="object"){
    const h=v.home??v[0],a=v.away??v[1];
    if(h==null&&a==null)return "—";
    return `${h??"—"}–${a??"—"}`;
  }
  return String(v);
}
function qualityLabel(m){return m?.data_quality==null?"—":`${Number(m.data_quality)}%`}
function qualityWidth(m){return m?.data_quality==null?0:Math.max(0,Math.min(100,Number(m.data_quality)||0))}
/* P8_1_MATCH_SEMANTIC_SAFETY */
function lifecycleState(m){return String(m?.lifecycle_state||'').toUpperCase()}
function lifecycleFinished(m){return ['FINALIZADO','HISTORICO'].includes(lifecycleState(m))||isFinishedMatch(m)}
function lifecycleExpired(m){return lifecycleState(m)==='EXPIRADO'}
function semanticStatusLabel(m){if(lifecycleFinished(m))return `FINALIZADO · ${String(m?.phase||'FT').toUpperCase()}`;if(lifecycleExpired(m))return 'EXPIRADO';if(isPrelive(m))return preliveOperationalLabel(m);return m?.radar_state||m?.state||'ATIVO'}
function qualifiedProbability(m){const p=Number(m?.best_probability),dq=Number(m?.data_quality||0),src=Number(m?.independent_sources||0),conf=Number(m?.conflicts||0);if(lifecycleFinished(m)||lifecycleExpired(m))return null;if(!Number.isFinite(p)||dq<50||src<1||conf>0||!m?.best_market)return null;return Math.max(0,Math.min(100,p))}
function rawProbabilityNote(m){const p=Number(m?.best_probability);if(!Number.isFinite(p))return '';const market=m?.best_market?` · ${esc(m.best_market)}`:'';const reason=lifecycleFinished(m)?'histórica':lifecycleExpired(m)?'expirada':'não qualificada';return `<p class="note raw-estimate">Estimativa bruta ${reason}: <strong>${Math.round(p)}%</strong>${market} · NÃO AUDITÁVEL / NÃO PROMOVIDA</p>`}
function qualifiedBestLevel(m){return qualifiedProbability(m)==null?'Não qualificada':(m?.best_level||'Neutro')}


const P0_VERSION="p0-freshness-v1.2";
const P1_VERSION="p1-push-v1.0.1";
const P2_VERSION="p2-autonomous-radar-v1.0";
const VAPID_PUBLIC_KEY="BGkTAjIEZvyAPrDWGUJzGseRpN0b4YtVbJ0kBzxrlpKdKUdU0Jz7Jf4su60c3iD9v1oAwGqQv4Br4xqL_7N0CXM";
const PUSH_SUBSCRIBE_URL="https://tkzfkkqcgmzqjfcokrws.supabase.co/functions/v1/matchintel-push-subscribe";
const PUSH_TEST_URL="https://tkzfkkqcgmzqjfcokrws.supabase.co/functions/v1/matchintel-push-test";
const PRIORITY_TTL_MS=5*60*1000;
const SIGNAL_TTL_MS=10*60*1000;
const LIVE_MATCH_TTL_MS=90*1000;
const FUTURE_TOLERANCE_MS=2*60*1000;
const gatewayFresh=()=>!!state.status?.last_sync_at && Date.now()-new Date(state.status.last_sync_at).getTime()<=90*1000;
const liveProviderTime=(m)=>m?.provider_fetched_at||m?.stats?._matchintel?.providerFetchedAt||null;
const liveFreshnessBasis=(m)=>String(m?.freshness_basis||m?.stats?._matchintel?.freshnessBasis||"").toUpperCase();
const matchAgeMs=(m)=>{const t=liveProviderTime(m)?new Date(liveProviderTime(m)).getTime():0;return Number.isFinite(t)&&t?Date.now()-t:Number.POSITIVE_INFINITY};
const isFreshLiveMatch=(m)=>gatewayFresh() && isLive(m) && liveFreshnessBasis(m)==="PROVIDER" && matchAgeMs(m)>=-FUTURE_TOLERANCE_MS && matchAgeMs(m)<=LIVE_MATCH_TTL_MS;
const providerQuota=()=>{const q=Number(state.status?.quota_daily_remaining);return Number.isFinite(q)?q:null};
const providerQuotaCritical=()=>providerQuota()!=null&&providerQuota()<=20;

/* P11_0_5_9_RESILIENT_STATUS — status never depends on unrelated dashboard queries */
const P11059_CACHE_KEY="matchintel-cache-p11059";
const P11059_DATA_CACHE_MAX_MS=5*60*1000;
const P11059_STATUS_CACHE_MAX_MS=90*1000;

const P21_CLOUD_TIMEOUT_MS=7000;
let p21StatusRead={mode:"checking",error:null,lastOkAt:0};
async function q(table, params=""){
  const ctrl=new AbortController();
  const timer=setTimeout(()=>ctrl.abort(),P21_CLOUD_TIMEOUT_MS);
  try{
    const r=await fetch(`${SUPABASE_URL}/rest/v1/${table}?${params}`,{headers,cache:"no-store",signal:ctrl.signal});
    if(!r.ok) throw new Error(`${table}: HTTP ${r.status}`);
    return await r.json();
  }catch(err){
    if(err?.name==="AbortError") throw new Error(`${table}: timeout ${Math.round(P21_CLOUD_TIMEOUT_MS/1000)}s`);
    throw err;
  }finally{clearTimeout(timer)}
}
function p11059RecentStatus(s,max=P11059_STATUS_CACHE_MAX_MS){
  const t=s?.last_sync_at?new Date(s.last_sync_at).getTime():0;
  if(!Number.isFinite(t)||!t)return false;
  const age=Date.now()-t;return age>=-FUTURE_TOLERANCE_MS&&age<=max;
}
function p11059RestoreCache(){
  try{
    // Purge the legacy cache because it could resurrect a day-old gateway status.
    localStorage.removeItem("matchintel-cache");
    const c=JSON.parse(localStorage.getItem(P11059_CACHE_KEY)||"null");
    if(!c||!Number.isFinite(Number(c.at))||Date.now()-Number(c.at)>P11059_DATA_CACHE_MAX_MS)return;
    state.matches=Array.isArray(c.matches)?c.matches:state.matches;
    state.signals=Array.isArray(c.signals)?c.signals:state.signals;
    state.events=Array.isArray(c.events)?c.events:state.events;
    if(p11059RecentStatus(c.status))state.status=c.status;
  }catch{try{localStorage.removeItem(P11059_CACHE_KEY)}catch{}}
}
function p11059SaveCache(){
  try{localStorage.setItem(P11059_CACHE_KEY,JSON.stringify({matches:state.matches,signals:state.signals,events:state.events,status:p11059RecentStatus(state.status)?state.status:null,at:Date.now()}))}catch{}
}
async function loadStatusOnly({renderNow=true}={}){
  try{
    const rows=await q("matchintel_system_status","select=*&id=eq.main&limit=1");
    state.status=rows[0]||null;
    p21StatusRead={mode:"ok",error:null,lastOkAt:Date.now()};
    if(renderNow)render();
    p11059SaveCache();
    return true;
  }catch(err){
    console.error("matchintel_system_status",err);
    p21StatusRead={mode:"error",error:String(err?.message||err),lastOkAt:p21StatusRead.lastOkAt||0};
    // Never revive an old OFF/last_sync_at from legacy cache.
    if(state.status&&!p11059RecentStatus(state.status,5*60*1000))state.status=null;
    if(renderNow)render();
    return false;
  }
}
async function loadAll(){
  const jobs=[
    q("matchintel_match_lifecycle","select=*&lifecycle_state=eq.ATIVO&order=updated_at.desc&limit=1000"),
    q("matchintel_match_lifecycle","select=*&lifecycle_state=in.(FINALIZADO,HISTORICO)&order=updated_at.desc&limit=160"),
    q("matchintel_match_lifecycle_summary","select=*"),
    q("matchintel_signals","select=*&order=created_at.desc&limit=200"),
    q("matchintel_events","select=*&order=detected_at.desc&limit=300"),
    q("matchintel_system_status","select=*&id=eq.main&limit=1")
  ];
  const [activeR,historyR,lifecycleR,signalsR,eventsR,statusR]=await Promise.allSettled(jobs);
  let changed=false;
  if(activeR.status==="fulfilled"||historyR.status==="fulfilled"){
    const currentActive=state.matches.filter(x=>String(x?.lifecycle_state||"").toUpperCase()==="ATIVO");
    const currentHistory=state.matches.filter(x=>["FINALIZADO","HISTORICO"].includes(String(x?.lifecycle_state||"").toUpperCase()));
    const active=activeR.status==="fulfilled"?activeR.value:currentActive;
    const history=historyR.status==="fulfilled"?historyR.value:currentHistory;
    state.matches=canonicalizeClientMatches([...active,...history]);changed=true;
  }
  if(lifecycleR.status==="fulfilled"){state.lifecycleSummary=Object.fromEntries((lifecycleR.value||[]).map(x=>[x.lifecycle_state,Number(x.match_count||0)]));changed=true}
  if(signalsR.status==="fulfilled"){state.signals=dedupeSignals(signalsR.value||[]);changed=true}
  if(eventsR.status==="fulfilled"){state.events=eventsR.value||[];changed=true}
  if(statusR.status==="fulfilled"){state.status=statusR.value?.[0]||null;p21StatusRead={mode:"ok",error:null,lastOkAt:Date.now()};changed=true}
  else{p21StatusRead={mode:"error",error:String(statusR.reason?.message||statusR.reason||"cloud read failed"),lastOkAt:p21StatusRead.lastOkAt||0};console.error("matchintel_system_status",statusR.reason);if(state.status&&!p11059RecentStatus(state.status,5*60*1000))state.status=null}
  for(const [name,r] of [["active",activeR],["history",historyR],["lifecycle",lifecycleR],["signals",signalsR],["events",eventsR]])if(r.status==="rejected")console.error(`MatchIntel ${name} refresh parcial`,r.reason);
  render();
  if(changed)p11059SaveCache();
}
function signalTime(s){
  const raw=s.occurred_at||s.created_at;
  const t=raw?new Date(raw).getTime():0;
  return Number.isFinite(t)?t:0;
}
function signalAgeMs(s){ const t=signalTime(s); return t?Date.now()-t:Number.POSITIVE_INFINITY; }
function signalExpiryMs(s){
  const explicit=s.expires_at?new Date(s.expires_at).getTime():0;
  if(Number.isFinite(explicit)&&explicit) return explicit;
  const t=signalTime(s); return t?t+SIGNAL_TTL_MS:0;
}
function isFreshSignal(s,maxAge=SIGNAL_TTL_MS){
  const age=signalAgeMs(s);
  if(age < -FUTURE_TOLERANCE_MS || age > maxAge) return false;
  const exp=signalExpiryMs(s);
  return !exp || exp>Date.now();
}
function isFreshPriority(s){
  return isFreshSignal(s,PRIORITY_TTL_MS) &&
    (s.pinned||/APITAD|PIN/i.test(`${s.state||""} ${s.signal_type||""}`));
}
function dedupeSignals(rows){
  const seen=new Map();
  for(const s of rows){
    const fam=(s.provider_family||"").toLowerCase().includes("betzord")?"betzord":(s.provider_family||s.provider_name||"").toLowerCase();
    const key=s.fingerprint || [
      s.source_event_id||"",s.match_key||"",fam,s.signal_type||"",s.market||"",
      s.text_summary||"",s.pinned?"1":"0"
    ].join("|").toLowerCase();
    const old=seen.get(key);
    if(!old || signalTime(s)>signalTime(old)) seen.set(key,s);
  }
  return [...seen.values()].sort((a,b)=>signalTime(b)-signalTime(a));
}
function renderStatus(){
  const s=state.status;
  const cloudError=p21StatusRead.mode==="error";
  const stale=!s?.last_sync_at || Date.now()-new Date(s.last_sync_at).getTime()>90000;
  if(!s&&cloudError){
    $("#statusPills").innerHTML=[
      '<span class="pill bad">Nuvem indisponível</span>',
      '<span class="pill warn">Telegram —</span>',
      '<span class="pill warn">Provider —</span>',
      '<span class="pill warn">SHADOW</span>'
    ].join("");
    $("#lastSync").textContent="Sem leitura da nuvem · nova tentativa automática";
    return;
  }
  if(s&&cloudError&&stale){
    $("#statusPills").innerHTML=[
      '<span class="pill warn">Nuvem instável</span>',
      '<span class="pill warn">Gateway status antigo</span>',
      '<span class="pill warn">Provider —</span>',
      '<span class="pill '+(s?.shadow_mode?"warn":"ok")+'">'+(s?.shadow_mode?"SHADOW":"LIVE")+'</span>'
    ].join("");
    $("#lastSync").textContent="Nuvem sem resposta · último sync "+fmtTime(s.last_sync_at);
    return;
  }
  const recentTelegram=state.signals.some(x=>["mafia","betzord"].includes(providerKind(x)) && isFreshSignal(x));
  const telegramOn=!!s?.telegram_connected || recentTelegram;
  const quota=Number(s?.quota_daily_remaining),quotaKnown=Number.isFinite(quota),quotaCritical=quotaKnown&&quota<=20;
  const providerPill=quotaKnown?(quota<=6?`<span class="pill bad">Provider RESERVA LIVE · ${quota}</span>`:quotaCritical?`<span class="pill warn">Provider QUOTA CRÍTICA · ${quota}</span>`:`<span class="pill ok">Provider OK · ${quota}</span>`):'<span class="pill warn">Provider quota —</span>';
  $("#statusPills").innerHTML=[
    `<span class="pill ${s?.gateway_online&&!stale?"ok":"bad"}">Gateway ${s?.gateway_online&&!stale?"ON":"OFF"}</span>`,
    `<span class="pill ${telegramOn&&!stale?"ok":"warn"}">Telegram ${telegramOn&&!stale?"ON":"—"}</span>`,
    providerPill,
    `<span class="pill ${s?.shadow_mode?"warn":"ok"}">${s?.shadow_mode?"SHADOW":"LIVE"}</span>`
  ].join("");
  if(!s?.last_sync_at) $("#lastSync").textContent="Sem sincronização";
  else if(stale) $("#lastSync").textContent=`Gateway sem sync · última ${fmtTime(s.last_sync_at)}`;
  else $("#lastSync").textContent=`Sync ${fmtTime(s.last_sync_at)}`;
}
function matchCard(m){
  const pre=isPrelive(m),featured=pre&&isFeaturedPrelive(m);
  const score=pre?"—":((m.home_score!=null&&m.away_score!=null)?`${m.home_score}–${m.away_score}`:"—");
  const prob=m.best_probability!=null?Math.round(Number(m.best_probability)):"—";
  const clock=pre?scheduledLabel(m):minuteLabel(m.minute,m.phase);
  const kickoffMeta=pre?scheduledMeta(m):"";
  const marketLabel=m.best_market||(pre?preliveOperationalLabel(m):(m.radar_state||""));
  return `<div class="match ${featured?"featured":""}" data-match="${esc(m.match_key)}">
    <div class="minute ${pre?"pre-kickoff":""}">${esc(clock)}</div>
    <div class="teams"><strong>${esc(m.home)} × ${esc(m.away)} ${featured?'<span class="featured-badge">DESTAQUE</span>':""}</strong><small>${esc(m.competition||m.radar_state||m.state||"")}${kickoffMeta?` · ${esc(kickoffMeta)}`:""}</small></div>
    <div class="score">${score}</div>
    <div class="market">${esc(marketLabel)}<b>${prob}${prob!=="—"?"%":""}</b></div>
  </div>`;
}
/* P4A3_MATCHCARD_END */
/* P8_2_HISTORICAL_LIST_SEMANTICS */
function historicalPhaseLabel(m){
  const p=String(m?.phase||'FT').toUpperCase();
  if(/PEN/.test(p))return 'PEN';
  if(/AET|ET/.test(p))return 'AET';
  return 'FT';
}
function historicalMatchCard(m){
  const score=(m.home_score!=null&&m.away_score!=null)?String(m.home_score)+"–"+String(m.away_score):"—";
  const lc=lifecycleState(m);
  const semantic=lc==='HISTORICO'?'HISTÓRICO':'FINALIZADO';
  const comp=[m.competition,semantic].filter(Boolean).join(' · ');
  return '<div class="match history-match" data-match="'+esc(m.match_key)+'">'+
    '<div class="minute history-minute">'+esc(historicalPhaseLabel(m))+'</div>'+
    '<div class="teams"><strong>'+esc(m.home)+' × '+esc(m.away)+'</strong><small>'+esc(comp)+'</small></div>'+
    '<div class="score history-score">'+score+'</div>'+
    '<div class="market history-market"><span>Histórico</span><b>—</b></div>'+
  '</div>';
}

function renderHome(){
  const activeSignals=state.signals.filter(s=>isFreshSignal(s));
  const priorities=activeSignals.filter(isFreshPriority).slice(0,4);
  $("#priorityList").innerHTML=priorities.length?priorities.map(signalCard).join(""):empty("Sem prioridade crítica","Nenhum PINNED/JOGO APITADO fresco recebido nos últimos 5 minutos.");

  const preliveAll=state.matches.filter(isPrelive).sort(preliveSort);
  const prelive=preliveAll.slice(0,Math.max(8,state.preliveVisible||8));
  const featuredCount=preliveAll.filter(isFeaturedPrelive).length;
  const remaining=Math.max(0,preliveAll.length-prelive.length);
  const preEl=$("#homePrelive");
  if(preEl) preEl.innerHTML=prelive.length?prelive.map(matchCard).join("")+(remaining?`<button class="prelive-more" id="preliveMoreBtn">Ver mais · ${Math.min(8,remaining)} de ${remaining}</button>`:""):empty(providerQuotaCritical()?"Agenda pré-live em espera de quota":"Radar pré-live monitorando",providerQuotaCritical()?`API-Football está preservando a reserva operacional (${providerQuota()} chamadas). A agenda retoma automaticamente após a renovação da quota; jogos antigos não são reutilizados.`:"Consulta concluída · nenhuma partida futura válida está disponível agora.");
  const preCount=$("#preliveCount"); if(preCount) preCount.textContent=featuredCount?`${featuredCount} em destaque · ${preliveAll.length} monitorados`:`${preliveAll.length} monitorados`;

  const live=state.matches.filter(isFreshLiveMatch).slice(0,8);
  $("#homeLive").innerHTML=live.length?live.map(matchCard).join(""):empty(
    gatewayFresh()?(providerQuotaCritical()?"Nenhum LIVE validado · quota protegida":"Nenhum jogo LIVE fresco agora"):"Gateway sem atualização",
    gatewayFresh()?(providerQuotaCritical()?`A reserva LIVE está protegida (${providerQuota()} chamadas). Somente providerFetchedAt realmente fresco libera uma partida.`:"Consulta concluída · dados antigos ou DEGRADED não são apresentados como LIVE operacional."):"Partidas antigas ficam bloqueadas até uma nova sincronização."
  );
  $("#liveCount").textContent=`${live.length} jogo${live.length===1?"":"s"}`;

  const operational=[...preliveAll,...live];
  const metrics=[
    ["Pré-live", preliveAll.length],
    ["Late Goal", operational.filter(m=>/late/i.test(`${m.best_market} ${m.radar_state}`)).length],
    ["Corner", operational.filter(m=>/corner|escante/i.test(`${m.best_market} ${m.radar_state}`)).length],
    ["Instant", operational.filter(m=>/instant|next|próxim/i.test(`${m.best_market} ${m.radar_state}`)).length],
    ["HT / Goal HT", operational.filter(m=>/ht|1h/i.test(`${m.best_market} ${m.phase} ${m.radar_state}`)).length],
    ["2º Tempo", operational.filter(m=>/2h|2º|segundo/i.test(`${m.best_market} ${m.phase} ${m.radar_state}`)).length],
  ];
  $("#radarCards").innerHTML=metrics.map(([label,n])=>`<div class="card kpi"><div class="label">${esc(label)}</div><div class="value">${n}</div><div class="sub">sessões elegíveis</div></div>`).join("");
  $("#homeSignals").innerHTML=activeSignals.length?activeSignals.slice(0,5).map(signalCard).join(""):empty("Sem sinais ativos","Telegram é evidência adicional; o radar esportivo continua funcionando sozinho.");
  const moreBtn=$("#preliveMoreBtn");
  if(moreBtn)moreBtn.onclick=()=>{state.preliveVisible=Math.min(preliveAll.length,(state.preliveVisible||8)+8);renderHome();bindMatchClicks()};
}
function filterMatch(m,f){
  if(f==="prelive") return isPrelive(m);
  if(!isFreshLiveMatch(m)) return false;
  const t=`${m.best_market||""} ${m.radar_state||""} ${m.phase||""}`.toLowerCase();
  if(f==="all") return true;
  if(f==="goal") return /gol|goal/.test(t);
  if(f==="corner") return /corner|escante/.test(t);
  if(f==="instant") return /instant|next|próxim/.test(t);
  if(f==="HT") return /ht|1h/.test(t);
  if(f==="2H") return /2h|2º|segundo/.test(t);
  if(f==="late") return /late|84|85|83|75|80/.test(t);
  return true;
}
function renderLive(){
  const rows=state.matches.filter(m=>filterMatch(m,state.liveFilter)).sort((a,b)=>{
    if(state.liveFilter==="prelive") return preliveSort(a,b);
    return Number(b.priority||0)-Number(a.priority||0);
  });
  $("#liveList").innerHTML=rows.length?rows.map(matchCard).join(""):empty(
    state.liveFilter==="prelive"?(providerQuotaCritical()?"Pré-live aguardando renovação de quota":"Nenhuma partida pré-live válida agora"):(gatewayFresh()?"Nenhum jogo neste filtro":"Gateway sem atualização"),
    state.liveFilter==="prelive"?(providerQuotaCritical()?`Agenda diária está em modo PAUSED_QUOTA (${providerQuota()} chamadas); retomada é automática.`:"Consulta concluída; o cache de agenda preserva somente partidas futuras legítimas."):(gatewayFresh()?"O filtro mostra somente partidas reais e provider-FRESH.":"Nenhuma partida antiga é tratada como ao vivo.")
  );
}
function providerKind(s){const x=`${s.provider_family} ${s.provider_name}`.toLowerCase();return x.includes("betzord")?"betzord":x.includes("máfia")||x.includes("mafia")?"mafia":"other"}
/* P11_0_5_7_BETZORD_MARKET_LABEL */
function signalDisplayMarket(s){const t=`${s?.market||""} ${s?.signal_type||""}`.toUpperCase();return providerKind(s)==="betzord"&&/GOAL_HT|GOL_HT|OVER.?0?5.*HT/.test(t)?"OVER 0.5 HT":(s?.market||s?.signal_type||"")}

function safeBookmakerUrl(s){
  const raw=String(s?.bookmaker_url||"").trim();
  if(!raw) return "";
  try{
    const u=new URL(raw);
    if(u.protocol!=="https:") return "";
    const h=u.hostname.toLowerCase();
    const kind=providerKind(s);
    if(kind==="mafia"){
      const ok=h==="bet365.bet.br"||h.endsWith(".bet365.bet.br")||h==="bet365.com"||h.endsWith(".bet365.com");
      return ok?u.href:"";
    }
    if(kind==="betzord"){
      const ok=h==="betano.bet.br"||h.endsWith(".betano.bet.br")||h==="betanobr.com"||h.endsWith(".betanobr.com");
      return ok?u.href:"";
    }
    return "";
  }catch{return ""}
}
function signalCard(s){
  const bz=providerKind(s)==="betzord";
  const age=Math.max(0,signalAgeMs(s));
  const ageLabel=age<60*1000?"agora":`${Math.floor(age/60000)} min`;
  const bookUrl=safeBookmakerUrl(s);
  const bookLabel=bz?"Abrir Betano":"Abrir Bet365";
  const badges=[
    s.pinned?`<span class="badge pin">PINNED</span>`:"",
    /APITAD/i.test(`${s.signal_type} ${s.state}`)?`<span class="badge pin">${esc(s.signal_type||s.state)}</span>`:"",
    /MATCHINTEL/i.test(`${s.signal_type} ${s.state}`)?`<span class="badge shadow">Shadow / em calibração</span>`:""
  ].join("");
  return `<div class="signal">
    <div class="avatar ${bz?"bz":""}">${bz?"BZ":"CM"}</div>
    <div class="signal-main">
      <strong>${esc(s.provider_name||s.provider_family)} ${badges}</strong>
      <p>${esc(s.text_summary||s.market||s.signal_type)}</p>
      <small>${esc(signalDisplayMarket(s))} · ${ageLabel}</small>
      ${bookUrl?`<div class="signal-actions"><a class="bookmaker-link" href="${esc(bookUrl)}" target="_blank" rel="noopener noreferrer">${bookLabel} ↗</a></div>`:""}
    </div>
  </div>`;
}
function renderSignals(){
  let rows=state.signals.filter(s=>isFreshSignal(s));
  if(state.signalFilter!=="all") rows=rows.filter(s=>providerKind(s)===state.signalFilter);
  $("#signalCount").textContent=String(rows.length);
  $("#signalList").innerHTML=rows.length?rows.map(signalCard).join(""):empty("Sem sinais ativos","Sinais expirados ficam fora do painel operacional.");
  const s=state.status;
  const fresh=gatewayFresh();
  const apiConfigured=!!(s?.api_provider?.toLowerCase().includes("football")||s?.auto_scan_active);
  const oddsConfigured=/the odds api/i.test(String(s?.api_provider||""));
  const tgConfigured=!!s?.telegram_connected;
  const matrixCount=Number(s?.independent_sources||0);
  const sources=[
    {name:"API-Football",on:fresh&&apiConfigured,status:fresh&&apiConfigured?"Ativa":apiConfigured?"Aguardando Gateway":"Manual",sub:fresh?"fixtures, placar e estatísticas via Gateway":"Gateway offline; dados automáticos pausados"},
    {name:"The Odds API",on:fresh&&oddsConfigured,status:fresh&&oddsConfigured?"Ativa":oddsConfigured?"Aguardando Gateway":"Aguardando chave",sub:oddsConfigured?"segunda família esportiva + consenso de odds; não conta Telegram":"feed externo opcional para P4B/P4C"},
    {name:"Telegram",on:fresh&&tgConfigured,status:fresh&&tgConfigured?"Conectado":tgConfigured?"Aguardando Gateway":"Manual",sub:fresh&&tgConfigured?"Chat Máfia / BetZord via conta local":"A conexão Telegram depende do Gateway local ligado"},
    {name:"Source Matrix",on:fresh&&matrixCount>0,status:fresh?(matrixCount>0?"Ativa":"Sem consenso"):"Aguardando Gateway",sub:`${matrixCount} fonte(s) independente(s) no status global`},
    /* P11_0_5_6_SOURCE_STATUS */{name:"Bet365",on:true,status:"Assistida",sub:"links do Chat Máfia + validação humana auditável; sem scraping"},
    {name:"SofaScore / Flashscore",on:true,status:"Assistida",sub:"verificação rápida/manual por pesquisa; sem adapter automático nesta fase"}
  ];
  $("#sourceList").innerHTML=sources.map(x=>`<div class="source"><span class="dot" style="${x.on?"":"background:#566663"}"></span><div class="main"><strong>${x.name}</strong><small>${esc(x.sub)}</small></div><span class="pill ${x.on?"ok":x.status==="Aguardando Gateway"?"warn":""}">${esc(x.status)}</span></div>`).join("");
}
function renderHistory(){
  const rows=state.matches.filter(lifecycleFinished).sort((a,b)=>new Date(b.updated_at)-new Date(a.updated_at)).slice(0,60);
  $("#historyList").innerHTML=rows.length?rows.map(historicalMatchCard).join(""):empty("Histórico vazio","Somente partidas encerradas e realmente acompanhadas aparecem aqui.");
}
function render(){
  renderStatus();renderHome();renderLive();renderSignals();renderHistory();bindMatchClicks();
}
function bindMatchClicks(){
  $$("[data-match]").forEach(el=>el.onclick=()=>openMatch(el.dataset.match));
}
/* P4BC_MARKET_UI */
function marketIntelBlock(m){
  const mi=m?.stats?._matchintel?.marketIntel||null;if(!mi)return "";
  const over=mi?.totals25?.outcomes?.OVER||null,home=mi?.h2h?.outcomes?.HOME||null,draw=mi?.h2h?.outcomes?.DRAW||null,away=mi?.h2h?.outcomes?.AWAY||null;
  const f=v=>v==null||!Number.isFinite(Number(v))?"—":Number(v).toFixed(2);
  const p=v=>v==null||!Number.isFinite(Number(v))?"—":Number(v).toFixed(1)+"%";
  const when=mi.fetchedAt?fmtTime(mi.fetchedAt):"—";
  return `<div class="section-title"><h2>Mercado observado</h2><span>The Odds API · ${esc(when)}</span></div>
    <div class="card market-value-card">
      <div class="market-value-grid">
        <div><small>Over 2.5 · melhor odd</small><b>${f(over?.bestOdds)}</b><span>consenso justo ${p(over?.fairProbability)}</span></div>
        <div><small>Casa · 1X2</small><b>${f(home?.bestOdds)}</b><span>justo ${p(home?.fairProbability)}</span></div>
        <div><small>Empate · 1X2</small><b>${f(draw?.bestOdds)}</b><span>justo ${p(draw?.fairProbability)}</span></div>
        <div><small>Fora · 1X2</small><b>${f(away?.bestOdds)}</b><span>justo ${p(away?.fairProbability)}</span></div>
      </div>
      <p class="note">Odds observadas são separadas da probabilidade MatchIntel e podem vir de bookmakers internacionais suportados pelo feed; não significam Betano/Bet365 Brasil.</p>
    </div>`;
}
function openMatch(key){
  const m=state.matches.find(x=>x.match_key===key); if(!m)return;
  const ev=state.events.filter(e=>e.match_key===key).slice(0,60);
  const sig=state.signals.filter(s=>s.match_key===key).slice(0,30);
  const stats=m.stats||{}, risks=Array.isArray(m.risks)?m.risks:[];
  const prob=qualifiedProbability(m);
  const rawProbNote=rawProbabilityNote(m);
  $("#matchDetail").innerHTML=`
    ${renderCentral(m,{minute:isPrelive(m)?scheduledLabel(m):minuteLabel(m.minute,m.phase), status:semanticStatusLabel(m), score:m.home_score==null||m.away_score==null?"—":m.home_score+" × "+m.away_score})}
    <div class="section-title"><h2>Melhor leitura</h2><span>Probabilidade ≠ oportunidade</span></div>
    <div class="card">
      <div style="display:flex;justify-content:space-between;gap:12px"><div><strong>${esc(prob==null?(lifecycleFinished(m)?"Leitura histórica não auditável":"Sem leitura qualificada"):(m.best_market||"Sem mercado elegível"))}</strong><p class="note">${esc(prob==null?"A estimativa bruta foi preservada, mas não atende aos guardrails para promoção.":(m.best_explanation||"Sem explicação recebida do motor."))}</p>${rawProbNote}</div><div class="${prob==null?"prob-unqualified":""}" style="font-size:27px;font-weight:800">${prob==null?"—":Math.round(prob)+"%"}</div></div>
      <span class="pill ${prob!=null&&/elite|forte/i.test(m.best_level||"")?"ok":"warn"}">${esc(qualifiedBestLevel(m))}</span>
      ${state.status?.shadow_mode?`<span class="badge shadow">Shadow / em calibração</span>`:""}
    </div>
    <div class="section-title"><h2>Qualidade dos dados</h2><span>não é chance de acerto</span></div>
    <div class="card"><div style="display:flex;justify-content:space-between"><strong>${qualityLabel(m)}</strong><span class="note">${m.independent_sources||0} fonte(s) · ${m.conflicts||0} conflito(s)</span></div><div class="progress" style="margin-top:9px"><i style="width:${qualityWidth(m)}%"></i></div><p class="note">${esc(m.source_matrix_state||"Source Matrix sem estado informado.")}</p></div>
    ${marketIntelBlock(m)}
    <div class="section-title"><h2>Por quê / Riscos</h2><span>guardrails</span></div>
    <div class="card"><p class="note">${esc(m.best_explanation||"Sem justificativa adicional.")}</p>${risks.length?`<ul class="note warning">${risks.map(r=>`<li>${esc(typeof r==="string"?r:JSON.stringify(r))}</li>`).join("")}</ul>`:`<p class="note">Nenhum risco estruturado foi enviado.</p>`}</div>
    <div class="section-title"><h2>Timeline</h2><span>${ev.length} eventos</span></div>
    <div class="card timeline">${ev.length?ev.map(e=>`<div class="event"><b>${esc(e.event_type)}</b>${e.side?` · ${esc(e.side)}`:""}<small>${e.observed_minute!=null?`${e.observed_minute}' observado`:`Detectado em ${fmtTime(e.detected_at)}`}</small></div>`).join(""):`<p class="note">Sem eventos registrados.</p>`}</div>
    <div class="section-title"><h2>Sinais ligados</h2><span>${sig.length}</span></div>
    <div class="card">${sig.length?sig.map(signalCard).join(""):empty("Sem sinais ligados","Esta sessão pode ter sido descoberta pelo scanner autônomo.")}</div>`;
  centralKey=key; cloudList.selected=null; showCentral();
}
function nav(screen){
  $$(".screen").forEach(x=>x.classList.toggle("active",x.id===screen));
  $$(".navbtn").forEach(x=>x.classList.toggle("active",x.dataset.screen===screen));
  window.scrollTo({top:0,behavior:"smooth"});
}
$$(".navbtn").forEach(b=>b.onclick=()=>nav(b.dataset.screen));
$("#plusBtn").onclick=()=>$("#actionModal").classList.remove("hidden");
$$("[data-close]").forEach(b=>b.onclick=()=>b.dataset.close==="matchModal"?closeCentral():$("#"+b.dataset.close).classList.add("hidden"));
$("#refreshNow").onclick=()=>{loadAll();$("#actionModal").classList.add("hidden")};
$("#openEvidence").onclick=()=>{$("#actionModal").classList.add("hidden");$("#evidenceModal").classList.remove("hidden")};
$$("[data-go-filter]").forEach(b=>b.onclick=()=>{state.liveFilter=b.dataset.goFilter;if(sport&&$("#live .ss-legacy-live"))$("#live .ss-legacy-live").open=true;$("#actionModal").classList.add("hidden");nav("live");$$("#liveFilters button").forEach(x=>x.classList.toggle("active",x.dataset.filter===state.liveFilter));renderLive();bindMatchClicks()});
$$("#liveFilters button").forEach(b=>b.onclick=()=>{state.liveFilter=b.dataset.filter;$$("#liveFilters button").forEach(x=>x.classList.toggle("active",x===b));renderLive();bindMatchClicks()});
$$("#signalFilters button").forEach(b=>b.onclick=()=>{state.signalFilter=b.dataset.provider;$$("#signalFilters button").forEach(x=>x.classList.toggle("active",x===b));renderSignals()});

function loadEvidence(){
  try{state.evidence=JSON.parse(localStorage.getItem("matchintel-evidence")||"[]")}catch{state.evidence=[]}
  renderEvidence();
}
function renderEvidence(){
  $("#evidenceCount").textContent=`${state.evidence.length} adicionados`;
  $("#evidenceGallery").innerHTML=state.evidence.map((x,i)=>`<div class="thumb"><img src="${x.data}" alt="evidência ${i+1}"><button data-del-e="${i}">×</button></div>`).join("");
  $$("[data-del-e]").forEach(b=>b.onclick=()=>{state.evidence.splice(Number(b.dataset.delE),1);localStorage.setItem("matchintel-evidence",JSON.stringify(state.evidence));renderEvidence()});
}
$("#evidenceInput").onchange=async(e)=>{
  const files=[...e.target.files].slice(0,10-state.evidence.length);
  for(const f of files){
    if(f.size>2_500_000) continue;
    const data=await new Promise(res=>{const r=new FileReader();r.onload=()=>res(r.result);r.readAsDataURL(f)});
    state.evidence.push({name:f.name,data,at:Date.now()});
  }
  localStorage.setItem("matchintel-evidence",JSON.stringify(state.evidence));renderEvidence();e.target.value="";
};


function b64UrlToUint8Array(base64String){
  const padding="=".repeat((4-base64String.length%4)%4);
  const base64=(base64String+padding).replace(/-/g,"+").replace(/_/g,"/");
  const raw=atob(base64);
  return Uint8Array.from([...raw].map(c=>c.charCodeAt(0)));
}
function setAlertsStatus(text,active=false){
  const el=$("#alertsStatus");
  if(el){el.textContent=text;el.classList.toggle("active",!!active)}
  const btn=$("#alertsBtn");
  if(btn){
    btn.textContent=active?"🔔 Notificações críticas ativadas":"🔔 Ativar notificações críticas";
    btn.classList.toggle("active",!!active);
  }
}
async function playAlertTone(){
  try{
    const Ctx=window.AudioContext||window.webkitAudioContext;
    if(!Ctx)return;
    const ctx=new Ctx();
    const beep=(when,freq,dur)=>{
      const o=ctx.createOscillator(),g=ctx.createGain();
      o.frequency.value=freq;g.gain.setValueAtTime(.0001,when);
      g.gain.exponentialRampToValueAtTime(.16,when+.02);
      g.gain.exponentialRampToValueAtTime(.0001,when+dur);
      o.connect(g);g.connect(ctx.destination);o.start(when);o.stop(when+dur+.03);
    };
    beep(ctx.currentTime,880,.16);beep(ctx.currentTime+.22,1175,.18);
    setTimeout(()=>ctx.close().catch(()=>{}),700);
  }catch{}
}
async function postPushSubscription(subscription){
  const r=await fetch(PUSH_SUBSCRIBE_URL,{
    method:"POST",
    headers:{"content-type":"application/json"},
    body:JSON.stringify({subscription:subscription.toJSON()})
  });
  if(!r.ok) throw new Error(`subscribe HTTP ${r.status}`);
  return r.json();
}
async function sendPushTest(subscription){
  const r=await fetch(PUSH_TEST_URL,{
    method:"POST",
    headers:{"content-type":"application/json"},
    body:JSON.stringify({endpoint:subscription.endpoint})
  });
  if(!r.ok) throw new Error(`test HTTP ${r.status}`);
  return r.json();
}
async function ensurePushSubscription(sendTest=false){
  if(!("serviceWorker" in navigator)||!("PushManager" in window)||!("Notification" in window)){
    setAlertsStatus("Este navegador não oferece Web Push compatível.");
    return false;
  }
  const permission=Notification.permission==="granted"?"granted":await Notification.requestPermission();
  if(permission!=="granted"){
    setAlertsStatus(permission==="denied"?"Notificações bloqueadas no Android/Chrome.":"Permissão de notificação não concedida.");
    return false;
  }
  const reg=await navigator.serviceWorker.ready;
  let sub=await reg.pushManager.getSubscription();
  if(!sub){
    sub=await reg.pushManager.subscribe({
      userVisibleOnly:true,
      applicationServerKey:b64UrlToUint8Array(VAPID_PUBLIC_KEY)
    });
  }
  await postPushSubscription(sub);
  localStorage.setItem("matchintel-push-enabled","1");
  setAlertsStatus("Notificações habilitadas neste aparelho. Backend P9.4 envia push mesmo com a PWA fechada enquanto Gateway/Bridge sincronizam.",true);
  await playAlertTone();
  if(sendTest){
    try{
      await sendPushTest(sub);
      setAlertsStatus("Notificações habilitadas · teste remoto confirmado.",true);
    }catch(e){
      console.error(e);
      setAlertsStatus("Notificações habilitadas · teste remoto não confirmado; sua inscrição permanece ativa.",true);
    }
  }
  return true;
}
async function initPushUI(){
  const btn=$("#alertsBtn");
  if(!btn)return;
  btn.onclick=async()=>{
    btn.disabled=true;
    setAlertsStatus("Configurando alertas...");
    try{
      await ensurePushSubscription(true);
    }catch(e){
      console.error(e);
      setAlertsStatus("Não consegui criar/registrar a inscrição de alertas. Toque para tentar novamente.",false);
    }finally{btn.disabled=false}
  };
  if(!("serviceWorker" in navigator)||!("PushManager" in window)||!("Notification" in window)){
    btn.classList.add("hidden");
    setAlertsStatus("Web Push não suportado neste navegador.");
    return;
  }
  if(Notification.permission==="granted"){
    try{
      /* P11_0_5_7_PUSH_SUB_REPAIR */
      const repairKey="matchintel-push-repair-p11057";
      if(localStorage.getItem(repairKey)!=="1"){
        const repairReg=await navigator.serviceWorker.ready;
        const oldSub=await repairReg.pushManager.getSubscription();
        if(oldSub){try{await oldSub.unsubscribe()}catch{}}
        localStorage.setItem(repairKey,"1");
        await ensurePushSubscription(false);
        setAlertsStatus("Notificações renovadas neste aparelho · aguardando próximo sinal real.",true);
        return;
      }
      const reg=await navigator.serviceWorker.ready;
      const sub=await reg.pushManager.getSubscription();
      if(sub){
        await postPushSubscription(sub);
        setAlertsStatus("Notificações críticas habilitadas · alertas operacionais dependem de dados esportivos FRESH.",true);
      }
    }catch{}
  }
}
navigator.serviceWorker?.addEventListener?.("message",e=>{
  if(e.data?.type==="MATCHINTEL_PUSH"){
    playAlertTone();
    loadAll();
  }
});

window.addEventListener("online",()=>$("#offlineBanner").classList.add("hidden"));
window.addEventListener("offline",()=>$("#offlineBanner").classList.remove("hidden"));
if(!navigator.onLine)$("#offlineBanner").classList.remove("hidden");

let deferredPrompt=null;
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;$("#installBtn").classList.remove("hidden")});
$("#installBtn").onclick=async()=>{if(deferredPrompt){deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;$("#installBtn").classList.add("hidden")}};

if(localStorage.getItem("matchintel-p0-version")!==P0_VERSION){
  localStorage.removeItem("matchintel-cache");
  localStorage.setItem("matchintel-p0-version",P0_VERSION);
}
if("serviceWorker" in navigator){
  navigator.serviceWorker.register("/sw.js",{updateViaCache:"none"}).then(r=>r.update()).catch(console.error);
}
/* P11_0_5_9_MOBILE_WAKE_REFRESH */
p11059RestoreCache();
loadEvidence();
loadAll();
initPushUI();
setInterval(()=>{if(document.visibilityState==="visible")loadAll()},30000);
setInterval(()=>{if(document.visibilityState==="visible")loadStatusOnly({renderNow:true})},15000);
window.addEventListener("online",()=>{loadStatusOnly({renderNow:true});loadAll()});
window.addEventListener("focus",()=>loadStatusOnly({renderNow:true}));
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"){loadStatusOnly({renderNow:true});loadAll()}});

/* P11_0_5_CANONICAL_CLOUD: lifecycle cloud dedup + provider-ID authority are enforced upstream. */

/* P11_0_5_2_LIVE_PHASE_FRESHNESS_AUTHORITY: live truth is provider-time based upstream. */

let centralKey=null,centralOpener=null;
function showCentral(){
 const m=$("#matchModal");if(!m.classList.contains("hidden"))return;
 centralOpener=document.activeElement;m.classList.remove("hidden");if(sport)document.documentElement.classList.add("ss-central-open");m.querySelector("button").focus({preventScroll:true});
}
function closeCentral(){
 const cloudKey=cloudList.selected;
 $("#matchModal").classList.add("hidden");if(sport)disposeDnaPlot($("#matchDetail"));if(sport)document.documentElement.classList.remove("ss-central-open");centralKey=null;cloudList.selected=null;detailFetch?.abort();cloudDetail=null;$("#matchDetail").querySelector(".ss-questions")?.remove();
 const fallback=cloudKey?$$('.screen.active [data-cloud-key]').find(b=>b.dataset.cloudKey===cloudKey):null;
 (centralOpener?.isConnected?centralOpener:fallback??$('.screen.active [data-cloud-reload]'))?.focus();
}
document.addEventListener("keydown",e=>{
 const m=$("#matchModal");if(m.classList.contains("hidden"))return;
 if(e.key==="Escape"){e.preventDefault();closeCentral();}
 if(e.key==="Tab"){
 const buttons=[...m.querySelectorAll('button:not([disabled]),a[href],summary,#ss-question-text,[role="tabpanel"][tabindex="0"]')].filter(x=>x.tabIndex>=0&&!x.closest('[hidden]'));
 if(buttons.length===1||(e.shiftKey&&document.activeElement===buttons[0])||(!e.shiftKey&&document.activeElement===buttons.at(-1))){e.preventDefault();(e.shiftKey?buttons.at(-1):buttons[0])?.focus();}
 }
});
setInterval(()=>{if(centralKey&&!$("#matchModal").classList.contains("hidden")&&!$("#matchDetail").contains(document.activeElement))openMatch(centralKey);},15000);
const replayKey=new URL(location.href).searchParams.get("central");
if(Object.hasOwn(centralCases,replayKey)){
 const replay=centralCases[replayKey];
 const panel=$("#matchDetail");
 function renderReplay(tab,focus=false){
  const opts={minute:replay.minute+"’",status:replay.competition,score:"—",replay,tab};
  panel.innerHTML=sport?renderSport(replay,opts):renderCentral(replay,opts);
  if(sport){bindSportTabs(panel,renderReplay);if(focus)panel.querySelector('[aria-selected="true"]')?.focus({preventScroll:true});}
 }
 renderReplay('overview');showCentral();
}

const liveDeskBtn=document.querySelector("#central-live-load");
liveDeskBtn?.addEventListener("click",async()=>{
 const output=document.querySelector("#central-live-results");output.textContent="Consultando leituras do Live Intelligence…";liveDeskBtn.disabled=true;
 try{
  const matches=await loadLiveDesk();
  output.textContent=matches.length?"Leituras do Live Intelligence":"O Live Intelligence não retornou partidas analisadas agora.";
  matches.forEach(m=>{
   const b=document.createElement("button");b.className="pill";b.textContent=m.home+" × "+m.away;
   b.onclick=()=>{
    centralKey=null; cloudList.selected=null;
    $("#matchDetail").innerHTML=renderCentral(m,{minute:m.minute==null?"—":m.minute+"’",status:m.phase||m.competition,score:m.home_score==null||m.away_score==null?"—":m.home_score+" × "+m.away_score});showCentral();
   };output.append(b);
  });
 }catch{output.textContent="Não foi possível consultar o Live Intelligence. As leituras do Desk não foram alteradas.";}
 finally{liveDeskBtn.disabled=false;}
});

const cloudHosts=[...document.querySelectorAll('[data-central-cloud]')];
function positionCloudHome(){
 const list=document.querySelector('#home [data-central-cloud]'),intro=document.querySelector('#miToday .mi-intro');
 if(list&&intro)intro.after(list);
 if(intro&&!intro.querySelector('.ss-entry')){
  const link=document.createElement('a'),url=new URL(location.href);url.searchParams.set('sport',sport?'classic':'2');
  link.className='ss-entry';link.href=url.href;link.textContent=sport?'Voltar ao visual clássico':'Experimentar Sport Science';intro.querySelector('div')?.append(link);
 }
 if(sport&&intro){
  const wordmark=document.querySelector('.topbar .brand h1');if(wordmark)wordmark.textContent='MatchIntel';
  const eyebrow=intro.querySelector('.mi-eyebrow'), title=intro.querySelector('h1'), copy=intro.querySelector('p');
  if(eyebrow)eyebrow.textContent='SPORT SCIENCE';
  if(title)title.textContent='Hoje no futebol';
  if(copy)copy.textContent='Acompanhe os jogos de hoje. Abra uma partida para analisar.';
  const session=intro.querySelector('.mi-session');
  if(session){session.querySelector('span')?.remove();session.querySelector('small')?.remove();}
  const sidebar=document.querySelector('#miToday .mi-sidebar'),brief=sidebar?.querySelector('.mi-brief');
  if(brief&&!sidebar.querySelector('.ss-method')){
   const info=document.createElement('details'),caption=document.createElement('summary');
   info.className='ss-method';caption.textContent='Como interpretamos os dados';
   brief.before(info);info.append(caption,brief);
   const footnote=sidebar.querySelector('.mi-footnote');if(footnote)info.append(footnote);
  }
  const route=sidebar?.querySelector('.mi-route');
  if(route){route.querySelector('.mi-eyebrow')?.remove();const h=route.querySelector('h2');if(h)h.textContent='Mais do MatchIntel';}
  if(list&&!document.querySelector('#miToday .ss-entry-dock')){
   const dock=document.createElement('div');dock.className='ss-entry-dock';list.after(dock);
   const link=intro.querySelector('.ss-entry');if(link)dock.append(link);
  }
 }
 if(sport&&!document.querySelector('#live .ss-legacy-live')){
  const cloud=document.querySelector('#live [data-central-cloud]');
  if(cloud){
   const legacy=document.createElement('details'),hint=document.createElement('summary');legacy.className='ss-legacy-live';
   hint.textContent='Operação legada · Gateway, filtros e sinais';legacy.append(hint);
   while(cloud.nextElementSibling)legacy.append(cloud.nextElementSibling);
   cloud.after(legacy);
  }
 }
 const hv=$('#miHighValue');
 if(sport&&hv&&!hv.closest('details')){
  const details=document.createElement('details'),summary=document.createElement('summary');
  details.className='ss-operational ss-tickets';summary.textContent='Fábrica de bilhetes · simulação';
  const title=hv.querySelector('#miHighValueTitle'),head=hv.querySelector('.hv-head p');
  if(title)title.textContent='Fábrica de bilhetes';
  if(head)head.textContent='Monte um cenário com cotações observadas. A conta não mede a chance real e não envia apostas.';
  hv.before(details);details.append(summary,hv);
  intro?.parentElement?.addEventListener('click',event=>{if(event.target.closest('[data-mi-high-value]'))details.open=true;},true);
 }
}
if(document.readyState==='complete')positionCloudHome();else document.addEventListener('DOMContentLoaded',positionCloudHome,{once:true});
const cloudList={entries:[],upcoming:[],hasMore:false,seenAt:null,selected:null,error:false,busy:false,reported:null,attemptAt:0};
let agendaPage={date:null,entries:[],next:null,busy:false,error:false,loaded:false};
let sportRadarFilter='all', sportRadarQuery='';
function radarSections(host){
 let title=host.querySelector(':scope > [data-radar-title]'),body=host.querySelector(':scope > [data-radar-body]');
 if(title&&body)return {title,body};
 title=document.createElement('div');title.dataset.radarTitle='';
 body=document.createElement('div');body.dataset.radarBody='';
 const form=document.createElement('form');form.className='ss-fixture-search';form.setAttribute('role','search');
 form.innerHTML='<label><span>Buscar partidas</span><input type="search" name="radar-q" maxlength="100" autocomplete="off" enterkeyhint="search" placeholder="Time ou competição"></label><button type="button" class="ss-control" data-radar-clear>Limpar</button>';
 const input=form.querySelector('input'),clear=form.querySelector('button');
 function setQuery(){
  sportRadarQuery=input.value;
  for(const peer of cloudHosts.flatMap(view=>Array.from(view.querySelectorAll('.ss-fixture-search input')))){
   if(peer!==input)peer.value=sportRadarQuery;
   peer.closest('form').querySelector('[data-radar-clear]').disabled=!sportRadarQuery;
  }
  renderCloudList();
 }
 input.value=sportRadarQuery;clear.disabled=!sportRadarQuery;
 input.addEventListener('input',setQuery);
 clear.addEventListener('click',()=>{input.focus({preventScroll:true});input.value='';setQuery();});
 form.addEventListener('submit',event=>{event.preventDefault();input.blur();});
 host.replaceChildren(title,form,body);
 return {title,body};
}
const firstSeen=(rows,at=new Date().toISOString())=>rows.map(row=>({...row,agendaObservedAt:at}));
const cloudClock=m=>m.phase==='HT'?'Intervalo':m.minute==null?'Ao vivo':m.minute+'’';
const cloudScore=m=>m.home_score==null||m.away_score==null?'—':m.home_score+' × '+m.away_score;
function renderCloudList(){
 for(const host of cloudHosts){
  const keepFocus=host.contains(document.activeElement);
  const focus=document.activeElement;
  const focusedFixture=keepFocus?focus.dataset.cloudKey:null;
  const wasReload=keepFocus&&focus.hasAttribute('data-cloud-reload');
  const wasAgenda=keepFocus&&focus.hasAttribute('data-cloud-agenda');
  const home=Boolean(host.closest('#home')), filter=sport&&!home?sportRadarFilter:'all';
  const activeFilter=keepFocus?focus.dataset.ssRadar:null;
  const searching=sport&&radarSearchActive(sportRadarQuery);
  const entries=filter==='agenda'?[]:searching?searchSportFixtures(cloudList.entries,sportRadarQuery):sport&&home?cloudList.entries.slice(0,6):cloudList.entries;
  const agendaRows=filter==='live'?[]:cloudAgendaRows();
  const future=searching?searchSportFixtures(agendaRows,sportRadarQuery):agendaRows;
  const searchFeedback=searching?'<p class="central-cloud-note ss-search-feedback" role="status">'+
   (entries.length+future.length?(filter==='all'?entries.length+' ao vivo · '+future.length+' na agenda.':filter==='live'?entries.length+' ao vivo.':future.length+' na agenda.'):'Nenhuma partida encontrada neste filtro.')+
   ' Busca nos jogos já carregados.</p>':'';
  const filters=sport&&!home?'<div class="ss-radar-controls" aria-label="Filtrar partidas">'+[['all','Todas'],['live','Ao vivo'],['agenda','Agenda']].map(([key,label])=>'<button type="button" class="ss-control" data-ss-radar="'+key+'" aria-pressed="'+(filter===key)+'">'+label+'</button>').join('')+'</div>':'';
  const cards=entries.map((m,i)=>sport?sportMatchCard(m,i,{featured:home&&i===0,stale:cloudList.error,score:cloudScore(m),clock:cloudClock(m)}):'<button type="button" data-cloud-match="'+i+'" data-cloud-key="'+esc(m.match_key)+'"><span><b>'+esc(m.home)+'</b><b>'+esc(m.away)+'</b><small>'+esc(m.competition||'')+'</small></span><span class="central-cloud-score"><b>'+esc(cloudScore(m))+'</b><small>'+esc(cloudClock(m))+(m.provisional?' · provisório':'')+'</small></span></button>').join('');
  host.classList.toggle('ss-home-radar',sport&&home);
  const heading='<div class="central-cloud-title"><div><h2>'+(sport?(home?'Ao vivo':'Radar de partidas'):'Jogos ao vivo')+'</h2>'+(sport?'':'<span>Live Intelligence na nuvem · sem Gateway</span>')+'</div><button type="button" data-cloud-reload '+(cloudList.busy?'aria-disabled="true"':'')+'>Atualizar</button></div>';
  const content=filters+searchFeedback+
   (searching&&!cloudList.error&&!cloudList.busy?'':'<p class="central-cloud-note" role="status">'+(cloudList.error?(cloudList.entries.length?'Conexão instável. Mostrando a última lista recebida.':'Não foi possível consultar a nuvem. Tente atualizar.'):(cloudList.busy&&!cloudList.entries.length?'Buscando partidas…':cloudList.entries.length?(cloudList.reported??cloudList.entries.length)+' registros ao vivo no feed'+(filter==='agenda'?' · mostrando agenda':' · '+entries.length+' exibido(s)'):cloudList.reported?'O feed informa '+cloudList.reported+' partidas ao vivo, mas nenhuma veio nesta resposta.':'Nenhum jogo ao vivo no feed neste momento.'))+'</p>')+
   (cloudList.seenAt?'<small class="central-cloud-note">Lista consultada às '+cloudList.seenAt.toLocaleTimeString('pt-BR',{timeZone:'America/Bahia',hour:'2-digit',minute:'2-digit'})+' (Bahia).'+(sport?'':' Não é o horário das estatísticas.')+'</small>':'')+
   (sport&&cloudList.error?'<div class="ss-state" role="status"><strong>'+(cloudList.seenAt?'Última lista recebida; pode estar antiga.':'Sem feed atualizado.')+'</strong><p>Placar e estatísticas antigas não são dados ao vivo. O histórico continua separado.</p><button type="button" class="ss-control" data-ss-history>Ver histórico</button></div>':'')+
   '<div class="central-cloud-games">'+cards+'</div>'+(sport&&home&&!searching&&cloudList.entries.length>6?'<button type="button" class="ss-control" data-ss-live>Abrir radar completo</button>':'')+(filter==='live'?'':renderCloudAgenda(future,searching));
  if(sport){
   const {title,body}=radarSections(host);
   title.innerHTML=heading;body.innerHTML=content;
  }else host.innerHTML=heading+content;
  host.querySelectorAll('[data-ss-radar]').forEach(button=>button.onclick=()=>{sportRadarFilter=button.dataset.ssRadar;renderCloudList();});
  host.querySelector('[data-ss-live]')?.addEventListener('click',()=>nav("live"));
  host.querySelector('[data-ss-history]')?.addEventListener('click',()=>nav("history"));
  if(activeFilter)Array.from(host.querySelectorAll('[data-ss-radar]')).find(button=>button.dataset.ssRadar===activeFilter)?.focus({preventScroll:true});
  host.querySelector('[data-cloud-reload]')?.addEventListener('click',()=>{if(!cloudList.busy)refreshCloudList(true);});
  host.querySelector('[data-cloud-agenda]')?.addEventListener('click',loadMoreAgenda);
  if(wasReload)host.querySelector('[data-cloud-reload]')?.focus({preventScroll:true});
  if(wasAgenda)(host.querySelector('[data-cloud-agenda]')??host.querySelector('.central-agenda h3'))?.focus({preventScroll:true});
  if(focusedFixture)Array.from(host.querySelectorAll('[data-cloud-key]')).find(b=>b.dataset.cloudKey===focusedFixture)?.focus({preventScroll:true});
  host.querySelectorAll('[data-ss-pre-key]').forEach((b,i)=>b.onclick=()=>openAgendaGame(future[i]));
  host.querySelectorAll('[data-cloud-match]').forEach((b,i)=>b.onclick=()=>{const match=cloudList.entries.find(m=>m.match_key===entries[i].match_key)??entries[i];cloudList.selected=match.match_key;updateCloudDetail(match,true);});
 }
}

function nextAgendaPage(){return agendaPage.loaded?agendaPage.next:cloudList.hasMore?agendaOffset(20,cloudList.reported):null;}
async function loadMoreAgenda(){
 const offset=nextAgendaPage();
 if(offset==null||agendaPage.busy)return;
 const state=agendaPage;
 state.busy=true;state.error=false;renderCloudList();
 try{
  const page=await fetchCloudAgenda(offset);
  if(agendaPage!==state)return;
  if(state.date!==page.date)throw Error('Agenda mudou de data');
  const merged=new Map(state.entries.map(row=>[row.fixtureId,row]));
  for(const row of page.fixtures)merged.delete(row.fixtureId);
  for(const row of firstSeen(page.upcoming))merged.set(row.fixtureId,row);
  state.entries=[...merged.values()];state.loaded=true;state.next=page.next>offset&&page.next<=2000?page.next:null;
 }catch{state.error=true;}
 finally{state.busy=false;renderCloudList();}
}
function cloudAgendaRows(){
 const knownLive=new Set(cloudList.entries.flatMap(m=>m.fixtureIds??[m.fixtureId]));
 let rows=[...new Map([...agendaPage.entries,...cloudList.upcoming].map(m=>[m.fixtureId,m])).values()].filter(m=>!knownLive.has(m.fixtureId)&&(!m.kickoff||Date.parse(m.kickoff)>Date.now()-(sport?90*60000:0))).sort((a,b)=>(a.kickoff?Date.parse(a.kickoff):Infinity)-(b.kickoff?Date.parse(b.kickoff):Infinity)||0);
 return sport?groupSportAgenda(rows):rows;
}
function renderCloudAgenda(rows,searching=false){
 if(!cloudList.seenAt)return '';
 const kickoff=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Bahia',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
 const note=agendaPage.error?'Não foi possível carregar mais jogos da agenda.':cloudList.error?'Última agenda recebida; pode estar desatualizada.':cloudList.hasMore?'Recorte do feed. Outros jogos podem não estar nesta lista.':'Partidas agendadas que a fonte retornou.';
 return '<section class="central-agenda"><h3 tabindex="-1">'+(sport?'Agenda · pré-jogo':'A seguir')+'</h3><small role="status">'+note+'</small>'+(rows.length?'<ul>'+rows.map(m=>sport?'<li class="ss-pre-row"><button type="button" class="ss-pre-open" data-ss-pre-key data-cloud-key="'+esc(agendaKey(m))+'"><span><b>'+esc(m.home)+' × '+esc(m.away)+'</b><small>'+esc(m.competition||'Competição não informada')+'</small><time'+(m.kickoff?' datetime="'+esc(m.kickoff)+'"':'')+'>'+esc(agendaKickoff(m.kickoff))+(m.kickoff?' (Bahia)':'')+'</time>'+(m.kickoff&&Date.parse(m.kickoff)<=Date.now()?'<small>Início não confirmado</small>':'')+'</span><span class="ss-analyze"><i aria-hidden="true">↗</i> Prévia</span></button></li>':'<li><span><b>'+esc(m.home)+' × '+esc(m.away)+'</b><small>'+esc(m.competition||'')+'</small></span><time'+(m.kickoff?' datetime="'+esc(m.kickoff)+'"':'')+'>'+esc(m.kickoff?kickoff.format(new Date(m.kickoff))+' (Bahia)':'Horário não informado')+'</time></li>').join('')+'</ul>':'<p>'+(searching?'Nenhum pré-jogo carregado corresponde à busca.':'Nenhuma partida futura neste recorte.')+'</p>')+(nextAgendaPage()!=null?'<button type="button" data-cloud-agenda aria-disabled="'+agendaPage.busy+'">'+(agendaPage.busy?'Buscando na nuvem…':agendaPage.loaded?'Ver mais jogos da agenda':'Buscar próximos jogos')+'</button>':'')+'</section>';
}

let cloudDetail=null,detailFetch=null,detailRetryAfter=0;
const recentDna=new Map(); // session only, capped, no extra calls
function recordDna(key,reading){
 if(!reading.measurement&&!Object.keys(reading.statConflicts??{}).length)return;
 const history=retainDnaSamples(recentDna.get(key)??[],reading.measurement,reading.statConflicts);
 recentDna.delete(key);
 if(!history.length)return;recentDna.set(key,history);
 if(recentDna.size>8)recentDna.delete(recentDna.keys().next().value);
}
function presentAgendaGame(pre,{error=cloudList.error,listed=true}={}){
 const panel=$("#matchDetail"),focus=panel.querySelector('#ss-pre-refresh')===document.activeElement;
 panel.innerHTML=renderAgendaGame(pre,{error,listed,busy:cloudList.busy});
 panel.querySelector('#ss-pre-refresh')?.addEventListener('click',event=>{if(cloudList.busy)return;event.currentTarget.disabled=true;event.currentTarget.textContent='Conferindo agenda…';refreshCloudList(true);});
 if(focus)panel.querySelector('#ss-pre-refresh')?.focus({preventScroll:true});
}
function openAgendaGame(row){
 if(!row||!sport)return;
 const live=agendaTransition(row,cloudList.entries);
 if(live){cloudList.selected=live.match_key;updateCloudDetail(live,true);return;}
 detailFetch?.abort();
 cloudList.selected=agendaKey(row);
 cloudDetail={key:cloudList.selected,pre:row};
 presentAgendaGame(row);
 showCentral();$("#matchDetail").closest('.sheet').scrollTop=0;
}
function cloudDetailMarkup(m){
 const x=cloudDetail?.key===m.match_key?cloudDetail:null;
 const mm={...m,stats:{_matchintel:{measurement:x?.measurement}},statConflicts:x?.statConflicts,conflictReadings:x?.conflictReadings,statsReason:x?.reason};
 const label=[m.competition,m.provisional?'Placar provisório':'Live Intelligence na nuvem',x?.listStatus].filter(Boolean).join(' · ');
 const opts={minute:cloudClock(m),status:label,score:cloudScore(m),detailState:x?{...x,autoMode:navigator.connection?.saveData?'manual':x.listStatus?'paused':'auto'}:null,tab:x?.tab,dnaSamples:recentDna.get(m.match_key)??[],provisional:m.provisional,linkedIdentity:m.linkedIdentity,clockSource:m.clockSource,scoreConflict:m.scoreConflict,listAt:cloudList.seenAt?.toISOString(),listStatus:x?.listStatus};
 return sport?renderSport(mm,opts):renderCentral(mm,opts);
}
function updateCloudDetail(m,initial=false){
 if(initial){detailFetch?.abort();cloudDetail={key:m.match_key,match:m,tab:'overview'};}
 if(cloudList.selected!==m.match_key)return;
 if(cloudDetail?.key===m.match_key)cloudDetail.match=m;
 const panel=$("#matchDetail");
 const active=panel.contains(document.activeElement)?document.activeElement?.id:null;
 const oldInput=!initial&&sport&&cloudDetail?.tab==='overview'?panel.querySelector('#ss-question-text'):null;
 const draft=oldInput?{value:oldInput.value,start:oldInput.selectionStart,end:oldInput.selectionEnd}:null;
 if(sport)disposeDnaPlot(panel);
 panel.innerHTML=cloudDetailMarkup(m);
 if(sport){
  const detail=cloudDetail;
  const data={...m,stats:{_matchintel:{measurement:detail?.measurement}},statConflicts:detail?.statConflicts};
  const opts={listAt:cloudList.seenAt?.toISOString(),listStatus:detail?.listStatus,
   dna:describeDna(recentDna.get(m.match_key)??[],detail?.measurement,{phase:m.phase,listStale:!!detail?.listStatus,conflicts:detail?.statConflicts})};
  bindGptHandoff(panel,data,opts);
  if(detail)bindLocalQuestions(panel,data,{...opts,dnaSamples:recentDna.get(m.match_key)??[],provisional:m.provisional},detail,draft);
 }
 if(sport)bindDnaPlot(panel,open=>{if(cloudDetail?.key===m.match_key)cloudDetail.dnaPlotOpen=open;});
 panel.querySelector('#central-refresh-stats')?.addEventListener('click',()=>readCloudDetails(m));
 if(sport)bindSportTabs(panel,tab=>{
  cloudDetail.tab=tab;updateCloudDetail(m);
  panel.closest('.sheet').scrollTop=0;panel.querySelector('[aria-selected="true"]')?.focus({preventScroll:true});
 });
 if(active)Array.from(panel.querySelectorAll('[id]')).find(node=>node.id===active&&!node.closest('[hidden]')&&(node.tabIndex>=0||active==='ss-local-answer'))?.focus({preventScroll:true});
 if(draft&&active==='ss-question-text')panel.querySelector('#ss-question-text')?.setSelectionRange(draft.start,draft.end);
 if(initial){showCentral();panel.closest('.sheet').scrollTop=0;readCloudDetails(m);}
}
async function readCloudDetails(m,manual=true){
 if(cloudDetail?.key!==m.match_key||cloudDetail.busy||cloudList.selected!==m.match_key)return;
 const now=Date.now(),visible=document.visibilityState==='visible';
 if(manual&&visible&&now<detailRetryAfter){cloudDetail.reason='Limite de consultas atingido. Aguarde alguns minutos.';updateCloudDetail(m);return;}
 if(!canReadFixture({manual,visible,listed:!cloudList.error&&cloudList.entries.some(row=>row.match_key===m.match_key),live:!['FT','HT','PRE'].includes(m.phase),busy:cloudDetail.busy,saveData:navigator.connection?.saveData===true,now,lastRequestAt:cloudDetail.lastRequestAt,retryUntil:detailRetryAfter,failures:cloudDetail.failures}))return;
 const ctrl=new AbortController();detailFetch=ctrl;
 cloudDetail.busy=true;cloudDetail.lastRequestAt=Date.now();updateCloudDetail(m);
 const display=()=>cloudList.entries.find(row=>row.match_key===m.match_key)??m;
 try{
  const x=await fetchFixtureMeasurement(m,fetch,ctrl.signal);
  if(ctrl.signal.aborted||cloudList.selected!==m.match_key||cloudDetail?.key!==m.match_key)return;
  if(x.retryAfter)detailRetryAfter=Date.now()+(x.retryAfterMs??LIVE_STATS_FAILURE_MS);
  cloudDetail.failures=x.measurement?0:1;
  const conflict=mergeConflictEvidence(cloudDetail,x);
  if(sport)recordDna(m.match_key,{...x,...conflict});
  Object.assign(cloudDetail,{reason:null},x,conflict);
  // A failed/empty consultation does not replace the timestamp of the last observation.
 }catch{
  if(ctrl.signal.aborted||cloudList.selected!==m.match_key||cloudDetail?.key!==m.match_key)return;
  cloudDetail.failures=1;
  cloudDetail.reason='A consulta falhou. O horário de uma medição anterior não foi alterado.';
 }finally{
  if(!ctrl.signal.aborted&&cloudList.selected===m.match_key&&cloudDetail?.key===m.match_key){
   cloudDetail.busy=false;updateCloudDetail(display());
  }
 }
}

async function refreshCloudList(manual=false){
 if(cloudList.busy||!manual&&(document.visibilityState==='hidden'||Date.now()-cloudList.attemptAt<55000))return;
 cloudList.attemptAt=Date.now();cloudList.busy=true;renderCloudList();
 try{
  const result=await fetchCloudFixtures();
  if(agendaPage.date!==result.date)agendaPage={date:result.date,entries:[],next:null,busy:false,error:false,loaded:false};
  cloudList.entries=sport?groupLiveFixtures(result.fixtures):result.fixtures;cloudList.upcoming=firstSeen(result.upcoming);cloudList.hasMore=result.hasMore;cloudList.reported=result.reported;cloudList.seenAt=new Date();cloudList.error=false;
 }catch{cloudList.error=true;}
 finally{
  cloudList.busy=false;renderCloudList();
  if(cloudList.selected&&!$("#matchModal").classList.contains("hidden")&&cloudDetail?.pre){
   const row=cloudDetail.pre, live=!cloudList.error&&agendaTransition(row,cloudList.entries);
   if(live){updateCloudDetail(live,true);$('#matchModal .sheet-head button')?.focus({preventScroll:true});}
   else{
    const fresh=cloudList.upcoming.find(x=>x.fixtureId===row.fixtureId);
    if(fresh&&!cloudList.error)cloudDetail.pre=fresh;
    presentAgendaGame(cloudDetail.pre,{listed:!!fresh});
   }
  }else if(cloudList.selected&&!$("#matchModal").classList.contains("hidden")&&cloudDetail?.match){
   const selected=cloudList.entries.find(m=>m.match_key===cloudList.selected);
   cloudDetail.listStatus=cloudList.error?'Lista sem nova resposta':selected?null:'Partida ausente da última lista';
   updateCloudDetail(selected??cloudDetail.match);
  }
 }
}
function tickCloudDetail(){
 if(document.visibilityState!=='visible'||!cloudList.selected||$('#matchModal').classList.contains('hidden'))return;
 const m=cloudList.entries.find(row=>row.match_key===cloudList.selected);
 if(m?.query)readCloudDetails(m,false);
}
if(cloudHosts.length&&!Object.hasOwn(centralCases,replayKey)){
 refreshCloudList();setInterval(refreshCloudList,60000);setInterval(tickCloudDetail,15000);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){refreshCloudList();tickCloudDetail();}});
}
