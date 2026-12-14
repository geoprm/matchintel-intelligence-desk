const CACHE="matchintel-shell-sportscience-20261214-15";
const ASSETS=[
  "/",
  "/index.html",
  "/release.json",
  "/icons/icon-512.png",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/styles.css",
  "/redesign-p12.css?v=12.0.0",
  "/visual-intake-p13.css?v=13.0.0",
  "/contingency-p23.css?v=23.0.0",
  "/p26-premium-ui.css?v=26.0.0",
  "/p27-home-command-center.css?v=27.0.0",
  "/p28-ticket-premium.css?v=28.0.0",
  "/p29-live-radar.css?v=29.0.0",
  "/p31-premium-ui.css?v=31d1",
  "/p31-spectrum.css?v=31d1",
  "/p31f-ticket-truth.css?v=31f21",
  "/p31g-ui.css?v=31g21",
  "/p31h-product.css?v=31h1",
  "/p31i-app.css?v=31i11",
  "/p31j-polish.css?v=31j1",
  "/p31p-xui-week.css?v=31.0.1",
  "/p32f2-product-surface.css?v=32f2fix2",
  "/p32f4-product-surface.css?v=32f4",
  "/contingency-p23.js?v=30.1.9",
  "/p32f8-pwa-update.js?v=32f8",
  "/app.js","/sport-science.css","/sport-science.mjs", "/sport-reading.mjs","/sport-questions.mjs","/sport-agenda.mjs","/sport-shots.mjs","/sport-fixture-link.mjs",
  "/sport-science-secondary.css",
  "/sport-dna.mjs",
  "/sport-gpt.mjs","/central-partida.css","/central-partida.mjs","/central-measurement.mjs","/central-replays.mjs","/central-live-source.mjs",
  "/daily-tickets.js",
  "/ticket-execution-center.js?v=25.0.0",
  "/settlement-bankroll.js?v=25.0.0",
  "/performance-lab.js",
  "/backtest-lab.js",
  "/learning-loop.js?v=25.0.0",
  "/value-board.js",
  "/operational-ux.js",
  "/history-expansion.js",
  "/daily-decision-center.js?v=31g21",
  "/live-operations.js?v=31k1",
  "/telegram-convergence.js",
  "/live-opportunity-engine.js?v=31k1",
  "/smart-alerts.js",
  "/backend-smart-alerts.js",
  "/home-command-deck.js?v=31g21",
  "/external-source-assist.js",
  "/signal-history.js?v=31g21",
  "/notification-recovery.js",
  "/visual-intake-p13.js?v=13.0.0",
  "/p27-home-command-center.js?v=31i11",
  "/p28-ticket-premium.js?v=28.0.0",
  "/p29-live-radar.js?v=31g21",
  "/p31f-ticket-truth.js?v=31g21",
  "/p31g-ui.js?v=31i11",
  "/p31h-product.js?v=31h1",
  "/p31i-app.js?v=31i11",
  "/p31j-polish.js?v=31j1",
  "/p31p-xui-week.js?v=31.0.1",
  "/p32f4-product-surface.js?v=high1",
  "/today-desk.js?v=high1",
  "/today-desk.css?v=high1",
  "/high-value.js?v=high1",
  "/high-value.css?v=high1"
];

self.addEventListener("install",e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()));
});
self.addEventListener("activate",e=>{
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("matchintel-shell-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener("fetch",e=>{
  if(e.request.method!=="GET") return;
  const u=new URL(e.request.url);
  if(u.origin!==location.origin||u.pathname.startsWith("/api/")) return;
  const navigation=e.request.mode==="navigate";
  // Data endpoints keep their own freshness/error semantics.
  if(/^\/(api|rest|functions)\//.test(u.pathname)) return;
  if(!navigation&&!/\.(m?js|css|png|svg|ico|webmanifest)$/.test(u.pathname)) return;
  e.respondWith(
    fetch(e.request,{cache:"no-store"})
      .then(r=>{
        // Never replace a good asset with an HTTP error or a rewrite's HTML.
        if(r.ok&&(navigation||!r.headers.get("content-type")?.includes("text/html"))){
          const c=r.clone();
          e.waitUntil(caches.open(CACHE).then(x=>x.put(e.request,c)).catch(()=>{}));
        }
        return r;
      })
      .catch(async()=>{
        const cache=await caches.open(CACHE);
        const cached=await cache.match(e.request);
        if(cached)return cached;
        if(navigation){const shell=await cache.match("/index.html");if(shell)return shell;}
        // An unavailable script/image must never receive an HTML document.
        return Response.error();
      })
  );
});

self.addEventListener("push",event=>{
  let p={};
  try{p=event.data?event.data.json():{}}catch{p={body:event.data?.text?.()||"Nova oportunidade MatchIntel"}}
  const data=p.data||{};
  const actions=[];
  if(data.bookmakerUrl && data.bookmaker){
    actions.push({action:"bookmaker",title:`Abrir ${data.bookmaker}`});
  }
  actions.push({action:"app",title:"Abrir MatchIntel"});
  const options={
    body:p.body||"Nova oportunidade detectada.",
    icon:"/icons/icon-192.png",
    badge:"/icons/icon-192.png",
    tag:p.tag||`matchintel-${Date.now()}`,
    renotify:true,
    silent:false,
    vibrate:[220,90,220,90,320],
    requireInteraction:!!p.requireInteraction,
    actions,
    data:{
      appUrl:data.appUrl||"/",
      bookmakerUrl:data.bookmakerUrl||null,
      bookmaker:data.bookmaker||null,
      matchKey:data.matchKey||null,
      level:p.level||null
    }
  };
  event.waitUntil(Promise.all([
    self.registration.showNotification(p.title||"MatchIntel",options),
    self.clients.matchAll({type:"window",includeUncontrolled:true}).then(cs=>{
      cs.forEach(c=>c.postMessage({type:"MATCHINTEL_PUSH",payload:p}));
    })
  ]));
});

self.addEventListener("notificationclick",event=>{
  event.notification.close();
  const d=event.notification.data||{};
  let target=d.appUrl||"/";
  if(event.action==="bookmaker" && d.bookmakerUrl) target=d.bookmakerUrl;
  const absolute=target.startsWith("http")?target:new URL(target,self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({type:"window",includeUncontrolled:true}).then(async clients=>{
      if(event.action!=="bookmaker"){
        for(const c of clients){
          if(new URL(c.url).origin===self.location.origin && "focus" in c){
            await c.focus();
            try{c.postMessage({type:"MATCHINTEL_NOTIFICATION_OPEN",data:d})}catch{}
            return;
          }
        }
      }
      if(self.clients.openWindow) return self.clients.openWindow(absolute);
    })
  );
});
