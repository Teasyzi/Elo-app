// Visual da conversa: cores das mensagens e papel de parede do chat.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { eloChatAppearanceKey, hexSafe } from './themes.js';
import { updateUI } from '../ui/render.js';

const resolveChatWallpaper = (cfg = {}) => {
    if (cfg.wallpaper) return {
        image: `linear-gradient(${cfg.overlay||'rgba(8,6,9,.34)'},${cfg.overlay||'rgba(8,6,9,.34)'}),url("${String(cfg.wallpaper).replace(/"/g,'')}")`,
        size: 'cover', position: 'center center', repeat: 'no-repeat'
    };
    if (cfg.preset === 'hearts') return {
        image: 'radial-gradient(circle at 18% 20%,rgba(255,255,255,.13) 0 2px,transparent 3px),radial-gradient(circle at 72% 62%,rgba(255,255,255,.10) 0 2px,transparent 3px),radial-gradient(circle at 42% 84%,rgba(255,255,255,.09) 0 2px,transparent 3px),radial-gradient(circle at 84% 16%,rgba(255,255,255,.08) 0 1.5px,transparent 2.5px),linear-gradient(145deg,color-mix(in srgb,var(--elo-primary) 22%,var(--elo-bg)),var(--elo-bg))',
        size: '96px 96px,120px 120px,88px 88px,136px 136px,cover', position:'center', repeat:'repeat,repeat,repeat,repeat,no-repeat'
    };
    if (cfg.preset === 'night') return {
        image: 'radial-gradient(circle at 20% 20%,rgba(255,255,255,.82) 0 1px,transparent 1.8px),radial-gradient(circle at 80% 40%,rgba(255,255,255,.58) 0 1px,transparent 1.8px),radial-gradient(circle at 55% 78%,rgba(148,163,255,.50) 0 1px,transparent 2px),linear-gradient(160deg,#03050d,#11162f 54%,#1e1740)',
        size:'90px 90px,130px 130px,160px 160px,cover', position:'center', repeat:'repeat,repeat,repeat,no-repeat'
    };
    if (cfg.preset === 'clean') return {image:'linear-gradient(var(--elo-bg),var(--elo-bg))',size:'cover',position:'center',repeat:'no-repeat'};
    return {
        image: `linear-gradient(var(--elo-chat-wallpaper-overlay,rgba(0,0,0,.16)),var(--elo-chat-wallpaper-overlay,rgba(0,0,0,.16))),var(--elo-chat-wallpaper)`,
        size:'cover',position:'center',repeat:'no-repeat'
    };
};
const paintChatWallpaper = (cfg = null) => {
    if (cfg === null) { try{cfg=JSON.parse(localStorage.getItem(eloChatAppearanceKey())||'{}')}catch(_){cfg={}} }
    const stage=document.querySelector('.elo-chat-stage');
    if(!stage) return;
    const wall=resolveChatWallpaper(cfg||{});
    stage.style.backgroundImage=wall.image;
    stage.style.backgroundSize=wall.size;
    stage.style.backgroundPosition=wall.position;
    stage.style.backgroundRepeat=wall.repeat;
    stage.style.backgroundAttachment='scroll';
};
export const applyChatAppearance = () => {
    let cfg={}; try{cfg=JSON.parse(localStorage.getItem(eloChatAppearanceKey())||'{}')}catch(_){cfg={}}
    const target=document.body;
    ['--elo-chat-me','--elo-chat-them'].forEach(k=>target.style.removeProperty(k));
    if(cfg.me) target.style.setProperty('--elo-chat-me',hexSafe(cfg.me,'#c52f47'),'important');
    if(cfg.them) target.style.setProperty('--elo-chat-them',hexSafe(cfg.them,'#28161c'),'important');
    paintChatWallpaper(cfg);
    // Com papel de parede próprio (imagem ou preset), o fundo da conversa deixa ele aparecer.
    // Sem escolha, fica o padrão: o fundo do tema com desenhos (corações, chamas, estrelas).
    const own = !!cfg.wallpaper || ['hearts','night','clean'].includes(cfg.preset);
    document.body.classList.toggle('elo-chat-own-wall', own);
    document.body.classList.toggle('elo-chat-no-doodle', cfg.preset === 'theme');
};
window.openChatAppearance = () => {
    let cfg={}; try{cfg=JSON.parse(localStorage.getItem(eloChatAppearanceKey())||'{}')}catch(_){}
    const me=hexSafe(cfg.me,getComputedStyle(document.body).getPropertyValue('--elo-chat-me').trim()||'#c52f47');
    const them=hexSafe(cfg.them,getComputedStyle(document.body).getPropertyValue('--elo-chat-them').trim()||'#28161c');
    openGenericModal(`<div class="space-y-4 elo-chat-appearance-studio"><div><p class="elo-kicker">💬 Só para você</p><h3>Visual da conversa</h3><p>O tema define o visual padrão do chat, mas você pode substituir apenas o fundo e as cores das mensagens sem perder o tema.</p></div><div class="elo-chat-preview-mini"><div class="them">Oi, amor ❤️</div><div class="me">Amei nosso Elo!</div></div><div class="elo-chat-color-row"><label><span>Minha mensagem</span><input id="elo-chat-me-color" type="color" value="${me}" data-input="previewChatAppearanceDraft()"></label><label><span>Mensagem recebida</span><input id="elo-chat-them-color" type="color" value="${them}" data-input="previewChatAppearanceDraft()"></label></div><div><p class="elo-chat-setting-title">Papel de parede</p><div class="elo-chat-wallpaper-presets"><button data-click="setChatWallpaperPreset('doodle')">Desenhos</button><button data-click="setChatWallpaperPreset('theme')">Tema</button><button data-click="setChatWallpaperPreset('hearts')">Corações</button><button data-click="setChatWallpaperPreset('night')">Noite</button><button data-click="setChatWallpaperPreset('clean')">Liso</button></div><label class="elo-chat-wallpaper-upload"><i class="ph-bold ph-image"></i><span><b>Escolher uma imagem</b><small>Como no WhatsApp: use uma foto só como fundo do chat.</small></span><input id="elo-chat-wallpaper-file" type="file" accept="image/*" data-change="chooseChatWallpaper(event)"></label></div><div class="grid grid-cols-2 gap-2"><button data-click="resetChatAppearance()" class="elo-secondary-action">Usar padrão do tema</button><button data-click="saveChatAppearance()" class="elo-primary-action">Salvar chat</button></div></div>`);
    window.__eloChatDraft={...cfg,me,them}; requestAnimationFrame(previewChatAppearanceDraft);
};
window.previewChatAppearanceDraft = () => {
    const draft=window.__eloChatDraft||{}; const me=document.getElementById('elo-chat-me-color')?.value||draft.me, them=document.getElementById('elo-chat-them-color')?.value||draft.them;
    draft.me=me; draft.them=them; window.__eloChatDraft=draft;
    const box=document.querySelector('.elo-chat-preview-mini'); if(box){box.style.setProperty('--preview-me',me);box.style.setProperty('--preview-them',them); if(draft.wallpaper) box.style.backgroundImage=`linear-gradient(${draft.overlay||'rgba(8,6,9,.42)'},${draft.overlay||'rgba(8,6,9,.42)'}),url("${draft.wallpaper}")`; else if(draft.preset==='hearts') box.style.backgroundImage='radial-gradient(circle at 20% 20%,rgba(255,255,255,.08) 0 2px,transparent 3px),radial-gradient(circle at 70% 60%,rgba(255,255,255,.06) 0 2px,transparent 3px)'; else if(draft.preset==='night') box.style.backgroundImage='radial-gradient(circle at 20% 20%,rgba(255,255,255,.2) 0 1px,transparent 2px),linear-gradient(#070915,#15122b)'; else box.style.backgroundImage='none';}
};
window.setChatWallpaperPreset = preset => { window.__eloChatDraft={...(window.__eloChatDraft||{}),preset,wallpaper:null,wallpaperColor:null}; previewChatAppearanceDraft(); const box=document.querySelector('.elo-chat-preview-mini'); if(box){const w=resolveChatWallpaper(window.__eloChatDraft);box.style.backgroundImage=w.image;box.style.backgroundSize=w.size;box.style.backgroundPosition=w.position;box.style.backgroundRepeat=w.repeat;} };
window.chooseChatWallpaper = event => { const file=event?.target?.files?.[0]; if(!file)return; if(!file.type.startsWith('image/'))return showToast('Escolha uma imagem válida.','error'); const img=new Image(), reader=new FileReader(); reader.onload=()=>{img.onload=()=>{const max=1280, scale=Math.min(1,max/Math.max(img.width,img.height)), c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));c.getContext('2d').drawImage(img,0,0,c.width,c.height); const data=c.toDataURL('image/jpeg',.76);window.__eloChatDraft={...(window.__eloChatDraft||{}),wallpaper:data,preset:'custom',overlay:'rgba(8,6,9,.52)'};previewChatAppearanceDraft();};img.src=reader.result;};reader.readAsDataURL(file); };
window.saveChatAppearance = () => { const d=window.__eloChatDraft||{}; d.me=document.getElementById('elo-chat-me-color')?.value||d.me; d.them=document.getElementById('elo-chat-them-color')?.value||d.them; try{localStorage.setItem(eloChatAppearanceKey(),JSON.stringify(d))}catch(e){return showToast('A imagem ficou grande demais. Tente outra menor.','error')} applyChatAppearance();closeGenericModal();updateUI();showToast('💬 Visual do chat salvo!','success'); };
window.resetChatAppearance = () => { localStorage.removeItem(eloChatAppearanceKey());window.__eloChatDraft=null;applyChatAppearance();closeGenericModal();updateUI();showToast('Chat voltou ao visual do tema.','success'); };
