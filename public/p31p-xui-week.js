
(()=>{
  document.documentElement.dataset.xui='p31p-week-v1';
  const norm=s=>String(s||'').replace(/\s+/g,' ').trim().toLowerCase();
  const roles=[
    [/visão operacional|visao operacional/,'hero'],
    [/prioridade agora/,'priority'],
    [/ao vivo|live operations/,'live'],
    [/sinais|external source assist/,'signals'],
    [/histórico|historico|aprendizado/,'history'],
    [/bilhetes|tickets|smart ticket/,'tickets'],
    [/análise|analise|intelligence/,'analysis']
  ];
  function surfaceFor(el){
    let p=el;
    for(let i=0;i<5&&p;i++,p=p.parentElement){
      const c=String(p.className||'').toLowerCase();
      if(['SECTION','ARTICLE','MAIN'].includes(p.tagName)||/card|panel|section|module|block|hero|widget/.test(c))return p;
    }
    return el?.parentElement||null;
  }
  function apply(){
    for(const el of document.querySelectorAll('h1,h2,h3,h4,[role="heading"],strong')){
      if(el.closest('#miToday'))continue;
      const t=norm(el.textContent);
      for(const [rx,role] of roles){
        if(rx.test(t)){const s=surfaceFor(el);if(s&&!s.dataset.xuiSurface)s.dataset.xuiSurface=role;break}
      }
    }
    document.querySelectorAll('nav a,nav button,aside a,aside button').forEach(x=>x.dataset.xuiNav='1');
    // A parent such as .p31g-value-empty still contains the entire command center.
    // Only actual empty-state components receive the centered layout.
    document.querySelectorAll('.empty,.empty-state,.empty-placeholder,.p32f2-empty,[data-empty="true"]').forEach(x=>x.dataset.xuiEmpty='1');
  }
  apply();
  let tm;
  new MutationObserver(()=>{clearTimeout(tm);tm=setTimeout(apply,80)}).observe(document.body,{subtree:true,childList:true});
  console.info('[P31P XUI] visual layer active');
})();
