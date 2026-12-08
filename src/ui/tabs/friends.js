// Aba Amigos (cartão do Elo, amigos, mural, pedidos e chat social): monta o HTML da aba. Extraído de src/ui/render.js na Etapa 5 (um arquivo por aba).
// Devolve a string de HTML, ou null quando o chat social se renderiza sozinho.

import { S } from '../../core/state.js';
import { getEloSocialName, getIncomingFriendRequests, getOutgoingFriendRequests, getSocialFriends, normalizeSocialCode, renderSocialChatOnly } from '../../social/social.js';
import { escapeHTML } from '../html.js';
import { couplePortrait, onFriendsTabOpen, renderFeedPost } from '../../social/social-cards.js';
import '../../social/social-invite.js';

export function renderFriendsTab({ users }) {
    if (S.socialView === 'chat' && S.socialChatFriendId) {
        // O chat social preserva o textarea e só atualiza a lista de mensagens.
        renderSocialChatOnly();
        return null;
    }

    const socialCode = normalizeSocialCode(coupleData?.social?.code || '');
    const friends = getSocialFriends();
    const incoming = getIncomingFriendRequests();
    const outgoing = getOutgoingFriendRequests();
    const hasPartner = Object.keys(users).length >= 2;
    if (!hasPartner) {
        return `
            <div class="elo-social pb-4">
                <section class="elo-social-empty">
                    <span>🤝</span>
                    <h3>Amizades entre Elos</h3>
                    <p>As amizades são liberadas quando este Elo tiver as duas pessoas conectadas.</p>
                </section>
            </div>`;
    }
    onFriendsTabOpen();

    // Meu cartão: o salvo pelo Worker ou, enquanto não existe, o que dá para montar aqui.
    const myCard = S.socialCards[coupleId] || {
        displayName: getEloSocialName(coupleData),
        people: Object.values(users).map(u => ({ name: u?.name || '', character: u?.character || null }))
    };
    const myName = myCard.displayName || Object.values(users).map(u => u?.name).filter(Boolean).join(' & ') || 'Nosso Elo';
    const feed = S.socialFeed || [];
    const fs = S.socialFeedState || {};

    return `
            <div class="elo-social space-y-4 pb-4">
                <section class="elo-social-hero">
                    <div class="elo-social-hero-top">
                        ${couplePortrait(myCard, 'md')}
                        <div class="min-w-0 flex-1">
                            <p class="elo-social-kicker">Amizades entre Elos</p>
                            <h2>${escapeHTML(myName)}</h2>
                            ${socialCode ? `<button class="elo-social-code" data-click="copySocialCode()">#${escapeHTML(socialCode)} <i class="ph-bold ph-copy"></i></button>`
                                : '<span class="elo-social-code is-loading"><i class="ph-bold ph-spinner-gap animate-spin"></i> preparando código…</span>'}
                        </div>
                        <button class="elo-social-icon" data-click="openSocialPrivacy()" title="Privacidade"><i class="ph-bold ph-shield-check"></i></button>
                    </div>
                    <div class="elo-social-hero-actions">
                        <button class="is-primary" data-click="openAddFriend()"><i class="ph-bold ph-user-plus"></i> Adicionar amigos</button>
                        <button data-click="shareFriendInvite()"><i class="ph-bold ph-share-network"></i> Convidar</button>
                    </div>
                </section>

                ${incoming.length ? `
                <section class="elo-social-section">
                    <div class="elo-social-head"><h3>Querem ser amigos</h3><span class="elo-social-badge">${incoming.length}</span></div>
                    ${incoming.map(request => `
                    <div class="elo-social-request">
                        <span class="elo-social-request-icon">💌</span>
                        <div class="min-w-0 flex-1"><b>${escapeHTML(request.displayName || 'Outro Elo')}</b><small>#${escapeHTML(request.code || '')}</small></div>
                        <button data-click="declineEloFriendRequest('${escapeHTML(request.coupleId)}')">Recusar</button>
                        <button class="is-primary" data-click="acceptEloFriendRequest('${escapeHTML(request.coupleId)}')">Aceitar</button>
                    </div>`).join('')}
                </section>` : ''}

                <section class="elo-social-section">
                    <div class="elo-social-head"><h3>Elos amigos</h3><small>${friends.length ? `${friends.length} ${friends.length === 1 ? 'amizade' : 'amizades'}` : ''}</small></div>
                    <div class="elo-social-friends">
                        ${friends.map(friend => {
                            const card = S.socialCards[friend.coupleId];
                            const streak = card?.streak?.current;
                            return `
                        <button class="elo-social-friend" data-click="openFriendProfile('${escapeHTML(friend.coupleId)}')">
                            ${couplePortrait(card, 'md')}
                            <b>${escapeHTML(friend.displayName || card?.displayName || 'Elo amigo')}</b>
                            <small>${streak ? `🔥 ${streak}` : `#${escapeHTML(friend.code || '')}`}</small>
                        </button>`;
                        }).join('')}
                        <button class="elo-social-friend is-add" data-click="openAddFriend()">
                            <span class="elo-social-add"><i class="ph-bold ph-plus"></i></span>
                            <b>Adicionar</b><small>QR ou código</small>
                        </button>
                    </div>
                    ${outgoing.length ? `<p class="elo-social-pending"><i class="ph-bold ph-hourglass-medium"></i> Aguardando: ${outgoing.map(r => escapeHTML(r.displayName || r.code || 'Outro Elo')).join(', ')}</p>` : ''}
                </section>

                <section class="elo-social-section">
                    <div class="elo-social-head"><h3>Mural da amizade</h3><button class="elo-social-icon is-sm" data-click="reloadSocialFeed()" title="Atualizar"><i class="ph-bold ph-arrow-clockwise ${fs.loading ? 'animate-spin' : ''}"></i></button></div>
                    ${feed.length ? feed.map(renderFeedPost).join('')
                        : fs.loading ? '<div class="elo-social-empty is-sm"><i class="ph-bold ph-spinner-gap animate-spin"></i> Carregando o mural…</div>'
                        : `<div class="elo-social-empty is-sm">
                            <span>🌱</span>
                            <p>${fs.error ? escapeHTML(fs.error) : friends.length
                                ? 'Ainda nada por aqui. Quando um Elo amigo subir de nível, bater uma marca de chama ou desbloquear uma conquista, aparece aqui.'
                                : 'Adicionem um Elo amigo para acompanhar as conquistas um do outro e reagir.'}</p>
                        </div>`}
                </section>
            </div>`;
}
