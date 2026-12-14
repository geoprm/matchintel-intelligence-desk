import test from 'node:test';
import assert from 'node:assert/strict';
import {agendaTransition,agendaGameState,agendaKickoff,renderAgendaGame} from '../public/sport-agenda.mjs';
import {readFileSync} from 'node:fs';
const kickoff='2026-12-14T02:07:00Z',now=Date.parse(kickoff)-1000;
const row={fixtureId:'abc',home:'A <img>',away:'B',kickoff,competition:'Liga',agendaObservedAt:'2026-12-14T02:01:00Z'};
test('agenda preserves planned Bahia time, not an inferred score or live phase',()=>{
 assert.match(agendaKickoff(kickoff),/13\/12.*23:07/);
 assert.equal(agendaGameState(row,{now}).badge,'PRÉ-JOGO');
 assert.equal(agendaGameState(row,{now:now+1001}).badge,'INÍCIO NÃO CONFIRMADO');
 assert.equal(agendaGameState(row,{now:now+1001,error:true}).badge,'ÚLTIMO REGISTRO DA AGENDA');
 assert.equal(agendaGameState(row,{now,listed:false}).badge,'ÚLTIMO REGISTRO DA AGENDA');
 assert.match(agendaGameState({...row,kickoff:null},{now}).summary,/não confirmou o horário/);
});
test('8 similar names or time are not a cross-feed fixture join',()=>{
 const other={fixtureId:'other',match_key:'cloud:other',home:row.home,away:row.away,kickoff};
 assert.equal(agendaTransition(row,[other]),null);
 assert.equal(agendaTransition(row,[{...other,fixtureId:'abc'}]),null);
 const same={fixtureId:'abc',match_key:'cloud:abc',phase:'1H'};
 assert.equal(agendaTransition(row,[other,same]),same);
});
test('pre-match renders fixture provenance, lineup/prediction gaps and escaped team details',()=>{
 const s=renderAgendaGame(row,{now});
 assert.match(s,/A &lt;img&gt;/);assert.doesNotMatch(s,/<img/);
 assert.match(s,/Escalações.*Nem escalação provável nem oficial/);
 assert.match(s,/Sem previsão validada/);
 assert.match(s,/Live Intelligence · partida abc · consultado em .*23:01:00/);
 assert.doesNotMatch(s,/\d+%|0 × 0|data-gpt-copy/);
 assert.match(readFileSync(new URL('../public/sw.js',import.meta.url),'utf8'),/"\/sport-agenda\.mjs"/);
});
