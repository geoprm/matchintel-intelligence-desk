/* MatchIntel P13 — Visual Intake / Multi-Print assisted OCR
   Isolated UX layer. Never writes to core sports tables and never counts as an independent source. */
(() => {
  'use strict';
  const VI_VERSION='P13.0';
  const VI_STORE='matchintel_visual_intake_p13';
  const EA_STORE='matchintel_external_assist_v1';
  const EVIDENCE_STORE='matchintel-evidence';
  const TTL=15*60*1000;
  const MAX_BATCH=4;
  const OCR_SCRIPT='https://cdnjs.cloudflare.com/ajax/libs/tesseract.js/5.1.1/tesseract.min.js';
  const OCR_WORKER='https://cdnjs.cloudflare.com/ajax/libs/tesseract.js/5.1.1/worker.min.js';
  const OCR_CORE='https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/tesseract-core-simd-lstm.wasm.js';
  const OCR_LANG='https://tessdata.projectnaptha.com/4.0.0_fast';
  const $=(s,r=document)=>r.querySelector(s);
  const $$=(s,r=document)=>[...r.querySelectorAll(s)];
  const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9%.,:/+-]+/g,' ').replace(/\s+/g,' ').trim();
  const now=()=>Date.now();
  const readStore=(k,fb=[])=>{try{const x=JSON.parse(localStorage.getItem(k)||'null');return x??fb}catch{return fb}};
  const writeStore=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
  const viRows=()=>{const a=readStore(VI_STORE,[]);return Array.isArray(a)?a:[]};
  const evidenceRows=()=>{const a=readStore(EVIDENCE_STORE,[]);return Array.isArray(a)?a:[]};
  let matches=[];
  let workerPromise=null;
  let activeBatch=null;
  let logEl=null;
  let lastInputFiles=[];

  function status(msg,tone=''){
    const el=$('#viStatus'); if(!el)return;
    el.className=`vi-status ${tone}`; el.textContent=msg;
  }
  function setProgress(p,label){
    const bar=$('#viProgress i'),text=$('#viProgressText');
    if(bar)bar.style.width=`${Math.max(0,Math.min(100,Math.round(p*100)))}%`;
    if(text)text.textContent=label||`${Math.round(p*100)}%`;
  }
  function loadScript(src){
    return new Promise((resolve,reject)=>{
      if(window.Tesseract)return resolve();
      const old=document.querySelector(`script[data-vi-ocr="1"]`); if(old){old.addEventListener('load',resolve,{once:true});old.addEventListener('error',reject,{once:true});return}
      const s=document.createElement('script');s.src=src;s.async=true;s.crossOrigin='anonymous';s.dataset.viOcr='1';
      s.onload=resolve;s.onerror=()=>reject(new Error('Não foi possível carregar o motor OCR.'));document.head.appendChild(s);
    });
  }
  async function getWorker(){
    if(workerPromise)return workerPromise;
    workerPromise=(async()=>{
      status('Preparando leitura visual no aparelho…','working');
      await loadScript(OCR_SCRIPT);
      if(!window.Tesseract?.createWorker)throw new Error('Motor OCR indisponível neste navegador.');
      const w=await window.Tesseract.createWorker('eng',1,{
        workerPath:OCR_WORKER,corePath:OCR_CORE,langPath:OCR_LANG,
        logger:m=>{
          if(m?.status==='recognizing text')setProgress(Number(m.progress||0),`Lendo imagem · ${Math.round(Number(m.progress||0)*100)}%`);
          else if(m?.status)setProgress(0,String(m.status).replace(/_/g,' '));
        }
      });
      try{await w.setParameters({tessedit_pageseg_mode:'11',preserve_interword_spaces:'1'})}catch{}
      return w;
    })().catch(e=>{workerPromise=null;throw e});
    return workerPromise;
  }
  async function preprocess(input){
    const blob=input instanceof Blob?input:await (await fetch(input)).blob();
    const bmp=await createImageBitmap(blob);
    const maxLong=2200,scale=Math.min(1,maxLong/Math.max(bmp.width,bmp.height));
    const w=Math.max(1,Math.round(bmp.width*scale)),h=Math.max(1,Math.round(bmp.height*scale));
    const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});
    x.drawImage(bmp,0,0,w,h);try{bmp.close()}catch{}
    const im=x.getImageData(0,0,w,h),d=im.data;
    let avg=0,samples=0;const step=Math.max(4,Math.floor(d.length/4/4000));
    for(let i=0;i<d.length;i+=4*step){avg+=(d[i]+d[i+1]+d[i+2])/3;samples++}avg/=Math.max(1,samples);
    const invert=avg<112;
    for(let i=0;i<d.length;i+=4){
      let y=.299*d[i]+.587*d[i+1]+.114*d[i+2]; if(invert)y=255-y;
      y=Math.max(0,Math.min(255,(y-128)*1.38+128));
      d[i]=d[i+1]=d[i+2]=y;d[i+3]=255;
    }
    x.putImageData(im,0,0);
    return await new Promise(res=>c.toBlob(res,'image/jpeg',.92));
  }
  function lines(text){return String(text||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean)}
  function nums(s){return (String(s||'').match(/\d+(?:[.,]\d+)?%?/g)||[]).map(x=>x.replace(',','.'))}
  function context(text,keys,radius=2){
    const ls=lines(text),nk=keys.map(norm);let out=[];
    ls.forEach((l,i)=>{const n=norm(l);if(nk.some(k=>n.includes(k)))out.push(ls.slice(Math.max(0,i-radius),Math.min(ls.length,i+radius+1)).join(' '))});
    return out.join(' | ');
  }
  function pairFromContext(text,keys,{max=999,decimal=true,percent=false,radius=2}={}){
    const ls=lines(text),nk=keys.map(norm);
    const valid=(chunk)=>{
      const vs=nums(chunk).filter(v=>percent?v.includes('%'):true).map(v=>Number(v.replace('%',''))).filter(v=>Number.isFinite(v)&&v>=0&&v<=max&&(decimal||Number.isInteger(v)));
      return vs.length>=2?[vs[0],vs[1]]:null;
    };
    for(let i=0;i<ls.length;i++){
      const n=norm(ls[i]);if(!nk.some(k=>n.includes(k)))continue;
      for(const chunk of [ls[i],ls[i+1]||'',ls[i-1]||'',`${ls[i]} ${ls[i+1]||''}`,`${ls[i-1]||''} ${ls[i]}`]){const p=valid(chunk);if(p)return p}
      const p=valid(ls.slice(Math.max(0,i-radius),Math.min(ls.length,i+radius+1)).join(' '));if(p)return p;
    }
    return null;
  }
  function shotsFromText(text){
    const c=context(text,['FINALIZACOES','CHUTES AO GOL','SHOTS'],3);if(!c)return {};
    const mm=[...c.matchAll(/(\d{1,2})\s*[/|]\s*(\d{1,2})/g)].map(m=>[Number(m[1]),Number(m[2])]);
    if(mm.length>=2)return {shots:[mm[0][0],mm[1][0]],sot:[mm[0][1],mm[1][1]],raw:mm.slice(0,2)};
    return {};
  }
  function phaseFromText(text){const n=norm(text);if(/INTERVALO|HALF TIME|\bHT\b/.test(n))return 'HT';if(/SEGUNDO TEMPO|2 TEMPO|SECOND HALF/.test(n))return '2H';if(/PRIMEIRO TEMPO|1 TEMPO|FIRST HALF/.test(n))return '1H';return null}
  function minuteFromText(text){
    const m=[...String(text||'').matchAll(/\b(\d{1,3}):([0-5]\d)\b/g)].map(x=>Number(x[1])).filter(x=>x<=130);
    if(m.length)return Math.max(...m);if(phaseFromText(text)==='HT')return 45;return null;
  }
  function sourceFromText(text){const n=norm(text);if(/BET365|CRIAR APOSTA|RESULTADO FINAL/.test(n))return 'Bet365';if(/SOFASCORE/.test(n))return 'SofaScore';if(/FLASHSCORE/.test(n))return 'Flashscore';return 'Print esportivo'}
  function oddsFromText(text){
    const c=context(text,['RESULTADO FINAL','ODDS','APOSTA'],3);if(!c)return [];
    return nums(c).map(Number).filter(x=>Number.isFinite(x)&&x>1&&x<100).slice(-5);
  }
  function tokenScore(name,hay){
    const stop=new Set(['FC','SC','AC','EC','CF','CLUB','DE','DA','DO','DOS','DAS','THE']);
    const ts=norm(name).split(' ').filter(x=>x.length>=3&&!stop.has(x));if(!ts.length)return 0;
    const h=norm(hay);return ts.filter(t=>h.includes(t)).length/ts.length;
  }
  function resolveMatch(text){
    const ranked=matches.map(m=>{const a=tokenScore(m.home,text),b=tokenScore(m.away,text);return {m,a,b,score:(a+b)/2,balanced:Math.min(a,b)}})
      .filter(x=>x.score>.28).sort((x,y)=>(y.balanced-x.balanced)||(y.score-x.score));
    const best=ranked[0];return best&&best.balanced>=.45?best:null;
  }
  function scoreFromText(text,match){
    if(!match)return null;const ls=lines(text),hTokens=norm(match.home).split(' ').filter(x=>x.length>=4),aTokens=norm(match.away).split(' ').filter(x=>x.length>=4);
    for(let i=0;i<ls.length;i++){
      const c=ls.slice(Math.max(0,i-1),Math.min(ls.length,i+2)).join(' '),n=norm(c);
      if(hTokens.some(t=>n.includes(t))&&aTokens.some(t=>n.includes(t))){
        const pair=c.match(/\b(\d{1,2})\s*[-–:]\s*(\d{1,2})\b/);if(pair)return [Number(pair[1]),Number(pair[2])];
        const ns=nums(c).map(Number).filter(v=>Number.isInteger(v)&&v>=0&&v<=20);if(ns.length>=2)return ns.slice(0,2);
      }
    }
    return null;
  }
  function extract(text,confidence){
    const resolved=resolveMatch(text),m=resolved?.m||null,shots=shotsFromText(text);
    const xg=pairFromContext(text,[' XG ','XG'],{max:10});
    const possession=pairFromContext(text,['POSSE','POSSESSION'],{max:100,percent:true,radius:1})||pairFromContext(text,['POSSE','POSSESSION'],{max:100,radius:1});
    const attacks=pairFromContext(text,['ATAQUES ','ATTACKS'],{max:300,decimal:false});
    const dangerous=pairFromContext(text,['ATAQUES PERIGOSOS','DANGEROUS ATTACKS'],{max:300,decimal:false,radius:1});
    const corners=pairFromContext(text,['ESCANTEIOS','CORNERS'],{max:40,decimal:false});
    return {
      id:`vi_${Date.now()}_${Math.random().toString(36).slice(2,7)}`,at:new Date().toISOString(),confidence:Number(confidence||0),source:sourceFromText(text),
      matchKey:m?.match_key||null,matchLabel:m?`${m.home} × ${m.away}`:null,matchConfidence:resolved?Math.round(resolved.score*100):0,
      phase:phaseFromText(text),minute:minuteFromText(text),score:scoreFromText(text,m),xg,possession,attacks,dangerous,corners,
      shots:shots.shots||null,sot:shots.sot||null,odds:oddsFromText(text),rawText:String(text||'').slice(0,12000),confirmed:false
    };
  }
  function mergeResults(rows){
    if(!rows.length)return null;const combined=rows.map(r=>r.rawText).join('\n--- PRINT ---\n');const base=extract(combined,rows.reduce((a,b)=>a+b.confidence,0)/rows.length);
    base.id=`vib_${Date.now()}_${Math.random().toString(36).slice(2,7)}`;base.children=rows.map(r=>r.id);base.printCount=rows.length;return base;
  }
  function fmtPair(v,suffix=''){return Array.isArray(v)&&v.length>=2?`${v[0]}–${v[1]}${suffix}`:'—'}
  function rowInput(label,name,value,placeholder='—'){
    return `<label class="vi-field"><span>${esc(label)}</span><input name="${esc(name)}" value="${esc(value??'')}" placeholder="${esc(placeholder)}"></label>`;
  }
  function matchOptions(selected){return [`<option value="">Partida não resolvida</option>`,...matches.slice(0,120).map(m=>`<option value="${esc(m.match_key)}" ${m.match_key===selected?'selected':''}>${esc(m.home)} × ${esc(m.away)} · ${esc(m.competition||'')}</option>`)].join('')}
  function renderBatch(batch){
    const root=$('#viResults');if(!root)return;if(!batch){root.innerHTML='';return}
    const b=batch.merged;const warn=b.matchKey?`Partida sugerida com ${b.matchConfidence}% de correspondência.`:'Não consegui vincular a uma partida com segurança. Selecione abaixo.';
    root.innerHTML=`<article class="vi-result-card">
      <div class="vi-result-head"><div><small>${esc(VI_VERSION)} · ${batch.items.length} print(s) · OCR médio ${Math.round(b.confidence)}%</small><strong>Leitura visual pronta para conferência</strong><span>${esc(warn)}</span></div><span class="vi-source">${esc(b.source)}</span></div>
      <form id="viConfirmForm">
        <label class="vi-field vi-match"><span>Partida</span><select name="matchKey">${matchOptions(b.matchKey)}</select></label>
        <div class="vi-fields">
          ${rowInput('Minuto','minute',b.minute??'')}${rowInput('Fase','phase',b.phase??'')}${rowInput('Placar','score',fmtPair(b.score).replace('—',''))}
          ${rowInput('xG','xg',fmtPair(b.xg).replace('—',''))}${rowInput('Chutes','shots',fmtPair(b.shots).replace('—',''))}${rowInput('No alvo','sot',fmtPair(b.sot).replace('—',''))}
          ${rowInput('Escanteios','corners',fmtPair(b.corners).replace('—',''))}${rowInput('Posse','possession',fmtPair(b.possession,'%').replace('—',''))}
          ${rowInput('Ataques','attacks',fmtPair(b.attacks).replace('—',''))}${rowInput('Perigosos','dangerous',fmtPair(b.dangerous).replace('—',''))}
          ${rowInput('Odds vistas','odds',(b.odds||[]).join(' · '))}
        </div>
        <label class="vi-field"><span>Leitura do operador</span><select name="reading"><option value="NEUTRAL">Neutro / apenas registrar</option><option value="SUPPORTS">Apoia a leitura atual</option><option value="DIVERGES">Diverge da leitura atual</option></select></label>
        <div class="vi-confirm-note">OCR é pré-leitura. Nada entra como dado esportivo independente e nenhum bilhete é liberado por este formulário.</div>
        <div class="vi-actions"><button class="vi-primary" type="submit">✓ Confirmar como validação assistida</button><button type="button" id="viShowRaw">Ver texto lido</button></div>
        <pre id="viRaw" class="vi-raw hidden">${esc(b.rawText)}</pre>
      </form>
    </article>`;
    $('#viShowRaw')?.addEventListener('click',()=>$('#viRaw')?.classList.toggle('hidden'));
    $('#viConfirmForm')?.addEventListener('submit',e=>{e.preventDefault();confirmBatch(batch,e.currentTarget)});
  }
  function pairText(v){const s=String(v||'').trim();return s||''}
  function confirmBatch(batch,form){
    const fd=new FormData(form),key=String(fd.get('matchKey')||''),m=matches.find(x=>x.match_key===key),b=batch.merged;
    const pieces=[
      `Visual Intake ${VI_VERSION} · ${batch.items.length} print(s)`,
      pairText(fd.get('xg'))?`xG ${pairText(fd.get('xg'))}`:'',pairText(fd.get('possession'))?`posse ${pairText(fd.get('possession'))}`:'',
      pairText(fd.get('attacks'))?`ataques ${pairText(fd.get('attacks'))}`:'',pairText(fd.get('dangerous'))?`perigosos ${pairText(fd.get('dangerous'))}`:'',
      pairText(fd.get('shots'))?`chutes ${pairText(fd.get('shots'))}`:'',pairText(fd.get('odds'))?`odds ${pairText(fd.get('odds'))}`:''
    ].filter(Boolean);
    const ea=readStore(EA_STORE,[]);const rows=Array.isArray(ea)?ea:[];
    rows.push({
      id:`vi_ea_${Date.now()}_${Math.random().toString(36).slice(2,7)}`,matchKey:key||null,matchLabel:m?`${m.home} × ${m.away}`:(b.matchLabel||''),linkKey:null,
      source:`${b.source} · Visual Intake`,reading:String(fd.get('reading')||'NEUTRAL'),minute:pairText(fd.get('minute')),score:pairText(fd.get('score')),
      corners:pairText(fd.get('corners')),sot:pairText(fd.get('sot')),market:'UNKNOWN',odds:pairText(fd.get('odds')),notes:pieces.join(' · ').slice(0,220),
      observedAt:new Date().toISOString(),mode:'VISUAL_ASSISTED',independentSportsSource:false,visualIntakeVersion:VI_VERSION,ocrConfidence:Math.round(b.confidence)
    });
    writeStore(EA_STORE,rows.slice(-300));
    const all=viRows();all.push({...b,confirmed:true,confirmedAt:new Date().toISOString(),matchKey:key||b.matchKey,matchLabel:m?`${m.home} × ${m.away}`:b.matchLabel});writeStore(VI_STORE,all.slice(-60));
    status('Leitura confirmada como ASSISTIDA. O motor principal permanece intocado.','ok');
    const btn=$('#viConfirmForm .vi-primary');if(btn){btn.disabled=true;btn.textContent='✓ Validação assistida registrada'}
    decorateQuickActions();
  }
  async function runBatch(inputs){
    if(activeBatch)return;const list=[...inputs].slice(0,MAX_BATCH);if(!list.length){status('Nenhum print disponível para leitura.','warn');return}
    activeBatch={startedAt:now(),items:[]};renderBatch(null);setProgress(0,'Preparando');
    try{
      const w=await getWorker();
      for(let i=0;i<list.length;i++){
        status(`Lendo print ${i+1} de ${list.length}…`,'working');setProgress(0,`Print ${i+1}/${list.length}`);
        const processed=await preprocess(list[i]);const ret=await w.recognize(processed);const r=extract(ret?.data?.text||'',ret?.data?.confidence||0);r.index=i+1;activeBatch.items.push(r);
      }
      activeBatch.merged=mergeResults(activeBatch.items);status(`Leitura concluída · ${list.length} print(s). Confira antes de confirmar.`,'ok');setProgress(1,'Leitura concluída');renderBatch(activeBatch);
    }catch(e){console.error('P13 Visual Intake',e);status(`Leitura visual indisponível: ${e.message} Você ainda pode manter os prints na galeria e validar manualmente.`,'bad');setProgress(0,'OCR indisponível')}
    finally{activeBatch=null}
  }
  function existingEvidenceInputs(){return evidenceRows().slice(-MAX_BATCH).map(x=>x?.data).filter(Boolean)}
  async function fetchMatches(){
    const c=window.MATCHINTEL_CONFIG;if(!c?.SUPABASE_URL||!c?.SUPABASE_KEY)return;
    try{const u=`${c.SUPABASE_URL}/rest/v1/matchintel_match_lifecycle?select=match_key,home,away,competition,state,phase,lifecycle_state,updated_at&lifecycle_state=eq.ATIVO&order=updated_at.desc&limit=500`;
      const r=await fetch(u,{headers:{apikey:c.SUPABASE_KEY,Authorization:`Bearer ${c.SUPABASE_KEY}`},cache:'no-store'});if(r.ok)matches=await r.json();
    }catch(e){console.warn('P13 matches',e)}
  }
  function buildUI(){
    const modal=$('#evidenceModal .sheet');if(!modal||$('#visualIntakeP13'))return;
    const upload=modal.querySelector('.upload');const box=document.createElement('section');box.id='visualIntakeP13';box.className='vi-shell';
    box.innerHTML=`<div class="vi-title"><div><small>${VI_VERSION} · VISUAL INTAKE</small><strong>Leitura assistida de prints</strong><span>OCR local no navegador → consolidação → conferência humana → validação assistida.</span></div><span class="vi-safe">ZERO PESO AUTOMÁTICO</span></div>
      <div class="vi-controls"><button type="button" id="viAnalyzeExisting">◎ Ler prints da galeria</button><span id="viEvidenceHint">Nenhum print pendente</span></div>
      <div id="viStatus" class="vi-status">Selecione prints acima. A leitura começa automaticamente; na primeira vez o navegador prepara o OCR.</div>
      <div id="viProgress" class="vi-progress"><i></i></div><small id="viProgressText" class="vi-progress-text">aguardando</small>
      <div id="viResults"></div>`;
    upload.insertAdjacentElement('afterend',box);
    $('#viAnalyzeExisting')?.addEventListener('click',()=>runBatch(existingEvidenceInputs()));
    const note=modal.querySelector(':scope > .note');if(note)note.innerHTML='Os prints permanecem locais. O <b>Visual Intake P13</b> tenta extrair dados no aparelho e exige confirmação antes de registrar qualquer validação assistida. OCR não substitui provider, Gateway ou Source Matrix.';
    refreshEvidenceHint();
  }
  function refreshEvidenceHint(){const n=evidenceRows().length;const h=$('#viEvidenceHint');if(h)h.textContent=n?`${n} print(s) na galeria · até ${MAX_BATCH} por leitura`:'Nenhum print na galeria';const p=$('#plusBtn');if(p)p.classList.toggle('vi-has-evidence',n>0)}
  function decorateQuickActions(){
    const btn=$('#openEvidence');if(btn){const b=btn.querySelector('b'),s=btn.querySelector('small');if(b)b.textContent='◫ Ler prints / Visual Intake';if(s)s.textContent='Extrair e consolidar vários screenshots com confirmação';}
    const sheet=$('#actionModal .sheet');if(sheet&&!$('#viQuickStatus')){
      const el=document.createElement('div');el.id='viQuickStatus';el.className='vi-quick-status';const head=sheet.querySelector('.sheet-head');head?.insertAdjacentElement('afterend',el);
    }
    const q=$('#viQuickStatus');if(q){const ev=evidenceRows().length,confirmed=viRows().filter(r=>r.confirmed&&now()-new Date(r.confirmedAt||r.at||0).getTime()<=TTL).length;q.innerHTML=`<span><b>${ev}</b><small>prints locais</small></span><span><b>${confirmed}</b><small>validações visuais frescas</small></span><span><b>ASSISTIDO</b><small>não altera fonte independente</small></span>`}
  }
  function bindInput(){
    const input=$('#evidenceInput');if(!input||input.dataset.viBound)return;input.dataset.viBound='1';
    input.addEventListener('change',e=>{
      const fs=[...(e.target.files||[])].slice(0,MAX_BATCH);lastInputFiles=fs;if(fs.length){setTimeout(refreshEvidenceHint,350);runBatch(fs)}
    },true);
  }
  function watchGallery(){
    const g=$('#evidenceGallery');if(!g)return;new MutationObserver(()=>{refreshEvidenceHint();decorateQuickActions()}).observe(g,{childList:true,subtree:true});
  }
  async function init(){
    buildUI();bindInput();watchGallery();decorateQuickActions();
    for(let i=0;i<8&&!window.MATCHINTEL_CONFIG;i++)await new Promise(r=>setTimeout(r,350));
    await fetchMatches();setInterval(fetchMatches,60000);setInterval(()=>{refreshEvidenceHint();decorateQuickActions()},5000);
  }
  window.MatchIntelVisualIntake={version:VI_VERSION,analyzeGallery:()=>runBatch(existingEvidenceInputs()),records:()=>viRows(),parseText:(text,confidence=80)=>extract(text,confidence)};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(init,120));else setTimeout(init,120);
})();
