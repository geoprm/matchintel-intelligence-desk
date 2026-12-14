import test from 'node:test';
import assert from 'node:assert/strict';
import {groupLiveFixtures} from '../public/sport-fixture-link.mjs';
import {cloudFixtures,fetchFixtureMeasurement} from '../public/central-live-source.mjs';
import {agendaTransition} from '../public/sport-agenda.mjs';
import {renderSport,sportMatchCard} from '../public/sport-science.mjs';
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

const evening=(id,home,away,providers,minute,score,extra={})=>make(id,home,providers,minute,score,{
 away_team:away,match_date:'2026-12-14',kickoff:'2026-12-14T20:00:00.000Z',clock:{period:'2H',minute},...extra
});
const hull=evening('d7663cc8-3ab1-4539-9cd1-af3bea6de873','Hull','Spurs',{espn:'401879205'},81,{home:2,away:0});
const hullBbc=evening('4b0f97aa-a8c9-4849-a1b0-0952e8cca6aa','Hull City','Spurs',{bbc:'cwlyl7n7j2yet'},80,{home:2,away:0});
const hull365=evening('8390884a-cec7-4c52-8349-5d424578cceb','Hull City','Tottenham',{'365scores':'4741956'},81,{home:2,away:0});
const hullUnconfirmed=evening('0ee615c5-654b-4f6c-a030-5096f2a20e22','Hull City','Tottenham Hotspur',{sportmonks:'19722058'},null,null);
const espanyol=evening('9de82ba2-9d87-4a5a-a281-cef7b7b2d489','Espanyol','Celta Vigo',{espn:'401882772',bbc:'cqx2wdldnrdgt'},81,{home:1,away:0});
const espanyol365=evening('36943929-0817-4f69-9823-fa6debf5c325','RCD Espanyol','Celta de Vigo',{'365scores':'4750757'},82,{home:1,away:0});
test('Hull links three recorded identities but does not attach an unconfirmed fourth',()=>{
 const [h,u]=link(hull,hullBbc,hull365,hullUnconfirmed);
 assert.equal(link(hull,hullBbc,hull365).length,1);
 assert.deepEqual(new Set(h.fixtureIds),new Set([hull.id,hullBbc.id,hull365.id]));
 assert.equal(h.sourceCount,3);assert.equal(h.minute,81);assert.equal(h.home,'Hull City');assert.equal(h.away,'Tottenham');
 assert.equal(h.match_key,link(hull365,hullBbc)[0].match_key);
 assert.equal(agendaTransition({fixtureId:hullBbc.id},[h,u]),h);
 assert.equal(u.fixtureId,hullUnconfirmed.id);assert.equal(u.detailLinks,undefined);
 assert.equal(rows(hull,hullBbc,hull365).length,3);
});
test('Espanyol links a two-provider row to 365Scores without guessing who set the integrated clock',()=>{
 const integrated={...espanyol,clock:{period:'2H',minute:83}};
 const [e]=link(integrated,espanyol365);
 assert.equal(link(integrated,espanyol365).length,1);
 assert.match(sportMatchCard(e,0,{clock:'82’'}),/3 fontes identificadas/);
 assert.match(sportMatchCard(link(espanyol)[0],0,{clock:'81’'}),/^(?!.*fontes identificadas)/);
 assert.equal(e.sourceCount,3);assert.equal(e.clockSource,null);assert.equal(e.minute,83);
 assert.deepEqual(e.detailLinks.map(x=>x.query.providerMatchIds),[espanyol.provider_match_ids,espanyol365.provider_match_ids]);
 assert.match(e.scoreReadings[0].source,/Registro integrado \(espn \+ bbc\)/);
 assert.equal(link({...espanyol,provider_match_ids:{espn:'401882772',bbc:'different'}},espanyol365).length,2);
 assert.equal(link({...espanyol,kickoff:'2026-12-14T20:01:00Z'},espanyol365).length,2);
});
test('three exact disjoint sources link, but repeated sources or a fourth never do',()=>{
 const fixtures=[{espn:'a'},{bbc:'b'},{'365scores':'c'},{sportmonks:'d'}].map((provider_match_ids,i)=>({
  ...hull,id:'exact-'+i,competition:'Liga X',provider_match_ids
 }));
 assert.equal(link(...fixtures.slice(0,3)).length,1);
 assert.equal(link(...fixtures).length,4);
 assert.equal(link(...fixtures.slice(0,2),{...fixtures[2],provider_match_ids:{bbc:'e','365scores':'c'}}).length,3);
});
const liveSnap=(p,id,m,metrics)=>({...snap(p,id,m,metrics),clock:{period:'2H',minute:m}});
test('Hull requests three original IDs and preserves shots, targets, corners and separately sourced xG during BBC throttling',async()=>{
 const seen=[];
 const out=await fetchFixtureMeasurement(link(hull,hullBbc,hull365)[0],async(_,request)=>{
  const req=JSON.parse(request.body);seen.push(req);
  if(req.matchId===hullBbc.id)return new Response('',{status:429,headers:{'retry-after':'300'}});
  if(req.matchId===hull.id)return real([liveSnap('espn','401879205',81,{shots:{home:9,away:14},shotsOnTarget:{home:3,away:3},corners:{home:5,away:10}})]);
  return real([liveSnap('365scores','4741956',81,{xg:{home:1.22,away:1.28}}),liveSnap('bbc','cwlyl7n7j2yet',81,{attacks:{home:99,away:99}})]);
 });
 assert.equal(seen.length,3);
 for(const r of [hull,hullBbc,hull365])assert.deepEqual(seen.find(x=>x.matchId===r.id)?.query.providerMatchIds,r.provider_match_ids);
 assert.deepEqual(out.measurement.fields,{shots:[9,14],sot:[3,3],corners:[5,10],xg:[1.22,1.28]});
 assert.equal(out.measurement.fieldMeta.shots.source,'espn');
 assert.equal(out.measurement.fieldMeta.xg.source,'365scores');
 assert.equal(out.retryAfterMs,300000);
});
test('Espanyol reads two original rows, rejecting wrong native IDs within a multi-source response',async()=>{
 const seen=[];
 const out=await fetchFixtureMeasurement(link(espanyol,espanyol365)[0],async(_,request)=>{
  const req=JSON.parse(request.body);seen.push(req.matchId);
  return req.matchId===espanyol.id?
   real([liveSnap('espn','401882772',81,{shots:{home:20,away:11},corners:{home:9,away:7}}),
    liveSnap('bbc','wrong',80,{attacks:{home:1,away:2}}),
    liveSnap('bbc','cqx2wdldnrdgt',80,{shotsOnTarget:{home:6,away:2}})]):
   real([liveSnap('365scores','4750757',82,{xg:{home:1.73,away:1.14}})]);
 });
 assert.deepEqual(seen,[espanyol365.id,espanyol.id]);
 assert.deepEqual(out.measurement.fields,{shots:[20,11],sot:[6,2],corners:[9,7],xg:[1.73,1.14]});
 assert.equal(out.measurement.fieldMeta.sot.source,'bbc');
 assert.equal(out.measurement.fieldMeta.xg.minute,82);
});
