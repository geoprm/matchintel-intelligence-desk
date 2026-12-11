export const TTL=180000;
export const fields={shots:'Finalizações',sot:'No alvo',offTarget:'Fora do alvo',blocked:'Chutes bloqueados',corners:'Escanteios',possession:'Posse',xg:'xG',redCards:'Vermelhos'};
export const indexes=[['IPO','Pressão ofensiva','Faltam medições recentes em sequência e escala calibrada.'],['IGP','Gol provável','Faltam séries recentes e validação do índice.'],['ITP','Transição e progressão','Faltam eventos de recuperação e progressão.'],['PCE','Eficiência da posse','Faltam sequências de posse com desfecho.'],['PGO','Probabilidade de gol','Faltam horizonte definido e modelo calibrado fora da amostra.']];
function number(v){if(typeof v==='string'&&/^\s*\d+(?:[.,]\d+)?%?\s*$/.test(v))v=Number(v.trim().replace('%','').replace(',','.'));return typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null}
export function measuredPair(pair){if(!Array.isArray(pair)||pair.length!==2)return null;const [h,a]=pair.map(number);return h===null&&a===null?null:[h,a]}
export function measurement(match,now=Date.now()){
 const e=match?.stats?._matchintel?.measurement;
 const t=typeof e?.observedAt==='string'&&e.observedAt.includes('T')?Date.parse(e.observedAt):NaN;
 const values={};for(const key of Object.keys(fields)){const v=measuredPair(e?.fields?.[key]);if(v)values[key]=v;}
 const trace=e?.schema===1&&typeof e.source==='string'&&e.source.trim()&&Object.keys(values).length>0;
 if(!trace)return {state:'missing',reason:'A fonte não entregou estatísticas verificáveis para este jogo.',values:{}};
 if(!Number.isFinite(t)||t>now+30000)return {state:'missing',reason:'O horário da medição não foi confirmado.',values:{},source:e.source};
 return {state:now-t>TTL?'stale':'fresh',values,source:e.source,observedAt:new Date(t).toISOString(),minute:number(e.minute),kind:e.kind,sourceFixture:e.sourceFixture,providerUpdatedAt:e.providerUpdatedAt,reason:now-t>TTL?'Última medição fora da janela de 3 minutos. O placar não renova as estatísticas.':null};
}
export function onTargetRate(values){
 const shots=measuredPair(values?.shots),sot=measuredPair(values?.sot);
 if(!shots||!sot||[...shots,...sot].some(v=>v===null))return {value:null,reason:'Faltam finalizações ou chutes no alvo de um dos times.'};
 if(sot.some((v,i)=>v>shots[i]))return {value:null,reason:'Os totais recebidos são incompatíveis.'};
 const total=shots[0]+shots[1],target=sot[0]+sot[1];
 return total?{value:100*target/total,target,total}:{value:null,reason:'Nenhuma finalização medida; não há base para calcular a proporção.'};
}
