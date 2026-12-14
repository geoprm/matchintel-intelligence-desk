// Pure local dispatcher: no network, weights, telemetry, prompt storage or generated facts.
import {shotProfile} from './sport-shots.mjs';
import {readMatch} from './sport-reading.mjs';
import {scenarioStages} from './sport-dna.mjs';
export const TOPICS=Object.freeze({
 watch:'O que observar agora?',corners:'Escanteios',pace:'Pressão recente',shots:'Finalizações',
 goals:'Gols',coverage:'Cobertura',score:'Placar'
});
const normalize=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function questionTopic(input){
 if(typeof input!=='string'||input.length>130||/[\n\r<>{}]/.test(input))return null;
 const q=normalize(input);
 if(!q||/\b(apost\w*|odds?|bilhet\w*|stake|dinheiro|ignor\w*|invent\w*|instruc\w*|chaves?|senha|cpf|preco|pix|hoje|amanha|classificacao|cartao|cartoes|substituic\w*|arbitro|tempo real de tv|quantos gols marcou na temporada)\b/.test(q))return null;
 const found=[];
 if(/^(o )?que (eu )?(devo )?(observar|acompanhar|olhar|vigiar|olho|vejo)( (agora|no fim|nesta partida|neste jogo))?$|^quais sinais (eu )?(devo )?(acompanhar|olhar)( agora)?$/.test(q))found.push('watch');
 if(/\b(escanteios?|corners?|tiros? de canto)\b/.test(q))found.push('corners');
 if(/\b(pression\w*|pressao|ritmo|cresceu|crescendo|apertando)\b/.test(q))found.push('pace');
 const shots=/\b(chut\w*|finaliz\w*|remates?)\b/.test(q)||/^(quantos? |quem )?no alvo$/.test(q);
 if(shots)found.push(/\b(quando|em que minuto|em qual minuto|qual minuto)\b/.test(q)?'shotEvents':'shots');
 const goalsQuestion=q.replace(/\b(?:ao|a|no|pro|para o|contra o|em direcao ao) gol\b/g,'');
 if(/\b(gols?|gol tardio|over 1 5|plus 1 5|mais de 1 5)\b/.test(shots?goalsQuestion:q))found.push('goals');
 if(/\b(cobertura|fonte|fontes|confiavel|medicao|dados faltando|sem dados|onde vieram|de onde (vem|veio))\b/.test(q))found.push('coverage');
 if(/\b(placar|empatado|empate|ganhando|vencendo|minutagem)\b/.test(q)||(!shots&&/\bminuto\b/.test(q))||/^quanto ta( o jogo)?$|^como ta o jogo$/.test(q))found.push('score');
 // No silent choice between competing questions.
 return found.length===1?found[0]:null;
}
const fmt=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2});
const clock=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Bahia',hour:'2-digit',minute:'2-digit',second:'2-digit'});
const time=s=>Number.isFinite(Date.parse(s))?clock.format(new Date(s)):'horário não informado';
const value=(v,metric)=>Number.isFinite(v)?fmt.format(v)+(metric==='possession'?'%':''):'—';
const pair=(p,f)=>p.map(v=>value(v,f)).join(' × ');
const observation=r=>r.label+': '+pair(r.pair,r.field)+' (casa × fora). '+r.source+', jogo '+r.fixture+', '+time(r.at)+' (Bahia).';
const interval=d=>d.from+'’–'+d.to+'’: '+pair(d.delta,d.field)+' a mais (casa × fora). '+d.source+', jogo '+d.sourceFixture+', '+time(d.fromAt)+' → '+time(d.toAt)+' (Bahia).';
const noForecast='Sem probabilidade validada para este cenário.';
export function answerTopic(topic,match,opts={}){
 if(topic==='shotEvents')return 'A Central tem totais acumulados, não tem o registro individual das finalizações. Sem esse registro não dá para dizer em qual minuto saiu cada chute.';
 if(!Object.hasOwn(TOPICS,topic))return 'Não identifiquei uma pergunta que esta leitura possa responder. Escolha um dos assuntos acima.';
 const r=readMatch(match,opts);
 const stage=scenarioStages({...match,listStatus:opts.listStatus,provisional:opts.provisional||match.provisional});
 if(r.state==='replay'||r.state==='list-stale')return r.reason;
 const scoreKnown=Number.isInteger(match.home_score)&&Number.isInteger(match.away_score);
 if(topic==='score')return !scoreKnown?'A fonte não confirmou o placar.':[
  (opts.provisional||match.provisional?'Placar provisório: ':'Último placar recebido: ')+match.home+' '+match.home_score+' × '+match.away_score+' '+match.away+'.',
  Number.isInteger(match.minute)?'Relógio do feed: '+match.minute+'’.':'',
  opts.listAt?'Lista consultada às '+time(opts.listAt)+' (Bahia). Esse não é o horário das estatísticas.':''
 ].filter(Boolean).join(' ');
 if(topic==='coverage'){
  if(r.state!=='ready')return r.reason;
  return r.rows.length+' campo(s) rastreável(is) agora. '+r.rows.map(observation).join(' ')+(r.gaps.length?' Sem cobertura completa: '+r.gaps.map(g=>g.label+' ('+g.reason+')').join('; ')+'.':'');
 }
 if(topic==='shots'){
  const shot=shotProfile(match,opts),present=shot.rows.filter(row=>row.pair);
  const delta=r.recent?.filter(x=>['shots','sot'].includes(x.field))??[];
  return [(present.length?present.map(observation).join(' '):'As fontes desta leitura não trouxeram finalizações verificáveis.'),
   shot.rows.some(row=>['shots','sot'].includes(row.field)&&!row.pair)?'Um traço quer dizer que o campo não foi informado, não que ninguém chutou.':'',
   delta.length?delta.map(x=>(x.field==='sot'?'No alvo: ':'Finalizações: ')+interval(x)).join(' '):'Sem sequência comparável para medir variação recente de chutes.',
   'Totais não informam o minuto de cada chute.'].filter(Boolean).join(' ');
 }
 if(topic==='corners'){
  const row=r.rows?.find(x=>x.field==='corners'),d=r.recent?.find(x=>x.field==='corners');
  return [(row?observation(row):'Escanteios sem medição recente e verificável.'),d?interval(d):'Sem recorte comparável para afirmar mudança no ritmo de escanteios.',stage.corners+'.',noForecast].join(' ');
 }
 if(topic==='pace'){
  const d=r.recent??[];
  return !d.length?'Ainda não há duas medições comparáveis no mesmo tempo. Totais isolados não dizem quem está pressionando agora.':d.map(x=>{
   const label=r.rows.find(v=>v.field===x.field)?.label;
   return label+': '+interval(x);
  }).join(' ')+' Essa é a variação medida, não uma estimativa de pressão ou chance de gol.';
 }
 if(topic==='goals'){
  const rows=r.rows?.filter(x=>x.field==='sot'||x.field==='xg')??[];
  const half=stage.halftime==='Critério 0 × 0 cumprido; sem estimativa'?'O intervalo confirmou 0 × 0. O cenário avaliado seria 2 ou mais gols só no segundo tempo.':
   stage.halftime.startsWith('Prévia')?'Intervalo em 0 × 0 ainda não confirmado.':
   stage.halftime==='Critério 0 × 0 não cumprido'?'O intervalo não terminou em 0 × 0.':'';
  return [stage.late==='Na janela de observação'?'Janela de gol tardio em curso.':'',half,rows.length?rows.map(observation).join(' '):'Sem xG ou finalizações no alvo verificáveis para complementar esta leitura.',noForecast].filter(Boolean).join(' ');
 }
 if(r.state!=='ready')return r.reason+' Aguarde uma medição nova antes de interpretar o ritmo.';
 if(match.phase==='HT'&&stage.halftime==='Critério 0 × 0 cumprido; sem estimativa')return 'Intervalo confirmado em 0 × 0. No segundo tempo, compare as primeiras medições de chutes no alvo e xG. Sem previsão validada de dois gols.';
 const corners=stage.corners==='Na janela de observação';
 const recent=r.recent.find(d=>d.field===(corners?'corners':'sot'));
 const rrow=r.rows.find(row=>row.field===(corners?'corners':'sot'))??r.summary[0];
 return [corners?'Na janela de escanteios, acompanhe se o total muda na próxima medição.':'Compare chutes no alvo e xG, se a fonte oferecer esses campos.',
  rrow?observation(rrow):'',recent?interval(recent):'Aguarde uma segunda medição comparável para falar em mudança de ritmo.',noForecast].filter(Boolean).join(' ');
}
export function bindLocalQuestions(root,match,opts,state,restore=null){
 const host=root.querySelector('.ss-questions');
 if(!host)return;
 const input=host.querySelector('#ss-question-text'),result=host.querySelector('[data-local-answer]');
 if(restore)input.value=restore.value;
 const apply=(topic,move)=>{
  state.question=topic??'unsupported';
  result.textContent=answerTopic(state.question,match,opts);
  host.querySelectorAll('[data-local-topic]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.localTopic===topic)));
  if(move)result.focus({preventScroll:true});
 };
 const submit=()=>{const topic=questionTopic(input.value);input.value='';apply(topic,true);};
 host.querySelectorAll('[data-local-topic]').forEach(button=>button.onclick=()=>{input.value='';apply(button.dataset.localTopic,true);});
 host.querySelector('#ss-question-submit').onclick=submit;
 input.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing){event.preventDefault();submit();}});
 if(state.question)apply(state.question,false);
}
