(() => {
  'use strict';

  const q=(s,r=document)=>r.querySelector(s);
  const qa=(s,r=document)=>[...r.querySelectorAll(s)];
  const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));

  function text(sel,fallback='—'){
    const n=q(sel);
    const t=String(n?.textContent||'').replace(/\s+/g,' ').trim();
    return t||fallback;
  }

  function moveGroup(id,dest){
    const node=document.getElementById(id);
    if(!node||!dest)return false;
    const title=node.previousElementSibling?.classList?.contains('section-title')
      ? node.previousElementSibling : null;
    if(title)dest.appendChild(title);
    dest.appendChild(node);
    return true;
  }

  function numericCount(sel){
    const t=text(sel,'0');
    const m=t.match(/(\d+)/);
    return m?Number(m[1]):0;
  }

  function showScreen(screen){
    const btn=q(`.navbtn[data-screen="${screen}"]`);
    if(btn){ btn.click(); return true; }
    return false;
  }

  function readyInfo(){
    // Fonte primaria: badge REAL do P10, por exemplo '0/4 READY'.
    const badge=text('#ticketExecutionBadge','');
    const explicit=badge.match(/(\d+)\s*\/\s*(\d+)\s*READY/i);
    if(explicit){
      return {ready:Number(explicit[1]),total:Number(explicit[2])||4};
    }

    // Fallback seguro: somente cards marcados pelo proprio P10 como .ready.
    const cards=qa('#ticketExecutionCenter .p10-card');
    const total=cards.length || 4;
    const ready=cards.filter(c=>c.classList.contains('ready')).length;
    return {ready,total};
  }

  function sourceMode(){
    const mode=window.MATCHINTEL_CONTINGENCY?.mode||'cloud';
    if(mode==='local')return {label:'LOCAL',cls:'local',copy:'Bridge local ativo'};
    if(mode==='cache')return {label:'CACHE',cls:'cache',copy:'Último snapshot confiável'};
    if(mode==='cloud')return {label:'CLOUD',cls:'cloud',copy:'Nuvem principal'};
    return {label:'DEGRADADO',cls:'bad',copy:'Recuperação automática'};
  }

  function systemHealth(){
    const pills=qa('#statusPills .pill').slice(0,3);
    const ok=pills.filter(p=>p.classList.contains('ok')).length;
    return {ok,total:pills.length||3,labels:pills.map(p=>p.textContent.trim())};
  }

  function decisionHeadline(){
    const hero=q('#dailyDecisionCenter .dc-hero strong');
    if(hero?.textContent?.trim())return hero.textContent.trim();
    const empty=q('#dailyDecisionCenter .dc-empty strong, #dailyDecisionCenter .dc-empty b');
    if(empty?.textContent?.trim())return empty.textContent.trim();
    return 'Aguardando leitura do motor';
  }

  function decisionCopy(){
    const hero=q('#dailyDecisionCenter .dc-hero span');
    if(hero?.textContent?.trim())return hero.textContent.trim();
    const empty=q('#dailyDecisionCenter .dc-empty span, #dailyDecisionCenter .dc-empty p');
    if(empty?.textContent?.trim())return empty.textContent.trim();
    return 'Os critérios continuam auditáveis e nenhum perfil é promovido para preencher espaço.';
  }

  function nextAction(){
    const {ready}=readyInfo();
    const live=numericCount('#liveCount');
    const pre=numericCount('#preliveCount');
    const d=decisionHeadline();

    if(ready>0){
      return {
        eyebrow:'AÇÃO DISPONÍVEL',
        title:`${ready} perfil${ready>1?'s':''} READY para revisão`,
        copy:'Abra o Ticket Release & Execution Center, confira risco, mercado, odd e critérios antes de qualquer execução.',
        tone:'ready'
      };
    }
    if(live>0){
      return {
        eyebrow:'MONITORAMENTO AO VIVO',
        title:`${live} jogo${live>1?'s':''} LIVE exigindo leitura`,
        copy:'O motor ainda não liberou ticket. Priorize contexto, freshness e critérios do Ao Vivo antes de agir.',
        tone:'live'
      };
    }
    if(pre>0){
      return {
        eyebrow:'PRÉ-LIVE EM OBSERVAÇÃO',
        title:`${pre} jogo${pre>1?'s':''} no radar pré-live`,
        copy:'Acompanhe a transição para LIVE. O sistema só promove entrada quando os gates de elegibilidade forem atendidos.',
        tone:'watch'
      };
    }
    return {
      eyebrow:'AGUARDANDO ELEGIBILIDADE',
      title:d,
      copy:decisionCopy(),
      tone:'idle'
    };
  }

  function refresh(){
    const root=q('#p27CommandCenter');
    if(!root)return;

    const source=sourceMode();
    const health=systemHealth();
    const {ready,total}=readyInfo();
    const pct=Math.max(0,Math.min(100,(ready/Math.max(1,total))*100));
    const pre=numericCount('#preliveCount');
    const live=numericCount('#liveCount');
    const next=nextAction();

    const mode=q('#p27SourceMode');
    if(mode){
      mode.className=`p27-mode ${source.cls}`;
      mode.innerHTML=`<span>${esc(source.label)}</span><small>${esc(source.copy)}</small>`;
    }

    const healthEl=q('#p27Health');
    if(healthEl){
      healthEl.innerHTML=`<b>${health.ok}/${health.total}</b><small>serviços principais OK</small>`;
    }

    const readyEl=q('#p27Ready');
    if(readyEl){
      readyEl.innerHTML=`<b>${ready}/${total}</b><small>perfis READY</small>`;
    }

    const preEl=q('#p27Pre');
    if(preEl){
      preEl.innerHTML=`<b>${pre}</b><small>pré-live agora</small>`;
    }

    const liveEl=q('#p27Live');
    if(liveEl){
      liveEl.innerHTML=`<b>${live}</b><small>ao vivo agora</small>`;
    }

    const bar=q('#p27ReadyBar');
    if(bar)bar.style.width=`${pct}%`;

    const readiness=q('#p27ReadinessLabel');
    if(readiness)readiness.textContent=`${ready}/${total} READY`;

    const card=q('#p27Attention');
    if(card){
      card.className=`p27-attention ${next.tone}`;
      card.innerHTML=`<small>${esc(next.eyebrow)}</small><strong>${esc(next.title)}</strong><p>${esc(next.copy)}</p>`;
    }

    const sync=q('#p27Sync');
    if(sync)sync.textContent=text('#lastSync','sincronizando');

    const ddc=q('#p27DecisionState');
    if(ddc)ddc.textContent=decisionHeadline();

    const ticketBadge=q('#p27TicketState');
    if(ticketBadge)ticketBadge.textContent=text('#ticketExecutionBadge','P10 · aguardando');
  }

  function build(){
    const home=q('#home');
    if(!home||q('#p27CommandCenter'))return;

    // home-command-deck.js deliberately builds the Intelligence Hub and command deck.
    // Wait for it so we only rearrange already-established presentation nodes.
    if(!q('#homeCommandDeck') || !q('#intelligence')){
      setTimeout(build,180);
      return;
    }

    const shell=document.createElement('div');
    shell.id='p27CommandCenter';
    shell.className='p27-command-center';
    shell.innerHTML=`
      <section class="p27-overview">
        <div class="p27-overview-copy">
          <small>MATCHINTEL · COMMAND CENTER</small>
          <h2>Decisão clara. Ação só quando estiver pronta.</h2>
          <p>A Home resume o que está acontecendo, o que falta para READY e onde sua atenção deve estar agora.</p>
        </div>
        <div class="p27-overview-actions">
          <button id="p27GoLive" type="button">Abrir Ao Vivo</button>
          <button id="p27GoHub" type="button">Intelligence Hub</button>
        </div>
        <div class="p27-kpis">
          <span id="p27SourceMode" class="p27-mode cloud"><span>CLOUD</span><small>Nuvem principal</small></span>
          <span id="p27Health"><b>—</b><small>serviços principais OK</small></span>
          <span id="p27Ready"><b>—</b><small>perfis READY</small></span>
          <span id="p27Pre"><b>—</b><small>pré-live agora</small></span>
          <span id="p27Live"><b>—</b><small>ao vivo agora</small></span>
        </div>
        <div class="p27-ready-progress">
          <div><span>Liberação de perfis</span><b id="p27ReadinessLabel">0/4 READY</b></div>
          <i><b id="p27ReadyBar"></b></i>
        </div>
        <div id="p27Attention" class="p27-attention idle"></div>
        <div class="p27-meta">
          <span>Última leitura <b id="p27Sync">—</b></span>
          <span>Decisão <b id="p27DecisionState">—</b></span>
          <span>Tickets <b id="p27TicketState">—</b></span>
        </div>
      </section>

      <div class="p27-core-grid">
        <section class="p27-pane p27-priority-pane" id="p27PriorityPane"></section>
        <section class="p27-pane p27-decision-pane" id="p27DecisionPane"></section>
      </div>

      <div class="p27-action-grid">
        <section class="p27-pane p27-ticket-pane" id="p27TicketPane"></section>
        <section class="p27-pane p27-ops-pane" id="p27OpsPane"></section>
      </div>

      <div class="p27-market-head">
        <div><small>MERCADO AGORA</small><h3>Do radar à ação, sem perder contexto</h3></div>
        <button id="p27GoSignals" type="button">Ver sinais</button>
      </div>

      <div class="p27-market-grid">
        <section class="p27-pane p27-value-pane" id="p27ValuePane"></section>
        <section class="p27-pane p27-prelive-pane" id="p27PrelivePane"></section>
        <section class="p27-pane p27-live-pane" id="p27LivePane"></section>
      </div>`;

    const screenHead=q(':scope>.p31h-screen-head',home);
    if(screenHead)screenHead.insertAdjacentElement('afterend',shell);
    else home.insertBefore(shell,home.firstChild);

    // Move the same live DOM nodes. IDs, listeners and render targets remain unchanged.
    moveGroup('priorityList',q('#p27PriorityPane'));
    moveGroup('dailyDecisionCenter',q('#p27DecisionPane'));
    moveGroup('ticketExecutionCenter',q('#p27TicketPane'));
    moveGroup('homeCommandDeck',q('#p27OpsPane'));
    moveGroup('valueBoard',q('#p27ValuePane'));
    moveGroup('homePrelive',q('#p27PrelivePane'));
    moveGroup('homeLive',q('#p27LivePane'));

    q('#p27GoLive')?.addEventListener('click',()=>showScreen('live'));
    q('#p27GoSignals')?.addEventListener('click',()=>showScreen('signals'));
    q('#p27GoHub')?.addEventListener('click',()=>{
      const hubBtn=q('#openIntelligenceHub');
      if(hubBtn)hubBtn.click();
      else q('#intelligence')?.classList.add('active');
    });

    refresh();
    setInterval(refresh,3000);
    window.addEventListener('matchintel:contingency',()=>setTimeout(refresh,120));
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(refresh,120)});
  }

  window.addEventListener('DOMContentLoaded',()=>setTimeout(build,260));
})();