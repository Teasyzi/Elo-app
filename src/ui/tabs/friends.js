// Aba Amigos (lista, pedidos e chat social): monta o HTML da aba. Extraído de src/ui/render.js na Etapa 5 (um arquivo por aba).
// Devolve a string de HTML, ou null quando o chat social se renderiza sozinho.

import { S } from '../../core/state.js';
import { getIncomingFriendRequests, getOutgoingFriendRequests, getSocialFriends, normalizeSocialCode, renderSocialChatOnly } from '../../social/social.js';
import { escapeHTML } from '../html.js';

export function renderFriendsTab({ users }) {
    let html = '';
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

    html = `
            <div class="space-y-4 pb-4">
                <section class="relative overflow-hidden rounded-3xl bg-gradient-to-br from-purple-900/80 via-slate-900 to-pink-950 border border-purple-500/20 p-5 shadow-xl">
                    <div class="absolute -right-12 -top-12 w-36 h-36 rounded-full bg-pink-500/10 blur-2xl"></div>
                    <div class="relative z-10">
                        <div class="flex items-start justify-between gap-4">
                            <div>
                                <p class="text-[10px] uppercase tracking-[.22em] font-black text-purple-300">Amizades entre Elos</p>
                                <h2 class="text-xl font-black text-white mt-1">O social de vocês 🤝</h2>
                                <p class="text-xs text-slate-400 mt-1">Adicionem outros casais e conversem em um espaço separado do chat particular do casal.</p>
                            </div>
                            <div class="w-11 h-11 rounded-2xl bg-purple-500/10 border border-purple-500/20 text-purple-300 grid place-items-center shrink-0"><i class="ph-fill ph-users-three text-2xl"></i></div>
                        </div>

                        ${hasPartner ? `
                        <div class="mt-4 rounded-2xl bg-slate-950/55 border border-white/5 p-3">
                            <p class="text-[9px] uppercase tracking-widest font-black text-slate-500">Código de amizade do Elo</p>
                            ${socialCode ? `
                            <div class="flex items-center gap-2 mt-2">
                                <button onclick="copySocialCode()" class="flex-1 rounded-xl bg-slate-900 border border-slate-700 px-3 py-3 text-center font-mono text-xl font-black tracking-widest text-purple-300 active:scale-[.99]">${escapeHTML(socialCode)}</button>
                                <button onclick="copySocialCode()" class="w-11 h-11 rounded-xl bg-purple-600 text-white grid place-items-center"><i class="ph-bold ph-copy"></i></button>
                            </div>` : `
                            <div class="mt-2 flex items-center gap-2 text-xs text-slate-400"><i class="ph-bold ph-spinner-gap animate-spin text-purple-400"></i> Preparando código social…</div>`}
                        </div>` : `
                        <div class="mt-4 rounded-2xl bg-amber-500/5 border border-amber-500/15 p-3 text-xs text-amber-200/80">
                            O sistema de amizades será liberado quando este Elo tiver as duas pessoas conectadas.
                        </div>`}
                    </div>
                </section>

                ${hasPartner ? `
                <section class="bg-slate-900 border border-slate-800 rounded-3xl p-4 shadow-lg">
                    <div class="flex items-center justify-between gap-3 mb-3">
                        <div><p class="text-[9px] uppercase tracking-widest font-black text-purple-400">Adicionar amizade</p><p class="text-sm font-black text-white">Código de outro Elo</p></div>
                        <i class="ph-bold ph-user-plus text-xl text-purple-400"></i>
                    </div>
                    <div class="flex gap-2">
                        <input id="elo-friend-code" maxlength="6" placeholder="ABC234" oninput="normalizeSocialCodeInput(this)" onkeydown="if(event.key==='Enter'){event.preventDefault();sendEloFriendRequest();}" class="flex-1 min-w-0 bg-slate-950 border border-slate-700 rounded-xl px-3 py-3 text-center uppercase tracking-[.15em] font-black text-white focus:outline-none focus:border-purple-500">
                        <button onclick="sendEloFriendRequest()" class="px-4 rounded-xl bg-purple-600 text-white font-black text-xs">Adicionar</button>
                    </div>
                    <p class="text-[9px] text-slate-500 mt-2">Use o código de 6 caracteres da aba Amigos — não o código de 4 dígitos do casal.</p>
                </section>` : ''}

                ${incoming.length ? `
                <section class="space-y-2">
                    <div class="flex items-center justify-between px-1"><div><p class="text-[9px] uppercase tracking-widest font-black text-pink-400">Pedidos</p><h3 class="font-black text-white">Querem ser amigos</h3></div><span class="min-w-6 h-6 px-2 rounded-full bg-pink-600 text-white text-[10px] font-black grid place-items-center">${incoming.length}</span></div>
                    ${incoming.map(request=>`
                    <div class="bg-pink-500/5 border border-pink-500/15 rounded-2xl p-4">
                        <div class="flex items-center gap-3">
                            <div class="w-11 h-11 rounded-xl bg-pink-500/10 border border-pink-500/20 text-pink-300 grid place-items-center"><i class="ph-fill ph-heart text-xl"></i></div>
                            <div class="min-w-0 flex-1"><p class="font-black text-white truncate">${escapeHTML(request.displayName||'Outro Elo')}</p><p class="text-[9px] text-slate-500">Código ${escapeHTML(request.code||'')}</p></div>
                        </div>
                        <div class="grid grid-cols-2 gap-2 mt-3">
                            <button onclick="declineEloFriendRequest('${request.coupleId}')" class="py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 text-xs font-black">Recusar</button>
                            <button onclick="acceptEloFriendRequest('${request.coupleId}')" class="py-2.5 rounded-xl bg-pink-600 text-white text-xs font-black">Aceitar</button>
                        </div>
                    </div>`).join('')}
                </section>` : ''}

                <section class="space-y-2">
                    <div class="flex items-center justify-between px-1">
                        <div><p class="text-[9px] uppercase tracking-widest font-black text-purple-400">Elos amigos</p><h3 class="font-black text-white">${friends.length ? `${friends.length} ${friends.length===1?'amizade':'amizades'}` : 'Sua lista'}</h3></div>
                    </div>

                    ${friends.length ? friends.map(friend=>`
                    <button onclick="openSocialChat('${friend.coupleId}')" class="w-full bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center gap-3 text-left active:scale-[.99] shadow-md">
                        <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500/15 to-pink-500/10 border border-purple-500/20 text-purple-300 grid place-items-center shrink-0"><i class="ph-fill ph-users-three text-2xl"></i></div>
                        <div class="min-w-0 flex-1">
                            <p class="font-black text-white truncate">${escapeHTML(friend.displayName||'Elo amigo')}</p>
                            <p class="text-[9px] text-slate-500 mt-0.5">Código ${escapeHTML(friend.code||'')} · toque para conversar</p>
                        </div>
                        <i class="ph-bold ph-chat-circle-text text-xl text-purple-400"></i>
                    </button>`).join('') : `
                    <div class="rounded-3xl bg-slate-900/60 border border-slate-800 p-8 text-center">
                        <div class="w-14 h-14 mx-auto rounded-2xl bg-purple-500/10 text-purple-400 grid place-items-center"><i class="ph-fill ph-users-three text-3xl"></i></div>
                        <p class="text-sm font-black text-slate-300 mt-3">Ainda sem Elos amigos</p>
                        <p class="text-xs text-slate-500 mt-1">Troquem os códigos sociais com outro casal para começar.</p>
                    </div>`}
                </section>

                ${outgoing.length ? `
                <section class="rounded-2xl bg-slate-900/50 border border-slate-800 p-3">
                    <p class="text-[9px] uppercase tracking-widest font-black text-slate-500 mb-2">Pedidos enviados</p>
                    <div class="space-y-2">${outgoing.map(request=>`<div class="flex items-center justify-between gap-3"><div class="min-w-0"><p class="text-xs font-bold text-slate-300 truncate">${escapeHTML(request.displayName||'Outro Elo')}</p><p class="text-[8px] text-slate-600">${escapeHTML(request.code||'')}</p></div><span class="text-[9px] text-amber-400 font-black">Aguardando</span></div>`).join('')}</div>
                </section>` : ''}
            </div>`;
    return html;
}
