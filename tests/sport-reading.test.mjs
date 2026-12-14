import test from 'node:test';
import assert from 'node:assert/strict';
import {readMatch} from '../public/sport-reading.mjs';
import {renderSport} from '../public/sport-science.mjs';
import {retainDnaSamples} from '../public/sport-dna.mjs';
import {readFileSync} from 'node:fs';

const now=Date.parse('2026-12-14T01:57:00Z');
function make({offset=0,minute=85,period='2H',phase='2H',fixture='c1',source='espn',fields={corners:[0,2],sot:[1,1],xg:[0,null]}}={}){
 const observedAt=new Date(now+offset).toISOString();
 const fieldMeta=Object.fromEntries(Object.keys(fields).map(k=>[k,{source,sourceFixture:fixture,observedAt,minute,period}]));
 return {home:'Casa <script>',away:'Fora',phase,minute,home_score:0,away_score:0,stats:{_matchintel:{measurement:{schema:1,kind:'provider_snapshot',source,observedAt,fieldMeta,fields}}}};
}
test('native reader interprets verified two-sided observations but not absent or partial totals',()=>{
 const r=readMatch(make(),{now});
 assert.equal(r.state,'ready');
 assert.deepEqual(r.summary.map(({field,comparison,pair})=>[field,comparison,pair]),[['sot','even',[1,1]],['corners','away',[0,2]]]);
 assert.ok(r.gaps.some(r=>r.field==='xg'&&r.reason==='um time sem medição'));
 assert.ok(r.gaps.some(r=>r.field==='shots'&&r.reason==='sem medição verificável no tempo atual'));
 assert.equal(r.recent.length,0);
 assert.match(r.stages.late,/Na janela/);
});
test('abstains for replay, stale list/statistics and previous half',()=>{
 assert.equal(readMatch(make(),{now,replay:{}}).state,'replay');
 assert.equal(readMatch(make(),{now,listStatus:'429'}).state,'list-stale');
 assert.equal(readMatch(make({offset:-181000}),{now,listAt:new Date(now).toISOString()}).state,'stale');
 assert.equal(readMatch(make({period:'1H'}),{now}).state,'unverified');
 assert.equal(readMatch(make({fixture:''}),{now}).state,'unverified');
});
test('comparable measurements report only observed increments, including measured zero',()=>{
 const curr=make();
 const prior=make({offset:-150000,minute:81,fields:{corners:[0,1],sot:[1,1]}});
 const dnaSamples=retainDnaSamples(retainDnaSamples([],prior.stats._matchintel.measurement,{},now),curr.stats._matchintel.measurement,{},now);
 const opt={now,dnaSamples};
 assert.deepEqual(readMatch(curr,opt).recent.map(x=>x.delta),[[0,0],[0,1]]);
 assert.ok(!readMatch({...curr,statConflicts:{corners:'Divergência'}},opt).recent.some(x=>x.field==='corners'));
});
test('halftime distinguishes provisional, confirmed draw, and not eligible',()=>{
 const ht=make({phase:'HT',period:'1H',minute:45});
 assert.match(readMatch(ht,{now}).stages.halftime,/critério.*cumprido/i);
 assert.match(readMatch({...ht,home_score:1},{now}).stages.halftime,/não cumprido/);
 assert.match(readMatch(ht,{now,provisional:true}).stages.halftime,/aguardando/i);
});
test('native card is in the default overview, preserves source and escapes text, and never displays a prediction',()=>{
 const s=renderSport(make({fields:{corners:[2,0],sot:[0,0]}}),{now});
 assert.match(s,/Leitura da partida/);assert.match(s,/Casa &lt;script&gt;/);assert.doesNotMatch(s,/<script>/);
 assert.match(s,/espn · jogo c1/);assert.match(s,/Não há probabilidade validada/);
 assert.match(s,/data-ss-open="scenarios"/);assert.doesNotMatch(s,/data-gpt-copy/);
 const sw=readFileSync(new URL('../public/sw.js',import.meta.url),'utf8');
 assert.ok(sw.includes(JSON.parse(readFileSync(new URL("../public/release.json",import.meta.url),"utf8")).id.replace(/^(\d{4})\.(\d{2})\.(\d{2})-sportscience\.(\d+)$/,"sportscience-$1$2$3-$4"))); assert.match(sw,/"\/sport-reading\.mjs"/);
});
