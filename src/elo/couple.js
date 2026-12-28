// Dados do casal: estatísticas, marcos, sair/trocar de Elo, compartilhar e datas.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { db } from '../core/firebase.js';
import { doc, updateDoc } from 'firebase/firestore';
import { S } from '../core/state.js';
import { stopSessionListeners } from '../core/auth.js';
import { setupSync } from '../core/sync.js';
import { callEloLifecycle } from '../core/worker-client.js';
import { getInviteUrl, isValidEloJoinCode, myEloInviteCode, myEloInviteExpired, normalizeEloJoinCode } from './invite.js';
import { resetMomentsPagination } from '../moments/moments.js';
import { getGameDateKey } from '../quests/daily-quests.js';
import { getStreakData } from '../streak/streak.js';
import { escapeHTML } from '../ui/html.js';

const getCoupleStats = (data) => {
    const stats = data?.stats || {};
    const users = data?.users || {};
    const streak = getStreakData(data);
    const ids = Object.keys(users);
    const partnerUid = ids.find(id => id !== currentUser.uid);
    const partner = partnerUid ? users[partnerUid] : null;
    return { stats, users, streak, partnerUid, partner, ids };
};

export const getNextMilestone = (current) => {
    const milestones = [3, 7, 14, 30, 50, 100, 180, 365, 500, 1000];
    return milestones.find(n => n > current) || current + 100;
};


window.leaveElo = async () => {
    if (!coupleId || !currentUser || !coupleData) return;
    openEloConfirm({title:'Encerrar este Elo?',message:'Essa ação apaga o Elo para os dois e remove chama, sinergia, Coins, Bolsa, missões, conquistas, mensagens, notificações e momentos. Não pode ser desfeita.',confirmLabel:'Encerrar e apagar tudo',danger:true,onConfirm:performLeaveElo});
};
const performLeaveElo = async () => {
    if (!coupleId || !currentUser || !coupleData) return;
    const oldCoupleId = coupleId;
    const relationshipRef = doc(db, 'relationships', oldCoupleId);
    const loading = document.getElementById('loading-screen');
    if (loading) loading.classList.remove('hidden');
    try {
        closeCoupleModal();
        stopSessionListeners();
        S.socialView='list'; S.socialChatFriendId=''; S.socialChatMessages=[]; S.socialChatReady=false;
        // V37 · O servidor apaga o Elo, as subcoleções, a mídia, o perfil social e as
        // amizades nos outros Elos, e desvincula os perfis dos dois.
        await callEloLifecycle('elo.leave', { coupleId: oldCoupleId });

        localStorage.removeItem('elo_coupleId');
        localStorage.removeItem('elo_chat_last_seen');
        coupleId = null; coupleData = null; S.chatMessages = []; S.chatInitialized = false;
        resetMomentsPagination();
        S.chatUnreadCount = 0; S.lastRelationshipRenderSignature = '';
        document.getElementById('main-header').classList.add('hidden');
        document.getElementById('main-content').classList.add('hidden');
        document.getElementById('main-nav').classList.add('hidden');
        document.getElementById('auth-screen').classList.remove('hidden');
        showToast('Elo encerrado. Todo o progresso foi apagado.', 'success');
    } catch (e) {
        console.error('Erro ao encerrar Elo:', e);
        showToast(e?.message || 'Não foi possível encerrar o Elo. Tente novamente.', 'error');
        // Nada foi apagado: volta a sincronizar o Elo normalmente.
        if (coupleId === oldCoupleId) setupSync();
    } finally {
        if (loading) loading.classList.add('hidden');
    }
};

window.openCoupleModal = () => {
    if (!coupleData) return;
    const { stats, streak, partner } = getCoupleStats(coupleData);
    const myData = coupleData.users?.[currentUser.uid] || {};
    const createdAt = coupleData.createdAt ? new Date(coupleData.createdAt) : null;
    const partnerChecked = partner?.lastCheckInDate === getGameDateKey();
    const myChecked = myData.lastCheckInDate === getGameDateKey();
    const code = myEloInviteCode() || '------';
    const inviteExpired = !partner && myEloInviteExpired();
    const next = getNextMilestone(streak.current || 0);
    const progress = Math.min(100, Math.max(0, ((streak.current || 0) / next) * 100));
    const content = document.getElementById('couple-modal-content');
    content.innerHTML = `
                <div class="rounded-3xl p-5 bg-gradient-to-br from-pink-600 via-purple-600 to-indigo-700 shadow-xl relative overflow-hidden">
                    <div class="absolute -right-10 -top-10 w-36 h-36 rounded-full bg-white/10"></div>
                    <div class="absolute -left-12 -bottom-12 w-40 h-40 rounded-full bg-white/5"></div>
                    <div class="relative z-10 flex items-center justify-center gap-4">
                        <div class="text-center">
                            <div class="w-16 h-16 rounded-2xl bg-slate-950/30 border border-white/20 flex items-center justify-center overflow-hidden">
                                ${myData.photoUrl ? `<img src="${escapeHTML(myData.photoUrl)}" class="w-full h-full object-cover"/>` : `<span class="text-2xl font-black text-white">${escapeHTML((myData.name || 'E').charAt(0).toUpperCase())}</span>`}
                            </div>
                            <p class="text-xs font-black text-white mt-2">${escapeHTML(myData.name || 'Você')}</p>
                        </div>
                        <div class="flex flex-col items-center">
                            <i class="ph-fill ph-heart text-3xl text-white animate-pulse"></i>
                            <span class="text-[9px] text-white/70 uppercase tracking-widest mt-1">Elo</span>
                        </div>
                        <div class="text-center">
                            <div class="w-16 h-16 rounded-2xl bg-slate-950/30 border border-white/20 flex items-center justify-center overflow-hidden">
                                ${partner ? (partner.photoUrl ? `<img src="${escapeHTML(partner.photoUrl)}" class="w-full h-full object-cover"/>` : `<span class="text-2xl font-black text-white">${escapeHTML((partner.name || 'P').charAt(0).toUpperCase())}</span>`) : `<i class="ph-bold ph-user-plus text-2xl text-white/50"></i>`}
                            </div>
                            <p class="text-xs font-black text-white mt-2">${partner ? escapeHTML(partner.name) : 'Aguardando...'}</p>
                        </div>
                    </div>
                    <div class="relative z-10 mt-5 text-center">
                        <p class="text-4xl font-black text-white">🔥 ${streak.current || 0}</p>
                        <p class="text-xs text-white/80 font-bold uppercase tracking-widest">dias de chama</p>
                    </div>
                </div>

                <div class="grid grid-cols-2 gap-3">
                    <div class="bg-slate-950 rounded-2xl border border-slate-800 p-4">
                        <p class="text-[9px] uppercase tracking-widest text-slate-500 font-black">Recorde</p>
                        <p class="text-2xl font-black text-pink-400 mt-1">${streak.longest || 0}</p>
                        <p class="text-[10px] text-slate-500">dias</p>
                    </div>
                    <div class="bg-slate-950 rounded-2xl border border-slate-800 p-4">
                        <p class="text-[9px] uppercase tracking-widest text-slate-500 font-black">Sinergia</p>
                        <p class="text-2xl font-black text-rose-400 mt-1">${Number(stats.synergy ?? 50)}</p>
                        <p class="text-[10px] text-slate-500">pontos</p>
                    </div>
                </div>

                <div class="bg-slate-950 rounded-2xl border border-slate-800 p-4">
                    <div class="flex justify-between items-center mb-2">
                        <div><p class="text-xs font-black text-white">Próximo marco</p><p class="text-[10px] text-slate-500">${streak.current || 0} → ${next} dias</p></div>
                        <span class="text-xs font-black text-orange-400">${Math.round(progress)}%</span>
                    </div>
                    <div class="h-2 rounded-full bg-slate-800 overflow-hidden"><div class="h-full bg-gradient-to-r from-orange-500 to-pink-500 rounded-full" style="width:${progress}%"></div></div>
                </div>

                <div class="bg-slate-950 rounded-2xl border border-slate-800 p-4 space-y-3">
                    <p class="text-[9px] uppercase tracking-widest text-slate-500 font-black">Check-in de hoje</p>
                    <div class="flex items-center justify-between"><span class="text-sm font-bold text-slate-200">${escapeHTML(myData.name || 'Você')}</span><span class="text-xs font-black ${myChecked ? 'text-emerald-400' : 'text-amber-400'}">${myChecked ? '✓ Fez hoje' : '○ Pendente'}</span></div>
                    <div class="flex items-center justify-between"><span class="text-sm font-bold text-slate-200">${partner ? escapeHTML(partner.name) : 'Seu par'}</span><span class="text-xs font-black ${partnerChecked ? 'text-emerald-400' : 'text-slate-500'}">${partner ? (partnerChecked ? '✓ Fez hoje' : '○ Ainda não') : 'Aguardando conexão'}</span></div>
                </div>

                <div class="bg-slate-950 rounded-2xl border border-slate-800 p-4">
                    <p class="text-[9px] uppercase tracking-widest text-slate-500 font-black mb-2">Código do convite</p>
                    <div class="flex gap-2">
                        <div class="flex-1 bg-slate-900 rounded-xl px-4 py-3 font-mono text-xl font-black tracking-[0.35em] text-indigo-300 text-center border border-slate-800">${escapeHTML(code)}</div>
                        <button data-click="copyEloCode()" class="w-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center"><i class="ph-bold ph-copy"></i></button>
                    </div>
                    ${!partner && coupleData.inviteExpiresAt ? `<p class="text-[10px] mt-2 ${inviteExpired ? 'text-amber-400' : 'text-slate-500'}">${inviteExpired ? 'Este código expirou.' : `Vale até ${new Date(coupleData.inviteExpiresAt).toLocaleDateString('pt-BR')}.`} <button data-click="renewEloInvite()" class="font-black text-indigo-300 underline">Gerar novo código</button></p>` : ''}
                </div>

                <button data-click="openRelationshipDateModal()" class="w-full bg-pink-500/10 border border-pink-500/20 rounded-2xl p-4 text-left"><p class="text-[9px] uppercase tracking-widest text-pink-400 font-black">Data do relacionamento</p><p class="text-lg font-black text-white mt-1">${coupleData.relationshipStartDate ? new Date(`${coupleData.relationshipStartDate}T12:00:00`).toLocaleDateString('pt-BR') : 'Definir nossa data'}</p><p class="text-xs text-slate-400 mt-1">${relationshipDurationText(coupleData)}</p></button>
                ${createdAt ? `<p class="text-center text-[10px] text-slate-600">Elo criado em ${createdAt.toLocaleDateString('pt-BR')} · esta data não entra no cálculo do relacionamento.</p>` : ''}
                ${partner ? '' : `<button data-click="openJoinPartnerEloModal()" class="w-full bg-gradient-to-r from-pink-600 to-purple-600 text-white font-black py-3.5 rounded-xl shadow-lg active:scale-95 flex items-center justify-center gap-2"><i class="ph-bold ph-sign-in"></i> Entrar no Elo do meu amor</button>`}
                ${partner ? '' : `<button data-click="copyEloCode()" class="w-full bg-slate-800 text-white font-black py-3 rounded-xl border border-slate-700 active:scale-95">🔢 Copiar meu código de convite</button>`}
                ${partner ? '' : `<button data-click="copyInviteLink()" class="w-full bg-slate-900 text-slate-300 font-black py-3 rounded-xl border border-slate-800 active:scale-95">🔗 Copiar link direto (opcional)</button>`}
                <button data-click="shareElo()" class="w-full bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-black py-3 rounded-xl active:scale-95 flex items-center justify-center gap-2"><i class="ph-fill ph-share-network"></i> Compartilhar convite</button>
                <div class="pt-2 border-t border-slate-800">
                    <button data-click="leaveElo()" class="w-full bg-red-950/40 hover:bg-red-950/60 border border-red-500/30 text-red-300 font-black py-3 rounded-xl active:scale-95 flex items-center justify-center gap-2">
                        <i class="ph-bold ph-heart-break"></i> Sair e encerrar este Elo
                    </button>
                    <p class="text-[9px] text-red-300/60 text-center mt-2">Isso apaga o progresso, missões, moedas, mensagens e demais dados deste casal para os dois.</p>
                </div>
            `;
    document.getElementById('couple-modal').classList.remove('hidden');
};

window.closeCoupleModal = () => document.getElementById('couple-modal').classList.add('hidden');

window.openJoinPartnerEloModal = () => {
    const users = coupleData?.users || {};
    const hasPartner = Object.keys(users).some(uid => uid !== currentUser?.uid);

    if (hasPartner) {
        return showToast('Este Elo já possui um parceiro. Para trocar de Elo, encerre o vínculo atual primeiro.', 'info');
    }

    closeCoupleModal();
    openGenericModal(`
                <div class="space-y-4">
                    <div class="flex items-start justify-between gap-3">
                        <div>
                            <p class="text-[10px] uppercase tracking-widest font-black text-purple-400">Conectar ao seu amor</p>
                            <h3 class="text-xl font-black text-white mt-1">Entrar em outro Elo</h3>
                            <p class="text-xs text-slate-400 mt-2">Como seu Elo atual ainda está vazio, você pode trocar para o código do seu amor sem precisar criar outro vínculo.</p>
                        </div>
                        <button data-click="closeGenericModal()" class="w-9 h-9 rounded-full bg-slate-800 text-slate-300 shrink-0">✕</button>
                    </div>

                    <div class="rounded-2xl bg-slate-900 border border-slate-800 p-4">
                        <label class="text-[10px] uppercase tracking-widest font-black text-slate-500 block mb-2">Código do convite do seu amor</label>
                        <input
                            id="switch-elo-code"
                            type="text"
                            inputmode="text"
                            autocapitalize="characters"
                            autocomplete="off"
                            maxlength="6"
                            placeholder="ABC234"
                            data-input="normalizeEloCodeInput(this)"
                            data-enter="switchToPartnerElo()"
                            class="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-4 text-center text-3xl font-black tracking-[0.3em] text-white focus:outline-none focus:border-purple-500"
                        />
                    </div>

                    <div class="rounded-2xl bg-amber-500/5 border border-amber-500/15 p-3">
                        <p class="text-[10px] text-amber-200/80 leading-relaxed">Seu Elo solo atual será removido depois que a conexão com o novo código for confirmada. Seus dados pessoais, como Coins, XP, nome, foto e personagem, serão preservados.</p>
                    </div>

                    <button data-click="switchToPartnerElo()" class="w-full bg-gradient-to-r from-pink-600 to-purple-600 text-white font-black py-3.5 rounded-xl">
                        Entrar nesse Elo
                    </button>
                </div>
            `);

    setTimeout(() => document.getElementById('switch-elo-code')?.focus(), 80);
};

window.switchToPartnerElo = async () => {
    if (!currentUser || !coupleId || !coupleData) return;

    const input = document.getElementById('switch-elo-code');
    const targetCode = normalizeEloJoinCode(input?.value || '');

    if (!isValidEloJoinCode(targetCode)) {
        input?.focus({preventScroll:true});
        return showToast('Digite o código do convite do Elo do seu amor.', 'info');
    }

    if (targetCode === coupleId || targetCode === myEloInviteCode()) {
        return showToast('Esse já é o seu Elo atual.', 'info');
    }

    const currentUsers = coupleData.users || {};
    const currentIds = Object.keys(currentUsers);

    if (currentIds.some(uid => uid !== currentUser.uid)) {
        return showToast('Seu Elo atual já possui um parceiro e não pode ser trocado automaticamente.', 'error');
    }

    const loading = document.getElementById('loading-screen');
    if (loading) {
        loading.classList.remove('hidden','opacity-0','pointer-events-none');
    }

    const oldCode = coupleId;
    const oldData = coupleData;
    const myOldData = oldData.users?.[currentUser.uid] || {};

    try {
        // V37 · A troca (com saldo, XP e personagem) é feita pelo servidor.
        // S2 · O servidor devolve o ID do Elo (aleatório nos Elos novos), que não é o código.
        const { coupleId: targetId } = await callEloLifecycle('elo.switch', { code: targetCode });
        stopSessionListeners();
        S.socialView = 'list';
        S.socialChatFriendId = '';
        S.socialChatMessages = [];
        S.socialChatReady = false;
        coupleId = targetId;
        coupleData = null;
        resetMomentsPagination();
        localStorage.setItem('elo_coupleId', targetId);
        closeGenericModal();
        setupSync();
        showToast('Vocês agora estão no mesmo Elo! ❤️', 'success');
    } catch (err) {
        console.error('Troca de Elo:', err);
        showToast(err?.message || 'Não foi possível trocar de Elo agora. Tente novamente.', 'error');
    } finally {
        if (loading) loading.classList.add('hidden');
    }
};

window.copyEloCode = async () => {
    const code = myEloInviteCode(); if (!code) return;
    if (myEloInviteExpired()) return showToast('Este código expirou. Toque em "Gerar novo código".', 'info');
    try { await navigator.clipboard.writeText(code); showToast('Código do convite copiado!', 'success'); }
    catch { showToast(`Seu código é ${code}`, 'info'); }
};
// S2 · Novo código (o anterior expirou ou foi compartilhado com a pessoa errada).
window.renewEloInvite = async () => {
    try {
        const { inviteCode } = await callEloLifecycle('elo.renewInvite', {});
        if (coupleData) coupleData = { ...coupleData, inviteCode };
        showToast(`Novo código: ${inviteCode}`, 'success');
        window.openCoupleModal?.();
    } catch (err) { showToast(err?.message || 'Não foi possível gerar um novo código agora.', 'error'); }
};
window.shareElo = async () => {
    const code = myEloInviteCode(); if (!code) return;
    if (myEloInviteExpired()) return showToast('Este código expirou. Toque em "Gerar novo código".', 'info');
    const myName = coupleData?.users?.[currentUser.uid]?.name || 'seu amor';
    const inviteUrl = getInviteUrl(code);
    const text = `💕 ${myName} te convidou para entrar no Elo!\n\nCódigo do convite: ${code}\n\nAbra o Elo, entre com sua conta Google e digite esse código. Não precisa abrir o link. ❤️\n\nSe preferir, link direto:\n${inviteUrl}`;
    try {
        if (navigator.share) await navigator.share({ title: 'Convite para o Elo ❤️', text, url: inviteUrl });
        else { await navigator.clipboard.writeText(text); showToast('Link de convite copiado!', 'success'); }
    } catch (err) { if (err?.name !== 'AbortError') showToast('Não foi possível compartilhar agora.', 'error'); }
};

window.copyInviteLink = async () => {
    const code = myEloInviteCode(); if (!code) return;
    const url = getInviteUrl(code);
    try { await navigator.clipboard.writeText(url); showToast('Link direto copiado!', 'success'); }
    catch { showToast(url, 'info'); }
};

const getRelationshipStartDate = data => {
    const raw = data?.relationshipStartDate;
    if (!raw) return null;
    const d = new Date(`${raw}T00:00:00`);
    return Number.isNaN(d.getTime()) ? null : d;
};
export const getRelationshipDays = data => {
    const start = getRelationshipStartDate(data);
    if (!start) return null;
    const today = new Date(); today.setHours(0,0,0,0);
    return Math.max(0, Math.floor((today - start) / 86400000));
};
const relationshipDurationText = data => {
    const days = getRelationshipDays(data);
    if (days === null) return 'Definam quando o relacionamento começou';
    if (days === 0) return 'Começou hoje ❤️';
    return `${days.toLocaleString('pt-BR')} ${days===1?'dia':'dias'} juntos`;
};
window.openRelationshipDateModal = () => {
    const current = coupleData?.relationshipStartDate || '';
    openGenericModal(`<div class="space-y-4"><div class="flex justify-between items-start"><div><p class="text-[10px] uppercase tracking-widest font-black text-pink-400">❤️ Nossa data</p><h3 class="text-xl font-black text-white">Início do relacionamento</h3></div><button data-click="closeGenericModal()" class="text-slate-500">✕</button></div><p class="text-xs text-slate-400">Essa data será usada para calcular os dias juntos, aniversários, retrospectivas e conquistas. Ela não depende da data em que vocês criaram o Elo.</p><input id="relationship-start-date" type="date" max="${getGameDateKey()}" value="${current}" class="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 text-white"><button data-click="saveRelationshipStartDate()" class="w-full bg-pink-600 text-white font-black py-3 rounded-xl">Salvar nossa data</button></div>`);
};
window.saveRelationshipStartDate = async () => {
    const value=document.getElementById('relationship-start-date')?.value;
    if(!value) return showToast('Escolha uma data.','error');
    if(new Date(`${value}T00:00:00`) > new Date()) return showToast('A data não pode estar no futuro.','error');
    const persist=async()=>{try{await updateDoc(doc(db,'relationships',coupleId),{relationshipStartDate:value,relationshipStartDateUpdatedAt:Date.now()});closeGenericModal();showToast('Data do relacionamento salva! ❤️','success');}catch(e){console.error(e);showToast('Não foi possível salvar a data.','error');}};
    const changing=!!coupleData?.relationshipStartDate && coupleData.relationshipStartDate!==value;
    if(changing) return openEloConfirm({title:'Alterar a data do relacionamento?',message:'Isso recalcula os dias juntos, marcos e retrospectivas do Elo.',confirmLabel:'Alterar data',onConfirm:persist});
    await persist();
};
