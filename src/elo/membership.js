// Criação, entrada e restauração do vínculo do casal.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { db } from '../core/firebase.js';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { setupSync } from '../core/sync.js';
import { callEloLifecycle } from '../core/worker-client.js';
import { normalizeEloJoinCode, isValidEloJoinCode } from './invite.js';

export const defaultCharacter = () => ({
    skin: 'fcd34d', face: 'round', eyes: 'normal', mouth: 'smile',
    hair: 'spiky', hairColor: '0f172a', shirt: 'tshirt', shirtColor: '3b82f6', facialHairVariant: 'none', facialHairProbability: '0',
    pants: 'jeans', pantsColor: '1e293b', accessory: 'none'
});


const eloInviteRef = code => doc(db, 'eloInvites', String(code));

const buildEloUserState = (uid, name) => ({
    name,
    photoUrl: currentUser?.photoURL || '',
    character: defaultCharacter(),
    checkedInToday: false,
    lastCheckInDate: '',
    typing: false,
    lastSeen: Date.now(),
    coins: 50,
    xp: 0
});

const saveUserProfile = async (uid, code, name, extra = {}) => {
    if (!uid || !code) return;
    try {
        await setDoc(doc(db, 'userProfiles', uid), {
            uid, coupleId: code, name: name || 'Eu', updatedAt: serverTimestamp(),
            displayName: extra.displayName || currentUser?.displayName || '',
            email: extra.email || currentUser?.email || '',
            photoUrl: extra.photoUrl || currentUser?.photoURL || ''
        }, { merge: true });
    } catch (e) { console.warn('Não foi possível salvar o perfil do usuário:', e); }
};

const ensureEloInvite = async (uid, code) => {
    // Só Elos antigos (ID = código de 4 dígitos). Elos novos têm o convite criado pelo Worker.
    if (!uid || !code || uid === 'anonymous' || !/^\d{4}$/.test(String(code))) return false;
    try {
        const inviteRef = eloInviteRef(code);
        const existingInvite = await getDoc(inviteRef);
        if (existingInvite.exists()) return true;

        const relationshipSnap = await getDoc(doc(db, 'relationships', code));
        if (!relationshipSnap.exists()) return false;
        const relationship = relationshipSnap.data() || {};
        const users = relationship.users || {};
        if (!users[uid]) return false;

        await setDoc(inviteRef, {
            relationshipId: String(code),
            createdBy: uid,
            status: 'open',
            createdAt: serverTimestamp()
        });
        return true;
    } catch (e) {
        console.warn('Não foi possível preparar o convite do Elo:', e);
        return false;
    }
};

export const restoreCoupleFromProfile = async (uid) => {
    if (!uid || uid === 'anonymous') return false;
    try {
        const profile = await getDoc(doc(db, 'userProfiles', uid));
        if (!profile.exists()) return false;

        const data = profile.data();
        if (!data.coupleId) return false;

        // V35: não fazemos um GET do relacionamento aqui e outro logo depois no onSnapshot.
        // O listener principal valida a existência/participação e economiza uma viagem de rede no login.
        localStorage.setItem('elo_coupleId', data.coupleId);
        coupleId = data.coupleId;
        // O membro atual pode recriar o convite de forma segura caso uma migração
        // antiga ainda não tenha criado eloInvites/{code}. Falha aqui não bloqueia o login.
        ensureEloInvite(uid, data.coupleId).catch(() => {});

        const input = document.getElementById('user-name');
        if (input && data.name) input.value = data.name;
        return true;
    } catch (e) {
        console.warn('Não foi possível restaurar o Elo da conta:', e);
        return false;
    }
};

window.createElo = async () => {
    if (!currentUser || currentUser.isAnonymous) {
        return showToast('Entre com sua conta Google antes de criar um Elo.', 'error');
    }
    const name = document.getElementById('user-name')?.value.trim() || currentUser.displayName || 'Eu';
    document.getElementById('loading-screen').classList.remove('hidden');
    try {
        // V37 · O servidor gera o código, cria o Elo, o convite e vincula o perfil.
        const { coupleId: code } = await callEloLifecycle('elo.create', { name, character: defaultCharacter() }, { needsCouple: false });
        localStorage.setItem('elo_coupleId', code);
        coupleId = code;
        setupSync();
        setTimeout(openProfileModal, 700);
    } catch (err) {
        console.error('Criar Elo:', err);
        showToast(err?.message || 'Não foi possível criar o Elo.', 'error');
    } finally { document.getElementById('loading-screen').classList.add('hidden'); }
};

window.joinElo = async (directCode = '') => {
    if (!currentUser || currentUser.isAnonymous) return showToast('Entre com sua conta Google primeiro.', 'error');

    const name = document.getElementById('user-name')?.value.trim() || currentUser.displayName || 'Eu';
    const source = directCode || document.getElementById('elo-code')?.value || '';
    const code = normalizeEloJoinCode(source);

    if (!isValidEloJoinCode(code)) {
        const input = document.getElementById('elo-code');
        if (input) {
            input.value = code;
            input.focus({preventScroll:true});
        }
        return showToast('Digite o código do convite (6 letras e números, ou os 4 dígitos de um Elo antigo).', 'info');
    }

    document.getElementById('loading-screen').classList.remove('hidden');
    try {
        // V37 · O servidor confere convite, vagas e vínculo atual, e entra no Elo.
        const { coupleId: relationshipId } = await callEloLifecycle('elo.join', { code, name, character: defaultCharacter() }, { needsCouple: false });
        localStorage.setItem('elo_coupleId', relationshipId);
        coupleId = relationshipId;
        setupSync();
        setTimeout(openProfileModal, 700);
    } catch (err) {
        console.error('Entrar no Elo:', err);
        showToast(err?.message || 'Não foi possível entrar no Elo.', 'error');
    } finally { document.getElementById('loading-screen').classList.add('hidden'); }
};
