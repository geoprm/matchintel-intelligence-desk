(() => {
  'use strict';

  const q=(s,r=document)=>r.querySelector(s);
  const qa=(s,r=document)=>[...r.querySelectorAll(s)];
  const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const num=v=>{const n=Number(String(v??'').replace(',','.').replace(/[^\d.-]/g,''));return Number.isFinite(n)?n:0};

  let decorating=false;
  let scheduled=false;

  function text(node,sel,fallback='—'){
    const n=sel?q(sel,node):node;
    const t=String(n?.textContent||'').replace(/\s+/g,' ').trim();
    return t||fallback;
  }

  function pairValue(v){
    const xs=String(v||'').match(/-?\d+(?:[.,]\d+)?/g)||[];
    return xs.slice(0,2).map(x=>Number(x.replace(',','.'))||0);
  }

  function stats(card){
    const out={};
    qa('.lo-stats>span',card).forEach(cell=>{
      const k=text(cell,'small','').toLowerCase();
      const v=text(cell,'b','');
      if(k)out[k]=v;
    });
    return out;
  }

  function evidenceCount(card,index){
    const cell=qa('.lo-evidence>div',card)[index];
    if(!cell)return 0;
    return num(text(cell,'b','0'));
  }

  function parseCard(card){
    const game=text(card,'.lo-head strong','Jogo LIVE');
    const competition=text(card,'.lo-head small','');
    const meta=text(card,'.lo-head span','');
    const scoreRaw=text(card,'.lo-score','—');
    const status=text(card,'.lo-status','OBSERVAR');
    const freshness=text(card,'.lo-fresh','UNKNOWN').toUpperCase();
    const moment=text(card,'.lo-moment strong','SEM LEITURA').toUpperCase();
    const momentCopy=text(card,'.lo-moment span','');
    const model=text(card,'.lo-model>div:first-child strong','—');
    const modelLevel=text(card,'.lo-model>div:first-child span','');
    const dqSources=text(card,'.lo-model>div:nth-child(2) strong','0% · 0');
    const conflictsCopy=text(card,'.lo-model>div:nth-child(2) span','0 conflito(s)');
    const st=stats(card);
    const minuteMatch=meta.match(/(?:^|·)\s*(\d{1,3})'/);
    const minute=minuteMatch?Number(minuteMatch[1]):0;
    const score=pairValue(scoreRaw);
    const homeGoals=score[0]||0, awayGoals=score[1]||0;
    const totalGoals=homeGoals+awayGoals;
    const dq=pairValue(dqSources)[0]||0;
    const sourceMatch=dqSources.match(/·\s*(\d+)/);
    const sources=sourceMatch?Number(sourceMatch[1]):0;
    const conflicts=num(conflictsCopy);
    const telegram=evidenceCount(card,0);
    const events=evidenceCount(card,1);
    const shots=pairValue(st['finalizações']||'');
    const sot=pairValue(st['no alvo']||'');
    const corners=pairValue(st['escanteios']||'');
    const dangerous=pairValue(st['ataques perigosos']||'');
    const xg=pairValue(st['xg']||'');
    const possession=pairValue(st['posse']||'');
    const rank=num(text(card,'.lo-rank','#0'));

    return {
      card,game,competition,meta,scoreRaw,status,freshness,moment,momentCopy,
      model,modelLevel,minute,homeGoals,awayGoals,totalGoals,dq,sources,conflicts,
      telegram,events,shots,sot,corners,dangerous,xg,possession,rank
    };
  }

  function analyze(x){
    const reasons=[];
    let score=0;
    const fresh=x.freshness==='FRESH';
    const degraded=x.freshness==='DEGRADED';
    const fragile=!fresh;

    if(fresh)score+=7;
    if(degraded)score-=8;
    if(x.freshness==='STALE'||x.freshness==='UNKNOWN')score-=18;

    if(/PRESSÃO FORTE/.test(x.moment)){
      score+=23; reasons.push('pressão forte e desequilibrada');
    }else if(/PRESSÃO MODERADA/.test(x.moment)){
      score+=13; reasons.push('pressão moderada persistente');
    }else if(/EQUILIBRADO/.test(x.moment)){
      score+=4;
    }

    const shots=x.shots.reduce((a,b)=>a+b,0);
    const sot=x.sot.reduce((a,b)=>a+b,0);
    const corners=x.corners.reduce((a,b)=>a+b,0);
    const dangerous=x.dangerous.reduce((a,b)=>a+b,0);
    const xg=x.xg.reduce((a,b)=>a+b,0);

    if(shots>=24){score+=12;reasons.push('volume de finalizações muito alto');}
    else if(shots>=16){score+=7;reasons.push('volume de finalizações elevado');}

    if(sot>=9){score+=12;reasons.push('muitos chutes no alvo');}
    else if(sot>=6){score+=7;reasons.push('chutes no alvo acelerados');}

    if(corners>=12){score+=10;reasons.push('sequência alta de escanteios');}
    else if(corners>=8){score+=6;reasons.push('escanteios acima da leitura comum');}

    if(dangerous>=100){score+=7;reasons.push('ataques perigosos em volume extremo');}
    else if(dangerous>=65){score+=4;reasons.push('ataques perigosos elevados');}

    if(xg>=3.0){score+=10;reasons.push('xG agregado elevado');}
    else if(xg>=2.0){score+=6;reasons.push('xG acima de 2.0');}

    if(x.events>=3){score+=12;reasons.push(`${x.events} eventos recentes em 15 min`);}
    else if(x.events>0){score+=x.events*4;reasons.push('eventos recentes mudando o contexto');}

    if(x.telegram>=2){score+=10;reasons.push('múltiplos sinais Telegram frescos');}
    else if(x.telegram===1){score+=5;reasons.push('sinal Telegram fresco associado');}

    if(x.minute>=75){
      score+=8;
      if(x.totalGoals<=1){
        score+=10;
        reasons.push('placar travado em janela tardia');
      }else{
        reasons.push('janela tardia ativa');
      }
    }else if(x.minute>=60){
      score+=4;
      if(x.totalGoals===0){
        score+=8;
        reasons.push('0–0 avançado com jogo ainda ativo');
      }
    }

    if(x.totalGoals>=4 && x.minute<=75){
      score+=8;
      reasons.push('explosão de gols acima do ritmo temporal');
    }

    if(/PRIORIDADE/.test(x.status)){score+=8;reasons.push('Live Operations já marcou prioridade');}
    else if(/ACOMPANHAR/.test(x.status)){score+=5;}

    if(x.dq>=70 && x.sources>=2)score+=4;
    if(x.conflicts>0){
      score-=20;
      reasons.push('há conflito de fontes: não promover ação');
    }

    score=Math.max(0,Math.min(100,Math.round(score)));

    let key='routine',label='ROTINA',action='Sem ação';
    if(fragile || /EVITAR|ATRASADO|DEGRADADA/.test(x.status)){
      key='fragile';label='DADO FRÁGIL';action='Evitar / aguardar freshness';
    }else if(score>=70){
      key='mafia';label='MÁFIA WATCH';action='Validar manualmente';
    }else if(score>=55){
      key='atypical';label='ATÍPICO';action=x.minute>=70?'Acompanhar janela tardia':'Monitorar de perto';
    }else if(score>=35){
      key='attention';label='ATENÇÃO';action='Observar';
    }

    if(!reasons.length)reasons.push('nenhum desvio operacional relevante detectado');
    return {...x,atypicalScore:score,key,label,action,reasons:reasons.slice(0,4)};
  }

  function reasonChips(reasons){
    return reasons.map(r=>`<span>${esc(r)}</span>`).join('');
  }

  function radarCard(x,i){
    return `<article class="p29-radar-card ${esc(x.key)}">
      <div class="p29-radar-rank">#${i+1}</div>
      <div class="p29-radar-head">
        <div>
          <small>${esc(x.competition||'LIVE')}</small>
          <strong>${esc(x.game)}</strong>
          <span>${esc(x.meta)}</span>
        </div>
        <div class="p29-score-ring" style="--p29-score:${x.atypicalScore}">
          <b>${x.atypicalScore}</b><small>/100</small>
        </div>
      </div>
      <div class="p29-radar-state">
        <span class="${esc(x.key)}">${esc(x.label)}</span>
        <b>${esc(x.action)}</b>
      </div>
      <div class="p29-why">
        <small>POR QUE AGORA</small>
        <div>${reasonChips(x.reasons)}</div>
      </div>
      <div class="p29-radar-meta">
        <span><small>PLACAR</small><b>${esc(x.scoreRaw)}</b></span>
        <span><small>MOMENTO</small><b>${esc(x.moment)}</b></span>
        <span><small>DQ</small><b>${x.dq}%</b></span>
        <span><small>FONTES</small><b>${x.sources}</b></span>
      </div>
    </article>`;
  }

  function mafiaWatch(top){
    if(!top){
      return `<div class="p29-mafia-empty">
        <div class="p29-mafia-icon">◎</div>
        <strong>Nenhum padrão em nível Máfia Watch</strong>
        <span>O radar está ativo. Só ganha destaque quando a combinação de dados FRESH, ritmo, eventos e contexto atinge um nível atípico relevante.</span>
      </div>`;
    }
    return `<div class="p29-mafia-active">
      <div class="p29-mafia-top">
        <span>MÁFIA WATCH · ${top.atypicalScore}/100</span>
        <b>${esc(top.action)}</b>
      </div>
      <strong>${esc(top.game)}</strong>
      <p>${esc(top.reasons.join(' · '))}</p>
      <div class="p29-mafia-facts">
        <span>${esc(top.scoreRaw)}</span>
        <span>${top.minute?`${top.minute}'`:'LIVE'}</span>
        <span>${esc(top.freshness)}</span>
        <span>${top.telegram} sinal(is)</span>
        <span>${top.events} evento(s)</span>
      </div>
    </div>`;
  }

  function decorateLiveCards(items){
    items.forEach(x=>{
      const card=x.card;
      card.dataset.p29State=x.key;
      let strip=q(':scope>.p29-inline',card);
      if(!strip){
        strip=document.createElement('div');
        strip.className='p29-inline';
        const rank=q(':scope>.lo-rank',card);
        if(rank)rank.insertAdjacentElement('afterend',strip);
        else card.prepend(strip);
      }
      const fp=[x.atypicalScore,x.key,x.action,x.reasons.join('|')].join('|');
      if(strip.dataset.fingerprint===fp)return;
      strip.dataset.fingerprint=fp;
      strip.innerHTML=`
        <div><span class="${esc(x.key)}">${esc(x.label)}</span><b>Atípico ${x.atypicalScore}/100</b></div>
        <small>${esc(x.action)} · ${esc(x.reasons[0])}</small>`;
    });
  }

  function homePreview(items){
    const home=q('#home');
    const command=q('#p27CommandCenter');
    if(!home||!command)return;

    let pane=q('#p29HomeRadar',home);
    if(!pane){
      pane=document.createElement('section');
      pane.id='p29HomeRadar';
      pane.className='p29-home-radar';
      command.insertAdjacentElement('afterend',pane);
      pane.addEventListener('click',e=>{
        const btn=e.target.closest('button');
        if(!btn)return;
        q('.navbtn[data-screen="live"]')?.click();
        setTimeout(()=>q('#p29LiveRadar')?.scrollIntoView({behavior:'smooth',block:'start'}),180);
      });
    }

    const mafia=items.filter(x=>x.key==='mafia').length;
    const atypical=items.filter(x=>x.key==='atypical').length;
    const top=items.find(x=>x.key==='mafia')||items.find(x=>x.key==='atypical')||items[0];

    pane.innerHTML=`
      <div>
        <small>RADAR DE PADRÕES ATÍPICOS</small>
        <strong>${top?`${esc(top.game)} · ${top.atypicalScore}/100`:'Nenhum LIVE operacional no radar'}</strong>
        <span>${top?esc(top.reasons[0]):'O radar será preenchido automaticamente quando o Live Operations receber partidas operacionais.'}</span>
      </div>
      <div class="p29-home-kpis">
        <span><b>${mafia}</b><small>Máfia Watch</small></span>
        <span><b>${atypical}</b><small>Atípicos</small></span>
      </div>
      <button type="button">Abrir Radar Ao Vivo</button>`;
  }

  function render(){
    scheduled=false;
    if(decorating)return;
    const liveRoot=q('#liveOperationsCenter');
    const liveScreen=q('#live');
    if(!liveRoot||!liveScreen)return;

    const cards=qa('.lo-match',liveRoot);
    const items=cards.map(parseCard).map(analyze).sort((a,b)=>b.atypicalScore-a.atypicalScore);

    decorating=true;
    try{
      let radar=q('#p29LiveRadar',liveScreen);
      if(!radar){
        radar=document.createElement('section');
        radar.id='p29LiveRadar';
        radar.className='p29-live-radar';
        const title=liveRoot.previousElementSibling;
        if(title?.classList?.contains('section-title'))title.insertAdjacentElement('beforebegin',radar);
        else liveRoot.insertAdjacentElement('beforebegin',radar);
      }

      const mafiaCount=items.filter(x=>x.key==='mafia').length;
      const atypicalCount=items.filter(x=>x.key==='atypical').length;
      const attentionCount=items.filter(x=>x.key==='attention').length;
      const fragileCount=items.filter(x=>x.key==='fragile').length;
      const mafiaTop=items.find(x=>x.key==='mafia')||null;
      const top=items.slice(0,3);

      radar.innerHTML=`
        <div class="p29-radar-hero">
          <div>
            <small>P29 · LIVE RADAR</small>
            <h2>Radar de Padrões Atípicos</h2>
            <p>Leitura tática sobre os dados já renderizados pelo Live Operations. O Atípico Score é heurístico de apresentação — não é probabilidade de aposta nem afirmação de manipulação.</p>
          </div>
          <div class="p29-radar-kpis">
            <span><b>${items.length}</b><small>LIVE lidos</small></span>
            <span class="mafia"><b>${mafiaCount}</b><small>Máfia Watch</small></span>
            <span><b>${atypicalCount}</b><small>Atípicos</small></span>
            <span><b>${attentionCount}</b><small>Atenção</small></span>
            <span class="fragile"><b>${fragileCount}</b><small>Dado frágil</small></span>
          </div>
        </div>

        <div class="p29-radar-layout">
          <div class="p29-radar-list">
            <div class="p29-radar-section-head">
              <div><small>PRIORIDADE VISUAL</small><strong>O que merece atenção agora</strong></div>
              <span>${items.length?'ranking derivado do Live Operations':'aguardando partidas LIVE'}</span>
            </div>
            ${top.length?top.map(radarCard).join(''):`<div class="p29-radar-empty"><strong>Radar aguardando LIVE operacional</strong><span>Nenhum card do Live Operations está disponível neste instante.</span></div>`}
          </div>

          <aside class="p29-mafia-watch">
            <div class="p29-mafia-title">
              <div><small>RADAR TÁTICO</small><strong>Máfia Watch</strong></div>
              <span>anomalia ≠ fraude</span>
            </div>
            ${mafiaWatch(mafiaTop)}
            <p class="p29-mafia-note">“Máfia Watch” é apenas o nome operacional desta camada de anomalias. O módulo não acusa clubes, atletas, árbitros ou competições de manipulação.</p>
          </aside>
        </div>`;

      decorateLiveCards(items);
      homePreview(items);
    } finally {
      decorating=false;
    }
  }

  function schedule(){
    if(scheduled||decorating)return;
    scheduled=true;
    requestAnimationFrame(render);
  }

  function start(){
    const root=q('#liveOperationsCenter');
    if(!root){setTimeout(start,300);return;}

    const observer=new MutationObserver(mutations=>{
      if(decorating)return;
      if(mutations.some(m=>m.type==='childList'))schedule();
    });
    observer.observe(root,{childList:true,subtree:true});

    schedule();
    setTimeout(schedule,900);
    setInterval(()=>{if(!document.hidden)schedule()},5000);
    window.addEventListener('matchintel:contingency',schedule);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule()});
  }

  window.addEventListener('DOMContentLoaded',()=>setTimeout(start,500));
})();