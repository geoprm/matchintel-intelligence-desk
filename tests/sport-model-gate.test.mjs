import test from 'node:test';
import assert from 'node:assert/strict';
import {forecastDecision,wilsonLower} from '../scripts/forecast-gate.mjs';
import {gptReading} from '../public/sport-gpt.mjs';
import {renderSport} from '../public/sport-science.mjs';
const valid={target:'corners85_ft_ge1',engineId:'corner-lab',engineVersion:'1',datasetVersion:'v1',evaluation:'forward_live',unseen:true,rightsApproved:true,
 calibrationSeparate:true,windowMatch:true,clockVerified:true,brier:.16,baselineBrier:.2,eligible:500,shown:100,hits:90,leagueCount:2,threshold:.8};
test('80% of a small sample and an in-sample/lab result cannot be promoted',()=>{
 assert.ok(wilsonLower(40,50)<.8);
 assert.equal(forecastDecision({...valid,shown:12,hits:12}).approved,false);
 assert.equal(forecastDecision({...valid,evaluation:'historic_events'}).approved,false);
 assert.equal(forecastDecision({...valid,hits:80}).approved,false);
 assert.equal(forecastDecision({...valid,rightsApproved:false}).approved,false);
 assert.equal(forecastDecision({...valid,baselineBrier:.12}).approved,false);
 assert.equal(forecastDecision({...valid,shown:501,hits:500}).approved,false);
 assert.equal(forecastDecision(null).approved,false);
 assert.equal(forecastDecision(valid).approved,true);assert.equal(forecastDecision(valid).coverage,.2);
});
const now=Date.parse('2026-12-14T01:00:00Z'),t=new Date(now).toISOString();
const reading={schema:1,kind:'provider_snapshot',source:'365scores',sourceFixture:'g',observedAt:t,fields:{corners:[0,4],shots:[9,3]},fieldMeta:{corners:{source:'365scores',sourceFixture:'g',observedAt:t,minute:85,period:'2H'}}};
const match={home:'Casa',away:'Fora',phase:'2H',minute:84,home_score:0,away_score:0,provisional:true,stats:{_matchintel:{measurement:reading}},internal:'should_not_export'};
test('GPT handoff exports only fresh source-traceable evidence; measured zero and two time domains survive',()=>{
 const s=gptReading('sniper',match,{now,listAt:new Date(now+1000).toISOString()});
 const data=JSON.parse(s.split('\n\n')[1]);assert.match(s,/MatchIntel Sniper/);
 assert.equal(data.publishedForecast,false);
 assert.equal(data.scoreboard.minute,84);assert.equal(data.evidence[0].minute,85);
 assert.equal(data.evidence[0].home,0);assert.ok(data.missing.includes('shots'));
 assert.doesNotMatch(s,/should_not_export/);
 assert.equal(gptReading('sniper',match,{now:now+180001}),null);
 assert.equal(gptReading('pro',match,{now,listStatus:'Sem lista'}),null);
 assert.equal(gptReading('pro',{...match,statConflicts:{corners:'conflict'}},{now}),null);
 assert.match(renderSport(match,{tab:'evidence',now}),/Copiar para MatchIntel Pro/);
});
