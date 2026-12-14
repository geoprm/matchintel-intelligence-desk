import {measurement,fields} from './central-measurement.mjs';
const templates={
 pro:'Modo MatchIntel Pro: resuma placar, cobertura e diferenças observadas. Separe fato, hipótese e lacuna.',
 sniper:'Modo MatchIntel Sniper: verifique mudanças em chutes, no alvo, escanteios e xG. Respeite as janelas 30–45 e 70–90 e diferencie tendência de previsão.'
};
export function gptReading(mode,match,{now=Date.now(),listAt=null,listStatus=null,dna=[]}={}){
 if(!Object.hasOwn(templates,mode)||listStatus||!match?.home||!match?.away)return null;
 const m=measurement(match,now);
 if(m.state!=='fresh')return null;
 const evidence=Object.entries(m.values).flatMap(([key,values])=>{
  const p=m.fieldMeta?.[key];
  if(!Object.hasOwn(fields,key)||!p?.source||!p.sourceFixture||!p.observedAt||match.statConflicts?.[key])return [];
  return [{metric:key,home:values[0],away:values[1],source:p.source,sourceFixture:p.sourceFixture,observedAt:p.observedAt,minute:p.minute,period:p.period}];
 });
 if(!evidence.length)return null;
 const allowed=new Map(evidence.map(row=>[row.metric,row]));
 const deltas=dna.filter(r=>{const m=allowed.get(r.field);return m&&r.source===m.source&&r.sourceFixture===m.sourceFixture&&r.toAt===m.observedAt;})
  .map(r=>({metric:r.field,fromMinute:r.from,toMinute:r.to,fromAt:r.fromAt,toAt:r.toAt,homeDelta:r.delta[0],awayDelta:r.delta[1],source:r.source,sourceFixture:r.sourceFixture}));
 const packet={schema:'matchintel-evidence-v1',generatedAt:new Date(now).toISOString(),
  fixture:{home:match.home,away:match.away,competition:match.competition??null},
  scoreboard:{home:match.home_score??null,away:match.away_score??null,minute:match.minute??null,phase:match.phase??null,provisional:match.provisional===true,listObservedAt:listAt},
  evidence,deltas,missing:Object.keys(fields).filter(k=>!allowed.has(k)),publishedForecast:false};
 return templates[mode]+' Use só o JSON abaixo. Um campo ausente não é zero. Não produza probabilidade, odd, recomendação de aposta ou previsão a partir desta leitura. Se não houver séries, diga que os totais não mostram ritmo recente.\n\n'+JSON.stringify(packet,null,2);
}
