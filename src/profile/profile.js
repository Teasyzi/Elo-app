// Modal de perfil: dados, foto do Google e nível.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { db } from '../core/firebase.js';
import { ensureProfileLayout, isLowEndDevice, markInteractionBusy } from '../ui/fluidity.js';
import { doc, updateDoc } from 'firebase/firestore';
import { getUserLevelInfo } from '../core/progress.js';
import { openThemeStudioV2 } from '../themes/themes.js';
import { escapeHTML } from '../ui/html.js';
import { characterToSave } from './avatar-options.js';

window.useGoogleProfilePhoto = () => {
    const photoUrl = currentUser?.photoURL || '';
    if (!photoUrl) return showToast('Sua conta Google não possui uma foto de perfil.', 'error');
    const imgEl = document.getElementById('profile-photo-img');
    const placeholder = document.getElementById('profile-photo-placeholder');
    imgEl.src = photoUrl;
    imgEl.dataset.base64 = photoUrl;
    imgEl.dataset.source = 'google';
    imgEl.classList.remove('hidden');
    placeholder.classList.add('hidden');
    showToast('Foto do Google aplicada ao seu perfil! 📸', 'success');
};

window.openProfileModal = () => {
    markInteractionBusy(isLowEndDevice ? 280 : 210);
    requestAnimationFrame(ensureProfileLayout);
    if (!coupleData || !coupleData.users[currentUser.uid]) return;
    const myData = coupleData.users[currentUser.uid];
    const levelInfo = getUserLevelInfo(coupleData, currentUser.uid);
    document.getElementById('edit-name').value = myData.name || 'Eu';
    const profileContent = document.querySelector('#profile-modal .overflow-y-auto') || document.querySelector('#profile-modal > div > div');
    if (profileContent) {
        let levelCard = document.getElementById('profile-level-card');
        if (!levelCard) {
            levelCard = document.createElement('div');
            levelCard.id = 'profile-level-card';
            profileContent.prepend(levelCard);
        }
        // V37 · Etapa 5 (design): cartão com o personagem, o nome e o nível no topo do perfil.
        levelCard.className = 'elo-profile-hero';
        levelCard.innerHTML = `
            <div class="elo-profile-hero-avatar" id="profile-hero-avatar">${window.renderAvatar?.(myData.character, currentUser.uid) || ''}</div>
            <div class="elo-profile-hero-info">
                <p class="elo-profile-hero-kicker">Seu perfil</p>
                <h4 id="profile-hero-name">${escapeHTML(myData.name || 'Você')}</h4>
                <p class="elo-profile-hero-level">Nível ${levelInfo.level} · ${escapeHTML(levelInfo.title)}</p>
                <div class="elo-profile-hero-xp"><div style="width:${levelInfo.progress}%"></div></div>
                <small>${levelInfo.xp.toLocaleString('pt-BR')} XP · ${levelInfo.next ? `faltam ${levelInfo.remaining} para o próximo` : 'nível máximo ✨'}</small>
            </div>`;
        if (!document.getElementById('profile-theme-button')) { const themeBtn=document.createElement('button'); themeBtn.id='profile-theme-button'; themeBtn.type='button'; themeBtn.className='elo-profile-theme-button'; themeBtn.innerHTML='<span>🎨</span><span><b>Temas do Elo</b><small>Personalize seu app com Elo Coins</small></span><i class="ph-bold ph-caret-right"></i>'; themeBtn.onclick=()=>openThemeStudioV2(); levelCard.after(themeBtn); }
    }

    const imgEl = document.getElementById('profile-photo-img');
    const placeholder = document.getElementById('profile-photo-placeholder');

    const googlePhotoUrl = currentUser?.photoURL || '';
    const profilePhotoUrl = myData.photoUrl || googlePhotoUrl;
    if (profilePhotoUrl) {
        imgEl.src = profilePhotoUrl;
        imgEl.dataset.base64 = profilePhotoUrl;
        imgEl.dataset.source = myData.photoUrl ? 'profile' : 'google';
        imgEl.classList.remove('hidden');
        placeholder.classList.add('hidden');
    } else {
        imgEl.src = '';
        imgEl.dataset.base64 = '';
        imgEl.dataset.source = '';
        imgEl.classList.add('hidden');
        placeholder.classList.remove('hidden');
    }
    // Sem foto (ou foto que não carrega): mostra o personagem, não a inicial.
    imgEl.referrerPolicy = 'no-referrer';
    imgEl.onerror = () => { imgEl.classList.add('hidden'); placeholder.classList.remove('hidden'); };
    placeholder.innerHTML = window.renderAvatar?.(myData.character, currentUser.uid) || escapeHTML((myData.name || 'E').charAt(0).toUpperCase());
    placeholder.classList.add('elo-profile-photo-avatar');
    characterChanged = false;
    setProfileDirty(false);
    watchProfileChanges();

    const char = myData.character;
    if (char && char.provider === 'dicebear') {
        const styleEl = document.getElementById('db-style');
        if(styleEl) styleEl.value = char.style || 'avataaars';
        
        window.currentAvatarSeed = char.seed || currentUser?.uid || 'elo-seed';
        
        updateAvatarFields(char.options); 
    } else {
        window.currentAvatarSeed = currentUser?.uid || 'elo-seed';
        updateAvatarFields();
    }

    const profileModal=document.getElementById('profile-modal');
    profileModal.classList.add('elo-profile-opening');
    profileModal.classList.remove('hidden');
    requestAnimationFrame(()=>requestAnimationFrame(()=>profileModal.classList.remove('elo-profile-opening')));
};

window.closeProfileModal = () => { markInteractionBusy(120); document.getElementById('profile-modal').classList.add('hidden'); };
// "Salvar" só acende quando algo mudou (nome, foto ou personagem).
const profileSaveButton = () => document.querySelector('#profile-modal [data-click="saveProfile()"]');
const setProfileDirty = dirty => {
    const btn = profileSaveButton();
    if (!btn) return;
    btn.classList.add('elo-profile-save');
    btn.classList.toggle('is-dirty', !!dirty);
    btn.textContent = dirty ? 'Salvar alterações' : 'Nada para salvar';
};
let profileWatching = false;
let characterChanged = false;
const watchProfileChanges = () => {
    if (profileWatching) return;
    const modal = document.getElementById('profile-modal');
    if (!modal) return;
    profileWatching = true;
    const refreshHero = () => setTimeout(() => {
        const hero = document.getElementById('profile-hero-avatar');
        const preview = document.getElementById('character-preview');
        if (hero && preview?.innerHTML) hero.innerHTML = preview.innerHTML;
        const name = document.getElementById('edit-name')?.value.trim();
        const heroName = document.getElementById('profile-hero-name');
        if (heroName && name) heroName.textContent = name;
    }, 60);
    const mark = e => {
        const target = e.target;
        const action = target.closest?.('[data-click="randomizeCharacter()"], [data-click="resetCharacter()"], [data-click="useGoogleProfilePhoto()"], .elo-profile-photo-stack button');
        const field = target.closest?.('#dynamic-avatar-fields [data-avatar-option], #edit-name, #photo-upload');
        if (e.type === 'click' ? !action : !field) return;
        if (field ? field.matches('[data-avatar-option]') : action.matches('[data-click="randomizeCharacter()"], [data-click="resetCharacter()"]')) characterChanged = true;
        setProfileDirty(true);
        refreshHero();
    };
    modal.addEventListener('input', mark);
    modal.addEventListener('change', mark);
    modal.addEventListener('click', mark);
};

window.saveProfile = async () => {
    if (!profileSaveButton()?.classList.contains('is-dirty')) return closeProfileModal();
    const name = document.getElementById('edit-name').value.trim() || 'Eu';
    const character = characterToSave({
        changed: characterChanged,
        ready: !!document.querySelector('#dynamic-avatar-fields [data-avatar-option]'),
        config: getCharacterConfigFromUI()
    });

    try {
        await updateDoc(doc(db, 'relationships', coupleId), {
            [`users.${currentUser.uid}.name`]: name,
            ...(character && { [`users.${currentUser.uid}.character`]: character }),
            [`users.${currentUser.uid}.photoUrl`]: document.getElementById('profile-photo-img').dataset.base64 || currentUser?.photoURL || ''
        });
        closeProfileModal();
        showToast(character ? "Seu personagem foi atualizado! ✨" : "Perfil atualizado! ✨", "success");
    } catch (err) {
        console.error(err);
        showToast("Não foi possível salvar o perfil.", "error");
    }
};
