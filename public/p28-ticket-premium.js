(() => {
  'use strict';

  const q=(s,r=document)=>r.querySelector(s);
  const qa=(s,r=document)=>[...r.querySelectorAll(s)];
  const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));

  const PROFILE={
    'Segurança':{key:'safety',label:'SEGURANÇA',hint:'Perfil de proteção'},
    'Equilíbrio':{key:'balanced',label:'EQUILÍBRIO',hint:'Perfil balanceado'},
    'Valor':{key:'value',label:'VALOR',hint:'Perfil orientado a value'},
    'Bingo':{key:'bingo',label:'BINGO',hint:'Perfil especial'}
  };

  let scheduled=false;
  let decorating=false;

  function text(node,sel,fallback='—'){
    const n=sel?q(sel,node):node;
    const t=String(n?.textContent||'').replace(/\s+/g,' ').trim();
    return t||fallback;
  }

  function rootMode(){
    const mode=window.MATCHINTEL_CONTINGENCY?.mode||'cloud';
    if(mode==='local')return ['LOCAL','contingency'];
    if(mode==='cache')return ['CACHE','cache'];
    if(mode==='cloud')return ['CLOUD','cloud'];
    return ['DEGRADADO','bad'];
  }

  function profileName(card){
    return text(card,'header>div>b','Perfil');
  }

  function cardState(card){
    if(card.classList.contains('done'))return {
      key:'done',
      label:'EXECUTADO',
      title:'Execução registrada',
      copy:'Este ticket já possui execução manual registrada no P10.'
    };
    if(card.classList.contains('ready'))return {
      key:'ready',
      label:'READY',
      title:'Liberado para revisão',
      copy:'O motor publicou este perfil como READY/LOCKED. Revise mercado, odd, DQ e risco antes de registrar execução.'
    };
    return {
      key:'warming',
      label:'AGUARDANDO',
      title:'Ainda não liberado',
      copy:'O P10 ainda não publicou este perfil como READY. O card permanece em monitoramento sem criar entrada artificial.'
    };
  }

  function topStats(root){
    const cells=qa('.p10-stats>span',root);
    const get=i=>cells[i]?text(cells[i]):'—';
    return {
      first:get(0),
      history:get(1),
      quota:get(2),
      backtest:get(3)
    };
  }

  function addPremiumHead(card,stats){
    const header=q(':scope>header',card);
    if(!header)return;

    const name=profileName(card);
    const meta=PROFILE[name]||{key:'generic',label:name.toUpperCase(),hint:'Perfil MatchIntel'};
    const st=cardState(card);

    card.dataset.p28Profile=meta.key;
    card.dataset.p28State=st.key;

    let panel=q(':scope>.p28-ticket-state',card);
    const fingerprint=[name,st.key,stats.first,stats.backtest].join('|');
    if(panel?.dataset.fingerprint===fingerprint)return;

    if(!panel){
      panel=document.createElement('div');
      panel.className='p28-ticket-state';
      header.insertAdjacentElement('afterend',panel);
    }
    panel.dataset.fingerprint=fingerprint;
    panel.innerHTML=`
      <div class="p28-ticket-state-main">
        <span class="p28-ticket-status ${esc(st.key)}"><i></i>${esc(st.label)}</span>
        <small>${esc(meta.hint)}</small>
      </div>
      <strong>${esc(st.title)}</strong>
      <p>${esc(st.copy)}</p>
      <div class="p28-ticket-gates">
        <span><small>BASE</small><b>${esc(stats.first)}</b></span>
        <span><small>BACKTEST</small><b>${esc(stats.backtest)}</b></span>
      </div>`;
  }

  function enhanceSelections(card){
    qa(':scope>ol>li',card).forEach((li,i)=>{
      li.classList.add('p28-selection');
      if(!q('.p28-leg-index',li)){
        const ix=document.createElement('span');
        ix.className='p28-leg-index';
        ix.textContent=String(i+1).padStart(2,'0');
        li.insertBefore(ix,li.firstChild);
      }
    });
  }

  function enhanceForm(card){
    const form=q('.p10-form',card);
    if(!form)return;
    form.classList.add('p28-execution-form');
    const btn=q('button',form);
    if(btn && !btn.dataset.p28Label){
      btn.dataset.p28Label='1';
      btn.textContent='Registrar execução';
    }
  }

  function summary(root,cards,stats){
    const grid=q('.p10-grid',root);
    if(!grid)return;

    let summary=q('#p28TicketSummary',root);
    if(!summary){
      summary=document.createElement('section');
      summary.id='p28TicketSummary';
      summary.className='p28-ticket-summary';
      grid.insertAdjacentElement('beforebegin',summary);
    }

    const ready=cards.filter(c=>c.classList.contains('ready')).length;
    const done=cards.filter(c=>c.classList.contains('done')).length;
    const warming=Math.max(0,cards.length-ready-done);
    const [mode,modeCls]=rootMode();
    const badge=text(q('#ticketExecutionBadge'),'','—');

    const fp=[ready,done,warming,mode,badge,stats.quota,stats.backtest].join('|');
    if(summary.dataset.fingerprint===fp)return;
    summary.dataset.fingerprint=fp;

    summary.innerHTML=`
      <div class="p28-ticket-summary-copy">
        <small>TICKET DESK · DECISÃO E EXECUÇÃO</small>
        <strong>${ready ? `${ready} perfil${ready>1?'s':''} liberado${ready>1?'s':''} para revisão` : 'Nenhum perfil liberado neste momento'}</strong>
        <p>Os quatro perfis continuam independentes. O P28 melhora a leitura; quem decide READY, DQ, probabilidade e mercado continua sendo o motor existente.</p>
      </div>
      <div class="p28-ticket-summary-kpis">
        <span class="mode ${esc(modeCls)}"><small>FONTE</small><b>${esc(mode)}</b></span>
        <span><small>READY</small><b>${ready}/${cards.length||4}</b></span>
        <span><small>EXECUTADOS</small><b>${done}</b></span>
        <span><small>AGUARDANDO</small><b>${warming}</b></span>
      </div>
      <div class="p28-ticket-summary-meta">
        <span>Quota <b>${esc(stats.quota)}</b></span>
        <span>Backtest <b>${esc(stats.backtest)}</b></span>
        <span>P10 <b>${esc(badge)}</b></span>
      </div>`;
  }

  function decorate(){
    scheduled=false;
    if(decorating)return;
    const root=q('#ticketExecutionCenter');
    if(!root)return;
    const cards=qa('.p10-card',root);
    if(!cards.length)return;

    decorating=true;
    try{
      root.classList.add('p28-ticket-desk');
      const stats=topStats(root);
      summary(root,cards,stats);

      cards.forEach(card=>{
        addPremiumHead(card,stats);
        enhanceSelections(card);
        enhanceForm(card);
      });

      const hero=q('.p10-hero',root);
      if(hero)hero.classList.add('p28-ticket-hero');
      const grid=q('.p10-grid',root);
      if(grid)grid.classList.add('p28-ticket-grid');
    } finally {
      decorating=false;
    }
  }

  function schedule(){
    if(scheduled)return;
    scheduled=true;
    requestAnimationFrame(decorate);
  }

  function start(){
    const root=q('#ticketExecutionCenter');
    if(!root){setTimeout(start,250);return;}

    const observer=new MutationObserver(mutations=>{
      if(decorating)return;
      if(mutations.some(m=>m.type==='childList'))schedule();
    });
    observer.observe(root,{childList:true,subtree:true});

    schedule();
    setTimeout(schedule,700);
    setInterval(()=>{if(!document.hidden)schedule()},5000);
    window.addEventListener('matchintel:contingency',schedule);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule()});
  }

  window.addEventListener('DOMContentLoaded',()=>setTimeout(start,420));
})();