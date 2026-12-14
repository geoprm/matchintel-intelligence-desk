import {MAX_LINKED_SOURCES} from './sport-fixture-link.mjs';
import {measuredPair} from './central-measurement.mjs';
const map={shots:'shots',shotsOnTarget:'sot',corners:'corners',possession:'possession',xg:'xg',redCards:'redCards'};
const count=v=>typeof v==='number'&&Number.isInteger(v)&&v>=0?v:null;
export function fromLiveAnalysis(row){
 if(typeof row?.matchId!=='string'||typeof row.homeTeam!=='string'||typeof row.awayTeam!=='string')return null;
 // observedAt identifies the consensus snapshot, not the measurement time of each feed.
 // The published contract has no per-field timestamps. Do not use it as fresh stats.
 const values={};
 for(const field of row.confirmedMetrics??[]){
  const k=Object.hasOwn(map,field?.metric)?map[field.metric]:null;
  const pair=measuredPair([field?.home,field?.away]);if(k&&pair)values[k]=pair;
 }
 const clock=typeof row.observedAt==='string'&&Number.isFinite(Date.parse(row.observedAt))?row.observedAt:null;
 return {match_key:'live:'+row.matchId,home:row.homeTeam,away:row.awayTeam,minute:count(row.minute),phase:row.period,competition:row.competition,home_score:count(row.score?.home),away_score:count(row.score?.away),liveEvidence:{values,at:clock,providers:Array.isArray(row.providers)?row.providers.filter(v=>typeof v==='string'):[]}};
}
export async function loadLiveDesk(fetcher=fetch){
 const response=await fetcher('/api/live-intelligence-analysis',{cache:'no-store',signal:AbortSignal.timeout(9000)});
 if(!response.ok)throw Error('Fonte Live indisponível');
 const data=await response.json();
 if(data.simulated!==false||data.mode!=='live'||!Array.isArray(data.matches))throw Error('A origem não confirmou dados reais');
 return data.matches.map(fromLiveAnalysis).filter(Boolean);
}

export function cloudFixtures(data){
 if(data?.mode!=='live'||data.simulated!==false||!Array.isArray(data.matches))throw Error('Agenda real não confirmada');
 const found=new Map(),upcoming=new Map();
 for(const row of data.matches){
  if(!['LIVE','HT','PRE'].includes(row?.status)||typeof row.id!=='string'||!row.id||typeof row.home_team!=='string'||!row.home_team.trim()||typeof row.away_team!=='string'||!row.away_team.trim())continue;
  if(row.status==='PRE'){
   const at=typeof row.kickoff==='string'&&/(?:Z|[+-]\d{2}:\d{2})$/i.test(row.kickoff)?Date.parse(row.kickoff):NaN;
   if(!upcoming.has(row.id))upcoming.set(row.id,{fixtureId:row.id,home:row.home_team,away:row.away_team,competition:typeof row.competition==='string'?row.competition:null,kickoff:Number.isFinite(at)?new Date(at).toISOString():null});
   continue;
  }
  if(found.has(row.id))continue;
  const provisional=row.scoreStatus==='PROVISIONAL';
  const date=typeof row.match_date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(row.match_date)?row.match_date:null;const ids=Object.fromEntries(Object.entries(row.provider_match_ids??{}).filter(([key,id])=>allowedSources.has(key)&&typeof id==='string'&&id.length<=120));
  found.set(row.id,{fixtureId:row.id,query:date?{homeTeam:row.home_team,awayTeam:row.away_team,date,competition:row.competition??null,...(row.kickoff?{kickoff:row.kickoff}:{}),providerMatchIds:ids}:null,match_key:'cloud:'+row.id,home:row.home_team,away:row.away_team,competition:row.competition,phase:row.status==='HT'?'HT':row.clock?.period||'LIVE',minute:count(row.clock?.minute),home_score:count(row.score?.home),away_score:count(row.score?.away),provisional,sourceCount:count(row.sourceCount)});
 }
 return {fixtures:[...found.values()],reported:count(data.liveAvailable),upcoming:[...upcoming.values()].filter(row=>!found.has(row.fixtureId)).sort((a,b)=>(a.kickoff?Date.parse(a.kickoff):Infinity)-(b.kickoff?Date.parse(b.kickoff):Infinity) || 0),hasMore:data.hasMore===true,...(typeof data.date==='string'?{date:data.date}:{})};
}
export async function fetchCloudFixtures(fetcher=fetch){
 const r=await fetcher('/api/live-intelligence-fixtures',{cache:'no-store',signal:AbortSignal.timeout(18000)});
 if(!r.ok)throw Error('Agenda da nuvem indisponível');
 return cloudFixtures(await r.json());
}

export function agendaOffset(pageSize,liveCount){
 return Number.isInteger(pageSize)&&pageSize>0&&Number.isInteger(liveCount)&&liveCount>=0?Math.max(pageSize,liveCount):null;
}
export async function fetchCloudAgenda(offset,fetcher=fetch){
 if(!Number.isInteger(offset)||offset<0||offset>2000)throw Error('Página inválida');
 const r=await fetcher('/api/live-intelligence-agenda/'+offset,{cache:'no-store',signal:AbortSignal.timeout(18000)});
 if(!r.ok)throw Error('Agenda indisponível');
 const body=await r.json();
 if(body.offset!==offset||typeof body.date!=='string')throw Error('A origem não confirmou a página solicitada');
 return {...cloudFixtures(body),date:body.date,next:body.hasMore?offset+body.matches.length:null};
}

const allowedSources=new Set(['365scores','espn','bbc','fotmob','sportmonks','api-football']);
const fieldMap={shots:'shots',shotsOnTarget:'sot',shotsOffTarget:'offTarget',blockedShots:'blocked',corners:'corners',possession:'possession',xg:'xg',redCards:'redCards',yellowCards:'yellowCards',offsides:'offsides',attacks:'attacks'};
function inRange(n,key){return n===null||(typeof n==='number'&&n>=0&&Number.isFinite(n)&&(key==='possession'?n<=100:key==='xg'?true:Number.isInteger(n)));}
export function readCloudMeasurement(data,match,now=Date.now()){
 if(data?.mode!=='live'||data.simulated!==false||!Array.isArray(data.evidence?.snapshots))return {reason:'O motor não confirmou uma leitura real.'};
 const obs=data.evidence.snapshots.flatMap(s=>{
  if(!allowedSources.has(s?.provider)||match.query?.providerMatchIds?.[s.provider]!==s.providerMatchId||!['LIVE','HT','FT'].includes(s.status))return [];
  const t=Date.parse(s.observedAt);
  if(!Number.isFinite(t)||t>now+30000||now-t>180000)return [];
  const fields={};
  for(const [id,key] of Object.entries(fieldMap)){
   const v=s.metrics?.[id];const pair=[v?.home??null,v?.away??null];
   if(s.metricScopes?.[id]!=='MATCH'||!pair.every(n=>inRange(n,key))||pair.every(n=>n===null))continue;
   fields[key]=pair;
  }
  if(!Object.keys(fields).length)return [];
  return [{schema:1,source:s.provider,sourceFixture:s.providerMatchId,observedAt:new Date(t).toISOString(),providerUpdatedAt:typeof s.providerUpdatedAt==='string'&&Number.isFinite(Date.parse(s.providerUpdatedAt))?s.providerUpdatedAt:null,minute:count(s.clock?.minute),period:s.clock?.period,fields,kind:'provider_snapshot'}];
 });
 if(!obs.length)return {reason:'As fontes não entregaram uma medição válida e recente para este jogo.'};
 const fields={},fieldMeta={},statConflicts={},conflictReadings={};
 for(const key of Object.values(fieldMap)){
  const reports=obs.filter(e=>e.fields[key]);
  if(!reports.length)continue;
  reports.sort((a,b)=>b.fields[key].filter(v=>v!==null).length-a.fields[key].filter(v=>v!==null).length||Date.parse(b.observedAt)-Date.parse(a.observedAt));
  const first=reports[0],value=first.fields[key];
  const comparable=reports.slice(1).filter(e=>e.source!==first.source&&first.period!=null&&Number.isInteger(first.minute)&&e.period===first.period&&(match.detailLinks?Number.isInteger(e.minute):e.minute===first.minute)&&Math.abs(Date.parse(e.observedAt)-Date.parse(first.observedAt))<=60000);
  const disagree=comparable.find(e=>e.fields[key].some((n,k)=>n!==null&&value[k]!==null&&n!==value[k]));
  if(disagree){
   const reading=x=>x.source+' · '+x.minute+'’ · '+x.fields[key].map(n=>n??'—').join(' × ');
   statConflicts[key]=match.detailLinks?'Leituras diferentes: '+reading(first)+'; '+reading(disagree)+'. Sem valor unificado.':'Fontes divergiram na mesma janela de observação.';
   const bySource=new Map();
   for(const r of [first,disagree,...comparable]){
    if(bySource.has(r.source))continue;
    bySource.set(r.source,{source:r.source,sourceFixture:r.sourceFixture,period:r.period,
     minute:r.minute,observedAt:r.observedAt,providerUpdatedAt:r.providerUpdatedAt,pair:r.fields[key]});
   }
   conflictReadings[key]=[...bySource.values()];
   continue;
  }
  fields[key]=value;
  fieldMeta[key]={source:first.source,sourceFixture:first.sourceFixture,observedAt:first.observedAt,providerUpdatedAt:first.providerUpdatedAt,minute:first.minute,period:first.period};
 }
 if(!Object.keys(fields).length)return {reason:'As fontes divergem nos campos medidos.',statConflicts,conflictReadings};
 const fieldStamps=Object.values(fieldMeta),newest=fieldStamps.slice().sort((a,b)=>Date.parse(b.observedAt)-Date.parse(a.observedAt))[0];
 const sourceCount=new Set(fieldStamps.map(x=>x.source)).size;
 return {measurement:{...newest,schema:1,source:sourceCount===1?newest.source:'Múltiplas fontes',sourceFixture:sourceCount===1?newest.sourceFixture:null,fields,fieldMeta,sourceCount,kind:'provider_snapshot'},statConflicts,conflictReadings};

}
export const LIVE_STATS_AUTO_MS=90000;
export const LIVE_STATS_FAILURE_MS=180000;
export function canReadFixture({manual=false,visible=true,listed=true,live=true,busy=false,saveData=false,now=Date.now(),lastRequestAt=null,retryUntil=0,failures=0}={}){
 if(busy||!visible||now<retryUntil)return false;
 if(!manual&&(!listed||!live||saveData))return false;
 const gap=manual?30000:failures?LIVE_STATS_FAILURE_MS:LIVE_STATS_AUTO_MS;
 return lastRequestAt==null||now-lastRequestAt>=gap;
}
export function retryAfterMs(value,now=Date.now()){
 if(typeof value!=='string'||!value.trim())return LIVE_STATS_FAILURE_MS;
 const ms=/^\d+$/.test(value.trim())?Number(value)*1000:Date.parse(value)-now;
 return Number.isFinite(ms)?Math.max(LIVE_STATS_FAILURE_MS,ms):LIVE_STATS_FAILURE_MS;
}
// A new scoreboard or unrelated metric cannot resolve a previous field conflict.
export function mergeConflictEvidence(previous,reading){
 const statConflicts={...previous.statConflicts,...reading.statConflicts};
 const conflictReadings={...previous.conflictReadings,...reading.conflictReadings};
 for(const field of Object.keys(reading.measurement?.fields??{})){
  if(reading.statConflicts?.[field])continue;
  const prior=previous.conflictReadings?.[field];
  const observed=Date.parse(reading.measurement.fieldMeta?.[field]?.observedAt);
  if(prior?.length&&(!Number.isFinite(observed)||prior.some(r=>Date.parse(r.observedAt)>=observed)))continue;
  delete statConflicts[field];delete conflictReadings[field];
 }
 return {statConflicts,conflictReadings};
}
async function fetchOneFixture(match,fetcher,signal){
 const r=await fetcher('/api/live-intelligence-match',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({matchId:match.fixtureId,query:match.query}),cache:'no-store',signal});
 if(r.status===429)return {reason:'Limite de consultas atingido. Tente de novo em alguns minutos.',retryAfter:true,retryAfterMs:retryAfterMs(r.headers.get('retry-after'))};
 if(!r.ok)throw Error('Resposta de estatísticas indisponível');
 return {data:await r.json()};
}
export async function fetchFixtureMeasurement(match,fetcher=fetch,signal){
 if(!match.query||typeof match.fixtureId!=='string')return {reason:'A agenda não devolveu identificação suficiente.'};
 const timeout=signal?AbortSignal.any([signal,AbortSignal.timeout(36000)]):AbortSignal.timeout(36000);
 const links=match.detailLinks;
 if(!links||links.length<2||links.length>MAX_LINKED_SOURCES){
  const result=await fetchOneFixture(match,fetcher,timeout);
  return result.data?readCloudMeasurement(result.data,match):result;
 }
 const all=await Promise.allSettled(links.map(link=>fetchOneFixture(link,fetcher,timeout)));
 const providerMatchIds={}, snapshots=[], limited=[];
 let available=0;
 for(let i=0;i<all.length;i++){
  const response=all[i], expected=links[i].query.providerMatchIds;
  if(response.status!=='fulfilled')continue;
  const {data,retryAfter,retryAfterMs}=response.value;
  if(retryAfter)limited.push(retryAfterMs);
  if(data?.mode!=='live'||data.simulated!==false||!Array.isArray(data.evidence?.snapshots))continue;
  available++;
  Object.assign(providerMatchIds,expected);
  for(const snapshot of data.evidence.snapshots){
   if(snapshot&&Object.hasOwn(expected,snapshot.provider)&&expected[snapshot.provider]===snapshot.providerMatchId)snapshots.push(snapshot);
  }
 }
 const combined=readCloudMeasurement({mode:'live',simulated:false,evidence:{snapshots}},{...match,query:{providerMatchIds}});
 if(!available&&!limited.length)throw Error('Nenhuma das fontes respondeu');
 if(limited.length)Object.assign(combined,{retryAfter:true,retryAfterMs:Math.max(...limited)});
 return combined;
}
