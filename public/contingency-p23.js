(() => {
  'use strict';

  const nativeFetch = window.fetch.bind(window);
  const CACHE_NAME = 'matchintel-p23-last-known-good-v1';
  const CACHE_MAX_MS = 24 * 60 * 60 * 1000;
  const RELAY_URL = 'http://127.0.0.1:8788';
  const CLOUD_PROBE_MS = 3500;
  const RELAY_TIMEOUT_MS = 1800;
  const CIRCUIT_MS = 30000;

  const CORE_TABLES = new Set([
    'matchintel_system_status',
    'matchintel_match_lifecycle',
    'matchintel_match_lifecycle_summary',
    'matchintel_signals',
    'matchintel_events',
    'matchintel_daily_tickets',
    'matchintel_history_progress',
    'matchintel_value_opportunities'
  ]);

  const state = window.MATCHINTEL_CONTINGENCY = window.MATCHINTEL_CONTINGENCY || {
    mode: 'cloud',
    sourceAt: null,
    cachedAt: null,
    error: null,
    circuitUntil: 0,
    relayOkAt: 0
  };

  let relaySnapshot = null;
  let relaySnapshotAt = 0;

  function fmtTime(v) {
    try {
      return new Date(v).toLocaleTimeString('pt-BR', { hour:'2-digit', minute:'2-digit' });
    } catch { return '—'; }
  }

  function ensureBanner() {
    let el = document.querySelector('#p23ContingencyBanner');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'p23ContingencyBanner';
    el.className = 'p23-contingency hidden';
    const anchor = document.querySelector('.topbar');
    if (anchor?.parentNode) anchor.insertAdjacentElement('afterend', el);
    return el;
  }

  function renderBanner() {
    const el = ensureBanner();
    if (!el) return;
    if (state.mode === 'cloud') {
      el.className = 'p23-contingency hidden';
      el.textContent = '';
      return;
    }
    if (state.mode === 'local') {
      el.className = 'p23-contingency local';
      el.innerHTML = `<strong>CONTINGÊNCIA LOCAL</strong><span>Nuvem indisponível · lendo Bridge/Gateway deste computador${state.sourceAt ? ` · snapshot ${fmtTime(state.sourceAt)}` : ''}</span>`;
      return;
    }
    if (state.mode === 'cache') {
      el.className = 'p23-contingency cache';
      el.innerHTML = `<strong>MODO CACHE</strong><span>Sem nuvem/relay · último snapshot confiável${state.cachedAt ? ` · salvo ${fmtTime(state.cachedAt)}` : ''}. Dados antigos não qualificam entrada LIVE.</span>`;
      return;
    }
    el.className = 'p23-contingency bad';
    el.innerHTML = '<strong>SEM FONTE DISPONÍVEL</strong><span>A aplicação continuará tentando recuperar automaticamente.</span>';
  }

  function setMode(mode, meta={}) {
    const changed = state.mode !== mode || meta.sourceAt !== undefined || meta.cachedAt !== undefined;
    state.mode = mode;
    if (meta.sourceAt !== undefined) state.sourceAt = meta.sourceAt;
    if (meta.cachedAt !== undefined) state.cachedAt = meta.cachedAt;
    if (meta.error !== undefined) state.error = meta.error;
    if (changed) {
      renderBanner();
      try { window.dispatchEvent(new CustomEvent('matchintel:contingency', { detail:{...state} })); } catch {}
    }
  }

  window.addEventListener('DOMContentLoaded', renderBanner);

  function tableFromUrl(url) {
    const m = url.pathname.match(/\/rest\/v1\/([^/?]+)/);
    return m ? decodeURIComponent(m[1]) : null;
  }

  function cacheKey(url) {
    return new Request(`${location.origin}/__p23_lkg__?q=${encodeURIComponent(url.pathname + url.search)}`);
  }

  async function putCache(url, response) {
    try {
      if (!response?.ok) return;
      const body = await response.clone().blob();
      const headers = new Headers(response.headers);
      headers.set('x-matchintel-cached-at', String(Date.now()));
      const safe = new Response(body, { status:200, headers });
      const c = await caches.open(CACHE_NAME);
      await c.put(cacheKey(url), safe);
    } catch {}
  }

  async function getCache(url) {
    try {
      const c = await caches.open(CACHE_NAME);
      const r = await c.match(cacheKey(url));
      if (!r) return null;
      const at = Number(r.headers.get('x-matchintel-cached-at') || 0);
      if (!at || Date.now() - at > CACHE_MAX_MS) return null;
      setMode('cache', { cachedAt: at });
      return r.clone();
    } catch { return null; }
  }

  function firstArray(obj, keys) {
    for (const k of keys) if (Array.isArray(obj?.[k])) return obj[k];
    return [];
  }

  async function loadRelaySnapshot(force=false) {
    if (!force && relaySnapshot && Date.now() - relaySnapshotAt < 2500) return relaySnapshot;
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), RELAY_TIMEOUT_MS);
      let r;
      try {
        r = await nativeFetch(`${RELAY_URL}/snapshot?ts=${Date.now()}`, {
          method:'GET',
          cache:'no-store',
          mode:'cors',
          signal:ctrl.signal,
          headers:{ 'Accept':'application/json' }
        });
      } finally {
        clearTimeout(timer);
      }
      if (!r.ok) throw new Error(`relay HTTP ${r.status}`);
      const j = await r.json();
      if (!j?.ok || !j?.snapshot) throw new Error('relay sem snapshot');
      relaySnapshot = j.snapshot;
      relaySnapshotAt = Date.now();
      state.relayOkAt = relaySnapshotAt;
      setMode('local', { sourceAt: relaySnapshot.generated_at || relaySnapshot.updated_at || Date.now(), error:null });
      return relaySnapshot;
    } catch (e) {
      state.error = String(e?.message || e);
      return null;
    }
  }

  /* P30_1G1_LIFECYCLE_CONTRACT */
  function relaySnapshotRecent(snap, maxMs=3*60*1000) {
    const raw = snap?.generated_at || snap?.updated_at || null;
    const ts = new Date(raw || 0).getTime();
    const age = Number.isFinite(ts) && ts ? Date.now() - ts : Number.POSITIVE_INFINITY;
    return age >= -120000 && age <= maxMs;
  }

  /* P30_1H_PROVIDER_EVIDENCE_RECONCILIATION */
  function localProviderEvidence(x) {
    const sm=x?.source_matrix||x?.sourceMatrix||{}, mi=x?.stats?._matchintel||{};
    return [
      ...(Array.isArray(x?.providerEvidence)?x.providerEvidence:[]),
      ...(Array.isArray(x?.provider_evidence)?x.provider_evidence:[]),
      ...(Array.isArray(mi?.providerEvidence)?mi.providerEvidence:[]),
      ...(Array.isArray(sm?.observations)?sm.observations:[])
    ].filter(Boolean);
  }

  function providerEvidenceTimestamp(v) {
    const raw=v?.fetchedAt??v?.fetched_at??v?.observedAt??v?.observed_at??v?.timestamp??v;
    const ts=new Date(typeof raw==='number'&&raw<1e12?raw*1000:raw||0).getTime();
    return Number.isFinite(ts)&&ts?ts:null;
  }

  function freshestLocalProviderEvidence(x) {
    const rows=localProviderEvidence(x)
      .map(e=>({e,ts:providerEvidenceTimestamp(e)}))
      .filter(v=>Number.isFinite(v.ts))
      .sort((a,b)=>b.ts-a.ts);
    return rows[0]||null;
  }

  function providerTimeFromLocalMatch(x) {
    const mi=x?.stats?._matchintel||{}, sm=x?.source_matrix||x?.sourceMatrix||{};
    const freshest=freshestLocalProviderEvidence(x);
    const raw=[
      x?.provider_fetched_at,x?.providerFetchedAt,mi.providerFetchedAt,
      mi.provider_fetched_at,sm.providerFetchedAt,sm.provider_fetched_at,
      freshest?.ts||null
    ];
    const xs=raw.map(v=>new Date(typeof v==='number'&&v<1e12?v*1000:v||0).getTime()).filter(Number.isFinite);
    return xs.length?new Date(Math.max(...xs)).toISOString():null;
  }

  function normalizeLocalLifecycle(x) {
    const sm=x?.source_matrix||x?.sourceMatrix||{};
    const mi=x?.stats?._matchintel||{};
    const providerAt=providerTimeFromLocalMatch(x);
    const freshestEvidence=freshestLocalProviderEvidence(x);
    const evidenceSource=String(freshestEvidence?.e?.source||freshestEvidence?.e?.provider||freshestEvidence?.e?.kind||'').toLowerCase();
    const derivedProviderBasis=providerAt && /(api[-_ ]?football|provider|fixture|statistics|live)/i.test(evidenceSource) ? 'PROVIDER' : null;
    const observations=Array.isArray(sm?.observations)?sm.observations:[];
    const independentGroups=new Set(observations.map(o=>o?.independenceGroup||o?.independence_group).filter(Boolean));
    const sourceCount=independentGroups.size || (Array.isArray(x?.sources)?x.sources.length:0) || 0;
    return {
      ...x,
      match_id:x?.match_id||x?.matchId||x?.id||null,
      match_key:x?.match_key||x?.matchKey||x?.matchId||x?.id||null,
      lifecycle_state:String(x?.lifecycle_state||x?.lifecycleState||'ATIVO').toUpperCase(),
      home_score:x?.home_score??x?.homeScore??null,
      away_score:x?.away_score??x?.awayScore??null,
      competition:x?.competition||x?.league||'',
      provider_fetched_at:x?.provider_fetched_at||x?.providerFetchedAt||providerAt,
      freshness_basis:x?.freshness_basis||x?.freshnessBasis||mi?.freshnessBasis||sm?.freshnessBasis||derivedProviderBasis||null,
      provider_evidence:Array.isArray(x?.providerEvidence)?x.providerEvidence:(Array.isArray(x?.provider_evidence)?x.provider_evidence:null),
      updated_at:x?.updated_at||x?.updatedAt||mi?.bridgeSyncedAt||null,
      source_matrix:x?.source_matrix||x?.sourceMatrix||null,
      data_quality:x?.data_quality??x?.quality??0,
      independent_sources:x?.independent_sources??sourceCount,
      conflicts:x?.conflicts??(Array.isArray(sm?.conflicts)?sm.conflicts.length:0)
    };
  }

  function localRows(url, snap) {
    const table = tableFromUrl(url);
    if (!table || !snap) return null;
    const extras = snap.extras || {};

    if (table === 'matchintel_system_status')
      return snap.status ? [snap.status] : [];

    if (table === 'matchintel_match_lifecycle') {
      const rows = (Array.isArray(snap.matches) ? snap.matches : []).map(normalizeLocalLifecycle);
      const raw = url.searchParams.get('lifecycle_state') || '';
      if (/eq\.ATIVO/i.test(raw))
        return rows.filter(x => String(x.lifecycle_state || '').toUpperCase() === 'ATIVO');
      if (/FINALIZADO|HISTORICO/i.test(raw))
        return rows.filter(x => ['FINALIZADO','HISTORICO'].includes(String(x?.lifecycle_state || '').toUpperCase()));
      return rows;
    }

    if (table === 'matchintel_match_lifecycle_summary') {
      const rows = Array.isArray(snap.matches) ? snap.matches : [];
      const counts = {};
      for (const x of rows) {
        const k = String(x?.lifecycle_state || 'ATIVO').toUpperCase();
        counts[k] = (counts[k] || 0) + 1;
      }
      return Object.entries(counts).map(([lifecycle_state,count]) => ({ lifecycle_state, count }));
    }

    if (table === 'matchintel_signals')
      return Array.isArray(snap.signals) ? snap.signals : [];

    if (table === 'matchintel_events')
      return Array.isArray(snap.events) ? snap.events : [];

    /* P24_VALUE_OPPORTUNITIES_LOCAL */
    if (table === 'matchintel_value_opportunities') {
      const v = extras.value;
      if (!v) return [];
      if (Array.isArray(v)) return v;
      const direct = firstArray(v, ['opportunities','values','items','data','rows']);
      if (direct.length) return direct;
      const nested = v.valueBoard || v.board || v.result || null;
      if (Array.isArray(nested)) return nested;
      if (nested && typeof nested === 'object')
        return firstArray(nested, ['opportunities','values','items','data','rows']);
      return [];
    }

    if (table === 'matchintel_daily_tickets')
      return firstArray(extras.tickets, ['tickets','items','data']);

    if (table === 'matchintel_history_progress') {
      const h = extras.history;
      if (!h) return [];
      if (Array.isArray(h)) return h.slice(0,1);
      if (Array.isArray(h?.rows)) return h.rows.slice(0,1);
      return [h.progress || h];
    }

    return null;
  }

  async function relayResponse(url) {
    const snap = await loadRelaySnapshot();
    const rows = localRows(url, snap);
    if (rows == null) return null;
    const r = new Response(JSON.stringify(rows), {
      status:200,
      headers:{
        'content-type':'application/json; charset=utf-8',
        'x-matchintel-fallback':'local',
        'cache-control':'no-store'
      }
    });
    await putCache(url, r);
    return r;
  }

  async function fallbackCore(url) {
    const local = await relayResponse(url);
    if (local) return local;
    const cached = await getCache(url);
    if (cached) return cached;
    setMode('none', { error:state.error });
    return null;
  }

  function methodOf(input, init) {
    return String(init?.method || (input instanceof Request ? input.method : 'GET') || 'GET').toUpperCase();
  }

  function combineSignal(original, timeoutMs) {
    const timeout = AbortSignal.timeout(timeoutMs);
    if (!original) return timeout;
    try { return AbortSignal.any([original, timeout]); }
    catch { return timeout; }
  }

  window.fetch = async function(input, init={}) {
    let url;
    try { url = new URL(input instanceof Request ? input.url : String(input), location.href); }
    catch { return nativeFetch(input, init); }

    const method = methodOf(input, init);
    const isGet = method === 'GET';
    const isSupabase = /\.supabase\.co$/i.test(url.hostname);
    const table = isSupabase ? tableFromUrl(url) : null;
    const coreRest = isGet && !!table && CORE_TABLES.has(table);
    const heavyEdgeGet = isSupabase && isGet && /\/functions\/v1\//.test(url.pathname);

    if (!isSupabase || !isGet) return nativeFetch(input, init);

    /* P30_1G1_LIFECYCLE_LOCAL_FRESH_FIRST */
    // A resposta HTTP 200 de system_status nao prova que o lifecycle cloud esta fresco.
    // No desktop, se o relay local estiver recente, lifecycle usa a verdade local primeiro.
    // Em mobile/remoto localhost nao responde e o fluxo cai naturalmente para Cloud/cache.
    if (coreRest && table === 'matchintel_match_lifecycle') {
      const snap = await loadRelaySnapshot();
      if (snap && relaySnapshotRecent(snap)) {
        const rows = localRows(url, snap);
        if (rows != null) {
          const local = new Response(JSON.stringify(rows), {
            status:200,
            headers:{
              'content-type':'application/json; charset=utf-8',
              'x-matchintel-fallback':'local-lifecycle-fresh',
              'cache-control':'no-store'
            }
          });
          await putCache(url, local);
          return local;
        }
      }
    }

    /* P30_1F_LOCAL_FIRST_CORE_READS */
    // If the UI is already in LOCAL contingency, core operational reads must use
    // the fresh relay snapshot first. A cloud HTTP 200 can still be semantically
    // stale/empty and must not hide fresher LIVE truth from this computer.
    // System status is intentionally excluded so it can keep probing cloud and
    // automatically restore state.mode='cloud' when the cloud is healthy again.
    if (coreRest && state.mode === 'local' && table !== 'matchintel_system_status') {
      const local = await relayResponse(url);
      if (local) return local;
    }

    if (Date.now() < Number(state.circuitUntil || 0)) {
      if (coreRest) {
        const fb = await fallbackCore(url);
        if (fb) return fb;
      }
      if (heavyEdgeGet) {
        return new Response(JSON.stringify({ ok:false, error:'cloud_circuit_open' }), {
          status:503, headers:{'content-type':'application/json'}
        });
      }
    }

    try {
      const cloudInit = { ...init, signal:combineSignal(init?.signal || (input instanceof Request ? input.signal : null), CLOUD_PROBE_MS) };
      const r = await nativeFetch(input, cloudInit);

      if (r.ok) {
        if (coreRest) {
          await putCache(url, r);
          if (table === 'matchintel_system_status') {
            state.circuitUntil = 0;
            setMode('cloud', { error:null });
          }
        }
        return r;
      }

      if (r.status >= 500 || r.status === 429) {
        state.circuitUntil = Date.now() + CIRCUIT_MS;
        state.error = `cloud HTTP ${r.status}`;
        if (coreRest) {
          const fb = await fallbackCore(url);
          if (fb) return fb;
        }
      }
      return r;
    } catch (e) {
      state.circuitUntil = Date.now() + CIRCUIT_MS;
      state.error = String(e?.message || e);
      if (coreRest) {
        const fb = await fallbackCore(url);
        if (fb) return fb;
      }
      throw e;
    }
  };

  /* P24_CONTINGENCY_READONLY_API */
  window.MATCHINTEL_CONTINGENCY_READONLY = {
    mode:()=>state.mode,
    local:()=>state.mode==='local',
    cache:()=>state.mode==='cache',
    cloud:()=>state.mode==='cloud',
    sourceAt:()=>state.sourceAt,
    error:()=>state.error
  };

  /* P25_TAB_LEADER */
  const P25_LEADER_KEY='matchintel-p25-visible-leader';
  const P25_TAB_ID=sessionStorage.getItem('matchintel-p25-tab')||(()=>{
    const id=(crypto.randomUUID?.()||String(Date.now())+'_'+Math.random().toString(36).slice(2));
    sessionStorage.setItem('matchintel-p25-tab',id);
    return id;
  })();
  function p25ClaimLeader(){
    const now=Date.now();
    if(document.hidden)return false;
    try{
      const cur=JSON.parse(localStorage.getItem(P25_LEADER_KEY)||'null');
      if(!cur||Number(cur.expires||0)<now||cur.id===P25_TAB_ID){
        localStorage.setItem(P25_LEADER_KEY,JSON.stringify({id:P25_TAB_ID,expires:now+12000}));
        return true;
      }
      return false;
    }catch{return true}
  }
  window.MATCHINTEL_TAB_LEADER={
    id:P25_TAB_ID,
    isLeader:p25ClaimLeader
  };
  p25ClaimLeader();
  setInterval(()=>{if(!document.hidden)p25ClaimLeader()},5000);
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden){
      setTimeout(p25ClaimLeader,150);
      try{window.dispatchEvent(new Event('matchintel:leader-check'))}catch{}
    }
  });

  // Warm the relay very shortly after the UI is ready; harmless on mobile.
  window.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
      if (state.mode !== 'cloud') loadRelaySnapshot(true).catch(()=>{});
    }, 1200);
  });
})();
