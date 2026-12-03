const CACHE='habitos-rpg-v24';
const ASSETS=['./index.html','./portrait.js','./bitacora.js',
  './img/hunter-t0.webp','./img/hunter-t1.webp','./img/hunter-t2.webp','./img/hunter-t3.webp','./img/hunter-t4.webp','./img/item-fisico.webp','./img/item-mental.webp','./img/item-espiritual.webp','./img/item-habilidades.webp','./img/item-social.webp','./img/item-creativo.webp','./img/corner-gear.webp','./img/corner-crest.webp',
  './img/body-t0.webp','./img/body-t1.webp','./img/body-t2.webp','./img/body-t3.webp','./img/body-t4.webp','./img/body-t5.webp','./img/body-t6.webp','./img/body-t7.webp','./img/body-t8.webp','./img/body-t9.webp',
 './manifest.json','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(async cache=>{
    await Promise.allSettled(ASSETS.map(url=>cache.add(url).catch(err=>console.warn('Cache miss:',url,err))));
    return self.skipWaiting();
  }));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET') return;
  const url=new URL(e.request.url);
  if(url.origin!==self.location.origin) return;
  e.respondWith(
    fetch(e.request).then(res=>{
      if(res&&res.status===200){const clone=res.clone();caches.open(CACHE).then(c=>c.put(e.request,clone));}
      return res;
    }).catch(()=>caches.match(e.request).then(cached=>{
      if(cached)return cached;
      if(e.request.mode==='navigate')return caches.match('./index.html');
      return new Response('Offline',{status:503,statusText:'Service Unavailable'});
    }))
  );
});
