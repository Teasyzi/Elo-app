// Mídia do chat: compressão, upload para o R2, cache e hidratação.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { S } from '../core/state.js';
import { chatMediaObjectUrls } from '../core/state.js';
import { ELO_MEDIA_ENDPOINT } from '../notifications/config.js';

// Firestore limita cada documento a ~1 MiB. Como Data URL/Base64 aumenta o
// tamanho do arquivo em ~33%, mantemos a imagem final em uma margem segura.
// O usuário pode selecionar uma foto original bem maior; ela é processada
// localmente e nunca precisa passar pelo Firebase Storage.
const CHAT_IMAGE_TARGET_BYTES = 700 * 1024;
// ~700 KB de dados JPEG
const CHAT_IMAGE_MAX_DIM = 1280;
const CHAT_IMAGE_MIN_DIM = 640;

export const dataUrlBytes = dataUrl => {
    const base64 = dataUrl.split(',')[1] || '';
    return Math.floor(base64.length * 3 / 4) - (base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0);
};

const canvasToJpeg = (canvas, quality) => canvas.toDataURL('image/jpeg', quality);

export const compressChatImage = file => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
        const img = new Image();
        img.onload = () => {
            try {
                const sourceW = img.naturalWidth || img.width;
                const sourceH = img.naturalHeight || img.height;
                if (!sourceW || !sourceH) throw new Error('Imagem inválida.');

                // Primeira etapa: limita a resolução sem destruir detalhes de fotos modernas.
                const initialScale = Math.min(1, CHAT_IMAGE_MAX_DIM / Math.max(sourceW, sourceH));
                let width = Math.max(1, Math.round(sourceW * initialScale));
                let height = Math.max(1, Math.round(sourceH * initialScale));
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d', { alpha: false });
                if (!ctx) throw new Error('Seu navegador não suporta processamento de imagens.');

                const render = (w, h, quality) => {
                    canvas.width = w;
                    canvas.height = h;
                    ctx.fillStyle = '#fff';
                    ctx.fillRect(0, 0, w, h);
                    ctx.drawImage(img, 0, 0, w, h);
                    return canvasToJpeg(canvas, quality);
                };

                // Procura a maior qualidade que caiba no alvo. Primeiro ajusta
                // qualidade; só reduz resolução se necessário.
                let best = render(width, height, 0.86);
                if (dataUrlBytes(best) > CHAT_IMAGE_TARGET_BYTES) {
                    let low = 0.45, high = 0.86;
                    for (let i = 0; i < 7; i++) {
                        const q = (low + high) / 2;
                        const candidate = render(width, height, q);
                        if (dataUrlBytes(candidate) <= CHAT_IMAGE_TARGET_BYTES) {
                            best = candidate;
                            low = q;
                        } else {
                            high = q;
                        }
                    }
                }

                // Se mesmo com qualidade baixa continuar grande, reduzimos a
                // resolução gradualmente, preservando o máximo de qualidade possível.
                let attempts = 0;
                while (dataUrlBytes(best) > CHAT_IMAGE_TARGET_BYTES && attempts < 6) {
                    const longest = Math.max(width, height);
                    const nextLongest = Math.max(CHAT_IMAGE_MIN_DIM, Math.round(longest * 0.86));
                    if (nextLongest >= longest) break;
                    const scale = nextLongest / longest;
                    width = Math.max(1, Math.round(width * scale));
                    height = Math.max(1, Math.round(height * scale));
                    best = render(width, height, 0.78);

                    if (dataUrlBytes(best) > CHAT_IMAGE_TARGET_BYTES) {
                        let low = 0.42, high = 0.78;
                        for (let i = 0; i < 6; i++) {
                            const q = (low + high) / 2;
                            const candidate = render(width, height, q);
                            if (dataUrlBytes(candidate) <= CHAT_IMAGE_TARGET_BYTES) {
                                best = candidate;
                                low = q;
                            } else {
                                high = q;
                            }
                        }
                    }
                    attempts++;
                }

                if (dataUrlBytes(best) > CHAT_IMAGE_TARGET_BYTES) {
                    throw new Error('A imagem não pôde ser reduzida para um tamanho seguro.');
                }
                resolve(best);
            } catch (err) {
                reject(err);
            }
        };
        img.onerror = () => reject(new Error('Não foi possível processar a imagem.'));
        img.src = reader.result;
    };
    reader.onerror = () => reject(reader.error || new Error('Não foi possível ler a imagem.'));
    reader.readAsDataURL(file);
});

export const dataUrlToBlob = dataUrl => {
    const [meta, payload] = String(dataUrl).split(',');
    const mime = /data:([^;]+)/.exec(meta)?.[1] || 'application/octet-stream';
    const raw = atob(payload || '');
    const bytes = new Uint8Array(raw.length);
    for (let i=0;i<raw.length;i++) bytes[i]=raw.charCodeAt(i);
    return new Blob([bytes], {type:mime});
};

export const uploadChatMedia = async (blob, kind, fileName='') => {
    if (!currentUser || !coupleId) throw new Error('Sessão do Elo indisponível');
    const token = await currentUser.getIdToken();
    const qs=new URLSearchParams({coupleId:String(coupleId),kind:String(kind||'file')});
    if(fileName)qs.set('fileName',String(fileName).slice(0,180));
    const response = await fetch(`${ELO_MEDIA_ENDPOINT}/media/upload?${qs.toString()}`, {
        method:'POST',
        headers:{'Authorization':`Bearer ${token}`,'Content-Type':blob.type || (kind==='audio'?'audio/webm':kind==='image'?'image/jpeg':'application/octet-stream')},
        body:blob
    });
    let result=null; try{result=await response.json();}catch(_){ }
    if(!response.ok || !result?.ok) throw new Error(result?.error || `Upload HTTP ${response.status}`);
    return result;
};

export const uploadChatFileWithProgress = async (file, onProgress=()=>{}) => {
    if (!currentUser || !coupleId) throw new Error('Sessão do Elo indisponível');
    const token=await currentUser.getIdToken();
    const qs=new URLSearchParams({coupleId:String(coupleId),kind:'file',fileName:String(file.name||'arquivo').slice(0,180)});
    return new Promise((resolve,reject)=>{
        const xhr=new XMLHttpRequest();
        xhr.open('POST',`${ELO_MEDIA_ENDPOINT}/media/upload?${qs.toString()}`,true);
        xhr.setRequestHeader('Authorization',`Bearer ${token}`);
        xhr.setRequestHeader('Content-Type',file.type||'application/octet-stream');
        xhr.upload.onprogress=e=>{if(e.lengthComputable)onProgress(Math.max(0,Math.min(100,Math.round((e.loaded/e.total)*100))))};
        xhr.onerror=()=>reject(new Error('Falha de rede durante o upload.'));
        xhr.onload=()=>{
            let result=null;try{result=JSON.parse(xhr.responseText||'{}')}catch(_){ }
            if(xhr.status>=200&&xhr.status<300&&result?.ok)resolve(result);
            else reject(new Error(result?.error||`Upload HTTP ${xhr.status}`));
        };
        xhr.send(file);
    });
};

export const cacheChatMediaObjectUrl = (key, objectUrl) => {
    if (!key || !objectUrl) return objectUrl;

    const existing = chatMediaObjectUrls.get(key);
    if (existing && existing !== objectUrl) {
        try { URL.revokeObjectURL(existing); } catch (_) {}
    }

    chatMediaObjectUrls.delete(key);
    chatMediaObjectUrls.set(key, objectUrl);

    // Evita manter dezenas/centenas de blobs pesados na memória após muito tempo no chat.
    while (chatMediaObjectUrls.size > 30) {
        const oldestKey = chatMediaObjectUrls.keys().next().value;
        const oldestUrl = chatMediaObjectUrls.get(oldestKey);
        chatMediaObjectUrls.delete(oldestKey);
        S.chatMessages = S.chatMessages.map(m =>
            m.mediaKey === oldestKey && m.localMediaUrl === oldestUrl
                ? {...m,localMediaUrl:''}
                : m
        );
        try { URL.revokeObjectURL(oldestUrl); } catch (_) {}
    }

    return objectUrl;
};

export const cachedPrivateChatMediaUrl = key => {
    if (!key || !chatMediaObjectUrls.has(key)) return '';
    const cached = chatMediaObjectUrls.get(key);
    // Mantém o item quente no LRU e, principalmente, permite reutilizar a mesma
    // URL no HTML seguinte sem voltar ao placeholder a cada render do Chat.
    chatMediaObjectUrls.delete(key);
    chatMediaObjectUrls.set(key, cached);
    return cached || '';
};

export const fetchPrivateChatMedia = async key => {
    if (!key) throw new Error('Mídia sem chave');
    if (chatMediaObjectUrls.has(key)) {
        const cached = chatMediaObjectUrls.get(key);
        // Atualiza posição para funcionar como um cache LRU simples.
        chatMediaObjectUrls.delete(key);
        chatMediaObjectUrls.set(key,cached);
        return cached;
    }
    const token = await currentUser.getIdToken();
    const response = await fetch(`${ELO_MEDIA_ENDPOINT}/media?key=${encodeURIComponent(key)}`, {headers:{'Authorization':`Bearer ${token}`}});
    if(!response.ok) throw new Error(`Mídia HTTP ${response.status}`);
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    return cacheChatMediaObjectUrl(key, objectUrl);
};

export const deletePrivateChatMedia = async key => {
    if (!key || !currentUser) return;
    const token = await currentUser.getIdToken();
    const response = await fetch(`${ELO_MEDIA_ENDPOINT}/media?key=${encodeURIComponent(key)}`, {method:'DELETE',headers:{'Authorization':`Bearer ${token}`}});
    if(!response.ok && response.status!==404) throw new Error(`Delete mídia HTTP ${response.status}`);
    const cached = chatMediaObjectUrls.get(key); if(cached){URL.revokeObjectURL(cached);chatMediaObjectUrls.delete(key);}
};

export const formatAudioDuration = seconds => {
    const s=Math.max(0,Math.floor(Number(seconds)||0)); return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
};

let chatMediaObserver = null;

const hydrateChatMediaElement = async el => {
    if (!el || !el.isConnected) return;
    if (el.dataset.mediaHydrated === '1' || el.dataset.mediaHydrated === 'loading') return;

    el.dataset.mediaHydrated = 'loading';
    try {
        const src = await fetchPrivateChatMedia(el.dataset.privateMediaKey);
        if (!el.isConnected) return;

        el.addEventListener('load',()=>{
            // Na entrada do Chat, mantenha o último conteúdo ancorado enquanto as mídias
            // terminam de definir suas dimensões. Em uso normal, carregar uma imagem nunca
            // deve puxar a conversa para baixo.
            if(S.chatEntryAnchorActive && !S.chatUserAwayFromBottom){
                const list=document.getElementById('chat-messages');
                if(list) list.scrollTop=list.scrollHeight;
            }
        },{once:true});

        el.src = src;
        el.classList.remove('opacity-0');
        const holder = el.closest('[data-media-holder]');
        holder?.querySelector('.elo-chat-media-loading')?.remove();
        el.dataset.mediaHydrated = '1';
    } catch(e) {
        console.warn('Mídia privada:',e);
        el.dataset.mediaHydrated = 'error';
        const holder = el.closest('[data-media-holder]');
        if(holder) holder.innerHTML='<div class="elo-chat-media-loading">Não foi possível carregar</div>';
    }
};

export const hydrateChatMedia = () => {
    const images = [...document.querySelectorAll('img[data-private-media-key]')]
        .filter(el=>el.dataset.mediaHydrated!=='1' && el.dataset.mediaHydrated!=='loading');

    if (!images.length) return;

    // V35: não baixa todas as fotos da janela de chat ao mesmo tempo.
    // Só hidrata o que está perto da área visível.
    if ('IntersectionObserver' in window) {
        if (chatMediaObserver) chatMediaObserver.disconnect();
        const root = document.getElementById('chat-messages');
        chatMediaObserver = new IntersectionObserver(entries=>{
            entries.forEach(entry=>{
                if (!entry.isIntersecting) return;
                chatMediaObserver?.unobserve(entry.target);
                hydrateChatMediaElement(entry.target);
            });
        },{
            root,
            rootMargin:'420px 0px',
            threshold:0.01
        });
        images.forEach(el=>chatMediaObserver.observe(el));
        return;
    }

    images.slice(0,6).forEach(hydrateChatMediaElement);
};
