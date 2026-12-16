const C='munchang-v15',F=['./','index.html','games.js','games.css','icons/games/yacht.webp','icons/games/oildrop.webp','icons/games/flowerfarm.webp','tuho.html','tuho.js','tuho.css','icons/games/tuho.svg','parcel.html','apply.js','style.css','app.js','admin.html','admin.js','stores.js','stores-admin.js','merchant.html','merchant.js','parcel.js','firebase-config.js','firestore.rules','data.json','manifest.json','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!=C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
// network first (so security fixes reach every phone right away); cache only when offline
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(u.origin!=location.origin||e.request.method!=='GET')return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c2=r.clone();caches.open(C).then(c=>c.put(e.request,c2))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
