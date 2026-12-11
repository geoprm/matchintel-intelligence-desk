/* Home/Hoje: uses existing reading and operational modules. No provider calls. */
(()=>{'use strict';
function boot(){
 const home=document.querySelector('#home');if(!home||document.querySelector('#miToday'))return;
 home.classList.add('mi-home');document.documentElement.dataset.todayDesk='1';
 const root=document.createElement('div');root.id='miToday';
 root.innerHTML=`<header class="mi-intro"><div><span class="mi-eyebrow">MATCHINTEL / INTELLIGENCE DESK</span><h1>O jogo além do placar.</h1><p>Leituras explicadas. Evidências à vista. Sua decisão com mais contexto.</p></div><div class="mi-session"><span>SESSÃO DE HOJE</span><b>${new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'long',timeZone:'America/Bahia'}).format(new Date())}</b><small>Modelo em avaliação</small></div></header>
 <div class="mi-workspace"><div id="miAnalysisSlot"></div><aside class="mi-sidebar" aria-label="Contexto da análise">
 <section class="mi-brief"><span class="mi-eyebrow">CRITÉRIO ANTES DE CONFIANÇA</span><h2>Uma boa leitura mostra seus limites.</h2><p>Uma probabilidade alta, sozinha, não valida uma entrada.</p><dl><div><dt>Probabilidade</dt><dd>Estimativa do modelo para o mercado.</dd></div><div><dt>Qualidade da evidência</dt><dd>Condições dos dados que sustentam a leitura.</dd></div><div><dt>Validação</dt><dd>Resultados auditáveis e calibração fora da amostra.</dd></div></dl><span class="mi-status-note">SHADOW · sem promoção pela interface</span></section>
 <section class="mi-route"><span class="mi-eyebrow">SUA OPERAÇÃO</span><h2>Explore o contexto</h2><button type="button" data-mi-nav="live">Acompanhar partidas <span>Ao vivo e radar</span></button><button type="button" data-mi-nav="signals">Consultar sinais <span>Origem e validade</span></button><button type="button" data-mi-nav="history">Revisar resultados <span>Histórico e calibração</span></button><button type="button" data-mi-high-value>Alto valor <span>Simular múltiplas com dados reais</span></button><button type="button" data-mi-operations aria-expanded="false">Bilhetes e diagnóstico <span>Abrir painel operacional</span></button></section>
 <p class="mi-footnote">Dados ausentes permanecem ausentes. A odd justa é uma referência do modelo; não é uma cotação disponível.</p>
 </aside></div>`;
 home.prepend(root);
 root.querySelectorAll('[data-mi-nav]').forEach(b=>b.addEventListener('click',()=>document.querySelector(`.navbtn[data-screen="${b.dataset.miNav}"]`)?.click()));
 root.querySelector('[data-mi-high-value]').addEventListener('click',()=>document.querySelector('#miHighValue')?.scrollIntoView({behavior:'smooth',block:'start'}));
 root.querySelector('[data-mi-operations]').addEventListener('click',e=>{
  const on=home.classList.toggle('mi-show-operations');e.currentTarget.setAttribute('aria-expanded',String(on));
  if(on)document.querySelector('#p27CommandCenter')?.scrollIntoView({behavior:'smooth',block:'start'});
 });
 const surface=document.querySelector('#p32f2ProductSurface');if(surface)root.querySelector('#miAnalysisSlot').appendChild(surface);
 const logo=document.querySelector('.brand .logo');if(logo){logo.textContent='';const img=document.createElement('img');img.src='/icons/icon-192.png';img.alt='';img.width=36;img.height=36;logo.appendChild(img);}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
