/* Elo PWA + Firebase Cloud Messaging background notifications */
// Template: o build (scripts/vite-plugins.mjs) troca os marcadores pelo nome do cache e pela lista de arquivos com hash.
const CACHE = __ELO_SW_CACHE__;
const CORE = __ELO_SW_CORE__;
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE)));});
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE&&key!=='elo-skins-v1').map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
// Resposta de erro (404, 500) nunca vai para o cache.
const keep=(key,response)=>{if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(key,copy));}return response;};
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin)return;
  // O carregador das skins já confere a integridade e mantém seu próprio cache.
  if(url.pathname.includes('/recanto/models/elo/skin-')&&url.pathname.endsWith('.glb'))return;
  if(url.pathname.endsWith('/android-version.json')){event.respondWith(fetch(event.request,{cache:'no-store'}));return;}
  if(event.request.mode==='navigate'){
    event.respondWith(fetch(event.request,{cache:'no-store'}).then(response=>keep('./index.html',response)).catch(()=>caches.match('./index.html')));return;
  }
  // Os arquivos de assets/ mudam de nome a cada versão: o que está no cache nunca fica velho.
  if(/\.(?:js|css)$/.test(url.pathname)&&!/\/assets\/[^/]+-[\w-]{8}\.(?:js|css)$/.test(url.pathname)){
    event.respondWith(fetch(event.request,{cache:'no-store'}).then(response=>keep(event.request,response)).catch(()=>caches.match(event.request)));return;
  }
  event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request).then(response=>keep(event.request,response))));
});

importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-messaging-compat.js');
firebase.initializeApp({apiKey:'AIzaSyAExc0XnqS2MjL3bTmvNNx2CnBbziiyJds',authDomain:'elo-app-82e6e.firebaseapp.com',projectId:'elo-app-82e6e',storageBucket:'elo-app-82e6e.firebasestorage.app',messagingSenderId:'107299510923',appId:'1:107299510923:web:eb9c8b550ba4ecb3bc528e'});
const messaging=firebase.messaging();
// V37 · Mensagens do chat viram UMA notificação por conversa (tag elo-chat-{casal}), com as últimas
// linhas, como no WhatsApp. O app fecha essa notificação quando a conversa é aberta.
const CHAT_TYPES=['chat','chat_image','chat_audio','chat_file','messages'];
const CHAT_LINES=6;
messaging.onBackgroundMessage(payload=>{
  const notification=payload.notification||{};
  const data=payload.data||{};
  const title=notification.title||data.title||'Elo';
  const body=notification.body||data.body||'';
  const base={icon:data.icon||'./icons/icon-192.png',badge:'./icons/icon-192.png'};
  if(!CHAT_TYPES.includes(String(data.type||'').toLowerCase())){
    return self.registration.showNotification(title,{...base,body,data:{url:data.url||'./'},tag:data.tag||undefined,renotify:!!data.tag});
  }
  const tag=`elo-chat-${data.coupleId||'casal'}`;
  const hidden=!data.senderName; // "esconder conteúdo" ligado: só conta, sem texto
  const previous=self.registration.getNotifications?self.registration.getNotifications({tag}).catch(()=>[]):Promise.resolve([]);
  return previous.then(list=>{
    const last=list[list.length-1];
    const count=(Number(last?.data?.count)||0)+1;
    const lines=[...(Array.isArray(last?.data?.lines)?last.data.lines:[]),body].slice(-CHAT_LINES);
    list.forEach(n=>n.close());
    const groupTitle=count>1?`${title} · ${count} mensagens`:title;
    const groupBody=hidden?(count>1?`Você recebeu ${count} mensagens no Elo.`:body):lines.join('\n');
    return self.registration.showNotification(groupTitle,{...base,body:groupBody,tag,renotify:true,data:{url:data.url||'./',count,lines}});
  });
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const target=event.notification?.data?.url||'./';
  event.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{for(const client of list){if('focus'in client){client.navigate(target);return client.focus();}}return clients.openWindow?clients.openWindow(target):null;}));
});
self.addEventListener('message',event=>{if(event.data?.type==='SKIP_WAITING')self.skipWaiting();});
