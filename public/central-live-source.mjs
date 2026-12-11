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
