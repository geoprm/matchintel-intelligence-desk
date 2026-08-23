/* MATCHINTEL P31A/B — presentation-only command center */
(()=>{
  'use strict';
  if(window.__MATCHINTEL_P31_AB__) return;
  window.__MATCHINTEL_P31_AB__=true;

  const $all=()=>[...document.querySelectorAll('body *')];
  const text=()=>document.body?.innerText||'';
  const number=(re,fallback=0)=>{
    const m=text().match(re);
    return m ? Number(m[1]) : fallback;
  };
  const has=re=>re.test(text());

  function clickText(label){
    const want=label.toLocaleLowerCase('pt-BR');
    const candidates=[...document.querySelectorAll('button,a,[role="button"]')];
    const hit=candidates.find(el=>(el.textContent||'').trim().toLocaleLowerCase('pt-BR').includes(want));
    if(hit){ hit.click(); return true; }
    return false;
  }

  function providerQuota(){
    const t=text();
    const patterns=[
      /Provider\s+(?:QUOTA\s+CR[ÍI]TICA\s*[·:\-]?\s*)?(\d{1,4})/i,
      /remainingDaily\s*[:=]\s*(\d{1,4})/i,
      /quota(?:\s+restante)?\s*[:=·]\s*(\d{1,4})/i
    ];
    for(const re of patterns){ const m=t.match(re); if(m)return Number(m[1]); }
    return null;
  }

  function locateInsertTarget(){
    const main=document.querySelector('main,[role="main"],#app,.app-main,.main-content');
    if(main) return {parent:main,before:main.firstElementChild};

    // Prefer immediately after the contingency/local-state strip when possible.
    const leaf=$all().find(el=>{
      const s=(el.textContent||'').trim();
      return s.length<240 && /CONTING[ÊE]NCIA LOCAL/i.test(s) && el.children.length<=3;
    });
    if(leaf?.parentElement) return {parent:leaf.parentElement,before:leaf.nextSibling};

    return {parent:document.body,before:document.body.firstChild};
  }

  function markLegacy(){
    for(const el of $all()){
      const s=(el.textContent||'').trim();
      if(!s) continue;

      if(s.length<120 && /Decisão clara\. Ação só quando estiver pronta/i.test(s)){
        let p=el;
        for(let i=0;i<5&&p?.parentElement;i++,p=p.parentElement){
          if((p.textContent||'').length>250){ p.classList.add('p31-legacy-home'); break; }
        }
      }

      if(s.length<220 && /\b(?:P10|P11|P27|P28|P29|P30(?:\.\d+)?|lifecycle|providerFetchedAt|provider-fetched-at|sourceMode|relayLIVE|queueTotal)\b/i.test(s)){
        el.classList.add('p31-tech-copy');
      }
    }
  }

  function build(){
    if(document.getElementById('p31-executive-home')) return;
    const panel=document.createElement('section');
    panel.id='p31-executive-home';
    panel.setAttribute('aria-label','MatchIntel Command Center');
    panel.innerHTML=`
      <div class="p31-shell">
        <div class="p31-topline">
          <div class="p31-brandline">
            <span class="p31-pulse" aria-hidden="true"></span>
            <div>
              <div class="p31-eyebrow">MatchIntel · Command Center</div>
              <div class="p31-context" data-p31-context>Leitura executiva do estado atual</div>
            </div>
          </div>
          <div class="p31-status-row" aria-label="Saúde dos serviços">
            <span class="p31-status" data-p31-gateway>Gateway</span>
            <span class="p31-status" data-p31-telegram>Telegram</span>
            <span class="p31-status" data-p31-provider>Provider</span>
          </div>
        </div>

        <div class="p31-body">
          <div class="p31-primary">
            <div class="p31-eyebrow">Prioridade agora</div>
            <h1 class="p31-heading" data-p31-title>O que merece sua atenção agora.</h1>
            <p class="p31-sub" data-p31-sub>O MatchIntel organiza sinais, jogos e prontidão em uma leitura única — ação só quando houver evidência suficiente.</p>

            <div class="p31-actions">
              <button class="p31-btn primary" type="button" data-p31-open-live>Abrir Ao Vivo</button>
              <button class="p31-btn ghost" type="button" data-p31-open-signals>Ver Sinais</button>
              <button class="p31-btn ghost" type="button" data-p31-open-hub>Intelligence Hub</button>
            </div>

            <div class="p31-metrics">
              <div class="p31-metric">
                <div class="p31-metric-value green" data-p31-live>0</div>
                <div class="p31-metric-label">partidas ao vivo agora</div>
              </div>
              <div class="p31-metric">
                <div class="p31-metric-value" data-p31-pre>0</div>
                <div class="p31-metric-label">partidas em pré-live</div>
              </div>
              <div class="p31-metric">
                <div class="p31-metric-value" data-p31-ready>0/4</div>
                <div class="p31-metric-label">perfis de bilhete READY</div>
              </div>
              <div class="p31-metric">
                <div class="p31-metric-value" data-p31-quota>—</div>
                <div class="p31-metric-label">chamadas restantes do provider</div>
              </div>
            </div>
          </div>

          <aside class="p31-side p31-attention">
            <div class="p31-attention-head">
              <div>
                <div class="p31-eyebrow">Fluxo de decisão</div>
                <h3>Da observação à ação</h3>
              </div>
              <span class="p31-attention-badge" data-p31-mode>MONITORANDO</span>
            </div>

            <div class="p31-now-card">
              <div class="p31-now-title" data-p31-now-title>Nenhuma ação liberada agora</div>
              <div class="p31-now-copy" data-p31-now-copy>O motor continua observando. Quando um jogo superar os critérios, ele sobe de prioridade sem misturar diagnóstico com execução.</div>
              <div class="p31-stage" aria-label="Estágios de decisão">
                <span class="active">ACOMPANHAR</span>
                <span>AQUECENDO</span>
                <span>OPORTUNIDADE</span>
                <span>FORTE</span>
                <span>ELITE</span>
              </div>
            </div>

            <div class="p31-provider-note">
              <span>●</span>
              <span><b>Provider</b> e quota são estados separados.</span>
            </div>
            <div class="p31-helper">A engenharia continua disponível no Intelligence Hub; a Home prioriza leitura operacional e decisão.</div>
          </aside>
        </div>
      </div>`;

    const at=locateInsertTarget();
    at.parent.insertBefore(panel,at.before||null);

    panel.querySelector('[data-p31-open-live]')?.addEventListener('click',()=>clickText('Ao Vivo'));
    panel.querySelector('[data-p31-open-signals]')?.addEventListener('click',()=>clickText('Sinais'));
    panel.querySelector('[data-p31-open-hub]')?.addEventListener('click',()=>clickText('Intelligence Hub'));

    const chip=document.createElement('div');
    chip.id='p31-preview-chip';
    chip.textContent='P31A/B Preview';
    document.body.appendChild(chip);
  }

  function setStatus(sel,label,state){
    const el=document.querySelector(sel); if(!el)return;
    el.className='p31-status '+state;
    el.textContent=label;
  }

  function update(){
    const t=text();
    const live=number(/(\d+)\s+(?:ao vivo agora|jogos? ao vivo)/i,0);
    const pre=number(/(\d+)\s+(?:pr[ée]-live agora|jogos? pr[ée]-live)/i,0);
    const readyMatch=t.match(/(\d+)\s*\/\s*4\s*READY/i);
    const ready=readyMatch?Number(readyMatch[1]):0;
    const quota=providerQuota();

    const gatewayOn=/Gateway\s+ON/i.test(t);
    const telegramOn=/Telegram\s+ON/i.test(t);
    const providerOn=/Provider\s+(?:ON|OK|QUOTA)/i.test(t) || quota!==null;

    setStatus('[data-p31-gateway]',gatewayOn?'Gateway ON':'Gateway indisponível',gatewayOn?'ok':'bad');
    setStatus('[data-p31-telegram]',telegramOn?'Telegram ON':'Telegram indisponível',telegramOn?'ok':'bad');

    let pState=providerOn?'ok':'bad';
    let pLabel=providerOn?'Provider ON':'Provider indisponível';
    if(providerOn && quota!==null){
      if(quota<=20){pState='warn';pLabel=`Provider ON · ${quota} restantes`;}
      else pLabel=`Provider ON · ${quota}`;
    }
    setStatus('[data-p31-provider]',pLabel,pState);

    const set=(sel,v)=>{const el=document.querySelector(sel);if(el)el.textContent=String(v)};
    set('[data-p31-live]',live);
    set('[data-p31-pre]',pre);
    set('[data-p31-ready]',`${ready}/4`);
    set('[data-p31-quota]',quota??'—');

    const context=document.querySelector('[data-p31-context]');
    if(context){
      context.textContent=has(/CONTING[ÊE]NCIA LOCAL/i)
        ? 'Contingência local ativa · Bridge/Gateway deste computador'
        : 'Serviços conectados · leitura operacional';
    }

    const title=document.querySelector('[data-p31-title]');
    const sub=document.querySelector('[data-p31-sub]');
    const nowTitle=document.querySelector('[data-p31-now-title]');
    const nowCopy=document.querySelector('[data-p31-now-copy]');
    const mode=document.querySelector('[data-p31-mode]');
    const stages=[...document.querySelectorAll('.p31-stage span')];
    stages.forEach(x=>x.classList.remove('active','hot'));

    const strong=/\b(?:ELITE|FORTE|STRONG_VALUE|VALUE)\b/i.test(t) && !/Nenhum\s+(?:VALUE|STRONG_VALUE)/i.test(t);
    const opportunity=/OPORTUNIDADE/i.test(t) && !/Nenhuma oportunidade/i.test(t);

    if(strong){
      if(title)title.textContent='Há uma decisão de alta prioridade para revisar.';
      if(sub)sub.textContent='O motor encontrou evidência suficiente para elevar a atenção. Revise o jogo e a justificativa antes de qualquer execução.';
      if(nowTitle)nowTitle.textContent='Prioridade elevada detectada';
      if(nowCopy)nowCopy.textContent='Abra o Ao Vivo para revisar evidências, freshness, DQ e sinais associados.';
      if(mode)mode.textContent='ALTA PRIORIDADE';
      stages.at(-2)?.classList.add('hot');
    }else if(opportunity){
      if(title)title.textContent='Uma oportunidade está amadurecendo.';
      if(sub)sub.textContent='O MatchIntel encontrou contexto relevante, mas a decisão final continua sujeita aos critérios originais.';
      if(nowTitle)nowTitle.textContent='Oportunidade em avaliação';
      if(nowCopy)nowCopy.textContent='Confira o jogo, as fontes e o estágio atual antes de agir.';
      if(mode)mode.textContent='AVALIANDO';
      stages[2]?.classList.add('active');
    }else if(live>0){
      if(title)title.textContent=`${live} ${live===1?'jogo ao vivo merece':'jogos ao vivo merecem'} acompanhamento.`;
      if(sub)sub.textContent='A Home resume o cenário; o Ao Vivo concentra minuto, placar, pressão, estatísticas e sinais do motor.';
      if(nowTitle)nowTitle.textContent='Monitoramento ao vivo ativo';
      if(nowCopy)nowCopy.textContent='Nenhuma ação é presumida. O sistema continua esperando critérios de qualidade, freshness e consenso.';
      if(mode)mode.textContent='AO VIVO';
      stages[0]?.classList.add('active');
    }else{
      if(title)title.textContent='O sistema está observando. Nada exige ação agora.';
      if(sub)sub.textContent='Pré-live, Telegram e radar continuam trabalhando. Quando algo realmente mudar, a prioridade sobe aqui.';
      if(nowTitle)nowTitle.textContent='Nenhuma ação liberada agora';
      if(nowCopy)nowCopy.textContent='O motor continua observando e preserva a diferença entre acompanhamento, oportunidade e execução.';
      if(mode)mode.textContent='MONITORANDO';
      stages[0]?.classList.add('active');
    }

    if(quota!==null && quota<=20){
      document.querySelector('[data-p31-quota]')?.classList.add('amber');
    }
  }

  function boot(){
    document.body.classList.add('p31-active');
    build();
    markLegacy();
    update();

    let queued=false;
    const schedule=()=>{
      if(queued)return; queued=true;
      setTimeout(()=>{queued=false;update();},250);
    };
    new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,characterData:true});
    window.addEventListener('matchintel:contingency',schedule);
    window.addEventListener('matchintel:leader-check',schedule);
    setInterval(update,15000);
  }

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});
  else boot();
})();
