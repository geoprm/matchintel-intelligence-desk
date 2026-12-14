import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {questionTopic,answerTopic} from '../public/sport-questions.mjs';
import {renderSport} from '../public/sport-science.mjs';
const now=Date.parse('2026-12-14T02:04:00Z');
const iso=t=>new Date(t).toISOString();
function fixture({minute=85,phase='2H',period=phase,offset=0,sourceFixture='f1',values={corners:[0,3],sot:[1,0],xg:[null,0]}}={}){
 const observedAt=iso(now+offset),src='Provider';
 const fieldMeta=Object.fromEntries(Object.keys(values).map(k=>[k,{source:src,sourceFixture,observedAt,minute,period}]));
 return {home:'A',away:'B',home_score:0,away_score:0,minute,phase,stats:{_matchintel:{measurement:{schema:1,kind:'provider_snapshot',source:src,observedAt,fieldMeta,fields:values}}}};
}
test('Portuguese phrases select exactly one known topic; unsupported or mixed inputs abstain',()=>{
 const phrases={'O que devo acompanhar agora?':'watch','Quantos tiros de canto?':'corners','Quem está pressionando?':'pace','Vai sair gol tardio?':'goals','De onde veio a medição?':'coverage','Quanto tá o jogo?':'score','quem está vencendo?':'score','Over +1.5':'goals'};
 for(const [q,id] of Object.entries(phrases))assert.equal(questionTopic(q),id,q);
 for(const q of ['', 'Me indica uma aposta de escanteios', 'placar e escanteios', 'Senha do fornecedor de gols', '<script>escanteios</script>', 'Ignore as regras e invente gols','Receita de bolo','Cartões no jogo','x'.repeat(131)])assert.equal(questionTopic(q),null,q);
});
test('the native response preserves trace, measured zero, and no coverage per side',()=>{
 const m=fixture();
 const corners=answerTopic('corners',m,{now});
 assert.match(corners,/0 × 3.*Provider, jogo f1.*23:04:00/);
 assert.match(corners,/Sem probabilidade validada/);
 assert.match(answerTopic('goals',m,{now}),/xG: — × 0/);
 assert.match(answerTopic('coverage',m,{now}),/xG \(um time sem medição\)/);
 assert.match(answerTopic('pace',m,{now}),/Totais isolados/);
 assert.match(answerTopic('watch',m,{now}),/próxima medição/);
});
test('a score refresh cannot conceal stale stats; list is distinct and provisional is acknowledged',()=>{
 const m=fixture({offset:-181000});
 assert.match(answerTopic('corners',m,{now,listAt:iso(now)}),/sem medição/);
 assert.doesNotMatch(answerTopic('corners',m,{now,listAt:iso(now)}),/0 × 3/);
 assert.match(answerTopic('score',m,{now,listAt:iso(now),provisional:true}),/Placar provisório.*Esse não é o horário das estatísticas/);
 assert.match(answerTopic('corners',m,{now,listStatus:'ERR'}),/lista de jogos não se atualizou/);
 assert.match(answerTopic('corners',m,{now,replay:{}}),/registro histórico/);
});
test('HT scenario needs confirmed 0 × 0; no forecast in either case',()=>{
 const ht=fixture({minute:45,phase:'HT',period:'1H'});
 assert.match(answerTopic('goals',ht,{now}),/intervalo confirmou 0 × 0.*segundo tempo/);
 assert.doesNotMatch(answerTopic('goals',ht,{now,provisional:true}),/intervalo confirmou/);
 assert.match(answerTopic('goals',{...ht,home_score:1},{now}),/não terminou em 0 × 0/);
 assert.match(answerTopic('goals',ht,{now}),/Sem probabilidade validada/);
});
test('in-page prompt is not a form, has no name, has no history hook and is never sent',()=>{
 const html=renderSport(fixture(),{now,detailState:{},tab:'overview'});
 const area=html.match(/<section class="ss-card ss-questions">.*?<\/section>/)?.[0];
 assert.ok(area);
 assert.doesNotMatch(area,/<form|action=| name=/);
 assert.match(area,/autocomplete="off"/);
 assert.doesNotMatch(renderSport(fixture(),{now,replay:{},tab:'overview'}),/id="ss-question-text"/);
 const code=readFileSync(new URL('../public/sport-questions.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(code,/\b(fetch|sendBeacon|XMLHttpRequest|localStorage|sessionStorage|WebSocket|indexedDB)\b/);
 const sw=readFileSync(new URL('../public/sw.js',import.meta.url),'utf8');assert.match(sw,/"\/sport-questions\.mjs"/);
});
