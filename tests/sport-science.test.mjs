import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {renderSport,sportEnabled,sportTabKey} from '../public/sport-science.mjs';
import {cases} from '../public/central-replays.mjs';
const t=Date.parse('2026-12-11T18:00:00Z'), at=new Date(t).toISOString(), before=new Date(t-8000).toISOString();
const match={home:'Casa <script>',away:'Fora',competition:'Liga',stats:{_matchintel:{measurement:{schema:1,source:'Múltiplas fontes',kind:'provider_snapshot',observedAt:at,fieldMeta:{corners:{source:'espn',sourceFixture:'A',observedAt:at,minute:35},xg:{source:'fotmob',sourceFixture:'B',observedAt:before,minute:35}},fields:{corners:[0,2],xg:[0,null]}}}}};
const render=(tab,m=match,props={})=>renderSport(m,{tab,score:'0 × 0',minute:'36’',now:t,listAt:new Date(t+1000).toISOString(),provisional:true,...props});
test('Sport Science is opt-in and the classic fallback ignores the flag value',()=>{
 assert.equal(sportEnabled('?sport=2'),true);
 for(const search of ['','?sport=classic','?central=com-cobertura','?sport=true'])assert.equal(sportEnabled(search),false);
});
test('all five navigation tabs keep one selected panel and the same score/time',()=>{
 for(const tab of ['overview','stats','pitch','scenarios','evidence']){
  const s=render(tab);
  assert.equal((s.match(/aria-selected="true"/g)||[]).length,1);
  assert.match(s,new RegExp('id="ss-panel-'+tab+'" aria-labelledby="ss-tab-'+tab+'" tabindex="0"'));
  assert.match(s,/0 × 0/);assert.match(s,/36’/);assert.doesNotMatch(s,/<script>/);
 }
 assert.equal(sportTabKey('evidence','ArrowRight'),'overview');
 assert.equal(sportTabKey('overview','ArrowLeft'),'evidence');
 assert.equal(sportTabKey('pitch','End'),'evidence');
});
test('comparison bars require a pair; zero is visible and blank inputs do not draw a bar',()=>{
 const s=render('stats');
 assert.equal((s.match(/class="ss-measure"/g)||[]).length,1);
 assert.match(s,/<b>0<\/b><span>Escanteios/);
 assert.match(s,/<b>0<\/b><span>xG<\/span><b>—<\/b>/);
 assert.doesNotMatch(s,/NaN/);
});
test('evidence preserves per-field origin and timestamps separately from the score',()=>{
 const s=render('evidence');
 assert.match(s,/Escanteios.*espn · jogo A · .*15:00:00/);
 assert.match(s,/xG.*fotmob · jogo B · .*14:59:52/);
 assert.match(s,/15:00:01.*não da medição estatística/);
 assert.match(s,/não significam consenso/);
});
test('stale and conflicting fields cannot appear as current data in the redesigned view',()=>{
 const stale=render('stats',match,{now:t+181000});
 assert.match(stale,/Estatísticas atrasadas/);assert.doesNotMatch(stale,/class="ss-measure"/);
 const s=render('evidence',{...match,statConflicts:{corners:'Fontes divergiram.'}});
 assert.match(s,/Escanteios<\/th><td>— × —<\/td><td>Fontes divergiram/);
});
test('field and scenario do not invent coordinates or probabilities',()=>{
 assert.match(render('pitch'),/Mapa indisponível/);
 const s=render('scenarios');assert.match(s,/Sem estimativa validada/);assert.match(s,/30’–45’ e 70’–90’/);
 assert.match(s,/intervalo em 0–0/);assert.doesNotMatch(s,/\d+%/);
});
test('saved cases keep explicit replay status and a lack of coverage is not zero',()=>{
 const m=cases['sem-cobertura'];const s=render('evidence',m,{replay:m});
 assert.match(s,/Consulta histórica: API-Football · fixture 1648056/);
 assert.match(s,/REPLAY · NÃO AO VIVO/);assert.match(s,/A API respondeu sem linhas de estatísticas/);
 assert.doesNotMatch(s,/class="ss-measure"/);
});
test('PWA precaches visual modules and never intercepts cloud data routes',()=>{
 const sw=readFileSync(new URL('../public/sw.js',import.meta.url),'utf8');
 assert.match(sw,/"\/sport-science\.mjs"/);assert.match(sw,/m\?js/);assert.match(sw,/u\.pathname\.startsWith\("\/api\/"\)/);
});

test('agenda groups explicit Guadalajara alias only on the same fixture slot',async()=>{
 const {groupSportAgenda}=await import('../public/sport-science.mjs');
 const row={home:'Guadalajara',away:'Cruz Azul',kickoff:'2026-12-14T02:07:00.000Z',competition:null};
 const alias={...row,home:'Chivas de Guadalajara'};
 assert.deepEqual(groupSportAgenda([row,alias]),[row]);
 assert.equal(groupSportAgenda([row,{...alias,kickoff:'2026-12-14T02:12:00.000Z'}]).length,2);
 assert.equal(groupSportAgenda([row,{...alias,home:'Chivas de Guadalajara Sub-23'}]).length,2);
 assert.equal(groupSportAgenda([row,{...alias,competition:'Liga feminina'}]).length,2);
 assert.equal(groupSportAgenda([row,{...alias,home:'Club Deportivo Guadalajara B'}]).length,2);
});
test('highlight never asserts current data from a stale list',async()=>{
 const {sportMatchCard}=await import('../public/sport-science.mjs');
 const html=sportMatchCard({home:'Time A',away:'Time B',match_key:'game-a',provisional:true},0,{featured:true,stale:true,clock:'85’',score:'0 × 0'});
 assert.match(html,/ss-featured/);assert.match(html,/Última lista recebida/);assert.match(html,/0 × 0/);assert.doesNotMatch(html,/No feed ao vivo/);
});

test('quick view puts the score and three key metrics before the long reading',()=>{
 const s=render('overview');
 assert.ok(s.indexOf('class="ss-match-hero"')<s.indexOf('Números do jogo'));
 assert.ok(s.indexOf('Números do jogo')<s.indexOf('Leitura da partida'));
 assert.deepEqual([...s.matchAll(/data-quick-field="([^"]*)"/g)].map(m=>m[1]),['shots','sot','corners']);
 assert.match(s,/Escanteios<\/th><td>0<\/td><td>2<\/td>/);
 assert.match(s,/data-quick-coverage="1"[^>]*>Cobertura parcial/);
 assert.match(s,/data-ss-open="stats">Ver estatísticas/);
 assert.match(s,/data-ss-open="evidence">Ver fontes/);
 assert.doesNotMatch(s,/data-ss-graph/);
});

test('scoreboard updates cannot repaint stale statistics as recent',()=>{
 const fresh=render('overview');
 assert.match(fresh,/<b>Estatísticas:<\/b> 15:00:00 \(Bahia\)/);
 assert.doesNotMatch(fresh,/<b>Estatísticas:<\/b> 15:00:01/);
 const stale=render('overview',match,{now:t+181000,listAt:new Date(t+181000).toISOString()});
 assert.match(stale,/Estatísticas atrasadas/);
 assert.match(stale,/Medição fora da janela de validade/);
 assert.match(stale,/data-quick-coverage="0"/);
 assert.doesNotMatch(stale,/<b>Estatísticas:<\/b>/);
});

test('the summary shows available or missing historical evidence without inventing a graph',()=>{
 for(const [key,count] of [['com-cobertura',3],['sem-cobertura',0]]){
  const m=cases[key],s=render('overview',m,{replay:m});
  assert.match(s,/REPLAY · NÃO AO VIVO/);
  assert.match(s,new RegExp('data-quick-coverage="'+count+'"'));
  assert.doesNotMatch(s,/data-ss-graph/);
 }
});

test('installed Desk opens the new Central by default without changing its manifest identity',()=>{
 const path=name=>new URL('../public/'+name,import.meta.url);
 const manifest=JSON.parse(readFileSync(path('manifest.webmanifest'),'utf8'));
 const app=readFileSync(path('app.js'),'utf8');
 assert.equal(manifest.start_url,'/');
 assert.equal(manifest.scope,'/');
 assert.equal(manifest.short_name,'MatchIntel');
 assert.equal(manifest.display,'standalone');
 assert.match(app,/sportEnabled\(location.search,\{defaultEnabled:true\}\)/);
 for(const search of ['', '?central=sem-cobertura', '?sport=2'])assert.equal(sportEnabled(search,{defaultEnabled:true}),true);
 for(const search of ['?sport=classic','?sport=false'])assert.equal(sportEnabled(search,{defaultEnabled:true}),false);
});

test('Radar searches only loaded fixtures by accent-insensitive team and competition tokens',async()=>{
 const {radarSearchActive,searchSportFixtures}=await import('../public/sport-science.mjs');
 const fixtures=[
  {home:'São Paulo',away:'Bahia',competition:'Copa do Brasil'},
  {home:'Vasco',away:'Atlético',competition:'Série A'},
  {home:'Bahia de Feira',away:'Itabuna',competition:null}
 ];
 assert.equal(radarSearchActive(' × '),false);
 assert.equal(radarSearchActive('são'),true);
 assert.deepEqual(searchSportFixtures(fixtures,'bahia SAO'),[fixtures[0]]);
 assert.deepEqual(searchSportFixtures(fixtures,'copa BRASIL'),[fixtures[0]]);
 assert.deepEqual(searchSportFixtures(fixtures,'vasco série'),[fixtures[1]]);
 assert.deepEqual(searchSportFixtures(fixtures,'bahia'),[fixtures[0],fixtures[2]]);
 assert.equal(searchSportFixtures(fixtures,' '),fixtures);
 assert.deepEqual(searchSportFixtures(fixtures,'desconhecido'),[]);
});

test('Stats and Evidence show time and values individually without treating disagreement as a measured total',()=>{
 const row=(source,sourceFixture,minute,pair,observedAt)=>({source,sourceFixture,minute,pair,observedAt,period:'2H'});
 const disputed={...match,statConflicts:{corners:'Fontes divergentes'},conflictReadings:{corners:[
  row('espn','id <danger>',90,[12,0],at),row('365scores','5',96,[11,null],before)
 ]}};
 for(const tab of ['stats','evidence']){
  const html=render(tab,disputed,{detailState:{}});
  assert.match(html,/Leituras divergentes por fonte/);
  assert.match(html,/espn<\/strong>: 12 × 0.*90’.*15:00:00.*id &lt;danger&gt;/);
  assert.match(html,/365scores<\/strong>: 11 × —.*96’.*14:59:52/);
  assert.doesNotMatch(html,/<danger>/);
  const expired=render(tab,disputed,{now:t+180001});
  assert.match(expired,/fora da janela de 3 minutos/);
  assert.doesNotMatch(expired,/12 × 0/);
 }
 assert.doesNotMatch(render('overview',disputed),/12 × 0/);
 assert.doesNotMatch(render('scenarios',disputed),/12 × 0/);
});
