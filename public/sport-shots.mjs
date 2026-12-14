import {fields,measurement} from './central-measurement.mjs';
export const SHOT_FIELDS=Object.freeze(['shots','sot','offTarget','blocked','xg']);
const current=(phase,period)=>phase==='HT'?period==='1H':['1H','2H'].includes(phase)&&phase===period;
const safeNumber=v=>Number.isFinite(v)&&v>=0;
const same=(a,b)=>a&&b&&a.source===b.source&&a.fixture===b.fixture&&a.at===b.at&&a.period===b.period&&a.minute===b.minute;
export function shotProfile(match,{now=Date.now(),listStatus=null,replay=null}={}){
 const m=measurement(match,now);
 const canRead=!replay&&!listStatus&&m.state==='fresh';
 const rows=SHOT_FIELDS.map(field=>{
  const p=m.fieldMeta?.[field],pair=m.values?.[field];
  const verified=canRead&&p?.source&&p.sourceFixture&&p.observedAt&&pair&&current(match.phase,p.period);
  const obs=verified?{pair,source:p.source,fixture:p.sourceFixture,at:p.observedAt,period:p.period,minute:p.minute}:null;
  const reason=obs?(pair.some(v=>v===null)?'A fonte só informou um dos times.':null):replay?'Consulte as métricas disponíveis no registro histórico.':listStatus?'A lista não se atualizou.':m.state==='stale'||m.expired?.[field]?'Medição vencida.':match.statConflicts?.[field]?'As fontes divergem.':pair?'Campo sem rastreio válido para o tempo atual.':'A fonte não entregou este campo.';
  return {field,label:field==='sot'?'Chutes no alvo':fields[field],...obs,reason};
 });
 const shots=rows[0],target=rows[1],comp=same(shots,target)&&Boolean(shots.pair&&target.pair);
 const accuracy=[0,1].map(side=>{
  if(!comp)return {value:null,reason:'A taxa requer finalizações e chutes no alvo da mesma observação.'};
  const count=shots.pair[side],on=target.pair[side];
  if(!safeNumber(count)||!safeNumber(on)||on>count)return {value:null,reason:'Totais ausentes ou incompatíveis neste time.'};
  if(count===0)return {value:null,reason:'Zero finalizações medidas; não há base para uma taxa.'};
  return {value:100*on/count,count,on,source:shots.source,fixture:shots.fixture,at:shots.at};
 });
 return {rows,accuracy,coverage:rows.filter(r=>r.pair).length};
}
