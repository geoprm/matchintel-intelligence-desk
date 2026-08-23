/* MATCHINTEL P31C — Live Premium, presentation-only */
(()=>{
  'use strict';
  if(window.__MATCHINTEL_P31C__) return;
  window.__MATCHINTEL_P31C__=true;

  const txt=()=>document.body?.innerText||'';
  const norm=s=>String(s||'').replace(/\s+/g,' ').trim();

  function isLiveView(){
    const t=txt();
    const active=[...document.querySelectorAll('a,button,[role="button"],[aria-current],.active')].some(el=>{
      const s=norm(el.textContent);
      const active=el.getAttribute('aria-current')==='page'||el.classList.contains('active')||/selected|active/i.test(el.className||'');
      return active && /^Ao Vivo$/i.test(s);
    });
    return active || (/RADAR AUT[ÔO]NOMO/i.test(t)&&/Ao Vivo/i.test(t));
  }

  function number(re,fallback=0){
    const m=txt().match(re); return m?Number(m[1]):fallback;
  }
  function quota(){
    for(const re of [
      /Provider\s+(?:ON\s*[·:-]?\s*)?(?:QUOTA\s+CR[ÍI]TICA\s*[·:-]?\s*)?(\d{1,4})/i,
      /remainingDaily\s*[:=]\s*(\d{1,4})/i
    ]){
      const m=txt().match(re); if(m)return Number(m[1]);
    }
    return null;
  }

  function extractVisibleGames(){
    const games=[];
    const seen=new Set();
    const candidates=[...document.querySelectorAll('article,[class*="card"],[class*="match"],[class*="game"],tr,li')];
    for(const el of candidates){
      const s=norm(el.innerText);
      if(!s || s.length<12 || s.length>900) continue;
      if(!/\b(?:1H|HT|2H|FT)\b/i.test(s) && !/\b\d{1,3}'\b/.test(s)) continue;
      if(!/\s(?:x|×|vs\.?)\s/i.test(s)) continue;

      const line=s.split(/[\n|]/).map(norm).find(x=>/\s(?:x|×|vs\.?)\s/i.test(x))||s;
      const key=line.slice(0,150);
      if(seen.has(key))continue;
      seen.add(key);

      const teams=line.match(/([A-Za-zÀ-ÿ0-9 .'-]{2,45})\s(?:x|×|vs\.?)\s([A-Za-zÀ-ÿ0-9 .'-]{2,45})/i);
      const score=s.match(/\b(\d{1,2})\s*[-–:]\s*(\d{1,2})\b/);
      const minute=s.match(/\b(\d{1,3})'\b/);
      const phase=s.match(/\b(1H|HT|2H|FT)\b/i);
      const dq=s.match(/\bDQ\s*[:=]?\s*(\d{1,3})/i);
      const shots=s.match(/\b(?:chutes?|shots?)\s*[:=]?\s*(\d{1,2})/i);
      const sot=s.match(/\b(?:SOT|chutes?\s+no\s+alvo|shots?\s+on\s+target)\s*[:=]?\s*(\d{1,2})/i);
      const corners=s.match(/\b(?:escanteios?|corners?)\s*[:=]?\s*(\d{1,2})/i);
      const fresh=/FRESH|fresco/i.test(s) && !/STALE|atrasado/i.test(s);

      games.push({
        home:teams?.[1]?.trim()||'Jogo',
        away:teams?.[2]?.trim()||'ao vivo',
        score:score?`${score[1]}–${score[2]}`:'—',
        minute:minute?.[1]||'',
        phase:phase?.[1]?.toUpperCase()||'LIVE',
        dq:dq?.[1]||'—',
        shots:shots?.[1]||'—',
        sot:sot?.[1]||'—',
        corners:corners?.[1]||'—',
        fresh,
        el
      });
      if(games.length>=8)break;
    }
    return games;
  }

  function build(){
    if(document.getElementById('p31c-live-command'))return;
    const sec=document.createElement('section');
    sec.id='p31c-live-command';
    sec.hidden=true;
    sec.innerHTML=`
      <div class="p31c-live-shell">
        <div class="p31c-live-head">
          <div>
            <div class="p31c-kicker">Live Operations</div>
            <h2 class="p31c-title">Ao Vivo sem ruído.</h2>
            <p class="p31c-desc">Primeiro o jogo. Depois a evidência. Diagnóstico técnico continua disponível sem dominar a operação.</p>
          </div>
          <div class="p31c-health">
            <span class="p31c-chip" data-p31c-gateway>Gateway</span>
            <span class="p31c-chip" data-p31c-provider>Provider</span>
            <span class="p31c-chip" data-p31c-freshness>Freshness</span>
          </div>
        </div>

        <div class="p31c-summary">
          <div class="p31c-summary-main">
            <strong data-p31c-main>Nenhum LIVE exige ação agora</strong>
            <span data-p31c-copy>O radar continua observando e só eleva prioridade quando os critérios originais permitirem.</span>
          </div>
          <div class="p31c-stat"><b data-p31c-live>0</b><small>ao vivo</small></div>
          <div class="p31c-stat"><b data-p31c-fresh>0</b><small>provider-fresh</small></div>
          <div class="p31c-stat"><b data-p31c-due>0</b><small>live due</small></div>
          <div class="p31c-stat"><b data-p31c-quota>—</b><small>quota restante</small></div>
        </div>

        <div class="p31c-grid">
          <div class="p31c-board">
            <div class="p31c-board-head">
              <div class="p31c-board-title">Partidas em acompanhamento</div>
              <div class="p31c-board-note">dados já existentes na aplicação</div>
            </div>
            <div class="p31c-list" data-p31c-list>
              <div class="p31c-empty">Aguardando partidas LIVE no estado atual.</div>
            </div>
          </div>

          <aside class="p31c-aside">
            <div class="p31c-kicker">Escada de decisão</div>
            <h3>O jogo sobe quando a evidência sobe.</h3>
            <div class="p31c-flow">
              <div class="p31c-flow-row active"><i class="p31c-flow-dot"></i><b>ACOMPANHAR</b><span>observação</span></div>
              <div class="p31c-flow-row"><i class="p31c-flow-dot"></i><b>AQUECENDO</b><span>pressão crescente</span></div>
              <div class="p31c-flow-row"><i class="p31c-flow-dot"></i><b>OPORTUNIDADE</b><span>critérios mínimos</span></div>
              <div class="p31c-flow-row"><i class="p31c-flow-dot"></i><b>FORTE</b><span>consenso alto</span></div>
              <div class="p31c-flow-row"><i class="p31c-flow-dot"></i><b>ELITE</b><span>exceção</span></div>
            </div>
            <div class="p31c-rule">Nenhum estágio visual altera DQ, probabilidade, threshold ou liberação de bilhete. A interface apenas explica o estado produzido pelo motor.</div>
          </aside>
        </div>
      </div>`;
    const main=document.querySelector('main,[role="main"],#app,.app-main,.main-content')||document.body;
    main.insertBefore(sec,main.firstChild);
  }

  function status(sel,label,state){
    const el=document.querySelector(sel);if(!el)return;
    el.className='p31c-chip '+state;el.textContent=label;
  }

  function renderGames(games){
    const list=document.querySelector('[data-p31c-list]');if(!list)return;
    if(!games.length){
      list.innerHTML='<div class="p31c-empty">Nenhuma partida LIVE está presente nesta captura. O painel será preenchido automaticamente quando o relay expuser jogos ao vivo.</div>';
      return;
    }
    list.innerHTML='';
    for(const g of games){
      const row=document.createElement('div');
      row.className='p31c-game';
      row.innerHTML=`
        <div class="p31c-game-id">
          <div class="p31c-game-name">${g.home} × ${g.away}</div>
          <div class="p31c-game-meta">
            <span class="p31c-mini live">${g.phase}</span>
            <span class="p31c-mini ${g.fresh?'live':'warn'}">${g.fresh?'FRESH':'VALIDAR FRESHNESS'}</span>
            <span class="p31c-mini">DQ ${g.dq}</span>
          </div>
        </div>
        <div class="p31c-score">${g.score}<span class="p31c-minute">${g.minute?g.minute+"'":g.phase}</span></div>
        <div class="p31c-signalbar">
          <div class="p31c-signal"><b>${g.shots}</b><span>chutes</span></div>
          <div class="p31c-signal"><b>${g.sot}</b><span>no alvo</span></div>
          <div class="p31c-signal"><b>${g.corners}</b><span>escanteios</span></div>
          <div class="p31c-signal"><b>${g.dq}</b><span>DQ</span></div>
        </div>
        <div class="p31c-action">
          <span class="p31c-stage watch">ACOMPANHAR</span>
          <button type="button" class="p31c-open">ver origem</button>
        </div>`;
      row.querySelector('.p31c-open')?.addEventListener('click',()=>{
        g.el?.scrollIntoView?.({behavior:'smooth',block:'center'});
        if(g.el){g.el.animate([{outline:'2px solid rgba(67,233,168,.0)'},{outline:'2px solid rgba(67,233,168,.55)'},{outline:'2px solid rgba(67,233,168,.0)'}],{duration:1400});}
      });
      list.appendChild(row);
    }
  }

  function demoteTechnical(){
    const nodes=[...document.querySelectorAll('section,article,div')];
    for(const el of nodes){
      if(el.closest('#p31c-live-command'))continue;
      const s=norm(el.textContent);
      if(s.length<50||s.length>1500)continue;
      if(/\b(?:providerFetchedAt|freshnessBasis|sourceMatrix|relayLIVE|queueTotal|P30\.|P29\.|lifecycle|diagn[oó]stico)\b/i.test(s)){
        el.classList.add('p31c-legacy-technical');
      }
    }
  }

  function update(){
    const sec=document.getElementById('p31c-live-command');if(!sec)return;
    const active=isLiveView();
    sec.hidden=!active;
    document.body.classList.toggle('p31c-live-view',active);
    if(!active)return;

    const t=txt();
    const games=extractVisibleGames();
    const q=quota();
    const liveDue=number(/liveDue\s*[:=]\s*(\d+)/i,0);
    const freshCount=games.filter(g=>g.fresh).length;

    const gateway=/Gateway\s+ON/i.test(t);
    const provider=/Provider\s+(?:ON|OK|QUOTA)/i.test(t)||q!==null;
    status('[data-p31c-gateway]',gateway?'Gateway ON':'Gateway indisponível',gateway?'ok':'bad');
    status('[data-p31c-provider]',provider?(q!==null?`Provider ON · ${q}`:'Provider ON'):'Provider indisponível',provider?(q!==null&&q<=20?'warn':'ok'):'bad');
    status('[data-p31c-freshness]',freshCount?`${freshCount} FRESH`:'Sem LIVE fresh',freshCount?'ok':'warn');

    document.querySelector('[data-p31c-live]').textContent=games.length;
    document.querySelector('[data-p31c-fresh]').textContent=freshCount;
    document.querySelector('[data-p31c-due]').textContent=liveDue;
    document.querySelector('[data-p31c-quota]').textContent=q??'—';

    const main=document.querySelector('[data-p31c-main]');
    const copy=document.querySelector('[data-p31c-copy]');
    if(games.length===0){
      main.textContent='Nenhum LIVE presente nesta captura';
      copy.textContent='O painel permanece limpo até o relay entregar uma partida realmente ao vivo.';
    }else if(freshCount===0){
      main.textContent=`${games.length} ${games.length===1?'jogo ao vivo':'jogos ao vivo'}, mas sem freshness confirmada`;
      copy.textContent='Acompanhar sem promover prioridade. Freshness válida continua sendo requisito do motor.';
    }else{
      main.textContent=`${freshCount} ${freshCount===1?'partida com dado fresco':'partidas com dado fresco'}`;
      copy.textContent='Revise contexto, estatísticas e estágio. A interface não cria recomendação por conta própria.';
    }
    renderGames(games);
    demoteTechnical();
  }

  function boot(){
    build();update();
    let pending=false;
    const schedule=()=>{if(pending)return;pending=true;setTimeout(()=>{pending=false;update()},350)};
    new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,characterData:true});
    window.addEventListener('hashchange',schedule);
    window.addEventListener('popstate',schedule);
    window.addEventListener('matchintel:leader-check',schedule);
    window.addEventListener('matchintel:contingency',schedule);
    setInterval(update,15000);
  }

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});
  else boot();
})();
