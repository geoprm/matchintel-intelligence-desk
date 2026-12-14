import {shotProfile} from "./sport-shots.mjs";
import {TOPICS} from "./sport-questions.mjs";
import {readMatch} from "./sport-reading.mjs";
import {gptReading} from "./sport-gpt.mjs";
import {describeDna,DNA_FIELDS,scenarioStages} from "./sport-dna.mjs";
import {fields,measurement,TTL} from './central-measurement.mjs';

export const SPORT_TABS={overview:'Visão geral',stats:'Estatísticas',pitch:'Campo',scenarios:'Cenários',evidence:'Evidências'};
export function sportEnabled(search,{defaultEnabled=false}={}){
 const mode=new URLSearchParams(search).get('sport');
 return mode===null?defaultEnabled:mode==='2';
}
const e=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const fmt=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2});
const local=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Bahia',dateStyle:'short',timeStyle:'medium'});
const time=value=>value&&Number.isFinite(Date.parse(value))?local.format(new Date(value)):'Horário não informado';
const num=(value,id)=>typeof value==='number'?fmt.format(value)+(id==='possession'?'%':''):'—';
const tabId=id=>'ss-tab-'+id;
export function sportTabKey(current,key){
 const order=Object.keys(SPORT_TABS),i=Math.max(0,order.indexOf(current));
 if(key==='Home')return order[0];
 if(key==='End')return order.at(-1);
 if(key==='ArrowRight')return order[(i+1)%order.length];
 if(key==='ArrowLeft')return order[(i+order.length-1)%order.length];
 return null;
}
function view(match,options){
 const measured=measurement(match,options.now),replay=options.replay;
 const raw=replay?replay.evidence?.values??{}:measured.state==='fresh'?measured.values:{};
 return {measured,replay,raw,conflicts:match.statConflicts??{},conflictReadings:replay?{}:match.conflictReadings??{},now:options.now??Date.now(),coverage:Object.keys(raw).length};
}
function why(x,id){
 if(x.conflicts[id])return x.conflictReadings[id]?.length?'Fontes divergentes. Sem valor unificado.':x.conflicts[id];
 if(x.replay&&!x.coverage)return x.replay.evidence?.reason??'Sem evidência neste replay.';
 if(x.measured.state==='stale'||x.measured.expired?.[id])return 'Medição fora da janela de validade.';
 return 'Não informado pela fonte.';
}
function metric(x,id,bars=true){
 const pair=x.raw[id],home=pair?.[0],away=pair?.[1],both=Number.isFinite(home)&&Number.isFinite(away),total=both?home+away:0;
 return '<div class="ss-metric"><div class="ss-metric-label"><b>'+e(num(home,id))+'</b><span>'+e(fields[id])+'</span><b>'+e(num(away,id))+'</b></div>'+
 (bars&&both&&total>0?'<div class="ss-measure" aria-hidden="true"><i style="width:'+100*home/total+'%"></i><i style="width:'+100*away/total+'%"></i></div>':'')+
 (!pair?'<small>'+e(why(x,id))+'</small>':!both?'<small>Um dos lados não foi informado.</small>':'')+'</div>';
}
function card(title,body,cls=''){
 return '<section class="ss-card '+cls+'"><h3>'+e(title)+'</h3>'+body+'</section>';
}
const quickFields=['shots','sot','corners'];
const compactTime=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Bahia',hour:'2-digit',minute:'2-digit',second:'2-digit'});
function quickCard(x,hasPlot,notice){
 const covered=quickFields.filter(id=>[0,1].every(side=>Number.isFinite(x.raw[id]?.[side]))).length;
 const signal=covered===3?'3 de 3 medidos':covered?'Cobertura parcial':'Sem dados neste resumo';
 const missing=quickFields.every(id=>!x.raw[id]);
 const reasons=quickFields.map(id=>why(x,id));
 const shared=missing&&reasons.every(reason=>reason===reasons[0])?reasons[0]:null;
 const rows=quickFields.map((id,i)=>{
  const pair=x.raw[id];
  const reason=!pair?(shared?null:reasons[i]):pair.every(Number.isFinite)?'':'Um dos lados não foi informado.';
  return '<tr data-quick-field="'+id+'"><th scope="row">'+e(fields[id])+(reason?'<small>'+e(reason)+'</small>':'')+'</th><td>'+e(num(pair?.[0],id))+'</td><td>'+e(num(pair?.[1],id))+'</td></tr>';
 }).join('');
 return '<section class="ss-quick" aria-labelledby="ss-quick-title"><div class="ss-quick-heading"><div><p>RESUMO</p><h3 id="ss-quick-title">Números do jogo</h3></div><span data-quick-coverage="'+covered+'">'+e(signal)+'</span></div>'+
 '<table aria-labelledby="ss-quick-title"><thead><tr><th scope="col">Indicador</th><th scope="col">Casa</th><th scope="col">Fora</th></tr></thead><tbody>'+rows+'</tbody></table>'+
 (shared&&shared!==notice?'<p class="ss-quick-reason">'+e(shared)+'</p>':'')+
 '<div class="ss-quick-links">'+openTab('stats','Ver estatísticas')+(hasPlot?'<button type="button" class="ss-control" data-ss-graph>Ver gráfico</button>':'')+openTab('evidence','Ver fontes')+'</div></section>';
}
function openTab(tab,label){return '<button type="button" class="ss-control" data-ss-open="'+tab+'">'+e(label)+'</button>';}
function shotsCard(match,opts){
 const profile=shotProfile(match,opts);
 const numbers='<div class="ss-shot-grid">'+profile.rows.map(r=>'<div><span>'+e(r.label)+'</span><b>'+e(num(r.pair?.[0],r.field))+' × '+e(num(r.pair?.[1],r.field))+'</b><small>'+e(r.reason||r.source+' · '+time(r.at)+' (Bahia)')+'</small></div>').join('')+'</div>';
 const precision=profile.accuracy.map((a,i)=>'<div><b>'+e(i?match.away:match.home)+'</b><span>'+e(a.value==null?'—':fmt.format(a.value)+'%')+'</span><small>'+e(a.value==null?a.reason:a.on+' no alvo em '+a.count+' finalizações · '+a.source+' · '+time(a.at)+' (Bahia)')+'</small></div>').join('');
 return card('Finalizações','<p>'+(profile.coverage?'Totais acumulados, casa × fora. Não mostram o minuto de cada chute.':'Sem cobertura de finalizações nesta leitura. — significa dado ausente, não zero.')+'</p>'+numbers+
  '<h4>Chutes no alvo / total de finalizações</h4><div class="ss-shot-grid">'+precision+'</div>'+openTab('evidence','Conferir fontes'),'ss-shots');
}
function questionsCard(){
 return card('Pergunte sobre a partida','<p id="ss-question-privacy">A pergunta é processada neste navegador. O MatchIntel não envia nem guarda o texto. Os dados do jogo continuam vindo do feed.</p>'+
 '<div class="ss-question-topics" aria-label="Assuntos disponíveis">'+Object.entries(TOPICS).map(([id,label])=>'<button type="button" class="ss-control" data-local-topic="'+id+'" aria-pressed="false">'+e(label)+'</button>').join('')+'</div>'+
 '<label for="ss-question-text">Uma pergunta por vez</label><div class="ss-question-input"><input id="ss-question-text" type="text" maxlength="130" autocomplete="off" spellcheck="false" aria-describedby="ss-question-privacy" placeholder="Ex.: quem está pressionando?"><button id="ss-question-submit" type="button" class="ss-control">Analisar</button></div>'+
 '<p id="ss-local-answer" data-local-answer role="status" tabindex="-1"></p>','ss-questions');
}
function readingCard(match,opts){
 const r=readMatch(match,opts);
 if(r.state!=='ready')return card('Leitura da partida','<p>'+e(r.reason)+'</p>'+openTab('evidence','Ver evidências'),'ss-reading');
 const pair=(v,f)=>v.map(n=>num(n,f)).join(' × ');
 const origin=(src,fixture,at,minute)=>'<small>'+e(src)+' · jogo '+e(fixture)+' · '+e(time(at))+(Number.isInteger(minute)?' · '+e(minute)+'’':'')+'</small>';
 const summary=r.summary.length?'<ul>'+r.summary.map(row=>'<li><b>'+e(row.label)+' · '+e(pair(row.pair,row.field))+'</b><span>'+e(row.comparison==='even'?'Totais iguais':('Maior total: '+(row.comparison==='home'?match.home:match.away)))+'</span>'+origin(row.source,row.fixture,row.at,row.minute)+'</li>').join('')+'</ul>':'<p>Nenhuma métrica principal foi medida nos dois times. Veja os valores disponíveis em Estatísticas.</p>';
 const delta=r.recent.find(x=>x.field==='sot')??r.recent.find(x=>x.field==='corners')??r.recent[0];
 const pace=delta?'<p><b>'+e(fields[delta.field])+' entre '+e(delta.from)+'’ e '+e(delta.to)+'’:</b> '+e(pair(delta.delta,delta.field))+' a mais (casa × fora).<small>Medição inicial: '+e(time(delta.fromAt))+'</small>'+origin(delta.source,delta.sourceFixture,delta.toAt,delta.to)+'</p>':'<p>Sem duas medições comparáveis neste tempo. Os totais não mostram quem está pressionando agora.</p>';
 const gaps=r.gaps.length?'<p class="ss-reading-gaps"><b>O que falta:</b> '+r.gaps.map(x=>e(x.label)+' ('+e(x.reason)+')').join(' · ')+'.</p>':'';
 return card('Leitura da partida','<p class="ss-reading-kicker">O que os dados mostram · casa × fora</p>'+summary+
  '<h4>O que mudou</h4>'+pace+gaps+
  '<h4>Escanteios e gols</h4><p>'+e(r.stages.corners==='Na janela de observação'?'Janela de escanteios em curso. ':'')+e(r.stages.late==='Na janela de observação'?'Janela de gol tardio em curso. ':'')+
  e(r.stages.halftime.startsWith('Critério')||r.stages.halftime.startsWith('Prévia')?r.stages.halftime+'. ':'')+'Não há probabilidade validada para esta leitura.</p>'+
  '<div class="ss-reading-actions">'+openTab('scenarios','Ver cenários')+openTab('evidence','Conferir fontes')+'</div>','ss-reading');
}
function conflictingReadings(x){
 const sections=Object.keys(fields).flatMap(id=>{
  const readings=x.conflicts[id]&&x.conflictReadings[id];
  if(!Array.isArray(readings)||readings.length<2)return [];
  const fresh=readings.every(r=>{const at=Date.parse(r.observedAt);return Number.isFinite(at)&&at<=x.now+30000&&x.now-at<=TTL});
  const items=fresh?'<ul>'+readings.map(r=>{
   const phase=({'1H':'1º tempo',HT:'Intervalo','2H':'2º tempo',ET:'Prorrogação',P:'Pênaltis',FT:'Encerrado'})[r.period];
   return '<li><strong>'+e(r.source)+'</strong>: '+e(r.pair.map(n=>num(n,id)).join(' × '))+
    '<br><small>'+e([phase,Number.isInteger(r.minute)?r.minute+'’':'Minuto não informado'].filter(Boolean).join(' · '))+
    ' · Observado às '+e(time(r.observedAt))+' (Bahia)'+
    '<br>Jogo na fonte: '+e(r.sourceFixture)+(r.providerUpdatedAt?'<br>Horário informado pelo provedor: '+e(time(r.providerUpdatedAt))+' (Bahia)':'')+
    '</small></li>';
  }).join('')+'</ul>':'<p>Medições fora da janela de 3 minutos. Atualize as estatísticas para comparar.</p>';
  return ['<section data-conflict-field="'+id+'"><h4>'+e(fields[id])+'</h4>'+items+'</section>'];
 });
 return sections.length?card('Leituras divergentes por fonte','<p>Casa × fora. São observações separadas, não um consenso. Os relógios podem usar critérios diferentes nos acréscimos. Estes números não entram no resumo, no DNA nem em alertas.</p>'+sections.join(''),'ss-conflict-readings'):'';
}
function evidence(x,opts,match){
 const joined=opts.linkedIdentity?'<p>Uma partida, origens vinculadas: '+e(opts.linkedIdentity)+'. Cada campo mantém provedor, minuto e hora.</p>':'';
 const scoreReadings=match.scoreReadings?.length?'<p><b>Placar na lista por fonte:</b> '+match.scoreReadings.map(r=>
  e(r.source)+' · '+e(Number.isInteger(r.minute)?r.minute+'’':'minuto não informado')+' · '+e(num(r.home)+' × '+num(r.away))).join('; ')+'.</p>':'';
 const historicalQuery=x.replay?.evidence?.source?'<p>Consulta histórica: '+e(x.replay.evidence.source)+' · '+e(x.replay.when)+'.</p>':'';
 const lines=Object.keys(fields).map(id=>{
  const pair=x.raw[id], m=x.measured.fieldMeta?.[id];
  let source=m?m.source+(m.sourceFixture?' · jogo '+m.sourceFixture:'')+' · '+time(m.observedAt)+(m.minute!=null?' · '+m.minute+'’':''):(x.replay&&pair)?x.replay.evidence.source+' · '+x.replay.when:pair&&x.measured.source?x.measured.source+' · '+time(x.measured.observedAt):null;
  const absentReason=!pair&&source?'<small>'+e(why(x,id))+'</small>':'';
  const sourceTime=m?.providerUpdatedAt?'<small>Horário informado pelo provedor: '+e(time(m.providerUpdatedAt))+'</small>':'';
  return '<tr><th scope="row">'+e(fields[id])+'</th><td>'+e(num(pair?.[0],id))+' × '+e(num(pair?.[1],id))+'</td><td>'+e(source||why(x,id))+sourceTime+absentReason+'</td></tr>';
 }).join('');
 const canExport=!x.replay&&Boolean(gptReading('pro',match,opts));
 const handoff=canExport?'<section class="ss-gpt"><h4>Revisar nos seus GPTs</h4><p>Copie uma leitura rastreável e cole manualmente no GPT de sua escolha. O app não envia nem pede previsões ao GPT.</p><div><button class="ss-control" type="button" data-gpt-copy="pro">Copiar para MatchIntel Pro</button><button class="ss-control" type="button" data-gpt-copy="sniper">Copiar para Sniper</button></div><p role="status" data-gpt-status></p></section>':'';
 return card('Origem de cada informação','<p>Uma fonte válida pode preencher um campo. Duas fontes diferentes em campos distintos não significam consenso.</p><p>'+e(opts.listAt?'Lista consultada em '+time(opts.listAt)+'. Esse é o horário da consulta do placar, não da medição estatística.':'O horário individual do placar não foi informado.')+'</p>'+joined+scoreReadings+historicalQuery+
 '<table class="ss-evidence"><caption>Métricas e origem da observação</caption><thead><tr><th>Campo</th><th>Casa × Fora</th><th>Fonte, horário ou motivo</th></tr></thead><tbody>'+lines+'</tbody></table>'+handoff)+conflictingReadings(x);
}
const scenarios=[
 ['corners','Escanteios no fim do tempo','Janelas do motor: 30’–45’ e 70’–90’. Leituras de interesse aos 35’ e aos 85’: ao menos 1 ou 2 escanteios até o apito do tempo.'],
 ['late','Gols tardios','Do minuto 35 até o fim do 1º tempo e do minuto 85 até o fim da partida, considerando os acréscimos.'],
 ['halftime','2º tempo após intervalo em 0–0','A partir de 42’, acompanhar a condição. Se o intervalo confirmar 0–0, a pergunta é se haverá pelo menos 2 gols no 2º tempo.'],
 ['short','Próximos 5, 10 ou 15 min','Cada horizonte exige uma estimativa própria; a pressão observada, sozinha, não é probabilidade.']
];
function dnaPlotMarkup(series,match,open){
 const first=['sot','shots','corners','xg'].map(f=>series.find(r=>r.field===f&&r.samples.length>=3)).find(Boolean);
 if(!first)return '';
 const label=DNA_FIELDS[first.field];
 const points=first.samples.map(p=>[p.minute,...p.pair]);
 const table='<table class="ss-evidence"><caption>Medições de '+e(label)+' · '+e(first.source)+'</caption><thead><tr><th>Minuto</th><th>'+e(match.home)+'</th><th>'+e(match.away)+'</th><th>Observado (Bahia)</th></tr></thead><tbody>'+first.samples.map(p=>'<tr><th scope="row">'+e(p.minute)+'’</th><td>'+e(fmt.format(p.pair[0]))+'</td><td>'+e(fmt.format(p.pair[1]))+'</td><td>'+e(time(p.at))+'</td></tr>').join('')+'</tbody></table>';
 return '<details class="ss-dna-plot"'+(open?' open':'')+'><summary id="ss-dna-graph">Ver medições no tempo · '+e(label)+'</summary><p>Pontos reais da mesma fonte. O gráfico não estima nada entre eles.</p><div class="ss-dna-canvas"><canvas role="img" aria-label="'+e('Pontos medidos: '+label+', '+match.home+' e '+match.away)+'" data-points="'+e(JSON.stringify(points))+'" data-teams="'+e(JSON.stringify([match.home,match.away]))+'"></canvas></div>'+table+'</details>';
}
const activeCharts=new WeakMap();
export function disposeDnaPlot(root){const canvas=root?.querySelector('.ss-dna-canvas canvas');activeCharts.get(canvas)?.destroy();}
export function bindDnaPlot(root,remember){
 const details=root.querySelector('.ss-dna-plot'),canvas=details?.querySelector('canvas');
 if(!canvas)return;
 const render=async()=>{
  remember(details.open);
  if(!details.open||!canvas.isConnected||activeCharts.has(canvas))return;
  try {
   const {mountDnaPlot}=await import('./sport-plot.mjs');
   if(details.open&&canvas.isConnected&&!activeCharts.has(canvas))activeCharts.set(canvas,mountDnaPlot(canvas,JSON.parse(canvas.dataset.points),JSON.parse(canvas.dataset.teams)));
  }catch{canvas.parentElement.hidden=true;}
 };
 details.addEventListener('toggle',render);if(details.open)void render();
}
function dnaCard(match,opts,x){
 if(x.replay)return card('DNA da partida','<p>Este replay guarda só uma leitura histórica. Não há sequência observada para comparar o ritmo.</p>','ss-dna');
 const series=describeDna(opts.dnaSamples??[],match.stats?._matchintel?.measurement,{now:opts.now,phase:match.phase,listStale:!!opts.listStatus,conflicts:x.conflicts});
 if(!series.length)return card('DNA da partida','<p>O ritmo aparece quando a mesma fonte oferece medições comparáveis, separadas por 3 a 10 minutos de jogo no mesmo tempo. Totais sozinhos não mostram pressão recente.</p>','ss-dna');
 return card('DNA da partida','<p>Variação observada entre medições; as janelas podem variar por métrica. Não é previsão.</p><div class="ss-dna-grid">'+series.map(r=>{
  const sum=r.delta[0]+r.delta[1];
  const graph=sum>0?'<div class="ss-measure" aria-hidden="true"><i style="width:'+100*r.delta[0]/sum+'%"></i><i style="width:'+100*r.delta[1]/sum+'%"></i></div>':'<small>Nenhum aumento nas duas equipes nesse recorte.</small>';
  return '<article><div class="ss-dna-row"><strong>'+e(fmt.format(r.delta[0]))+'</strong><b>'+e(DNA_FIELDS[r.field])+'</b><strong>'+e(fmt.format(r.delta[1]))+'</strong></div>'+graph+
   '<small>'+e(r.from)+'’–'+e(r.to)+'’ · '+e(r.source)+' · jogo '+e(r.sourceFixture)+' · '+r.points+' medições</small><small>'+e(time(r.fromAt))+' → '+e(time(r.toAt))+' (Bahia)</small></article>';
 }).join('')+'</div>'+dnaPlotMarkup(series,match,opts.detailState?.dnaPlotOpen),'ss-dna');
}
export function renderSport(match,opts={}){
 const selected=Object.hasOwn(SPORT_TABS,opts.tab)?opts.tab:'overview',x=view(match,opts),m=x.measured, xReplay=x.replay;
 const status=xReplay?'REPLAY · NÃO AO VIVO':opts.listStatus?'LISTA SEM ATUALIZAÇÃO':opts.scoreConflict?'PLACAR DIVERGENTE':opts.provisional?'PLACAR PROVISÓRIO':'PLACAR DA FONTE';
 const label=xReplay?(x.coverage?'Registro histórico':'Sem cobertura no replay'):m.state==='stale'?'Estatísticas atrasadas':x.coverage?(m.sourceCount===1?'Observação de uma fonte':'Origens por campo'):'Sem cobertura verificada';
 const stamp=xReplay?xReplay.when:m.observedAt?time(m.observedAt)+' (Bahia)':null;
 const busy=opts.detailState?.busy;
 const note=busy?'Consultando estatísticas…':match.statsReason||(!x.coverage?(xReplay?.evidence?.reason||'Nenhuma estatística válida recebida para esta partida.'):null);
 const mode=opts.detailState?.autoMode;
 const cadence=opts.detailState?'<small class="ss-cadence">'+e(mode==='manual'?'Atualização manual: economia de dados.':mode==='paused'||match.phase==='HT'?'Atualização automática pausada.':'Atualização automática com a partida aberta.')+'</small>':'';
 const manual=opts.detailState?'<button id="central-refresh-stats" type="button" class="ss-control" aria-disabled="'+Boolean(busy)+'">Atualizar estatísticas</button>':'';

 const tools=(note||manual)?'<div class="ss-tools">'+(note?'<p role="status">'+e(note)+'</p>':'')+manual+cadence+'</div>':'';
 const stages=xReplay?{}:scenarioStages({...match,provisional:opts.provisional??match.provisional,listStatus:opts.listStatus});
 let body;
 if(selected==='stats'){
  const liveDetail=opts.detailState&&!xReplay;
  const rest=Object.keys(fields).filter(id=>!liveDetail||!['shots','sot','offTarget','blocked','xg'].includes(id));
  body=conflictingReadings(x)+(xReplay?'':shotsCard(match,opts))+card(liveDetail?'Posse, escanteios e disciplina':'Comparação do jogo','<p>Totais do jogo disponíveis na fonte. A contagem de ataques depende do provedor e não mede pressão por si só.</p><div class="ss-metrics">'+rest.map(id=>metric(x,id)).join('')+'</div>');
 }
 else if(selected==='pitch')body=card('Campo inteligente','<div class="ss-state"><strong>Mapa indisponível nesta leitura</strong><p>A fonte não entregou coordenadas validadas para desenhar finalizações. Os totais continuam em Estatísticas.</p>'+openTab('stats','Ver estatísticas')+'</div>');
 else if(selected==='scenarios')body=card('Cenários da partida','<div class="ss-state"><strong>Sem estimativa validada nesta leitura</strong><p>O motor não forneceu aqui uma estimativa com versão, dados e validade confirmados. Nenhum percentual ou alerta foi gerado pela interface.</p></div>')+card('Perguntas esportivas','<div class="ss-scenarios">'+scenarios.map(([id,q,h])=>'<article><div><b>'+e(q)+'</b><strong>—</strong></div><p>'+e(h)+'</p><small>'+e(stages[id]??'Sem previsão publicada')+'</small></article>').join('')+'</div>'+openTab('evidence','Ver evidências'));
 else if(selected==='evidence')body=evidence(x,opts,match);
 else {
  const dna=dnaCard(match,opts,x);
  body=quickCard(x,dna.includes('class="ss-dna-plot'),note)+tools+readingCard(match,opts)+dna+(!xReplay&&opts.detailState?questionsCard():'');
 }
 const statDate=m.observedAt?Date.parse(m.observedAt):NaN;
 const observed=xReplay?stamp:m.state==='fresh'&&Number.isFinite(statDate)?compactTime.format(statDate)+' (Bahia)':null;
 const banner='<header class="ss-board ss-match-hero"><div class="ss-board-meta"><b>'+e(match.competition||'Central da Partida')+'</b><span>'+e(status)+'</span></div>'+
 '<div class="ss-scoreline"><span>'+e(match.home)+'</span><strong>'+e(opts.score??'—')+'</strong><span>'+e(match.away)+'</span></div>'+
 '<p class="ss-clock">'+e(opts.minute??'—')+(opts.clockSource?' · '+e(opts.clockSource):'')+'</p><div class="ss-hero-data"><span>'+e(label)+'</span>'+
 (observed?'<span><b>'+e(xReplay?'Registro:':'Estatísticas:')+'</b> '+e(observed)+'</span>':'')+'</div></header>';
 return '<div class="ss-central"><div class="ss-top">'+banner+
 '<div class="ss-tabs" role="tablist" aria-label="Áreas da partida">'+Object.entries(SPORT_TABS).map(([id,name])=>'<button type="button" role="tab" id="'+tabId(id)+'" data-ss-tab="'+id+'" aria-selected="'+(id===selected)+'" aria-controls="ss-panel-'+id+'" tabindex="'+(id===selected?'0':'-1')+'">'+e(name)+'</button>').join('')+'</div></div>'+
 Object.keys(SPORT_TABS).map(id=>'<div class="ss-body" role="tabpanel" id="ss-panel-'+id+'" aria-labelledby="'+tabId(id)+'"'+(id===selected?' tabindex="0"':' hidden')+'>'+(id===selected?(selected==='overview'?'':tools)+body:'')+'</div>').join('')+'</div>';
}
export function bindSportTabs(node,choose){
 node.querySelectorAll('[data-ss-tab]').forEach(button=>{
  button.addEventListener('click',()=>choose(button.dataset.ssTab,true));
  button.addEventListener('keydown',event=>{
   const next=sportTabKey(button.dataset.ssTab,event.key);
   if(next){event.preventDefault();choose(next,true);}
  });
 });
 node.querySelectorAll('[data-ss-open]').forEach(button=>button.onclick=()=>choose(button.dataset.ssOpen,true));
 node.querySelector('[data-ss-graph]')?.addEventListener('click',()=>{
  const plot=node.querySelector('.ss-dna-plot'), heading=plot?.querySelector('summary');
  if(!plot||!heading)return;
  plot.open=true;
  heading.focus({preventScroll:true});
  heading.scrollIntoView({block:'start'});
 });

}

// Display-only grouping: no change to fixture IDs or analytical inputs.
const agendaToken=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function radarSearchActive(query){
 return Boolean(agendaToken(String(query??'').slice(0,100)));
}
export function searchSportFixtures(rows,query){
 const tokens=agendaToken(String(query??'').slice(0,100)).split(' ').filter(Boolean);
 if(!tokens.length)return rows;
 return rows.filter(row=>{
  const text=agendaToken([row.home,row.away,row.competition].filter(Boolean).join(' '));
  return tokens.every(token=>text.includes(token));
 });
}
export function groupSportAgenda(rows){
 const seen=new Set();
 const key=row=>{
  const home=agendaToken(row.home),away=agendaToken(row.away),comp=agendaToken(row.competition);
  if(!row.kickoff||!home||!away)return null;
  // Verified first-team alias pair only. No substring or phonetic matches.
  if(['guadalajara','chivas de guadalajara'].includes(home)&&away==='cruz azul'){
   return JSON.stringify(['guadalajara-cruz-azul',row.kickoff,comp]);
  }
  return comp?JSON.stringify([home,away,row.kickoff,comp]):null;
 };
 return rows.filter(row=>{const k=key(row);if(!k)return true;if(seen.has(k))return false;seen.add(k);return true;});
}
export function sportMatchCard(m,i,opts={}){
 const stamp=opts.stale?'Última lista recebida':m.phase==='HT'?'Intervalo':'No feed ao vivo';
 return '<button type="button" class="ss-fixture'+(opts.featured?' ss-featured':'')+
  '" data-cloud-match="'+i+'" data-cloud-key="'+e(m.match_key)+'"><span class="ss-fixture-kicker">'+e(stamp)+'</span>'+
  '<span class="ss-fixture-board"><b>'+e(m.home)+'</b><strong>'+e(opts.score??'—')+'</strong><b>'+e(m.away)+'</b></span>'+
  '<span class="ss-fixture-meta"><span>'+e(m.competition||(m.linkedIdentity&&Number.isInteger(m.sourceCount)&&m.sourceCount>=2?m.sourceCount+' fontes identificadas':''))+'</span><span>'+e(opts.clock)+(m.scoreConflict?' · placar divergente':m.provisional?' · provisório':'')+'</span><span class="ss-analyze"><i aria-hidden="true">↗</i> Analisar</span></span></button>';
}

export function bindGptHandoff(root,match,opts){
 root.querySelectorAll('[data-gpt-copy]').forEach(button=>button.addEventListener('click',async()=>{
  const status=root.querySelector('[data-gpt-status]'), t=gptReading(button.dataset.gptCopy,match,{...opts,now:Date.now()});
  if(!t){if(status)status.textContent='A leitura perdeu a validade. Aguarde uma medição nova.';return;}
  try{await navigator.clipboard.writeText(t);if(status)status.textContent='Leitura copiada. Você escolhe em qual GPT colar.';}
  catch{
   const previous=root.querySelector('[data-gpt-manual]');if(previous)previous.remove();
   const area=document.createElement('textarea');area.readOnly=true;area.setAttribute('aria-label','Leitura para copiar');area.dataset.gptManual='1';area.rows=6;area.value=t;
   status?.after(area);area.focus();area.select();if(status)status.textContent='Selecione e copie a leitura abaixo.';
  }
 }));
}
