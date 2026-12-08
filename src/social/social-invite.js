// Convite de amizade (V37 · Etapa 5): link, QR code e o fluxo "?amigo=CÓDIGO".
// - O link abre o site público. Quem ainda não tem conta entra com Google e cria/entra no Elo;
//   o código fica guardado no aparelho e, quando o Elo estiver completo, o app pergunta se
//   quer mandar o pedido de amizade.
// - O QR code é gerado no aparelho (qrcode-generator, carregado só quando abre a tela).

import { db } from '../core/firebase.js';
import { doc, getDoc } from 'firebase/firestore';
import { callSocial } from '../core/worker-client.js';
import { escapeHTML } from '../ui/html.js';
import { getSocialFriends, normalizeSocialCode } from './social.js';

export const SOCIAL_INVITE_BASE = 'https://teasyzi.github.io/Elo-app/';
const PENDING_KEY = 'elo_pending_friend_code';

export const friendInviteUrl = code => `${SOCIAL_INVITE_BASE}?amigo=${encodeURIComponent(normalizeSocialCode(code))}`;
const myCode = () => normalizeSocialCode(coupleData?.social?.code || '');

// ---------- Código vindo do link ----------
const readPending = () => { try { return normalizeSocialCode(localStorage.getItem(PENDING_KEY) || ''); } catch (_) { return ''; } };
const clearPending = () => { try { localStorage.removeItem(PENDING_KEY); } catch (_) {} };
const showInviteBanner = () => {
    const el = document.getElementById('elo-invite-banner');
    if (el) el.classList.toggle('hidden', readPending().length !== 6);
};

// Roda ao carregar o app: guarda o código e limpa a barra de endereço.
(() => {
    try {
        const url = new URL(window.location.href);
        const code = normalizeSocialCode(url.searchParams.get('amigo') || '');
        if (code.length === 6) localStorage.setItem(PENDING_KEY, code);
        if (url.searchParams.has('amigo')) {
            url.searchParams.delete('amigo');
            window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
        }
    } catch (_) {}
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showInviteBanner, { once: true });
    else showInviteBanner();
})();

// Chamado quando o Elo fica completo (sync.js). Pergunta uma vez por código.
let askingFor = '';
export const checkPendingFriendInvite = async () => {
    const code = readPending();
    showInviteBanner();
    if (code.length !== 6 || askingFor === code || !coupleId) return;
    if (Object.keys(coupleData?.users || {}).length < 2 || myCode().length !== 6) return; // espera o Elo ficar completo
    if (code === myCode() || getSocialFriends().some(f => normalizeSocialCode(f.code) === code)) { clearPending(); showInviteBanner(); return; }
    if (Object.values(coupleData?.social?.friendRequestsOutgoing || {}).some(r => normalizeSocialCode(r?.code) === code)) { clearPending(); showInviteBanner(); return; }
    askingFor = code;
    let name = '';
    try {
        const snap = await getDoc(doc(db, 'socialProfiles', code));
        name = snap.exists() ? String(snap.data()?.displayName || '') : '';
        if (!snap.exists()) { clearPending(); showInviteBanner(); showToast('O link de amizade não é mais válido.', 'info'); return; }
    } catch (_) {}
    openGenericModal(`
        <div class="elo-friend-profile">
            <div class="elo-friend-hero">
                <span class="elo-invite-emoji">🤝</span>
                <h3>${escapeHTML(name || 'Um Elo')} quer ser amigo de vocês</h3>
                <p>Código #${escapeHTML(code)}</p>
            </div>
            <p class="elo-privacy-note">Vocês vão poder ver o cartão um do outro, reagir no mural e conversar entre casais.</p>
            <div class="elo-friend-actions">
                <button class="is-primary" data-click="confirmPendingFriendInvite()"><i class="ph-bold ph-user-plus"></i> Adicionar</button>
                <button data-click="dismissPendingFriendInvite()">Agora não</button>
            </div>
        </div>`);
};
window.confirmPendingFriendInvite = async () => {
    const code = readPending();
    closeGenericModal();
    clearPending();
    showInviteBanner();
    if (code.length === 6) await sendFriendRequestByCode(code);
};
window.dismissPendingFriendInvite = () => { clearPending(); showInviteBanner(); closeGenericModal(); };

export const sendFriendRequestByCode = async code => {
    try {
        const server = await callSocial('social.request', { code });
        showToast(server.becameFriends ? `Agora vocês e ${server.displayName} são Elos amigos! ❤️` : `Pedido enviado para ${server.displayName}! 🤝`, 'success');
        return true;
    } catch (e) {
        const tone = ['already_friends', 'self', 'target_incomplete'].includes(e?.code) ? 'info' : 'error';
        showToast(e.message || 'Não foi possível enviar o pedido agora.', tone);
        return false;
    }
};

// ---------- Tela "Adicionar amigos" ----------
let qrLib = null;
const loadQr = async () => {
    if (!qrLib) qrLib = (await import('qrcode-generator')).default;
    return qrLib;
};
const renderQr = async () => {
    const box = document.getElementById('elo-invite-qr');
    if (!box || myCode().length !== 6) return;
    try {
        const qrcode = await loadQr();
        const qr = qrcode(0, 'M');
        qr.addData(friendInviteUrl(myCode()));
        qr.make();
        box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true, alt: 'QR code de amizade' });
    } catch (e) {
        console.warn('QR de amizade:', e);
        box.innerHTML = '<span>Não foi possível gerar o QR agora.</span>';
    }
};

window.openAddFriend = () => {
    const code = myCode();
    openGenericModal(`
        <div class="elo-friend-profile elo-invite">
            <p class="elo-friend-label">Adicionar amigos</p>
            ${code ? `
            <div class="elo-invite-card">
                <div id="elo-invite-qr" class="elo-invite-qr"><i class="ph-bold ph-spinner-gap animate-spin"></i></div>
                <p class="elo-invite-hint">Peça para o outro casal apontar a câmera do celular. Se eles ainda não têm o Elo, o link abre o site para criarem a conta.</p>
                <button class="elo-invite-code" data-click="copySocialCode()">#${escapeHTML(code)} <i class="ph-bold ph-copy"></i></button>
                <div class="elo-invite-share">
                    <button class="is-primary" data-click="shareFriendInvite()"><i class="ph-bold ph-share-network"></i> Enviar convite</button>
                    <button data-click="copyFriendInviteLink()"><i class="ph-bold ph-link"></i> Copiar link</button>
                </div>
            </div>` : `<p class="elo-friend-empty"><i class="ph-bold ph-spinner-gap animate-spin"></i> Preparando o código de vocês…</p>`}
            <p class="elo-friend-label">Tem o código de outro Elo?</p>
            <div class="elo-invite-form">
                <input id="elo-friend-code" maxlength="6" placeholder="ABC234" autocomplete="off" autocapitalize="characters" data-input="normalizeSocialCodeInput(this)" data-enter="submitAddFriendCode()">
                <button data-click="submitAddFriendCode()">Adicionar</button>
            </div>
            <p class="elo-invite-hint">É o código de amizade (#) da aba Amigos — não o código de convite do Elo.</p>
        </div>`);
    renderQr();
};
window.submitAddFriendCode = async () => {
    const before = document.getElementById('elo-friend-code')?.value || '';
    await window.sendEloFriendRequest?.();
    // sendEloFriendRequest limpa o campo quando deu certo.
    const input = document.getElementById('elo-friend-code');
    if (before && input && !input.value) closeGenericModal();
};

const inviteText = () => `Vem ser Elo amigo da gente no Elo! 💗 Nosso código é #${myCode()}`;
window.shareFriendInvite = async () => {
    if (myCode().length !== 6) return;
    const url = friendInviteUrl(myCode());
    if (navigator.share) {
        try { await navigator.share({ title: 'Elo', text: inviteText(), url }); return; }
        catch (e) { if (e?.name === 'AbortError') return; }
    }
    window.copyFriendInviteLink();
};
window.copyFriendInviteLink = async () => {
    if (myCode().length !== 6) return;
    const url = friendInviteUrl(myCode());
    try {
        await navigator.clipboard.writeText(`${inviteText()}\n${url}`);
        showToast('Link de amizade copiado! 🔗', 'success');
    } catch (_) {
        showToast(url, 'info');
    }
};
