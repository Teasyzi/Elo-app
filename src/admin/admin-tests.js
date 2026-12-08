// Painel ADM · ferramentas de teste (V37 · Etapa 5): os comandos que o Claude usa no Sandbox,
// agora em botões. "Só na tela" não grava nada (some ao recarregar); "Parceiro técnico" grava
// no Sandbox como se fosse o parceiro.

import { collection, doc, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../core/firebase.js';
import { S } from '../core/state.js';
import { normalizeMessage } from '../chat/messages.js';

const toast = (text, type = 'info') => window.showToast?.(text, type);
const me = () => window.currentUser?.uid || '';
const partner = () => Object.keys(window.coupleData?.users || {}).find(id => id !== me()) || '';
const closePanel = () => document.getElementById('elo-admin-overlay')?.remove();
const DAY = 86400000;
const svg = (color, emoji) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="${color}"/><text x="150" y="175" font-size="110" text-anchor="middle">${emoji}</text></svg>`);

export const adminTestsHtml = () => `
<div class="elo-admin-section">
  <h3>Telas e comemorações <small>só na tela</small></h3>
  <div class="elo-admin-grid">
    <button class="elo-admin-btn" data-click="eloAdminFx('flame')">🔥 Chama muda de cor</button>
    <button class="elo-admin-btn" data-click="eloAdminFx('quests')">🏆 Dia completo</button>
    <button class="elo-admin-btn" data-click="eloAdminFx('achievement')">🥇 Conquista</button>
    <button class="elo-admin-btn" data-click="eloAdminFake('chat')">💬 Conversa cheia</button>
    <button class="elo-admin-btn" data-click="eloAdminFake('friends')">👥 Elos amigos na lista</button>
    <button class="elo-admin-btn" data-click="eloAdminFake('moments')">📸 Álbum + Neste dia</button>
    <button class="elo-admin-btn" data-click="eloAdminFake('capsules')">💌 Cápsulas</button>
    <button class="elo-admin-btn" data-click="eloAdminResetSeen()">↺ Rever avisos de "uma vez"</button>
  </div>
  <p class="elo-admin-note" style="margin-top:8px">Nada disso grava. Para voltar aos dados reais, recarregue.</p>
  <div class="elo-admin-grid" style="margin-top:8px"><button class="elo-admin-btn" data-click="eloAdminReload()">⟳ Recarregar (limpar simulações)</button></div>
</div>
<div class="elo-admin-section">
  <h3>Parceiro técnico <small>grava no Sandbox</small></h3>
  <div class="elo-admin-grid">
    <button class="elo-admin-btn good" data-click="eloAdminPartner('typing')">✍️ Digitando (10 s)</button>
    <button class="elo-admin-btn good" data-click="eloAdminPartner('online')">🟢 Ficar online</button>
    <button class="elo-admin-btn good" data-click="eloAdminPartner('react')">❤️ Reagir à minha última</button>
    <button class="elo-admin-btn good" data-click="eloAdminPartner('burst')">📨 Mandar 3 mensagens</button>
  </div>
</div>
<div class="elo-admin-section">
  <h3>Recanto</h3>
  <div class="elo-admin-grid">
    <button class="elo-admin-btn" data-click="eloAdminRecanto()">🌾 Abrir o Recanto</button>
  </div>
  <p class="elo-admin-note" style="margin-top:8px">Dentro do jogo: ⚙️ → Testes (moedas, tempo, semana, guarda-roupa, vitrine).</p>
</div>`;

// ----- Comemorações -----
window.eloAdminFx = kind => {
    closePanel();
    if (kind === 'flame') window.eloTestFlame?.(30);
    if (kind === 'quests') window.eloTestQuestParty?.();
    if (kind === 'achievement') window.eloTestAchievement?.('streak_100', 2);
};

// ----- Dados simulados (só na tela) -----
const fakeChat = () => {
    const a = me(), b = partner(); const now = Date.now();
    const lines = [
        [b, 'Bom dia, amor ☀️'], [a, 'Bom diaaa 💗'], [a, 'Dormiu bem?'], [b, 'Dormi sim! Sonhei com a gente na praia 🏖️'],
        [a, 'Hahaha que delícia'], [b, 'Hoje tem aquela missão do bilhete, lembra?'], [a, 'Lembro! Já tô pensando no que escrever ✍️'],
        [b, 'Quero ver hein 👀'], [a, 'Pizza hoje à noite?'], [b, 'SIM 🍕🍕'], [a, 'Calabresa ou portuguesa?'], [b, 'Metade de cada!'],
        [a, 'Fechado 🤝'], [b, 'Te amo'], [a, 'Também te amo ❤️'], [b, 'Chegando em 10 min'], [b, 'Separa a manta pro filme 🎬'], [b, 'E o controle da TV kkk']
    ];
    const msgs = lines.map(([sender, text], i) => {
        const back = lines.length - i;
        const ts = now - (back > 9 ? DAY + back * 7 * 60000 : back * 4 * 60000);
        return normalizeMessage({ senderId: sender, type: 'text', text, timestamp: ts, readBy: { [sender]: true, ...(i < lines.length - 3 ? { [a]: true, [b]: true } : {}) }, reactions: i === 13 ? { [a]: '❤️' } : i === 9 ? { [a]: '😂', [b]: '😂' } : {} }, `fake_${i}`);
    });
    S.chatMessages = msgs;
    S.chatLastSeenAt = msgs[msgs.length - 4].timestamp;
    S.chatUnreadCount = 3;
    window.eloUpdateChatBadge?.();
    window.openCoupleChat?.();
    toast('Conversa simulada (só na tela).', 'info');
};
const fakeFriends = () => {
    const now = Date.now(); const my = window.coupleData?.users?.[me()]?.character || null;
    window.coupleData.social = { ...(window.coupleData.social || {}), friends: {
        FAKE1: { displayName: 'Júlia & Pedro', code: 'JUPE22' }, FAKE2: { displayName: 'Carla & Rafa', code: 'CARA33' }, FAKE3: { displayName: 'Bia & Leo', code: 'BILE44' }
    } };
    S.socialCards = { ...(S.socialCards || {}), FAKE1: { people: [{ name: 'Júlia', character: my }, { name: 'Pedro' }] }, FAKE2: { people: [{ name: 'Carla' }, { name: 'Rafa' }] }, FAKE3: { people: [{ name: 'Bia' }, { name: 'Leo' }] } };
    if (window.activeTab !== 'chat') window.switchTab?.('chat'); else window.eloEnterChatView?.('list');
    // Os listeners dos amigos falsos respondem "não existe" primeiro; o resumo entra depois.
    setTimeout(() => window.eloTestChatSummaries?.({
        FAKE1: { lastMessage: 'Bora jantar sábado? 🍝', lastAt: now - 20 * 60000, lastSenderCoupleId: 'FAKE1', lastSenderName: 'Júlia & Pedro', readBy: { [me()]: now - 3600000 } },
        FAKE2: { lastMessage: 'Valeu pela dica do filme!', lastAt: now - 26 * 3600000, lastSenderCoupleId: window.coupleId, lastSenderName: 'nós', readBy: { [me()]: now } },
        FAKE3: { lastMessage: 'Kkkkk', lastAt: now - 4 * DAY, lastSenderCoupleId: 'FAKE3', lastSenderName: 'Bia & Leo', readBy: { [me()]: now } }
    }, { FAKE1: 3 }), 1200);
    toast('Elos amigos simulados (só na tela). Abrir um deles grava no Sandbox.', 'info');
};
const fakeMoments = () => {
    const colors = ['#f472b6', '#a78bfa', '#60a5fa', '#34d399', '#fbbf24', '#fb7185', '#22d3ee', '#f97316'];
    const emojis = ['🏖️', '🍕', '🎂', '🌅', '🐶', '🎬', '💐', '🚗'];
    const captions = ['Praia com você', 'Pizza de sexta', 'Seu aniversário', 'Pôr do sol', 'Passeio com o Thor', 'Cinema', 'Flores', 'Viagem'];
    const list = Array.from({ length: 14 }, (_, i) => ({ id: `fakem${i}`, url: svg(colors[i % 8], emojis[i % 8]), caption: captions[i % 8], timestamp: Date.now() - i * 6 * DAY, senderId: i % 2 ? me() : partner(), reactions: i % 3 ? {} : { [me()]: '❤️' } }));
    const yearAgo = new Date(); yearAgo.setFullYear(yearAgo.getFullYear() - 1);
    list.push({ id: 'fakemly', url: svg('#ef4444', '💍'), caption: 'Nosso pedido de namoro', timestamp: yearAgo.getTime(), senderId: partner(), reactions: { [partner()]: '🥰' } });
    S.momentsCache = list; S.momentsLoadedCoupleId = window.coupleId; S.momentsHasMore = false;
    window.switchTab?.('home'); setTimeout(() => window.openMomentsModal?.(), 250);
    toast('Álbum simulado (só na tela). Reações e envio gravam de verdade.', 'info');
};
const fakeCapsules = () => {
    const t0 = new Date(); t0.setHours(0, 0, 0, 0); const day0 = t0.getTime();
    window.eloTestCapsules?.([
        { id: 'fk1', title: 'Nosso primeiro Natal', openAt: day0 + 17 * DAY, createdAt: Date.now() - 40 * DAY, createdBy: partner(), sealed: true },
        { id: 'fk2', title: 'Daqui a 1 ano', openAt: day0 + 370 * DAY, createdAt: Date.now() - 2 * DAY, createdBy: me(), sealed: true },
        { id: 'fk3', title: 'Para o nosso aniversário', openAt: day0, createdAt: Date.now() - 180 * DAY, createdBy: partner(), sealed: true, testMessage: 'Oi amor,\nse você está lendo isso, já faz 6 meses que escrevi esta carta. ❤️' },
        { id: 'fk4', title: 'Carta antiga', openAt: day0 - 60 * DAY, createdAt: Date.now() - 200 * DAY, createdBy: me(), message: 'Uma carta do formato antigo.' }
    ]);
    window.openCapsulesModal?.();
    toast('Cápsulas simuladas (só na tela). Recarregue para voltar às reais.', 'info');
};
window.eloAdminFake = kind => {
    closePanel();
    if (!window.coupleData || !me()) return;
    ({ chat: fakeChat, friends: fakeFriends, moments: fakeMoments, capsules: fakeCapsules })[kind]?.();
};

// Esquece o que o aparelho já mostrou (comemorações e avisos de "uma vez").
window.eloAdminResetSeen = () => {
    const prefixes = ['elo_ach_seen_', 'elo_caps_opened_', 'elo_quests_seen_', 'elo_flame_seen_'];
    let n = 0;
    Object.keys(localStorage).forEach(k => { if (prefixes.some(p => k.startsWith(p))) { localStorage.removeItem(k); n++; } });
    toast(`${n} memória${n === 1 ? '' : 's'} apagada${n === 1 ? '' : 's'}: as comemorações aparecem de novo.`, 'success');
};
window.eloAdminReload = () => location.reload();

// ----- Parceiro técnico (grava no Sandbox) -----
const presenceRef = () => doc(db, 'relationships', window.coupleId, 'presence', partner());
window.eloAdminPartner = async kind => {
    const pid = partner(); if (!pid || !window.coupleId) return;
    if (!String(window.coupleId).startsWith('__admin_')) return toast('Só funciona no Sandbox ADM.', 'info');
    try {
        if (kind === 'typing') {
            await setDoc(presenceRef(), { lastSeen: Date.now(), typing: true }, { merge: true });
            setTimeout(() => setDoc(presenceRef(), { lastSeen: Date.now(), typing: false }, { merge: true }).catch(() => {}), 10000);
            toast('Parceiro digitando por 10 s.', 'success');
        } else if (kind === 'online') {
            await setDoc(presenceRef(), { lastSeen: Date.now(), typing: false }, { merge: true });
            toast('Parceiro online (por ~1,5 min).', 'success');
        } else if (kind === 'react') {
            const mine = [...S.chatMessages].reverse().find(m => m.senderId === me() && !String(m.id).startsWith('fake_'));
            if (!mine) return toast('Mande uma mensagem no Chat primeiro.', 'info');
            await updateDoc(doc(db, 'relationships', window.coupleId, 'messages', mine.id), { [`reactions.${pid}`]: '❤️', [`readBy.${pid}`]: true });
            toast('Parceiro reagiu ❤️ à sua última mensagem.', 'success');
        } else if (kind === 'burst') {
            const texts = ['Oi amor 💗', 'Tá por aí?', 'Mensagem de teste do parceiro técnico 🤖'];
            for (let i = 0; i < texts.length; i++) {
                const ref = doc(collection(db, 'relationships', window.coupleId, 'messages'));
                await setDoc(ref, { id: ref.id, senderId: pid, recipientUid: me(), type: 'text', text: texts[i], timestamp: Date.now() + i, reactions: {}, readBy: { [pid]: true } });
            }
            toast('Parceiro mandou 3 mensagens.', 'success');
        }
    } catch (e) { console.error('ADM parceiro:', e); toast('Não foi possível simular o parceiro.', 'error'); }
};

window.eloAdminRecanto = () => { closePanel(); window.openRecanto?.(); };
