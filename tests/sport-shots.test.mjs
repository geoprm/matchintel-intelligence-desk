import test from 'node:test';
import assert from 'node:assert/strict';
import {shotProfile} from '../public/sport-shots.mjs';
import {readCloudMeasurement} from '../public/central-live-source.mjs';
import {questionTopic,answerTopic} from '../public/sport-questions.mjs';
import {renderSport} from '../public/sport-science.mjs';
const now=Date.parse('2026-12-14T02:12:55Z'), at=new Date(now).toISOString();
const m={fixtureId:'fixture',query:{providerMatchIds:{espn:'A','365scores':'B'}},home:'Equipe A',away:'Equipe B',phase:'2H',minute:86};
function snapshot(provider,providerMatchId,metrics,scope='MATCH'){
 return {provider,providerMatchId,status:'LIVE',observedAt:at,clock:{period:'2H',minute:86},metrics:Object.fromEntries(Object.entries(metrics).map(([k,[home,away]])=>[k,{home,away}])),metricScopes:Object.fromEntries(Object.keys(metrics).map(k=>[k,scope]))};
}
const s=(metrics)=>snapshot('espn','A',metrics);
const withStats=(...snapshots)=>{const r=readCloudMeasurement({mode:'live',simulated:false,evidence:{snapshots}},m,now);return {...m,statConflicts:r.statConflicts,stats:{_matchintel:{measurement:r.measurement}}};};
test('one exact source may supply shots while another supplies corners',()=>{
 const a=withStats(snapshot('365scores','B',{corners:[1,7]}),s({shots:[7,8],shotsOnTarget:[0,4],shotsOffTarget:[3,1],blockedShots:[4,3],xg:[0.4,1.15]}));
 const r=shotProfile(a,{now});
 assert.equal(r.coverage,5);assert.deepEqual(r.accuracy.map(x=>x.value),[0,50]);assert.equal(r.rows[0].source,'espn');
 assert.match(answerTopic('shots',a,{now}),/Chutes no alvo: 0 × 4.*espn, jogo A/);
});
test('one provider may give only on-target or only one side, but never a made-up rate',()=>{
 const a=withStats(s({shotsOnTarget:[0,null]}));
 const r=shotProfile(a,{now});assert.deepEqual(r.rows[1].pair,[0,null]);assert.deepEqual(r.accuracy.map(x=>x.value),[null,null]);
 const b=withStats(s({shots:[0,8]}),snapshot('365scores','B',{shotsOnTarget:[0,4]}));
 assert.deepEqual(shotProfile(b,{now}).accuracy.map(x=>x.value),[null,null]);
 assert.deepEqual(shotProfile(withStats(s({shots:[0,2],shotsOnTarget:[0,5]})),{now}).accuracy.map(x=>x.value),[null,null]);
});
test('reproduces real coverage shape: cards, offsides and source attacks without shots',()=>{
 const a=withStats(snapshot('365scores','B',{corners:[1,7],possession:[36,64],yellowCards:[1,3],offsides:[1,2],attacks:[45,67],redCards:[0,0]}));
 assert.equal(shotProfile(a,{now}).coverage,0);
 const ui=renderSport(a,{tab:'stats',now});
 for(const text of ['Sem cobertura de finalizações','Amarelos','Impedimentos','Ataques (contagem da fonte)'])assert.ok(ui.includes(text),text);
 assert.match(answerTopic('shots',a,{now}),/não trouxeram finalizações verificáveis/);
 assert.match(answerTopic('coverage',a,{now}),/Amarelos: 1 × 3.*Impedimentos: 1 × 2/);
});
test('a stale match, wrong fixture id or non-match scope cannot be used',()=>{
 const good=withStats(s({shots:[4,5],shotsOnTarget:[3,1]}));
 assert.equal(shotProfile(good,{now:now+181000}).coverage,0);
 assert.equal(shotProfile(good,{now,listStatus:'timeout'}).coverage,0);
 assert.equal(shotProfile(withStats(snapshot('espn','WRONG',{shots:[4,5]})),{now}).coverage,0);
 assert.equal(shotProfile(withStats(snapshot('espn','A',{shots:[4,5]},'HALF')),{now}).coverage,0);
});
test('chutes ao gol route to shots, not goals; when a shot occurred is not inferred',()=>{
 assert.equal(questionTopic('Quantos chutes a gol?'),'shots');
 assert.equal(questionTopic('Quantos chutes no alvo?'),'shots');
 assert.equal(questionTopic('Em que minuto foi o último chute no alvo?'),'shotEvents');
 assert.match(answerTopic('shotEvents',m,{now}),/não dá para dizer em qual minuto/);
 assert.equal(questionTopic('Vai sair gol depois dos 85?'),'goals');
});
