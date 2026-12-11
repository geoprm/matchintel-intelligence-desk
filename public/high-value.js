/* Alto valor is a read-only scenario desk. It never creates or sends a wager. */
(()=>{'use strict';
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>Number.isFinite(n)?new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:2}).format(n):'—';
const decimal=n=>Number.isFinite(n)?new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2}).format(n):'—';
const percent=n=>Number.isFinite(n)?new Intl.NumberFormat('pt-BR',{maximumFractionDigits:5}).format(n)+'%':'—';
const selected=new Map();let candidates=[];
const quote=a=>Number(a?.observedOdds);
const key=a=>String(a?.matchId||[a?.home,a?.away].join('|'));
const valid=a=>Boolean(key(a)&&Number.isFinite(quote(a))&&quote(a)>1&&a?.market&&a?.home&&a?.away);
function scenario(stake,target,legs){
 const required=stake>0&&target>stake?target/stake:null;
 const combined=legs.length?legs.reduce((value,row)=>value*quote(row),1):null;
 return {required,combined,returnValue:combined==null||!(stake>0)?null:combined*stake,
   implied:combined==null?null:100/combined,requiredImplied:required==null?null:100/required};
}
window.MATCHINTEL_HIGH_VALUE_CONTRACT={scenario,valid};
function boot(){
 const desk=document.querySelector('#miToday');if(!desk||document.querySelector('#miHighValue'))return;
 const root=document.createElement('section');root.id='miHighValue';root.setAttribute('aria-labelledby','miHighValueTitle');
 root.innerHTML=`<div class="hv-head"><div><span class="mi-eyebrow">CENÁRIOS / REVISÃO MANUAL</span><h2 id="miHighValueTitle">Alto valor</h2><p>Combine apenas seleções com cotação observada. Um alvo grande exige muitas condições simultâneas; esta tela não valida a chance real nem executa apostas.</p></div><span class="hv-mode">SIMULAÇÃO</span></div>
 <div class="hv-grid"><div class="hv-main"><div class="hv-controls"><label>Valor simulado (R$)<input data-hv-stake type="number" min="0.01" step="0.01" value="10" inputmode="decimal"></label><label>Alvo de retorno<select data-hv-target><option value="100000">R$ 100 mil</option><option value="150000">R$ 150 mil</option></select></label></div><div class="hv-math"><div><span>Odd combinada necessária</span><strong data-hv-required>—</strong></div><div><span>Recíproco dessa odd</span><strong data-hv-required-implied>—</strong></div><div><span>Cash-out</span><strong>Não estimado</strong></div></div><p class="hv-caveat">O recíproco da odd é uma referência matemática bruta, não uma probabilidade calibrada. Multiplicar chances individuais presumiria independência que ainda não foi demonstrada. Cash-out depende da oferta da casa no momento.</p><div class="hv-subhead"><div><span class="mi-eyebrow">MERCADOS ATUAIS</span><h3>Candidatas para revisão <span data-hv-count>0</span></h3></div><small>Uma seleção por partida · cotação observada</small></div><div data-hv-candidates class="hv-candidates"></div></div>
 <aside class="hv-side"><span class="mi-eyebrow">SEU CENÁRIO</span><h3>Bilhete simulado</h3><p data-hv-selected>Selecione mercados atuais para simular.</p><div class="hv-totals"><div><span>Odd combinada</span><b data-hv-combined>—</b></div><div><span>Retorno bruto projetado</span><b data-hv-return>—</b></div><div><span>Recíproco da odd</span><b data-hv-implied>—</b></div></div><p class="hv-caveat" data-hv-gap>Sem seleções.</p><label>Casa para futura integração<select data-hv-operator><option value="sportingbet">Sportingbet</option><option value="betano">Betano</option><option value="bet365">bet365</option></select></label><p class="hv-link-status" data-hv-link-status></p><button type="button" disabled aria-disabled="true">Enviar bilhete à casa</button><small>Envio indisponível até obter integração oficial, identificar cada mercado na casa e validar preço e elegibilidade. A confirmação da aposta será sempre sua.</small></aside></div>`;
 desk.appendChild(root);
 const $=s=>root.querySelector(s);
 const operatorStatus={sportingbet:'A Sportingbet documenta links de bilhete preenchido para parceiros. Faltam credenciais e IDs oficiais de eventos, mercados e seleções.',betano:'Links de afiliado foram identificados; não há contrato de montagem automática de bilhete confirmado para este projeto.',bet365:'Não há contrato de montagem automática de bilhete confirmado para este projeto.'};
 function update(){
  const stake=Number($('[data-hv-stake]').value),target=Number($('[data-hv-target]').value),legs=[...selected.values()];
  const s=scenario(stake,target,legs);
  $('[data-hv-required]').textContent=s.required==null?'Informe um valor válido':decimal(s.required)+'×';
  $('[data-hv-required-implied]').textContent=percent(s.requiredImplied);
  $('[data-hv-combined]').textContent=s.combined==null?'—':decimal(s.combined)+'×';
  $('[data-hv-return]').textContent=s.returnValue==null?'—':money(s.returnValue);
  $('[data-hv-implied]').textContent=percent(s.implied);
  $('[data-hv-selected]').textContent=legs.length?`${legs.length} seleção(ões) de ${legs.length} partida(s) diferentes.`:'Selecione mercados atuais para simular.';
  $('[data-hv-gap]').textContent=s.combined==null?'Sem seleções.':s.required==null?'Informe um valor válido.':s.combined>=s.required?'Alvo matemático alcançado pela cotação simulada; realização, liquidação e cash-out não são garantidos.':`Faltam ${decimal(s.required/s.combined)}× na cotação combinada para o alvo.`;
  $('[data-hv-link-status]').textContent=operatorStatus[$('[data-hv-operator]').value];
 }
 function refresh(){
  const snapshot=window.MATCHINTEL_P32F4_CONTRACT?.snapshot?.();
  const rows=(snapshot?.readings||[]).filter(valid).sort((a,b)=>(Number(b.quality)||0)-(Number(a.quality)||0)).slice(0,20);
  const signature=JSON.stringify(rows.map(a=>[key(a),a.market,quote(a),a.recordedAt]));
  if(root.dataset.signature===signature)return;
  root.dataset.signature=signature;candidates=rows;
  const active=new Set(rows.map(a=>key(a)+'|'+a.market));
  for(const [id,row] of selected)if(!active.has(id+'|'+row.market))selected.delete(id);
  $('[data-hv-count]').textContent=String(rows.length);
  $('[data-hv-candidates]').innerHTML=rows.length?rows.map((a,i)=>{const choice=selected.get(key(a)),same=choice?.market===a.market;return `<article class="hv-candidate"><div><small>${escape(a.league||'Competição não informada')} · ${escape(a.phase||'fase não informada')}</small><h4>${escape(a.home)} × ${escape(a.away)}</h4><p>${escape(a.marketLabel||a.market)}</p><span>Odd observada ${escape(decimal(quote(a)))} · evidência ${escape(a.quality??'—')}/100</span></div><button type="button" data-hv-add="${i}" aria-pressed="${same}">${same?'Remover':choice?'Trocar':'Adicionar'}</button></article>`}).join(''):'<div class="hv-empty"><strong>Nenhuma candidata com preço verificável agora.</strong><p>As leituras sem cotação observada ficam fora da simulação. O radar continuará acompanhando as partidas; não vamos preencher este espaço com odds inventadas.</p></div>';
  update();
 }
 root.addEventListener('click',event=>{
  const button=event.target.closest('[data-hv-add]');if(!button)return;
  const row=candidates[Number(button.dataset.hvAdd)];if(!row)return;
  const id=key(row);if(selected.get(id)?.market===row.market)selected.delete(id);else selected.set(id,row);
  root.dataset.signature='';refresh();
 });
 root.querySelectorAll('input,select').forEach(el=>el.addEventListener('input',update));
 refresh();setInterval(()=>{if(!document.hidden)refresh()},15000);
 window.addEventListener('matchintel:p32f4',()=>setTimeout(refresh,100));
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
