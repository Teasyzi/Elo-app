// Amizades entre Elos (V37 · Etapa 5): cartão do Elo, privacidade e mural da amizade.
// - O cartão (socialCards/{id}) e o mural (socialCards/{id}/posts) são gravados só pelo Worker
//   (/social: refreshCard, setShare, post, react), a partir do próprio Elo.
// - O app lê o cartão e o mural dos Elos amigos (as Rules liberam só para amigos).
// Desenho em docs/CHANGELOG-V37.md (Amizades).

import { db } from '../core/firebase.js';
import { collection, doc, getDoc, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { S } from '../core/state.js';
import { docsWithId } from '../core/live-list.js';
import { callSocial } from '../core/worker-client.js';
import { escapeHTML } from '../ui/html.js';
import { updateUI } from '../ui/render.js';
import {
    SOCIAL_FEED_MAX_PER_CALL, SOCIAL_REACTIONS, SOCIAL_SHARE_KEYS, SOCIAL_SHARE_LABELS, STREAK_MILESTONES,
    achievementEmoji, achievementName, brDateKey, brDateKeyOffset, levelFromXp, liveStreak, monthsTogether, socialShare, ACHIEVEMENTS
} from '../../shared/elo-social.js';

const FEED_PER_ELO = 6;
const FEED_MAX = 24;
const FEED_RELOAD_MS = 60 * 1000;
const CARDS_RELOAD_MS = 2 * 60 * 1000;
const CARD_MIN_INTERVAL_MS = 60 * 1000;
const CARD_MAX_AGE_MS = 6 * 60 * 60 * 1000;

S.socialCards = S.socialCards || {};
S.socialFeed = S.socialFeed || [];
S.socialFeedState = S.socialFeedState || { loadedAt: 0, loading: false, error: '' };
S.socialCardsLoadedAt = S.socialCardsLoadedAt || 0;

const friendIds = () => Object.keys(coupleData?.social?.friends || {}).slice(0, 30);
const hasSocial = () => !!coupleId && !!currentUser && Object.keys(coupleData?.users || {}).length >= 2 && String(coupleData?.social?.code || '').length === 6;
const store = {
    get(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (_) { return null; } },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {} }
};
const rerenderFriends = () => { if (window.activeTab === 'friends' && S.socialView !== 'chat') updateUI(); };

// ---------- Meu cartão: atualiza quando algo que aparece nele muda (ou a cada 6 h) ----------
const cardSignature = data => JSON.stringify({
    users: Object.values(data?.users || {}).map(u => [u?.name || '', levelFromXp(u?.xp).level, JSON.stringify(u?.character || null).length]),
    streak: liveStreak(data?.streak).current,
    ach: Object.keys(data?.achievements || {}).length,
    start: data?.relationshipStartDate || '',
    share: socialShare(data),
    friends: Object.keys(data?.social?.friends || {}).length
});
let cardBusy = false;
let cardTriedAt = 0;
export const refreshMyCard = async ({ force = false } = {}) => {
    if (!hasSocial() || cardBusy) return;
    if (!force && Date.now() - cardTriedAt < CARD_MIN_INTERVAL_MS) return;
    cardTriedAt = Date.now();
    const key = `elo_social_card_${coupleId}`;
    const last = store.get(key) || {};
    const sig = cardSignature(coupleData);
    const age = Date.now() - Number(last.at || 0);
    if (!force && age < CARD_MIN_INTERVAL_MS) return;
    if (!force && last.sig === sig && age < CARD_MAX_AGE_MS) return;
    cardBusy = true;
    try {
        const res = await callSocial('social.refreshCard', {});
        if (res.card) S.socialCards[coupleId] = res.card;
        store.set(key, { at: Date.now(), sig });
    } catch (e) {
        if (e?.code !== 'worker_outdated') console.warn('Cartão do Elo:', e);
    } finally {
        cardBusy = false;
    }
};

// ---------- Acontecimentos do meu Elo para o mural ----------
// O app só avisa; o Worker confere no Elo antes de publicar e nunca publica duas vezes.
export const feedCandidates = (data, now = Date.now()) => {
    const items = [];
    const share = socialShare(data);
    if (share.level) {
        Object.entries(data?.users || {}).forEach(([uid, u]) => {
            const level = levelFromXp(u?.xp).level;
            if (level >= 2) items.push({ kind: 'level', uid, value: level });
        });
    }
    if (share.streak) {
        const streak = liveStreak(data?.streak, now);
        const milestone = [...STREAK_MILESTONES].reverse().find(m => streak.current >= m && streak.current <= m + 2);
        if (milestone) items.push({ kind: 'streak', value: milestone });
    }
    if (share.achievements) {
        Object.entries(data?.achievements || {}).forEach(([id, at]) => {
            if (ACHIEVEMENTS.some(a => a[0] === id) && now - Number(at || 0) <= 14 * 24 * 60 * 60 * 1000) items.push({ kind: 'achievement', value: id });
        });
    }
    if (share.dates) {
        const months = monthsTogether(data?.relationshipStartDate, now);
        if (months && months >= 1) {
            // Só nos 3 dias depois do "mesversário".
            const start = String(data.relationshipStartDate);
            const day = Number(start.slice(8, 10));
            const today = brDateKey(now);
            for (let back = 0; back <= 3; back++) {
                const k = brDateKeyOffset(today, -back);
                const lastDay = new Date(Date.UTC(Number(k.slice(0, 4)), Number(k.slice(5, 7)), 0)).getUTCDate();
                if (Number(k.slice(8, 10)) === Math.min(day, lastDay)) { items.push({ kind: 'anniversary', value: months }); break; }
            }
        }
    }
    return items;
};
let feedPostBusy = false;
let feedTriedAt = 0;
export const syncMyFeedEvents = async () => {
    if (!hasSocial() || feedPostBusy) return;
    if (Date.now() - feedTriedAt < CARD_MIN_INTERVAL_MS) return;
    feedTriedAt = Date.now();
    const key = `elo_social_posted_${coupleId}`;
    const sent = new Set(store.get(key) || []);
    const fresh = feedCandidates(coupleData).filter(item => !sent.has(`${item.kind}:${item.uid || ''}:${item.value}`));
    if (!fresh.length) return;
    feedPostBusy = true;
    try {
        for (let i = 0; i < fresh.length; i += SOCIAL_FEED_MAX_PER_CALL) {
            const batch = fresh.slice(i, i + SOCIAL_FEED_MAX_PER_CALL);
            await callSocial('social.post', { items: batch });
            batch.forEach(item => sent.add(`${item.kind}:${item.uid || ''}:${item.value}`));
        }
        store.set(key, [...sent].slice(-200));
        S.socialFeedState.loadedAt = 0; // o mural recarrega com a novidade
        if (window.activeTab === 'friends') loadSocialFeed();
    } catch (e) {
        if (e?.code !== 'worker_outdated') console.warn('Mural:', e);
    } finally {
        feedPostBusy = false;
    }
};

// Chamado a cada atualização do Elo (sync.js → ensureSocialProfile): barato quando nada mudou.
let syncTimer = 0;
export const scheduleSocialSync = () => {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => { refreshMyCard(); syncMyFeedEvents(); }, 1500);
};

// Fim da sessão: o mural e os cartões desta conta não aparecem para a próxima.
export const resetSocialCards = () => {
    clearTimeout(syncTimer);
    cardTriedAt = feedTriedAt = S.socialCardsLoadedAt = 0;
    S.socialCards = {};
    S.socialFeed = [];
    S.socialFeedState = { loadedAt: 0, loading: false, error: '' };
};

// ---------- Cartões e mural dos amigos ----------
export const loadFriendCards = async ({ force = false } = {}) => {
    if (!hasSocial()) return;
    if (!force && Date.now() - S.socialCardsLoadedAt < CARDS_RELOAD_MS) return;
    S.socialCardsLoadedAt = Date.now();
    const ids = [coupleId, ...friendIds()];
    const results = await Promise.all(ids.map(id => getDoc(doc(db, 'socialCards', id)).then(s => [id, s.exists() ? s.data() : null]).catch(() => [id, undefined])));
    results.forEach(([id, card]) => { if (card) S.socialCards[id] = card; });
    rerenderFriends();
};

export const loadSocialFeed = async ({ force = false } = {}) => {
    const st = S.socialFeedState;
    if (!hasSocial() || st.loading) return false;
    if (!force && Date.now() - st.loadedAt < FEED_RELOAD_MS) return false;
    let ok = false;
    st.loading = true;
    st.error = '';
    rerenderFriends();
    try {
        const ids = [coupleId, ...friendIds()];
        const groups = await Promise.all(ids.map(id => getDocs(query(collection(db, 'socialCards', id, 'posts'), orderBy('createdAt', 'desc'), limit(FEED_PER_ELO)))
            .then(snap => docsWithId(snap.docs).map(post => ({ ...post, ownerId: id })))
            .catch(() => [])));
        S.socialFeed = groups.flat().sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0)).slice(0, FEED_MAX);
        ok = true;
    } catch (e) {
        st.error = 'Não foi possível carregar o mural agora.';
    } finally {
        st.loadedAt = Date.now(); // mesmo com erro: tenta de novo só depois do intervalo
        st.loading = false;
        rerenderFriends();
    }
    return ok;
};

// Ao desenhar a aba Amigos (tudo acima tem trava de tempo, então é barato repetir).
let openQueued = false;
export const onFriendsTabOpen = () => {
    if (!hasSocial() || openQueued) return;
    openQueued = true;
    setTimeout(() => { openQueued = false; runFriendsTabOpen(); }, 0);
};
const runFriendsTabOpen = () => {
    if (!hasSocial()) return;
    refreshMyCard();
    syncMyFeedEvents();
    loadFriendCards();
    loadSocialFeed();
};
window.reloadSocialFeed = () => { loadFriendCards({ force: true }); loadSocialFeed({ force: true }); };

// ---------- Textos ----------
const relTime = at => {
    const diff = Math.max(0, Date.now() - Number(at || 0));
    const min = Math.floor(diff / 60000);
    if (min < 1) return 'agora';
    if (min < 60) return `há ${min} min`;
    const h = Math.floor(min / 60);
    if (h < 24) return `há ${h} h`;
    const d = Math.floor(h / 24);
    if (d < 30) return `há ${d} ${d === 1 ? 'dia' : 'dias'}`;
    return new Date(Number(at)).toLocaleDateString('pt-BR');
};
const durationText = startKey => {
    const months = monthsTogether(startKey);
    if (months === null) return '';
    if (months < 1) return 'há menos de 1 mês';
    const y = Math.floor(months / 12), m = months % 12;
    const parts = [];
    if (y) parts.push(`${y} ${y === 1 ? 'ano' : 'anos'}`);
    if (m) parts.push(`${m} ${m === 1 ? 'mês' : 'meses'}`);
    return parts.join(' e ');
};
export const feedText = post => {
    const v = post.value;
    switch (post.kind) {
        case 'level': return { emoji: '🎉', text: `${post.person || 'Alguém'} chegou ao nível ${v}${post.title ? ` · ${post.title}` : ''}` };
        case 'streak': return { emoji: '🔥', text: `${v} dias seguidos de chama acesa` };
        case 'achievement': return { emoji: achievementEmoji(v), text: `Desbloquearam “${achievementName(v)}”` };
        case 'anniversary': return { emoji: '💗', text: v % 12 === 0 ? `${v / 12} ${v === 12 ? 'ano' : 'anos'} juntos!` : `${v} meses juntos` };
        default: return { emoji: '✨', text: 'Novidade no Elo' };
    }
};

// Dois avatares lado a lado (cartão sem avatar: iniciais).
export const couplePortrait = (card, size = 'md') => {
    const people = card?.people?.length ? card.people : [{ name: '?' }, { name: '?' }];
    const cls = size === 'lg' ? 'elo-pair is-lg' : size === 'sm' ? 'elo-pair is-sm' : 'elo-pair';
    return `<span class="${cls}">${people.slice(0, 2).map(p => `<span class="elo-pair-face">${p.character
        ? window.renderAvatar?.(p.character, p.name) || ''
        : `<b>${escapeHTML(String(p.name || '?').slice(0, 1).toUpperCase())}</b>`}</span>`).join('')}</span>`;
};

// ---------- Reações ----------
window.reactSocialPost = async (ownerId, postId, emoji) => {
    const post = S.socialFeed.find(p => p.ownerId === ownerId && p.id === postId);
    if (!post || !SOCIAL_REACTIONS.includes(emoji)) return;
    const mine = post.reactions?.[coupleId]?.emoji;
    const next = mine === emoji ? '' : emoji;
    const before = { ...(post.reactions || {}) };
    post.reactions = { ...before };
    if (next) post.reactions[coupleId] = { emoji: next, name: 'Vocês', at: Date.now() }; else delete post.reactions[coupleId];
    rerenderFriends();
    try {
        await callSocial('social.react', { ownerCoupleId: ownerId, postId, emoji: next });
    } catch (e) {
        post.reactions = before;
        rerenderFriends();
        showToast(e.message || 'Não foi possível reagir agora.', 'error');
    }
};

export const renderFeedPost = post => {
    const own = post.ownerId === coupleId;
    const card = S.socialCards[post.ownerId];
    const { emoji, text } = feedText(post);
    const reactions = Object.values(post.reactions || {});
    const counts = SOCIAL_REACTIONS.map(e => [e, reactions.filter(r => r.emoji === e).length]);
    const mine = post.reactions?.[coupleId]?.emoji || '';
    const who = reactions.filter(r => r.emoji).map(r => r.name).slice(0, 3).join(', ');
    return `
        <article class="elo-feed-post ${own ? 'is-own' : ''}">
            <header>
                <button class="elo-feed-who" ${own ? '' : `data-click="openFriendProfile('${escapeHTML(post.ownerId)}')"`}>
                    ${couplePortrait(card, 'sm')}
                    <span><b>${own ? 'Vocês' : escapeHTML(post.displayName || card?.displayName || 'Elo amigo')}</b><small>${relTime(post.createdAt)}</small></span>
                </button>
                <span class="elo-feed-emoji">${emoji}</span>
            </header>
            <p>${escapeHTML(text)}</p>
            <footer>
                ${counts.map(([e, n]) => `<button class="elo-react ${mine === e ? 'is-mine' : ''}" data-click="reactSocialPost('${escapeHTML(post.ownerId)}', '${escapeHTML(post.id)}', '${e}')">${e}${n ? `<small>${n}</small>` : ''}</button>`).join('')}
            </footer>
            ${who ? `<p class="elo-feed-reacted">${escapeHTML(who)}${reactions.length > 3 ? ` e mais ${reactions.length - 3}` : ''} reagiram</p>` : ''}
        </article>`;
};

// ---------- Perfil do Elo amigo ----------
window.openFriendProfile = async friendId => {
    const friend = coupleData?.social?.friends?.[friendId];
    if (!friend) return;
    const render = card => {
        const people = card?.people || [];
        const share = card?.share || {};
        const ach = card?.achievements || [];
        const since = friend.friendsSince ? new Date(Number(friend.friendsSince)).toLocaleDateString('pt-BR') : '';
        openGenericModal(`
            <div class="elo-friend-profile">
                <div class="elo-friend-hero">
                    ${couplePortrait(card, 'lg')}
                    <h3>${escapeHTML(card?.displayName || friend.displayName || 'Elo amigo')}</h3>
                    <p>#${escapeHTML(friend.code || card?.code || '')}${since ? ` · amigos desde ${since}` : ''}</p>
                </div>
                ${card ? `
                <div class="elo-friend-stats">
                    ${share.level !== false && people.some(p => p.level) ? people.map(p => `<div><small>${escapeHTML(p.name)}</small><b>Nível ${p.level}</b><span>${escapeHTML(p.levelTitle || '')}</span></div>`).join('') : ''}
                    ${card.streak ? `<div><small>Chama</small><b>🔥 ${card.streak.current}</b><span>recorde ${card.streak.longest}</span></div>` : ''}
                    ${card.togetherSince ? `<div><small>Juntos há</small><b>💗 ${escapeHTML(durationText(card.togetherSince) || '—')}</b><span>desde ${new Date(`${card.togetherSince}T12:00:00`).toLocaleDateString('pt-BR')}</span></div>` : ''}
                    <div><small>Elos amigos</small><b>🤝 ${Number(card.friendsCount || 0)}</b><span>no Elo</span></div>
                </div>
                ${ach.length ? `<p class="elo-friend-label">Conquistas</p><div class="elo-friend-badges">${ach.map(id => `<span>${achievementEmoji(id)} ${escapeHTML(achievementName(id))}</span>`).join('')}</div>` : ''}
                ` : `<p class="elo-friend-empty">${card === null ? 'Este Elo ainda não atualizou o cartão. Assim que eles abrirem o app, ele aparece aqui.' : '<i class="ph-bold ph-spinner-gap animate-spin"></i> Carregando…'}</p>`}
                <div class="elo-friend-actions">
                    <button data-click="closeGenericModal();openSocialChat('${escapeHTML(friendId)}')" class="is-primary"><i class="ph-fill ph-chat-circle-text"></i> Conversar</button>
                    <button data-click="closeGenericModal();removeEloFriend('${escapeHTML(friendId)}')"><i class="ph-bold ph-user-minus"></i> Remover</button>
                </div>
            </div>`);
    };
    render(S.socialCards[friendId]);
    try {
        const snap = await getDoc(doc(db, 'socialCards', friendId));
        const card = snap.exists() ? snap.data() : null;
        if (card) S.socialCards[friendId] = card;
        if (document.querySelector('.elo-friend-profile')) render(card || S.socialCards[friendId] || null);
    } catch (_) {
        if (!S.socialCards[friendId] && document.querySelector('.elo-friend-profile')) render(null);
    }
};

// ---------- Privacidade ----------
window.openSocialPrivacy = () => {
    const share = socialShare(coupleData);
    openGenericModal(`
        <div class="elo-friend-profile">
            <p class="elo-friend-label">Privacidade</p>
            <h3 class="elo-privacy-title">O que os Elos amigos veem</h3>
            <p class="elo-privacy-note">Vale para o cartão de vocês e para o mural. Qualquer um dos dois pode mudar. Moedas, conversas e respostas nunca aparecem.</p>
            <div class="elo-privacy-list">
                ${SOCIAL_SHARE_KEYS.map(k => `
                <label class="elo-privacy-row">
                    <span>${escapeHTML(SOCIAL_SHARE_LABELS[k])}</span>
                    <input type="checkbox" ${share[k] ? 'checked' : ''} data-change="setSocialShare('${k}', this.checked)">
                </label>`).join('')}
            </div>
            <button data-click="closeGenericModal()" class="elo-privacy-done">Pronto</button>
        </div>`);
};
window.setSocialShare = async (key, value) => {
    if (!SOCIAL_SHARE_KEYS.includes(key)) return;
    try {
        const res = await callSocial('social.setShare', { share: { [key]: !!value } });
        if (res.card) S.socialCards[coupleId] = res.card;
        showToast('Privacidade atualizada.', 'success');
    } catch (e) {
        showToast(e.message || 'Não foi possível salvar agora.', 'error');
        window.openSocialPrivacy();
    }
};
