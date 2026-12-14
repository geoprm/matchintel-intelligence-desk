// The on-device analyst only describes traceable observations. It never estimates outcomes.
import {fields,measurement} from './central-measurement.mjs';
import {describeDna,scenarioStages} from './sport-dna.mjs';

const core=['sot','shots','corners','xg','possession','redCards','yellowCards','offsides','attacks'];
const validPhase=(phase,period)=>phase==='HT'?period==='1H':['1H','2H'].includes(phase)&&phase===period;
const complete=pair=>Array.isArray(pair)&&pair.length===2&&pair.every(Number.isFinite);
export function readMatch(match,{now=Date.now(),listStatus=null,replay=null,dnaSamples=[],provisional=false}={}){
 if(replay)return {state:'replay',reason:'Este é um registro histórico, não uma leitura ao vivo. Confira as estatísticas registradas e a fonte.'};
 if(listStatus)return {state:'list-stale',reason:'A lista de jogos não se atualizou. A leitura ao vivo aguarda uma nova consulta.'};
 const m=measurement(match,now);
 if(m.state!=='fresh')return {state:m.state,reason:m.reason??'Ainda não há uma medição válida das estatísticas.'};
 const record=match?.stats?._matchintel?.measurement;
 const rows=core.flatMap(field=>{
  const p=m.fieldMeta?.[field],pair=m.values[field];
  return pair&&typeof p?.source==='string'&&p.source.trim()&&p.sourceFixture&&p.observedAt&&validPhase(match.phase,p.period)?
    [{field,label:fields[field],pair,source:p.source,fixture:p.sourceFixture,at:p.observedAt,minute:p.minute}]:[];
 });
 if(!rows.length)return {state:'unverified',reason:'Ainda não há estatísticas rastreáveis para o tempo atual da partida.'};
 const relevant=new Set(rows.map(r=>r.field));
 const recent=describeDna(dnaSamples,record,{now,phase:match.phase,conflicts:match.statConflicts}).filter(r=>relevant.has(r.field));
 const summary=['sot','corners','xg','shots','possession'].map(f=>rows.find(r=>r.field===f&&complete(r.pair))).filter(Boolean).slice(0,3)
   .map(r=>({...r,comparison:r.pair[0]===r.pair[1]?'even':r.pair[0]>r.pair[1]?'home':'away'}));
 const gaps= ['sot','shots','corners','xg'].filter(f=>!rows.some(r=>r.field===f&&complete(r.pair)))
   .map(field=>({field,label:fields[field],reason:match.statConflicts?.[field]?'fontes divergentes':m.expired?.[field]?'medição vencida':relevant.has(field)?'um time sem medição':'sem medição verificável no tempo atual'}));
 const stages=scenarioStages({...match,provisional:provisional||match.provisional});
 return {state:'ready',summary,rows,recent,gaps,stages};
}
