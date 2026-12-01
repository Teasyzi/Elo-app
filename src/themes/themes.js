// Temas do Elo: catálogo, posse, aplicação, prévia, compra, tema próprio e Studio V2.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { CUSTOM_PARTICLE_PRICES, CUSTOM_THEME_PRICE, THEME_PRICES } from '../../shared/elo-economy-v37.js';
import { db } from '../core/firebase.js';
import { pushAppearanceIfChanged } from './appearance-sync.js';
import { arrayUnion, doc, getDoc, setDoc } from 'firebase/firestore';
import { getSpendableCoins } from '../core/progress.js';
import { callEconomy } from '../core/worker-client.js';
import { applyChatAppearance } from './chat-appearance.js';
import { updateUI } from '../ui/render.js';

// Catálogo único de temas. Os seis temas padrão grátis (red…rustic) vinham do hotfix V36.11.14.
const ELO_THEME_CATALOG = {
    akai: {name:'Akai Ito', icon:'🧵', price:THEME_PRICES.akai, className:'elo-theme-akai', description:'Vermelho profundo, fio do destino e atmosfera romântica.', effect:'thread'},
    sakura: {name:'Sakura', icon:'🌸', price:THEME_PRICES.sakura, className:'elo-theme-sakura', description:'Primavera japonesa com pétalas animadas e chat rosado.', premium:true, effect:'sakura'},
    midnight: {name:'Midnight', icon:'🌙', price:THEME_PRICES.midnight, className:'elo-theme-midnight', description:'Noite espacial elegante com estrelas vivas, profundidade e meteoros suaves.', premium:true, effect:'stars'},
    cozy: {name:'Cozy', icon:'🧸', price:THEME_PRICES.cozy, className:'elo-theme-cozy', description:'Âmbar, madeira e pequenos brilhos aconchegantes.', effect:'fireflies'},
    celestial: {name:'Galáxia Celestial', icon:'🕳️', price:THEME_PRICES.celestial, className:'elo-theme-celestial', description:'Galáxia negra premium com nebulosa profunda e um buraco negro interativo.', premium:true, effect:'blackhole'},
    red: {name:'Vermelho', icon:'♦️', price:0, free:true, className:'elo-theme-red', description:'Vermelho profundo com detalhes rubi e linhas geométricas.', palette:{primary:'#e11d48',secondary:'#fb7185',accent:'#f43f5e',bg:'#100609',bg2:'#190a0f',surface:'#241017',surface2:'#30131d',surface3:'#3a1722',border:'#5f2031',thread:'#fb7185',glow:'#fb7185',chatMe:'#be123c',chatThem:'#30131d'}},
    blue: {name:'Azul', icon:'💧', price:0, free:true, className:'elo-theme-blue', description:'Azul profundo com ondas, brilho frio e atmosfera oceânica.', palette:{primary:'#2563eb',secondary:'#60a5fa',accent:'#38bdf8',bg:'#050b16',bg2:'#081426',surface:'#0c1b30',surface2:'#10243d',surface3:'#142e4b',border:'#1e4c72',thread:'#60a5fa',glow:'#38bdf8',chatMe:'#1d4ed8',chatThem:'#10243d'}},
    green: {name:'Verde', icon:'🌿', price:0, free:true, className:'elo-theme-green', description:'Verde escuro com folhas sutis e clima de floresta.', palette:{primary:'#16a34a',secondary:'#4ade80',accent:'#22c55e',bg:'#06100a',bg2:'#0a1910',surface:'#0d2215',surface2:'#12301c',surface3:'#173b23',border:'#245c35',thread:'#4ade80',glow:'#22c55e',chatMe:'#15803d',chatThem:'#12301c'}},
    museum: {name:'Museu', icon:'🏛️', price:0, free:true, className:'elo-theme-museum', description:'Marfim, sépia e molduras inspiradas em galerias clássicas.', palette:{primary:'#8b5e34',secondary:'#c6a57a',accent:'#a06c3b',bg:'#e8dfd0',bg2:'#ddd0bc',surface:'#f3ede4',surface2:'#e5d8c6',surface3:'#d8c7ae',border:'#b89c78',thread:'#8b5e34',glow:'#c6a57a',chatMe:'#8b5e34',chatThem:'#d8c7ae'}},
    cinema: {name:'Cinema Noir', icon:'🎞️', price:0, free:true, className:'elo-theme-cinema', description:'Pretos, grafite e luz de projetor com textura de filme.', palette:{primary:'#d1d5db',secondary:'#9ca3af',accent:'#f3f4f6',bg:'#050505',bg2:'#0b0b0c',surface:'#111214',surface2:'#191a1d',surface3:'#222327',border:'#383a40',thread:'#d1d5db',glow:'#f3f4f6',chatMe:'#2b2d31',chatThem:'#17181b'}},
    rustic: {name:'Rústico', icon:'🪵', price:0, free:true, className:'elo-theme-rustic', description:'Madeira escura, cobre e textura artesanal envelhecida.', palette:{primary:'#9a5f32',secondary:'#d19a66',accent:'#b87333',bg:'#120c08',bg2:'#1b120d',surface:'#261810',surface2:'#321f15',surface3:'#40271a',border:'#63402a',thread:'#d19a66',glow:'#b87333',chatMe:'#7a4324',chatThem:'#321f15'}}
};
// V36.11.27: o Celestial está suspenso para estabilizar o app. Quem tinha o tema volta para o Akai.
// A animação de gravidade do buraco negro foi arquivada em archive/retired-features/fluidity-hotfixes-v36/.
const ELO_DISABLED_THEMES = new Set(['celestial']);
const ELO_FREE_THEME_IDS = Object.keys(ELO_THEME_CATALOG).filter(id => ELO_THEME_CATALOG[id].free);
const ELO_THEME_ROOT_VARS = ['--elo-primary','--elo-secondary','--elo-accent','--elo-bg','--elo-bg-2','--elo-surface','--elo-surface-2','--elo-surface-3','--elo-border','--elo-thread','--elo-glow','--elo-chat-me','--elo-chat-them'];
const ELO_CUSTOM_THEME_PRICE = CUSTOM_THEME_PRICE;
const ELO_CUSTOM_PARTICLES = {
    none: {name:'Sem partículas', icon:'○', price:CUSTOM_PARTICLE_PRICES.none, effect:null},
    hearts: {name:'Corações', icon:'♥', price:CUSTOM_PARTICLE_PRICES.hearts, effect:'custom-hearts'},
    petals: {name:'Pétalas', icon:'🌸', price:CUSTOM_PARTICLE_PRICES.petals, effect:'custom-petals'},
    stars: {name:'Estrelas', icon:'✦', price:CUSTOM_PARTICLE_PRICES.stars, effect:'custom-stars'},
    bubbles: {name:'Bolhas', icon:'○', price:CUSTOM_PARTICLE_PRICES.bubbles, effect:'custom-bubbles'},
    sparks: {name:'Faíscas', icon:'✧', price:CUSTOM_PARTICLE_PRICES.sparks, effect:'custom-sparks'}
};
const eloThemeKey = () => `elo_theme_${currentUser?.uid || 'device'}`;
const eloThemeOwnedKey = () => `elo_theme_owned_${currentUser?.uid || 'device'}`;
const eloCustomThemeKey = () => `elo_theme_custom_${currentUser?.uid || 'device'}`;
const eloCustomParticleOwnedKey = () => `elo_theme_custom_particles_${currentUser?.uid || 'device'}`;
export const eloChatAppearanceKey = () => `elo_chat_appearance_${currentUser?.uid || 'device'}`;
const colorMixHex = (hex, amount=0, fallback='#111827') => {
    const raw=hexSafe(hex,fallback).slice(1), n=parseInt(raw,16); let r=(n>>16)&255,g=(n>>8)&255,b=n&255;
    const target=amount<0?0:255, p=Math.min(1,Math.abs(amount));
    r=Math.round(r+(target-r)*p); g=Math.round(g+(target-g)*p); b=Math.round(b+(target-b)*p);
    return '#'+[r,g,b].map(v=>v.toString(16).padStart(2,'0')).join('');
};
const renderThemeFx = (id, customCfg = null) => {
    document.getElementById('elo-theme-fx')?.remove();
    let effect = null;
    let particleColor = null;
    if(id === 'custom'){
        const cfg = customCfg || (()=>{try{return JSON.parse(localStorage.getItem(eloCustomThemeKey())||'{}')}catch(_){return {}}})();
        const p = ELO_CUSTOM_PARTICLES[cfg.particle || 'none'];
        effect = p?.effect || null;
        particleColor = hexSafe(cfg.particleColor, cfg.primary || '#df334f');
    } else effect = ELO_THEME_CATALOG[id]?.effect || null;
    if(!effect || effect==='thread') return;
    const fx=document.createElement('div');
    fx.id='elo-theme-fx'; fx.className=`elo-theme-fx fx-${effect}`; fx.setAttribute('aria-hidden','true');
    if(particleColor) fx.style.setProperty('--elo-fx-color', particleColor);
    const count = effect==='sakura'?22 : effect==='blackhole'?46 : effect==='galaxy'?72 : effect==='moonlight'?18 : effect==='stars'?58 : effect==='fireflies'?24 : 24;
    const particles=Array.from({length:count},(_,i)=>`<i class="elo-space-particle" style="--i:${i};--x:${(i*37)%101};--y:${(i*53)%97};--d:${7+(i%8)*1.25}s;--delay:${-(i%11)*1.05}s;--size:${2+(i%4)}px"></i>`).join('');
    const comets=effect==='blackhole'?Array.from({length:5},(_,i)=>`<b class="elo-space-comet comet-${i+1}" style="--ci:${i};--cd:${16+i*4}s;--cDelay:${-i*6.4}s"><em></em></b>`).join(''):'';
    fx.innerHTML=(effect==='blackhole'?`<button type="button" class="elo-black-hole" data-click="reactCelestialBlackHole(event)" aria-label="Interagir com o buraco negro"><span class="elo-bh-lensing lens-back"></span><span class="elo-bh-accretion-glow"></span><span class="elo-bh-disk disk-back"></span><span class="elo-black-hole-core"><i></i></span><span class="elo-bh-photon-ring"></span><span class="elo-bh-disk disk-front"></span><span class="elo-bh-jet jet-a"></span><span class="elo-bh-jet jet-b"></span><span class="elo-bh-lensing lens-front"></span><span class="elo-black-hole-hint">toque para alterar a gravidade</span></button>`:'')+particles+comets;
    document.body.appendChild(fx);
};
window.reactCelestialBlackHole = () => false;


// Única definição de posse de temas (antes havia cinco cópias nos hotfixes).
// Akai e os temas padrão grátis são sempre do usuário.
const ownedThemes = () => { try { return new Set(['akai', ...JSON.parse(localStorage.getItem(eloThemeOwnedKey()) || '[]'), ...ELO_FREE_THEME_IDS]); } catch (_) { return new Set(['akai', ...ELO_FREE_THEME_IDS]); } };
const saveOwnedThemes = set => localStorage.setItem(eloThemeOwnedKey(), JSON.stringify([...set].filter(x=>x!=='akai')));
// Os temas grátis também ficam gravados na lista local, que a sincronização de aparência sobe para a nuvem.
const ensureFreeThemesOwned = () => {
    try {
        const current = JSON.parse(localStorage.getItem(eloThemeOwnedKey()) || '[]');
        const next = [...new Set([...current, ...ELO_FREE_THEME_IDS])];
        if (next.length !== current.length) localStorage.setItem(eloThemeOwnedKey(), JSON.stringify(next));
    } catch (_) {}
};

// V37 · Compras de aparência valem pela nuvem (userProfiles/{uid}.appearance).
// O localStorage vira apenas cache: reinstalar ou trocar de aparelho não perde nada.
const appearanceProfileRef = () => doc(db, 'userProfiles', currentUser.uid);
const readLocalSet = key => { try { return new Set(JSON.parse(localStorage.getItem(key) || '[]')); } catch (_) { return new Set(); } };
export const restoreCloudAppearanceEntitlements = async () => {
    if (!currentUser) return;
    try {
        const snap = await getDoc(appearanceProfileRef());
        const cloud = snap.exists() ? (snap.data().appearance || {}) : {};
        const localThemes = ownedThemes();
        const cloudThemes = new Set(Array.isArray(cloud.ownedThemes) ? cloud.ownedThemes : []);
        const localParticles = readLocalSet(eloCustomParticleOwnedKey());
        const cloudParticles = new Set(Array.isArray(cloud.customParticles) ? cloud.customParticles : []);
        const localCustom = localStorage.getItem(eloCustomThemeKey());

        // Nuvem → aparelho (união: nunca remove o que já existe aqui).
        const validEntitlementId = id => /^[a-z0-9_-]{1,40}$/i.test(String(id || ""));
        // Sem filtrar pelo catálogo: temas extras (red, blue, museum…) vivem nos hotfixes.
        const mergedThemes = new Set([...localThemes, ...cloudThemes].filter(validEntitlementId));
        saveOwnedThemes(mergedThemes);
        const mergedParticles = new Set([...localParticles, ...cloudParticles].filter(validEntitlementId));
        localStorage.setItem(eloCustomParticleOwnedKey(), JSON.stringify([...mergedParticles]));
        if (!localCustom && cloud.customTheme && typeof cloud.customTheme === 'object') {
            localStorage.setItem(eloCustomThemeKey(), JSON.stringify(cloud.customTheme));
        }

        // Aparelho → nuvem: recupera compras antigas que só existiam neste aparelho.
        const missingThemes = [...mergedThemes].filter(id => id !== 'akai' && !cloudThemes.has(id));
        const missingParticles = [...mergedParticles].filter(id => !cloudParticles.has(id));
        const patch = {};
        if (missingThemes.length) patch.ownedThemes = arrayUnion(...missingThemes);
        if (missingParticles.length) patch.customParticles = arrayUnion(...missingParticles);
        if (localCustom && !cloud.customThemeUnlocked) {
            patch.customThemeUnlocked = true;
            try { patch.customTheme = JSON.parse(localCustom); } catch (_) {}
        }
        if (Object.keys(patch).length) {
            await setDoc(appearanceProfileRef(), { appearance: { ...patch, syncedAt: Date.now() } }, { merge: true });
        }
    } catch (e) { console.warn('Restaurar compras de aparência:', e); }
};
window.eloRestoreAppearanceEntitlements = restoreCloudAppearanceEntitlements;
export const hexSafe = (v, fallback) => /^#[0-9a-f]{6}$/i.test(String(v||'')) ? v : fallback;
let eloThemePreviewState = null;
// Aplica só o visual (classes, variáveis de cor e efeitos). Limpa sempre o tema anterior,
// inclusive os temas padrão com paleta própria, para a prévia não misturar dois temas.
const setEloThemeVisual = (id = 'akai') => {
    if (ELO_DISABLED_THEMES.has(id)) id = 'akai';
    const root = document.documentElement;
    document.body.classList.remove(...Object.values(ELO_THEME_CATALOG).map(t=>t.className), 'elo-theme-custom');
    delete root.dataset.eloExtraTheme;
    ELO_THEME_ROOT_VARS.forEach(k=>root.style.removeProperty(k));
    if (id === 'custom') {
        let cfg={}; try { cfg=JSON.parse(localStorage.getItem(eloCustomThemeKey())||'{}'); } catch(_) {}
        document.body.classList.add('elo-theme-custom');
        const primary=hexSafe(cfg.primary,'#b4233f'), bg=hexSafe(cfg.background,'#130d10'), surface=hexSafe(cfg.surface,'#21161a'), thread=hexSafe(cfg.thread,cfg.primary||'#b4233f');
        root.style.setProperty('--elo-primary', primary);
        root.style.setProperty('--elo-secondary', colorMixHex(primary,-.35));
        root.style.setProperty('--elo-accent', colorMixHex(primary,.45));
        root.style.setProperty('--elo-bg', bg);
        root.style.setProperty('--elo-bg-2', colorMixHex(bg,.08));
        root.style.setProperty('--elo-surface', surface);
        root.style.setProperty('--elo-surface-2', colorMixHex(surface,.09));
        root.style.setProperty('--elo-surface-3', colorMixHex(surface,.16));
        root.style.setProperty('--elo-border', `${primary}44`);
        root.style.setProperty('--elo-thread', thread);
        root.style.setProperty('--elo-glow', `${primary}38`);
        root.style.setProperty('--elo-chat-me', primary);
        root.style.setProperty('--elo-chat-them', colorMixHex(surface,.08));
        renderThemeFx('custom', cfg);
    } else {
        const theme = ELO_THEME_CATALOG[id];
        document.body.classList.add(theme?.className || 'elo-theme-akai');
        if (theme?.palette) {
            const p = theme.palette;
            root.dataset.eloExtraTheme = id;
            Object.entries({'--elo-primary':p.primary,'--elo-secondary':p.secondary,'--elo-accent':p.accent,'--elo-bg':p.bg,'--elo-bg-2':p.bg2,'--elo-surface':p.surface,'--elo-surface-2':p.surface2,'--elo-surface-3':p.surface3,'--elo-border':p.border,'--elo-thread':p.thread,'--elo-glow':p.glow,'--elo-chat-me':p.chatMe,'--elo-chat-them':p.chatThem}).forEach(([k,v])=>root.style.setProperty(k,v));
        }
        renderThemeFx(id);
    }
    applyChatAppearance();
};
// Aplica e grava a escolha do usuário (sem argumento: reaplica a escolha salva).
window.applyEloTheme = (id = null) => {
    id = id || localStorage.getItem(eloThemeKey()) || 'akai';
    if (ELO_DISABLED_THEMES.has(id)) id = 'akai';
    if (ELO_THEME_CATALOG[id]?.free) ensureFreeThemesOwned();
    setEloThemeVisual(id);
    localStorage.setItem(eloThemeKey(), id);
};
// O tema salvo precisa estar na tela ao voltar para o app (bfcache/aba em segundo plano).
export const reapplyPersistedTheme = () => {
    if (!currentUser?.uid || eloThemePreviewState) return;
    const selected = localStorage.getItem(eloThemeKey()) || 'akai';
    const className = selected === 'custom' ? 'elo-theme-custom' : ELO_THEME_CATALOG[selected]?.className;
    if (!className || !document.body.classList.contains(className)) window.applyEloTheme(selected);
};
const removeEloThemePreviewDock = () => {
    document.getElementById('elo-theme-preview-dock')?.remove();
    document.body.classList.remove('elo-theme-previewing');
};
// Sair da prévia restaura exatamente o tema anterior (inclusive temas padrão e "Meu tema").
window.exitEloThemePreview = () => {
    const restore = eloThemePreviewState?.restore || localStorage.getItem(eloThemeKey()) || 'akai';
    eloThemePreviewState = null;
    removeEloThemePreviewDock();
    setEloThemeVisual(restore);
    setTimeout(() => openThemeStudioV2(), 70);
};
const renderEloThemePreviewDock = () => {
    removeEloThemePreviewDock();
    if(!eloThemePreviewState) return;
    const theme=ELO_THEME_CATALOG[eloThemePreviewState.id];
    if(!theme) return;
    const dock=document.createElement('div');
    dock.id='elo-theme-preview-dock';
    dock.innerHTML=`<div><span>${theme.icon}</span><p><small>PRÉVIA · não foi comprado</small><b>${theme.name}</b></p></div><div class="elo-theme-preview-actions"><button type="button" data-click="exitEloThemePreview()">Sair</button><button type="button" class="is-buy" data-click="buyPreviewedEloTheme()">Comprar · ${theme.price} 🪙</button></div>`;
    document.body.appendChild(dock);
    document.body.classList.add('elo-theme-previewing');
};
// A prévia vale só para temas premium da base (os temas padrão são grátis).
window.previewEloTheme = id => {
    const theme=ELO_THEME_CATALOG[id]; if(!theme || theme.free || ELO_DISABLED_THEMES.has(id)) return;
    const restore=eloThemePreviewState?.restore || localStorage.getItem(eloThemeKey()) || 'akai';
    eloThemePreviewState={id,restore};
    setEloThemeVisual(id);
    closeThemeStudioV2();
    closeGenericModal();
    renderEloThemePreviewDock();
    showToast(`👁 Prévia ${theme.name}: navegue pelo Elo antes de decidir.`, 'success');
};
window.buyPreviewedEloTheme = async () => {
    const id=eloThemePreviewState?.id; if(!id) return;
    await window.selectEloTheme(id);
};
// Escolhe (e, se preciso, compra pelo Worker) um tema. O Studio fecha depois da escolha.
window.selectEloTheme = async id => {
    if (ELO_DISABLED_THEMES.has(id)) return false;
    const theme=ELO_THEME_CATALOG[id]; if(!theme)return;
    const owned=ownedThemes();
    if(!owned.has(id) && theme.price>0){
        const coins=getSpendableCoins(coupleData,currentUser.uid);
        if(coins<theme.price)return showToast(`Você precisa de ${theme.price} Elo Coins para desbloquear ${theme.name}.`,'error');
        try{
            const server=await callEconomy('theme.buy',{themeId:id});
            owned.add(id); saveOwnedThemes(owned); showToast(server.alreadyOwned?`${theme.icon} ${theme.name} já era seu — restaurado!`:`${theme.icon} Tema ${theme.name} desbloqueado!`,'success');
        }catch(e){return showToast(e?.code==='insufficient_funds'?`Você precisa de ${theme.price} Elo Coins para desbloquear ${theme.name}.`:e?.code==='worker_outdated'?e.message:'Não foi possível desbloquear o tema.','error');}
    }
    eloThemePreviewState=null; removeEloThemePreviewDock(); applyEloTheme(id); closeThemeStudioV2(); closeGenericModal(); updateUI();
    setTimeout(pushAppearanceIfChanged, 80);
};
window.updateCustomThemeDraft = () => {
    const card=document.getElementById('elo-custom-live-preview'); if(!card) return;
    const primary=document.getElementById('elo-theme-primary')?.value||'#b4233f', background=document.getElementById('elo-theme-background')?.value||'#130d10', surface=document.getElementById('elo-theme-surface')?.value||'#21161a', thread=document.getElementById('elo-theme-thread')?.value||primary;
    const particle=document.getElementById('elo-theme-particle')?.value||'none', particleColor=document.getElementById('elo-theme-particle-color')?.value||primary;
    card.style.setProperty('--draft-primary',primary);card.style.setProperty('--draft-bg',background);card.style.setProperty('--draft-surface',surface);card.style.setProperty('--draft-thread',thread);card.style.setProperty('--draft-particle',particleColor);
    const fx=card.querySelector('.elo-custom-preview-particles');
    if(fx){fx.className=`elo-custom-preview-particles preview-${particle}`;fx.style.setProperty('--draft-particle',particleColor);fx.innerHTML=particle==='none'?'':Array.from({length:12},(_,i)=>`<i style="--i:${i};--x:${(i*31)%100};--delay:${-(i%7)*.55}s"></i>`).join('');}
    const owned=(()=>{try{return new Set(JSON.parse(localStorage.getItem(eloCustomParticleOwnedKey())||'[]'))}catch(_){return new Set()}})();
    const note=document.getElementById('elo-custom-particle-price'), price=ELO_CUSTOM_PARTICLES[particle]?.price||0;
    if(note) note.textContent=particle==='none'||owned.has(particle)?'Já disponível':`+ ${price} Elo Coins`;
};
window.openCustomThemeCreator = () => {
    let cfg={primary:'#b4233f',background:'#130d10',surface:'#21161a',thread:'#d52c49',particle:'none',particleColor:'#ffd0dc'};try{cfg={...cfg,...JSON.parse(localStorage.getItem(eloCustomThemeKey())||'{}')}}catch(_){}
    const exists=!!localStorage.getItem(eloCustomThemeKey());
    const owned=(()=>{try{return new Set(JSON.parse(localStorage.getItem(eloCustomParticleOwnedKey())||'[]'))}catch(_){return new Set()}})();
    const particleOptions=Object.entries(ELO_CUSTOM_PARTICLES).map(([id,p])=>`<option value="${id}" ${cfg.particle===id?'selected':''}>${p.icon} ${p.name}${p.price&&!owned.has(id)?` · +${p.price} 🪙`:''}</option>`).join('');
    openGenericModal(`<div class="space-y-4 elo-theme-studio"><div><p class="elo-kicker">🎨 Seu próprio Elo</p><h3>Crie seu tema</h3><p>${exists?'Edite suas cores sem custo.':`A criação custa <b>${ELO_CUSTOM_THEME_PRICE} Elo Coins</b>.`} Partículas animadas são opcionais e, depois de compradas, ficam liberadas.</p></div><div class="elo-theme-color-grid">${[['primary','Cor principal'],['background','Fundo'],['surface','Cards'],['thread','Fio do Elo']].map(([k,l])=>`<label><span>${l}</span><input id="elo-theme-${k}" type="color" value="${hexSafe(cfg[k],'#b4233f')}" data-input="updateCustomThemeDraft()"></label>`).join('')}</div><div class="elo-custom-animation-box"><div><p class="elo-chat-setting-title">✨ Tema animado</p><small>Escolha o que flutua pela Home.</small></div><label><span>Partícula</span><select id="elo-theme-particle" data-change="updateCustomThemeDraft()">${particleOptions}</select></label><label><span>Cor da partícula</span><input id="elo-theme-particle-color" type="color" value="${hexSafe(cfg.particleColor,cfg.primary)}" data-input="updateCustomThemeDraft()"></label><b id="elo-custom-particle-price"></b></div><div id="elo-custom-live-preview" class="elo-theme-preview elo-custom-live-preview"><div class="elo-custom-preview-particles"></div><div class="elo-custom-preview-top"><i class="ph-fill ph-heart"></i><b>Seu Elo</b><span>∞</span></div><div class="elo-custom-preview-thread"><span></span><i class="ph-fill ph-heart"></i><span></span></div><div class="elo-custom-preview-card"><strong>Um cantinho só de vocês</strong><small>Fundo, cards, botões, fio e partículas respondem ao vivo.</small><button>Mensagem de exemplo</button></div></div><button data-click="saveCustomEloTheme()" class="elo-primary-action">${exists?'Salvar alterações':`Criar por ${ELO_CUSTOM_THEME_PRICE} 🪙`}</button><button data-click="closeGenericModal();setTimeout(openThemeStudio,80)" class="elo-secondary-action">Voltar</button></div>`);
    requestAnimationFrame(updateCustomThemeDraft);
};
window.saveCustomEloTheme = async () => {
    const existing=localStorage.getItem(eloCustomThemeKey()), particle=document.getElementById('elo-theme-particle')?.value||'none';
    const cfg={primary:document.getElementById('elo-theme-primary')?.value,background:document.getElementById('elo-theme-background')?.value,surface:document.getElementById('elo-theme-surface')?.value,thread:document.getElementById('elo-theme-thread')?.value,particle,particleColor:document.getElementById('elo-theme-particle-color')?.value};
    const owned=(()=>{try{return new Set(JSON.parse(localStorage.getItem(eloCustomParticleOwnedKey())||'[]'))}catch(_){return new Set()}})();
    const particlePrice=particle==='none'||owned.has(particle)?0:Number(ELO_CUSTOM_PARTICLES[particle]?.price||0), total=(existing?0:ELO_CUSTOM_THEME_PRICE)+particlePrice;
    if(total>0&&getSpendableCoins(coupleData,currentUser.uid)<total)return showToast(`Você precisa de ${total} Elo Coins para salvar esta criação.`,'error');
    // V37 · O servidor decide quanto cobrar (base + partícula) pelo que já está na nuvem.
    let server;
    try{server=await callEconomy('theme.custom',{cfg});}
    catch(e){return showToast(e?.code==='insufficient_funds'?'Elo Coins insuficientes para esta criação.':e?.code==='worker_outdated'?e.message:'Não foi possível concluir a criação do tema.','error');}
    if(particle!=='none'){owned.add(particle);localStorage.setItem(eloCustomParticleOwnedKey(),JSON.stringify([...owned]));}
    const charged=Number(server.charged||0);
    localStorage.setItem(eloCustomThemeKey(),JSON.stringify({...cfg,...(server.cfg||{})}));applyEloTheme('custom');closeGenericModal();updateUI();
    showToast(charged?`🎨 Tema salvo! ${charged} Elo Coins utilizados.`:'🎨 Seu tema foi atualizado!','success');
};
// Studio de Temas (V2, V36.11.16+): único seletor de temas. Fica por cima do perfil, sem fechá-lo.
const closeThemeStudioV2 = () => document.getElementById('elo-theme-studio-v2')?.remove();
window.closeThemeStudioV2 = closeThemeStudioV2;
export const openThemeStudioV2 = () => {
    closeThemeStudioV2();
    const current=localStorage.getItem(eloThemeKey())||'akai', owned=ownedThemes(), hasCustom=!!localStorage.getItem(eloCustomThemeKey());
    const rows=Object.entries(ELO_THEME_CATALOG).filter(([id])=>!ELO_DISABLED_THEMES.has(id)).map(([id,t])=>{
        const isOwned=owned.has(id), locked=!isOwned&&t.price>0;
        const label=id===current?'Usando':isOwned?'Usar':t.price?`${t.price} 🪙`:'Grátis';
        return `<button type="button" class="elo-ts-row ${id===current?'is-current':''} ${locked?'is-premium-locked':''}" data-theme-id="${id}"><span class="ico">${t.icon}</span><span class="txt"><b>${t.name}</b><small>${locked?'Tema premium':'Tema disponível'}</small></span><em>${label}</em></button>`;
    }).join('');
    const myTheme=hasCustom?`<button type="button" class="elo-ts-row ${current==='custom'?'is-current':''}" data-my-theme="1"><span class="ico">🎨</span><span class="txt"><b>Meu tema</b><small>Sua criação personalizada.</small></span><em>${current==='custom'?'Usando':'Usar'}</em></button>`:'';
    const overlay=document.createElement('div');
    overlay.id='elo-theme-studio-v2';
    overlay.innerHTML=`<div class="elo-ts-panel"><div class="elo-ts-head"><div><h3>Temas do Elo</h3><p>Troque quantas vezes quiser sem reiniciar o app.</p></div><button class="elo-ts-close" type="button" aria-label="Fechar">✕</button></div><div class="elo-ts-grid">${rows}${myTheme}</div><button type="button" class="elo-ts-custom">🎨 Criar / editar meu tema</button></div>`;
    // Premium bloqueado: "Testar" e "Comprar" dentro da linha. Entram pelo DOM porque o
    // parser de HTML não aceita <button> dentro de <button>.
    overlay.querySelectorAll('.elo-ts-row.is-premium-locked').forEach(row=>{
        const id=row.dataset.themeId, em=row.querySelector('em'), price=em?.textContent||'Comprar';
        em?.remove();
        const actions=document.createElement('span');
        actions.className='elo-ts-premium-actions';
        actions.innerHTML=`<button type="button" class="elo-ts-test" data-preview-theme="${id}"><i class="ph-bold ph-eye"></i> Testar</button><button type="button" class="elo-ts-buy" data-buy-theme="${id}">${price}</button>`;
        row.appendChild(actions);
    });
    overlay.addEventListener('click',async e=>{
        if(e.target===overlay||e.target.closest('.elo-ts-close'))return closeThemeStudioV2();
        if(e.target.closest('.elo-ts-custom')){closeThemeStudioV2();window.openCustomThemeCreator();return;}
        const preview=e.target.closest('[data-preview-theme]');
        if(preview){window.previewEloTheme(preview.dataset.previewTheme);return;}
        const buy=e.target.closest('[data-buy-theme]');
        if(buy){
            const id=buy.dataset.buyTheme;
            buy.disabled=true;
            try{await window.selectEloTheme(id);}catch(err){console.error('[Elo] comprar tema premium',err);}
            if(!ownedThemes().has(id))buy.disabled=false;
            return;
        }
        if(e.target.closest('[data-my-theme]')){
            closeThemeStudioV2();
            if(current!=='custom'){applyEloTheme('custom');updateUI();}
            return;
        }
        const row=e.target.closest('[data-theme-id]');
        if(!row||row.classList.contains('is-premium-locked'))return;
        const id=row.dataset.themeId;
        if(!id||id===localStorage.getItem(eloThemeKey()))return;
        row.disabled=true;
        try{await window.selectEloTheme(id);}catch(err){console.error('[Elo] aplicar tema',err);}finally{row.disabled=false;}
    });
    document.body.appendChild(overlay);
};
window.openThemeStudioV2 = openThemeStudioV2;
window.openThemeStudio = openThemeStudioV2;
