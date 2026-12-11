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
test('cloud listing differentiates genuine empty, a fetch error and simulation',async()=>{assert.deepEqual(cloudFixtures({...feed,liveAvailable:0,matches:[]}),{fixtures:[],reported:0});assert.throws(()=>cloudFixtures({...feed,simulated:true}));await assert.rejects(fetchCloudFixtures(async()=>new Response('',{status:503})));});
