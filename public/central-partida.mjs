import {fields,indexes,measurement,onTargetRate} from './central-measurement.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const time=t=>new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'medium'}).format(new Date(t));
const n=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2});
export function renderCentral(m,{minute,status,score,replay}){
 const d=measurement(m), hist=Boolean(replay), evidence=replay?.evidence;
 const shown=hist&&evidence?{...d,...evidence}:d;
 const usable=hist?Boolean(evidence?.values&&Object.keys(evidence.values).length):d.state==='fresh';
 const observed=shown.observedAt?time(shown.observedAt)+' (Brasília)':hist?replay.when:'—';
 const provenance=shown.source?'Fonte: '+shown.source+' · Medição: '+observed+(shown.minute!=null?' · '+shown.minute+'’':''):'Fonte e horário da medição: —';
 const rate=usable?onTargetRate(shown.values):{value:null,reason:shown.reason};
 const pairs=Object.entries(fields).map(([k,label])=>{const pair=usable?shown.values?.[k]:null;return '<div><strong>'+esc(pair?pair.map(x=>x===null?'—':n.format(x)+(k==='possession'?'%':'')).join(' × '):'—')+'</strong><small>'+esc(label)+'</small>'+(!pair?'<small>Não disponível</small>':'')+'</div>'}).join('');
 const rows=indexes.map(([id,label,why])=>'<li><div><b>'+id+'</b> <span>'+label+'</span></div><strong>—</strong><small>'+why+'</small></li>').join('');
 const extra=m.liveEvidence?'<section class="central-section"><h4>Origem: Live Intelligence</h4><p class="central-muted">Snapshot de consenso: '+esc(m.liveEvidence.at?time(m.liveEvidence.at)+' (Brasília)':'—')+'. A origem não informa o horário por campo. Essa leitura não renova a validade das estatísticas nem libera os índices.</p></section>':'';
 return '<header class="central-head"><p class="central-eyebrow">'+(hist?'REPLAY DE AUDITORIA · NÃO AO VIVO':'CENTRAL DA PARTIDA')+'</p><div class="central-board"><span>'+esc(m.home)+'</span><strong>'+esc(score)+'</strong><span>'+esc(m.away)+'</span></div><p class="central-clock">'+esc(minute)+' · '+esc(status||m.competition)+'</p><p class="central-data '+(usable?'central-ok':'')+'"><b>'+esc(hist?(usable?'Medição histórica':'Sem cobertura no replay'):d.state==='fresh'?'Estatísticas atualizadas':d.state==='stale'?'Estatísticas atrasadas':'Sem cobertura verificada')+'</b><br>'+esc(provenance)+(shown.reason?'<br>'+esc(shown.reason):'')+'</p></header>'+extra+
 '<section class="central-section"><h4>Estatísticas da partida</h4><p class="central-muted">Mandante × visitante. Traço indica dado indisponível.</p><div class="central-pairs">'+pairs+'</div></section>'+
 '<section class="central-section"><h4>Leitura medida</h4><div class="central-rate"><b>Taxa de chutes no alvo</b><strong>'+esc(rate.value===null?'—':rate.value.toLocaleString('pt-BR',{maximumFractionDigits:1})+'%')+'</strong><small>'+esc(rate.value===null?rate.reason:rate.target+' no alvo ÷ '+rate.total+' finalizações dos dois times. Indicador descritivo, não uma previsão.')+'</small></div><p class="central-muted">'+esc(provenance)+'</p></section>'+
 '<section class="central-section"><h4>Índices de análise <small>0 de 5 validados nesta leitura</small></h4><ul class="central-indexes">'+rows+'</ul></section>';
}
