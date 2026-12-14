import test from 'node:test';import assert from 'node:assert/strict';
import {measurement,measuredPair,onTargetRate,TTL} from '../public/central-measurement.mjs';
import {renderCentral} from '../public/central-partida.mjs';
import {cases} from '../public/central-replays.mjs';
import {fromLiveAnalysis,loadLiveDesk} from '../public/central-live-source.mjs';
const t=Date.parse('2026-12-11T17:00:00Z');
const measured={stats:{_matchintel:{measurement:{schema:1,source:'API-Football',observedAt:new Date(t).toISOString(),minute:35,fields:{sot:[0,1],shots:[2,1],corners:[0,0],xg:[null,0]}}}}};
test('a missing cell cannot become a measured zero',()=>{assert.deepEqual(measuredPair([null,0]),[null,0]);assert.equal(measuredPair(['',false]),null);assert.deepEqual(measurement(measured,t).values.corners,[0,0]);});
test('a legacy row and a future/invalid observation do not confer provenance',()=>{assert.equal(measurement({stats:{shots:[0,0]},provider_fetched_at:new Date(t).toISOString()},t).state,'missing');assert.equal(measurement(measured,t-31000).state,'missing');});
test('a score update does not reset the stats TTL',()=>{const next={...measured,home_score:2,minute:40,provider_fetched_at:new Date(t+TTL+1).toISOString()};assert.equal(measurement(next,t+TTL+1).state,'stale');assert.equal(measurement(next,t+TTL+1).observedAt,new Date(t).toISOString());});
test('measured zero numerator remains zero, zero denominator does not produce a rate',()=>{assert.equal(onTargetRate({shots:[1,2],sot:[0,0]}).value,0);assert.equal(onTargetRate({shots:[0,0],sot:[0,0]}).value,null);assert.equal(onTargetRate({shots:[1,2],sot:[3,0]}).value,null);});
test('real historical examples display 5/13 and explicit missing reasons',()=>{const render=r=>renderCentral(r,{score:'—',minute:r.minute+'’',replay:r});assert.match(render(cases['com-cobertura']),/38,5%.*5 no alvo ÷ 13/);assert.match(render(cases['sem-cobertura']),/sem linhas de estatísticas/);assert.doesNotMatch(render(cases['sem-cobertura']),/0%/);});
test('Live snapshot time cannot fake the time of a statistic',()=>{const m=fromLiveAnalysis({matchId:'x',homeTeam:'A',awayTeam:'B',minute:0,score:{home:0,away:0},observedAt:new Date(t).toISOString(),confirmedMetrics:[{metric:'shots',home:0,away:1}]});assert.equal(m.home_score,0);assert.equal(measurement(m,t).state,'missing');assert.match(renderCentral(m,{score:'0 × 0',minute:'0’'}),/não informa o horário por campo/);});
test('Live ingestion rejects a simulated response',async()=>{await assert.rejects(loadLiveDesk(async()=>new Response(JSON.stringify({simulated:true,mode:'demo',matches:[]}))),/origem/);});

import {cloudFixtures,fetchCloudFixtures} from '../public/central-live-source.mjs';
const feed={mode:'live',simulated:false,liveAvailable:2,matches:[
 {id:'a',home_team:'A',away_team:'B',status:'LIVE',clock:{minute:0,period:'1H'},score:{home:0,away:0},scoreStatus:'PROVISIONAL'},
 {id:'a',home_team:'A',away_team:'B',status:'LIVE'},
 {id:'b',home_team:'C',away_team:'D',status:'HT',clock:{minute:45}},
 {id:'c',home_team:'E',away_team:'F',status:'FT'},
 {id:'d',home_team:'G',away_team:'H',status:'SCHEDULED'},
]};
test('cloud listing opens independently of local gateway and preserves measured 0',async()=>{const r=await fetchCloudFixtures(async path=>{assert.equal(path,'/api/live-intelligence-fixtures');return new Response(JSON.stringify(feed));});assert.equal(r.reported,2);assert.equal(r.fixtures.length,2);assert.equal(r.fixtures[0].home_score,0);assert.equal(r.fixtures[0].minute,0);assert.equal(r.fixtures[0].provisional,true);assert.equal(r.fixtures[1].phase,'HT');assert.equal(r.fixtures[1].home_score,null);assert.equal(measurement(r.fixtures[0],t).state,'missing');});
test('cloud listing differentiates genuine empty, a fetch error and simulation',async()=>{assert.deepEqual(cloudFixtures({...feed,liveAvailable:0,matches:[]}),{fixtures:[],reported:0,upcoming:[],hasMore:false});assert.throws(()=>cloudFixtures({...feed,simulated:true}));await assert.rejects(fetchCloudFixtures(async()=>new Response('',{status:503})));});

import {readCloudMeasurement,fetchFixtureMeasurement,mergeConflictEvidence} from '../public/central-live-source.mjs';
const fixture={fixtureId:'abc',query:{providerMatchIds:{'365scores':'5',espn:'8'}}};
const snapshot={provider:'365scores',providerMatchId:'5',observedAt:new Date(t).toISOString(),status:'LIVE',clock:{minute:35,period:'1H'},metricScopes:{corners:'MATCH',shots:'MATCH',shotsOnTarget:'MATCH',xg:'PERIOD'},metrics:{corners:{home:1,away:0},shots:{home:4,away:5},shotsOnTarget:{home:2,away:2},xg:{home:4,away:4}}};
const cloudData=s=>({mode:'live',simulated:false,evidence:{snapshots:s}});
test('selected-partida provider snapshot preserves measured zero, scope and provenance',()=>{const x=readCloudMeasurement(cloudData([snapshot]),fixture,t);assert.deepEqual(x.measurement.fields.corners,[1,0]);assert.equal(x.measurement.fields.xg,undefined);assert.equal(x.measurement.observedAt,snapshot.observedAt);assert.equal(x.measurement.sourceFixture,'5');assert.equal(onTargetRate(x.measurement.fields).value,100*4/9);});
test('raw incompatible identity, stale and score-only inputs cannot replace statistics',()=>{for(const s of [{...snapshot,providerMatchId:'OTHER'},{...snapshot,observedAt:new Date(t-180001).toISOString()},{...snapshot,metrics:{}}])assert.equal(readCloudMeasurement(cloudData([s]),fixture,t).measurement,undefined);});
test('concurrent disagreement removes only the disputed fields',()=>{const other={...snapshot,provider:'espn',providerMatchId:'8',metrics:{corners:{home:8,away:0}}};const x=readCloudMeasurement(cloudData([snapshot,other]),fixture,t);assert.equal(x.measurement.fields.corners,undefined);assert.deepEqual(x.measurement.fields.shots,[4,5]);assert.match(x.statConflicts.corners,/divergiram/);});
test('429 triggers a retry pause indication, not an invented measurement',async()=>{const x=await fetchFixtureMeasurement(fixture,async(path,opts)=>{assert.equal(path,'/api/live-intelligence-match');assert.equal(opts.method,'POST');return new Response('',{status:429});});assert.equal(x.retryAfter,true);assert.equal(x.measurement,undefined);});

test('accepts complementary sources per field without counting them as consensus',()=>{
 const b={...snapshot,provider:'espn',providerMatchId:'8',observedAt:new Date(t-12000).toISOString(),metricScopes:{xg:'MATCH'},metrics:{xg:{home:0,away:0.22}}};
 const x=readCloudMeasurement(cloudData([snapshot,b]),fixture,t);
 assert.equal(x.measurement.sourceCount,2);assert.deepEqual(x.measurement.fields.xg,[0,.22]);assert.equal(x.measurement.fieldMeta.xg.source,'espn');assert.equal(x.measurement.fieldMeta.corners.source,'365scores');
 const m=measurement({stats:{_matchintel:{measurement:x.measurement}}},t+175000);assert.equal(m.values.xg,undefined);assert.deepEqual(m.values.corners,[1,0]);assert.ok(m.expired.xg);
});
test('descriptive ratio abstains when numerator and denominator come from different snapshots',()=>{
 const v={shots:[4,5],sot:[2,2]};
 const a={source:'365scores',sourceFixture:'1',observedAt:new Date(t).toISOString()};
 assert.equal(onTargetRate(v,{shots:a,sot:{...a,source:'espn'}}).value,null);
 assert.equal(onTargetRate(v,{shots:a,sot:{...a,observedAt:new Date(t+1000).toISOString()}}).value,null);
 assert.equal(onTargetRate(v,{shots:a,sot:a}).value,400/9);
});

test('agenda uses actual PRE rows, dates with zones, and does not turn them into live games',()=>{
 const pre={id:'p',status:'PRE',home_team:'A',away_team:'B',kickoff:'2026-12-11T16:30:00-03:00',score:{home:0,away:0}};
 const rows=cloudFixtures({...feed,hasMore:true,matches:[...feed.matches,pre,{...pre,id:'q',kickoff:'2026-12-11T19:30:00'},{...pre,id:'a'},pre]});
 assert.deepEqual(rows.fixtures.map(x=>x.fixtureId),['a','b']);
 assert.deepEqual(rows.upcoming.map(x=>[x.fixtureId,x.kickoff]),[['p','2026-12-11T19:30:00.000Z'],['q',null]]);
 assert.equal(rows.hasMore,true);
 assert.ok(!('home_score' in rows.upcoming[0]));
});

import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
test('Desk cache and local alerts do not claim that the Live cloud is down',()=>{
 const script=readFileSync(new URL('../public/contingency-p23.js',import.meta.url),'utf8');
 for(const mode of ['cache','local','none','cloud']){
  const hooks={},el={};
  const window={fetch:()=>{},addEventListener:(k,fn)=>{if(k==='DOMContentLoaded'&&!hooks[k])hooks[k]=fn;},MATCHINTEL_CONTINGENCY:{mode}};
  runInNewContext(script,{window,document:{querySelector:()=>el,addEventListener(){},hidden:true},sessionStorage:{getItem:()=> 'test'},setInterval(){}});
  hooks.DOMContentLoaded();
  if(mode==='cloud')assert.match(el.className,/hidden/);
  else {assert.match(el.innerHTML,/MÓDULOS DESK/);assert.doesNotMatch(el.innerHTML,/sem nuvem|nuvem indisponível/i);}
 }
});

import {agendaOffset,fetchCloudAgenda} from '../public/central-live-source.mjs';
test('agenda asks for a bounded page after the current live matches',async()=>{
 assert.equal(agendaOffset(20,29),29);
 assert.equal(agendaOffset(20,7),20);
 assert.equal(agendaOffset(20,null),null);
 const result=await fetchCloudAgenda(29,async path=>{
  assert.equal(path,'/api/live-intelligence-agenda/29');
  return new Response(JSON.stringify({...feed,offset:29,hasMore:true,date:'2026-12-11',matches:[{id:'p',status:'PRE',home_team:'A',away_team:'B'}]}));
 });
 assert.equal(result.next,30);assert.equal(result.upcoming.length,1);
 await assert.rejects(fetchCloudAgenda(2001,()=>{throw Error('never') }),/Página/);
 await assert.rejects(fetchCloudAgenda(29,async()=>new Response(JSON.stringify({...feed,offset:20,date:'2026-12-11'}))),/confirmou/);
});

import {canReadFixture,retryAfterMs,LIVE_STATS_AUTO_MS,LIVE_STATS_FAILURE_MS} from '../public/central-live-source.mjs';
test('only the open visible game gets periodic refresh, with data saver and retry gates',()=>{
 const state={now:t+LIVE_STATS_AUTO_MS,lastRequestAt:t};
 assert.equal(canReadFixture(state),true);
 for(const opt of [{busy:true},{visible:false},{listed:false},{live:false},{saveData:true},{failures:1},{retryUntil:t+LIVE_STATS_AUTO_MS+1}])assert.equal(canReadFixture({...state,...opt}),false);
 assert.equal(canReadFixture({...state,manual:true,saveData:true,listed:false,live:false}),true);
 assert.equal(canReadFixture({...state,now:t+LIVE_STATS_AUTO_MS-1}),false);
 assert.equal(canReadFixture({...state,failures:1,now:t+LIVE_STATS_FAILURE_MS}),true);
 assert.equal(canReadFixture({...state,manual:true,now:t+29999}),false);
});
test('pause respects a longer provider Retry-After and uses a safe fallback',async()=>{
 assert.equal(retryAfterMs('240',t),240000);
 assert.equal(retryAfterMs(new Date(t+420000).toUTCString(),t),420000);
 assert.equal(retryAfterMs('invalid',t),180000);
 const x=await fetchFixtureMeasurement(fixture,async()=>new Response('',{status:429,headers:{'Retry-After':'300'}}));
 assert.equal(x.retryAfterMs,300000);
});
test('an old valid metric is never shown as valid after a conflict on that metric',()=>{
 const m={...measured,statConflicts:{corners:'Fontes divergiram',sot:'Fontes divergiram'}};
 const d=measurement(m,t);
 assert.equal(d.values.corners,undefined);assert.equal(d.values.sot,undefined);
 assert.equal(onTargetRate(d.values,d.fieldMeta).value,null);
 assert.deepEqual(d.values.shots,[2,1]);
});

test('linked disagreement preserves verified readings, separate clocks and measured zero',()=>{
 const seen=(provider,providerMatchId,minute,delay,metrics)=>({provider,providerMatchId,status:'LIVE',
  observedAt:new Date(t-delay).toISOString(),clock:{minute,period:'2H'},metrics,
  metricScopes:Object.fromEntries(Object.keys(metrics).map(field=>[field,'MATCH']))});
 const evidence=readCloudMeasurement(cloudData([
  seen('espn','8',90,500,{corners:{home:12,away:0}}),
  seen('365scores','5',96,1500,{corners:{home:11,away:0},xg:{home:1.73,away:1.22}}),
  seen('bbc','6',90,2000,{corners:{home:12,away:0}}),
  seen('bbc','wrong',96,0,{corners:{home:42,away:0}})
 ]),{...fixture,query:{providerMatchIds:{...fixture.query.providerMatchIds,bbc:'6'}},detailLinks:[{},{}]},t);
 assert.equal(evidence.measurement.fields.corners,undefined);
 assert.deepEqual(evidence.measurement.fields.xg,[1.73,1.22]);
 assert.deepEqual(evidence.conflictReadings.corners.map(r=>[r.source,r.sourceFixture,r.minute,r.pair,r.observedAt]),
  [['espn','8',90,[12,0],new Date(t-500).toISOString()],['365scores','5',96,[11,0],new Date(t-1500).toISOString()],['bbc','6',90,[12,0],new Date(t-2000).toISOString()]]);
});
test('a failed or partial refresh cannot clear a disputed statistic',()=>{
 const saved={statConflicts:{corners:'diff'},conflictReadings:{corners:[{source:'espn',observedAt:new Date(t).toISOString()}]}};
 assert.deepEqual(mergeConflictEvidence(saved,{reason:'offline'}),saved);
 assert.deepEqual(mergeConflictEvidence(saved,{measurement:{fields:{xg:[0,1]}}}),saved);
 const next=at=>({measurement:{fields:{corners:[0,0]},fieldMeta:{corners:{observedAt:new Date(at).toISOString()}}}});
 assert.deepEqual(mergeConflictEvidence(saved,next(t)),saved);
 assert.deepEqual(mergeConflictEvidence(saved,next(t-1000)),saved);
 assert.deepEqual(mergeConflictEvidence(saved,next(t+1000)),{statConflicts:{},conflictReadings:{}});
 assert.ok(saved.statConflicts.corners);
});
