// Observational match DNA; never a prediction, odds, or a recommendation.
// Only comparable provider-clock points with full-match counters qualify.
export const DNA_FIELDS={shots:'Finalizações',sot:'No alvo',corners:'Escanteios',xg:'xG'};
const FIELD_SET=new Set(Object.keys(DNA_FIELDS));
const FRESH_MS=180_000, WINDOW_MS=15*60_000;
export const DNA_MIN_WINDOW=3,DNA_MAX_WINDOW=10;
const timeOf=value=>typeof value==='string'?Date.parse(value):NaN;
export function retainDnaSamples(previous,measurement,conflicts={},now=Date.now()){
 const kept=previous.filter(p=>!conflicts?.[p.field]&&now-p.at<=WINDOW_MS&&p.at<=now+30000);
 if(measurement?.kind!=='provider_snapshot')return kept;
 for(const [field,pair] of Object.entries(measurement.fields??{})){
  const m=measurement.fieldMeta?.[field],at=timeOf(m?.observedAt);
  if(!FIELD_SET.has(field)||conflicts?.[field]||!Array.isArray(pair)||pair.length!==2||!pair.every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0)||
     !Number.isFinite(at)||now-at>FRESH_MS||at>now+30000||!m?.source||!m.sourceFixture||!['1H','2H'].includes(m.period)||
     !Number.isInteger(m.minute)||m.minute<0)continue;
  const p={field,source:m.source,fixture:m.sourceFixture,period:m.period,minute:m.minute,at,pair:[...pair]};
  const i=kept.findIndex(x=>x.field===p.field&&x.source===p.source&&x.fixture===p.fixture&&x.period===p.period&&x.minute===p.minute);
  if(i<0)kept.push(p);else if(at>kept[i].at)kept[i]=p;
 }
 return kept.sort((a,b)=>a.at-b.at).slice(-64);
}
const same=(a,b)=>a.field===b.field&&a.source===b.source&&a.fixture===b.fixture&&a.period===b.period;
export function describeDna(history,measurement,{now=Date.now(),phase=null,listStale=false,conflicts={}}={}){
 if(listStale||!measurement)return [];
 const usable=history.filter(p=>now-p.at<=WINDOW_MS&&p.at<=now+30000);
 return Object.keys(DNA_FIELDS).flatMap(field=>{
  const meta=measurement.fieldMeta?.[field],pair=measurement.fields?.[field],at=timeOf(meta?.observedAt);
  if(!meta||conflicts?.[field]||!Array.isArray(pair)||!pair.every(Number.isFinite)||now-at>FRESH_MS||at>now+30000||
     !(phase==='HT'?meta.period==='1H':phase===meta.period))return [];
  const recent=usable.filter(x=>same(x,{field,...meta,fixture:meta.sourceFixture})&&x.at<=at);
  const current=recent.find(p=>p.at===at&&p.minute===meta.minute&&p.pair.every((v,i)=>v===pair[i]));
  if(!current)return [];
  const last=recent.filter(p=>p.at<current.at&&p.minute<current.minute).sort((a,b)=>b.at-a.at)[0];
  if(!last||pair.some((n,i)=>n<last.pair[i]))return [];
  const candidates=recent.filter(p=>current.minute-p.minute>=DNA_MIN_WINDOW&&current.minute-p.minute<=DNA_MAX_WINDOW)
    .sort((a,b)=>Math.abs(5-(current.minute-a.minute))-Math.abs(5-(current.minute-b.minute))||b.at-a.at);
  const first=candidates[0];if(!first)return [];
  const series=recent.filter(p=>p.at>=first.at&&p.minute>=first.minute&&p.minute<=current.minute).sort((a,b)=>a.at-b.at);
  if(series.some((p,i)=>i>0&&(p.minute<=series[i-1].minute||p.pair.some((v,j)=>v<series[i-1].pair[j]))))return [];
  const delta=pair.map((v,i)=>Math.round((v-first.pair[i])*1000)/1000);
  return [{field,source:meta.source,sourceFixture:meta.sourceFixture,from:first.minute,to:current.minute,
     fromAt:new Date(first.at).toISOString(),toAt:meta.observedAt,delta,points:series.length,samples:series.map(p=>({minute:p.minute,pair:p.pair,at:new Date(p.at).toISOString()}))}];
 });
}
export function scenarioStages({phase,minute,home_score,away_score,provisional,listStatus}){
 const scoreKnown=Number.isInteger(home_score)&&Number.isInteger(away_score);
 const zero=scoreKnown&&home_score===0&&away_score===0;
 const eligible=(p,from,to)=>phase===p&&Number.isInteger(minute)&&minute>=from&&minute<=to;
 const unknown='Fora da janela ou fase não confirmada';
 return {
  corners:listStatus?'Lista sem nova leitura':eligible('1H',30,45)||eligible('2H',70,90)?'Na janela de observação':unknown,
  late:listStatus?'Lista sem nova leitura':(phase==='1H'&&minute>=35)||(phase==='2H'&&minute>=85)?'Na janela de observação':unknown,
  halftime:listStatus?'Lista sem nova leitura':!scoreKnown||provisional?'Aguardando placar confirmado':
   phase==='HT'?(zero?'Critério 0 × 0 cumprido; sem estimativa':'Critério 0 × 0 não cumprido'):
   eligible('1H',42,60)?(zero?'Prévia do critério; aguardando intervalo':'Placar já não está 0 × 0'):unknown
 };
}
