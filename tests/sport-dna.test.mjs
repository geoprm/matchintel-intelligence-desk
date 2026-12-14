import test from 'node:test';
import assert from 'node:assert/strict';
import {retainDnaSamples,describeDna,scenarioStages} from '../public/sport-dna.mjs';
import {renderSport} from '../public/sport-science.mjs';
const now=Date.parse('2026-12-14T01:00:00Z');
const m=(minute,pair,minutesAgo=0,{source='365scores',fixture='4908067',period='2H',field='corners'}={})=>{
 const observedAt=new Date(now-minutesAgo*60000).toISOString();
 return {schema:1,kind:'provider_snapshot',source,observedAt,minute,period,fields:{[field]:pair},
 fieldMeta:{[field]:{source,sourceFixture:fixture,period,observedAt,minute}}};
};
const run=(a,b,opts={})=>describeDna(retainDnaSamples(retainDnaSamples([],a,{},now-300000),b,{},now),b,{now,phase:'2H',...opts});
test('DNA compares same-field, same-source pairs only and keeps zero changes',()=>{
 const a=m(80,[4,2],5),b=m(85,[4,5]);
 const [out]=run(a,b); assert.deepEqual(out.delta,[0,3]);assert.equal(out.sourceFixture,'4908067');assert.equal(out.points,2);
 for(const option of [{source:'espn'},{fixture:'other'},{period:'1H'},{field:'sot'}])assert.deepEqual(run(a,m(85,[4,5],0,option)),[]);
});
test('no fresh trend from short gaps, scoreboard rollover, revisions or partial stat pairs',()=>{
 const a=m(80,[4,2],5);
 for(const b of [m(81,[4,5]),m(85,[null,5]),m(85,[3,5]),m(85,[4,5],4)])assert.deepEqual(run(a,b),[]);
 assert.deepEqual(run(a,m(85,[4,5]),{phase:'1H'}),[]);
 assert.deepEqual(run(a,m(85,[4,5]),{listStale:true}),[]);
 assert.deepEqual(run(a,m(85,[4,5]),{conflicts:{corners:'Incompatível'}}),[]);
});
test('no fabricated intermediate points or deltas across a retracted counter',()=>{
 const a=m(80,[4,2],5),b=m(82,[3,3],3),c=m(85,[6,5]);
 let h=retainDnaSamples([],a,{},now-300000);
 h=retainDnaSamples(h,b,{},now-180000);
 h=retainDnaSamples(h,c,{},now);
 assert.equal(h.length,3);assert.deepEqual(describeDna(h,c,{now,phase:'2H'}),[]);
});
test('a second sample at same clock replaces observation but does not add a time point',()=>{
 let h=retainDnaSamples([],m(85,[4,2],1),{},now);
 h=retainDnaSamples(h,m(85,[4,3]),{},now);
 assert.equal(h.length,1);assert.deepEqual(h[0].pair,[4,3]);assert.deepEqual(describeDna(h,m(85,[4,3]),{now,phase:'2H'}),[]);
});
test('the 0–0 second-half rule requires confirmed halftime and respects the kickoff window',()=>{
 const p={phase:'1H',minute:42,home_score:0,away_score:0};
 assert.match(scenarioStages(p).halftime,/aguardando intervalo/);
 assert.match(scenarioStages({...p,phase:'HT'}).halftime,/0 × 0 cumprido; sem estimativa/);
 assert.match(scenarioStages({...p,phase:'HT',away_score:1}).halftime,/não cumprido/);
 assert.match(scenarioStages({...p,phase:'HT',provisional:true}).halftime,/Aguardando placar/);
 assert.match(scenarioStages({...p,phase:'2H',minute:85}).late,/observação/);
 assert.match(scenarioStages({...p,phase:'1H',minute:46}).corners,/Fora da janela/);
 assert.match(scenarioStages({...p,listStatus:'sem lista'}).late,/sem nova leitura/);
});
test('DNA visual gives measured delta and provenance, while scenarios never emit odds',()=>{
 const a=m(80,[4,2],5),b=m(85,[4,5]),h=retainDnaSamples(retainDnaSamples([],a,{},now-300000),b,{},now);
 const match={home:'Casa',away:'Fora',phase:'2H',minute:85,home_score:0,away_score:0,stats:{_matchintel:{measurement:b}}};
 const view=renderSport(match,{tab:'overview',now,dnaSamples:h});assert.match(view,/DNA da partida/);
 assert.match(view,/<strong>0<\/strong><b>Escanteios<\/b><strong>3<\/strong>/);
 assert.match(view,/80’–85’ · 365scores · jogo 4908067 · 2 medições/);
 const s=renderSport(match,{tab:'scenarios',now,dnaSamples:h});assert.match(s,/Na janela de observação/);assert.doesNotMatch(s,/\d+%/);
});
test('time chart is only offered with three observed points and preserves a text table',()=>{
 const a=m(80,[2,2],5),b=m(82,[2,3],3),c=m(85,[4,5]);
 let h=retainDnaSamples([],a,{},now-300000);
 h=retainDnaSamples(h,b,{},now-180000);h=retainDnaSamples(h,c,{},now);
 const match={home:'Casa',away:'Fora',phase:'2H',minute:85,stats:{_matchintel:{measurement:c}}};
 const render=dnaSamples=>renderSport(match,{tab:'overview',now,dnaSamples});
 assert.match(render(h),/Ver medições no tempo · Escanteios/);
 assert.match(render(h),/data-ss-graph>Ver gráfico/);
 assert.doesNotMatch(render(h.slice(1)),/data-ss-graph/);
 assert.match(render(h),/data-points="\[\[80,2,2\],\[82,2,3\],\[85,4,5\]\]"/);
 assert.match(render(h),/<caption>Medições de Escanteios/);
 assert.doesNotMatch(render(h.filter(x=>x.minute!==82)),/data-points=/);
});

test('a conflict with no usable metrics resets only the affected trend',()=>{
 let history=retainDnaSamples([],m(80,[4,2],5),{},now-300000);
 history=retainDnaSamples(history,m(80,[2,1],5,{field:'sot'}),{},now-300000);
 history=retainDnaSamples(history,undefined,{corners:'diff'},now-180000);
 history=retainDnaSamples(history,m(85,[6,3]),{},now);
 assert.deepEqual(history.map(p=>[p.field,p.minute]),[['sot',80],['corners',85]]);
 assert.deepEqual(describeDna(history,m(85,[6,3]),{now,phase:'2H'}),[]);
});
