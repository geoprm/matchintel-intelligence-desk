import test from 'node:test';
import assert from 'node:assert/strict';
import {groupLiveFixtures} from '../public/sport-fixture-link.mjs';
import {cloudFixtures,fetchFixtureMeasurement} from '../public/central-live-source.mjs';
import {agendaTransition} from '../public/sport-agenda.mjs';
import {renderSport} from '../public/sport-science.mjs';
const kickoff='2026-12-14T02:07:00.000Z';
const make=(id,home,pid,minute,score={home:0,away:0},extra={})=>({
 id,home_team:home,away_team:'Cruz Azul',match_date:'2026-12-13',kickoff,
 provider_match_ids:pid,status:'LIVE',scoreStatus:'PROVISIONAL',score,clock:{period:'1H',minute},...extra});
const a=make('09856e35-0ab0-438e-a57a-5e00480443c3','Guadalajara',{espn:'401938872'},35);
const b=make('05f0f14e-75a8-45bc-84e2-ddb3e080fff8','Chivas de Guadalajara',{'365scores':'4907619'},36);
const rows=(...matches)=>cloudFixtures({mode:'live',simulated:false,matches}).fixtures;
const link=(...r)=>groupLiveFixtures(rows(...r));
test('verified Chivas fixture is one stable card with sources accessed by their own IDs',()=>{
 const [r]=link(a,b);assert.equal(link(a,b).length,1);
 assert.equal(r.home,'Chivas de Guadalajara');assert.equal(r.minute,36);assert.equal(r.clockSource,'365scores');
 assert.equal(r.match_key,link(b,a)[0].match_key);assert.equal(r.match_key,link(a)[0].match_key);
 assert.deepEqual(r.detailLinks.map(l=>l.fixtureId),[b.id,a.id]);
 assert.equal(agendaTransition({fixtureId:a.id},[r]),r);
 assert.equal(agendaTransition({fixtureId:'other'},[r]),null);
 assert.equal(rows(a,b).length,2);
});
test('aliases, reused IDs, different category, wrong kickoff, and ambiguity do not trigger a guess',()=>{
 for(const wrong of [{...b,id:'generic'},{...b,home_team:'Chivas de Guadalajara U23'},{...b,kickoff:'2026-12-14T03:07:00Z'},{...b,provider_match_ids:{'365scores':'wrong'}},{...b,away_team:'Cruz Azul (F)'}]){
  assert.equal(link(a,wrong).length,2);
 }
 assert.equal(link({...a,competition:'Liga MX'},{...b,competition:'Outro torneio'}).length,2);
 assert.equal(link({...a,id:'x',home_team:'Guadalajara'},{...b,id:'y',home_team:'Guadalajara'}).length,2,'missing competition');
 assert.equal(link({...a,id:'x',competition:'Liga X'},{...b,id:'y',home_team:'Guadalajara',competition:'Liga X'}).length,1);
 assert.equal(link({...a,id:'x',competition:'Liga X'},{...a,id:'y',competition:'Liga X'}).length,2,'same provider');
});
test('score disagreement stays visible but no score is synthesized',()=>{
 const [r]=link(a,{...b,score:{home:1,away:0}});
 assert.equal(r.scoreConflict,true);assert.equal(r.home_score,null);assert.equal(r.away_score,null);
 assert.match(renderSport(r,{scoreConflict:r.scoreConflict,score:'—',clockSource:r.clockSource,minute:'36’'}),/PLACAR DIVERGENTE.*36’ · 365scores/);
});
const snap=(provider,providerMatchId,minute,metrics)=>({provider,providerMatchId,observedAt:new Date().toISOString(),status:'LIVE',clock:{period:'1H',minute},metrics,metricScopes:Object.fromEntries(Object.keys(metrics).map(k=>[k,'MATCH']))});
const real=snapshots=>new Response(JSON.stringify({mode:'live',simulated:false,evidence:{snapshots}}));
test('only separate, identity-checked requests feed measurements; different totals are not averaged',async()=>{
 const r=link(a,b)[0], seen=[];
 const measurement=await fetchFixtureMeasurement(r,async(_,request)=>{
  const req=JSON.parse(request.body);seen.push(req);
  return req.matchId===a.id?real([snap('espn','401938872',35,{shots:{home:8,away:8},corners:{home:1,away:2}})]):
   real([snap('365scores','4907619',36,{xg:{home:.31,away:.4},corners:{home:2,away:2}}),snap('espn','401938872',36,{possession:{home:60,away:40}})]);
 });
 assert.deepEqual(seen.map(x=>[x.matchId,x.query.providerMatchIds]),[[b.id,b.provider_match_ids],[a.id,a.provider_match_ids]]);
 assert.deepEqual(measurement.measurement.fields,{shots:[8,8],xg:[.31,.4]});
 assert.equal(measurement.measurement.fieldMeta.shots.source,'espn');
 assert.equal(measurement.measurement.fieldMeta.shots.minute,35);
 assert.equal(measurement.measurement.fieldMeta.xg.sourceFixture,'4907619');
 assert.match(measurement.statConflicts.corners,/Sem valor unificado/);
});
test('a failed source is not a vote, and a limit is respected while preserving the other source',async()=>{
 const r=link(a,b)[0];
 const out=await fetchFixtureMeasurement(r,async(_,request)=>JSON.parse(request.body).matchId===a.id?new Response('',{status:429,headers:{'retry-after':'300'}}):real([snap('365scores','4907619',36,{shotsOnTarget:{home:0,away:0}})]));
 assert.equal(out.retryAfterMs,300000);assert.deepEqual(out.measurement.fields.sot,[0,0]);
 assert.equal(out.measurement.sourceCount,1);
});
