// The transition requires the exact upstream fixture ID, never a name-based guess.
export const agendaKey=row=>'cloud:'+row.fixtureId;
export function agendaTransition(row,fixtures){
 return fixtures.find(m=>typeof row?.fixtureId==='string'&&row.fixtureId&&((m.fixtureId===row.fixtureId&&m.match_key===agendaKey(row))||(m.match_key?.startsWith('cloud-link:')&&m.fixtureIds?.includes(row.fixtureId))))??null;
}
const kickFmt=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Bahia',weekday:'short',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
const dateFmt=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Bahia',dateStyle:'short',timeStyle:'medium'});
export const agendaKickoff=k=>k&&Number.isFinite(Date.parse(k))?kickFmt.format(new Date(k)):'Horário não informado';
export function agendaGameState(row,{now=Date.now(),error=false,listed=true}={}){
 if(error||!listed)return {badge:'ÚLTIMO REGISTRO DA AGENDA',summary:'A presença na agenda não foi reconfirmada. O horário pode ter mudado.'};
 if(!row.kickoff||!Number.isFinite(Date.parse(row.kickoff)))return {badge:'PRÉ-JOGO',summary:'A fonte indica partida agendada, mas não confirmou o horário.'};
 if(Date.parse(row.kickoff)<=now)return {badge:'INÍCIO NÃO CONFIRMADO',summary:'O horário agendado passou. A Central só muda para ao vivo quando o feed reconhecer esta mesma partida.'};
 return {badge:'PRÉ-JOGO',summary:'Horário previsto na agenda. Pode mudar até o início.'};
}
const e=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const stamp=x=>x&&Number.isFinite(Date.parse(x))?dateFmt.format(new Date(x))+' (Bahia)':'Horário da consulta não disponível';
export function renderAgendaGame(row,opts={}){
 const status=agendaGameState(row,opts);
 const home=e(row.home),away=e(row.away);
 const observed=stamp(row.agendaObservedAt);
 return '<div class="ss-central ss-pre"><div class="ss-top"><header class="ss-board"><div class="ss-board-meta"><b>'+e(row.competition||'Competição não informada')+'</b><span>'+e(status.badge)+'</span></div>'+
   '<div class="ss-scoreline"><span>'+home+'</span><strong>×</strong><span>'+away+'</span></div>'+
   '<p class="ss-clock">'+e(agendaKickoff(row.kickoff))+(row.kickoff?' (Bahia)':'')+'</p><p class="ss-stamp">'+e(status.summary)+'</p></header></div>'+
   '<div class="ss-body"><section class="ss-card"><h3>Prévia da partida</h3><p>A agenda confirma o confronto no feed. As informações abaixo dependem da cobertura de cada jogo.</p>'+
   '<dl class="ss-pre-grid"><div><dt>Contexto da competição</dt><dd>'+e(row.competition||'—')+'</dd><small>A importância, a fase e a situação dos times não foram confirmadas.</small></div>'+
   '<div><dt>Escalações</dt><dd>—</dd><small>Nem escalação provável nem oficial disponível nesta leitura.</small></div>'+
   '<div><dt>Ritmo, gols e escanteios</dt><dd>—</dd><small>Sem previsão validada para este jogo. A agenda não diz se será intenso ou terá poucos gols.</small></div>'+
   '<div><dt>DNA e gráficos ao vivo</dt><dd>Após o início</dd><small>Aparecem quando a fonte entregar medições comparáveis da mesma partida.</small></div></dl></section>'+
   '<section class="ss-card"><h3>Fonte da agenda</h3><p>Live Intelligence · partida '+e(row.fixtureId)+' · consultado em '+e(observed)+'.</p>'+
   '<button id="ss-pre-refresh" type="button" class="ss-control"'+(opts.busy?' disabled':'')+'>'+(opts.busy?'Conferindo agenda…':'Conferir se já começou')+'</button></section></div></div>';
}
