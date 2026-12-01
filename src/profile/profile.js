// Modal de perfil: dados, foto do Google e nível.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { db } from '../core/firebase.js';
import { ensureProfileLayout, isLowEndDevice, markInteractionBusy } from '../ui/fluidity.js';
import { doc, updateDoc } from 'firebase/firestore';
import { getUserLevelInfo } from '../core/progress.js';
import { openThemeStudioV2 } from '../themes/themes.js';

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
            levelCard.className = 'mx-5 mt-4 rounded-2xl border border-purple-500/20 bg-purple-500/10 p-4';
            profileContent.prepend(levelCard);
        }
        levelCard.innerHTML = `<div class="flex items-center justify-between"><div><p class="text-[9px] uppercase tracking-widest font-black text-purple-300">Sua progressão</p><p class="font-black text-white mt-1">Nível ${levelInfo.level} · ${levelInfo.title}</p></div><div class="text-right"><p class="text-xs font-black text-cyan-300">${levelInfo.xp.toLocaleString('pt-BR')} XP</p><p class="text-[9px] text-slate-400">${levelInfo.next ? `${levelInfo.remaining} para o próximo` : 'Nível máximo'}</p></div></div><div class="h-2 bg-slate-950 rounded-full overflow-hidden mt-3"><div class="h-full bg-gradient-to-r from-cyan-400 to-purple-500 rounded-full" style="width:${levelInfo.progress}%"></div></div>`;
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
        placeholder.textContent = (myData.name || 'E').charAt(0).toUpperCase();
    }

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
window.saveProfile = async () => {
    const name = document.getElementById('edit-name').value.trim() || 'Eu';
    const config = getCharacterConfigFromUI();

    try {
        await updateDoc(doc(db, 'relationships', coupleId), {
            [`users.${currentUser.uid}.name`]: name,
            [`users.${currentUser.uid}.character`]: config,
            [`users.${currentUser.uid}.photoUrl`]: document.getElementById('profile-photo-img').dataset.base64 || currentUser?.photoURL || ''
        });
        closeProfileModal();
        showToast("Seu personagem foi atualizado! ✨", "success");
    } catch (err) {
        console.error(err);
        showToast("Não foi possível salvar o personagem.", "error");
    }
};
