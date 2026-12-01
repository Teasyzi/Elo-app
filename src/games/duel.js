// Duelos no chat (Etapa 5): desafio por turnos (jogo da velha) com aposta opcional de vale.
// Tudo passa pelo Worker (/economy: duel.create, duel.respond, duel.cancel, duel.move), que
// valida as jogadas e, na vitória com aposta, cria o vale devido por quem perdeu. O estado
// vive na mensagem do chat (type 'duel'), então o tabuleiro atualiza pelo listener do chat.

import { DUEL_GAMES, DUEL_STAKES, EMPTY_BOARD } from '../../shared/elo-duels.js';
import { getProfileName } from '../core/people.js';
import { callEconomy } from '../core/worker-client.js';
import { createPartnerNotification } from '../notifications/center.js';
import { escapeHTML } from '../ui/html.js';

const busy = new Set(); // duelos com uma chamada em andamento (evita toque duplo)
let pickedStake = '';

const errorToast = (e, fallback) => showToast(e?.message || fallback, 'error');

// ---------- Desafiar ----------
window.openDuelPicker = () => {
    pickedStake = '';
    const game = DUEL_GAMES.velha;
    openGenericModal(`<div class="space-y-4 elo-duel-picker">
        <div class="flex items-start justify-between gap-3"><div><p class="text-[10px] uppercase tracking-widest font-black text-pink-400">⚔️ Duelo no chat</p><h3 class="text-xl font-black text-white">${game.emoji} ${game.name}</h3><p class="text-xs text-slate-400 mt-1">Vocês jogam por turnos aqui no chat. Quem desafia começa.</p></div><button data-click="closeGenericModal()" class="text-slate-500">✕</button></div>
        <div><p class="text-[10px] uppercase tracking-widest font-black text-slate-500 mb-2">Valendo um vale? (opcional)</p>
            <div class="grid grid-cols-2 gap-2" id="duel-stakes">
                <button type="button" data-click="pickDuelStake(this)" data-stake="" class="elo-duel-stake is-picked"><span>🤝</span><b>Só pela diversão</b></button>
                ${DUEL_STAKES.map(s => `<button type="button" data-click="pickDuelStake(this)" data-stake="${s.id}" class="elo-duel-stake"><span>${s.emoji}</span><b>${escapeHTML(s.title)}</b></button>`).join('')}
            </div>
            <p class="text-[10px] text-slate-500 mt-2">Quem perder fica devendo o vale a quem ganhar. Empate: ninguém deve nada.</p></div>
        <button data-click="createDuel()" class="w-full bg-pink-600 text-white font-black py-3.5 rounded-xl">Enviar desafio</button>
    </div>`);
};
window.pickDuelStake = btn => {
    pickedStake = btn?.dataset.stake || '';
    document.querySelectorAll('#duel-stakes .elo-duel-stake').forEach(b => b.classList.toggle('is-picked', b === btn));
};
window.createDuel = async () => {
    if (busy.has('new')) return;
    busy.add('new');
    try {
        await callEconomy('duel.create', { game: 'velha', ...(pickedStake ? { stakeId: pickedStake } : {}) });
        closeGenericModal();
        const myName = coupleData?.users?.[currentUser.uid]?.name || 'Seu amor';
        createPartnerNotification({ title: `⚔️ ${myName} te desafiou`, body: 'Jogo da velha no chat. Aceita?', type: 'game' });
        if (window.activeTab !== 'chat') window.switchTab?.('chat');
    } catch (e) { errorToast(e, 'Não foi possível enviar o desafio.'); }
    finally { busy.delete('new'); }
};

// ---------- Responder, cancelar e jogar ----------
const duelCall = async (messageId, action, payload, fallback) => {
    if (busy.has(messageId)) return null;
    busy.add(messageId);
    document.querySelector(`[data-duel-id="${CSS.escape(messageId)}"]`)?.classList.add('is-busy');
    try { return await callEconomy(action, { messageId, ...payload }); }
    catch (e) { errorToast(e, fallback); return null; }
    finally {
        busy.delete(messageId);
        document.querySelector(`[data-duel-id="${CSS.escape(messageId)}"]`)?.classList.remove('is-busy');
    }
};
window.respondDuel = async (messageId, accept) => {
    const r = await duelCall(messageId, 'duel.respond', { accept: accept === true }, 'Não foi possível responder.');
    if (r && accept) createPartnerNotification({ title: '⚔️ Desafio aceito!', body: 'Sua vez de jogar no chat.', type: 'game' });
};
window.cancelDuel = messageId => duelCall(messageId, 'duel.cancel', {}, 'Não foi possível cancelar.');
window.playDuelMove = async (messageId, cell) => {
    const r = await duelCall(messageId, 'duel.move', { cell: Number(cell) }, 'Não foi possível jogar agora.');
    if (r?.status === 'done') {
        const myName = coupleData?.users?.[currentUser.uid]?.name || 'Seu amor';
        createPartnerNotification({ title: r.winner === 'draw' ? '⚔️ Deu velha!' : `⚔️ ${myName} venceu o duelo`, body: r.winner === 'draw' ? 'Empate no jogo da velha.' : 'Confira no chat.', type: 'game' });
    }
};

// ---------- Card na conversa ----------
export const duelPreviewText = m => `⚔️ ${DUEL_GAMES[m.duel?.game]?.name || 'Duelo'}`;

export const duelCardHTML = m => {
    const d = m.duel || {};
    const me = currentUser?.uid;
    const other = d.challenger === me ? d.opponent : d.challenger;
    const myTurn = d.status === 'active' && d.turn === me;
    const board = String(d.board || EMPTY_BOARD);
    const win = new Set(d.line || []);
    const stake = d.stake ? `<p class="elo-duel-stake-line">${escapeHTML(d.stake.emoji || '🎟️')} Valendo: <b>${escapeHTML(d.stake.title)}</b></p>` : '<p class="elo-duel-stake-line">🤝 Só pela diversão</p>';
    let status = '', actions = '';
    if (d.status === 'pending') {
        if (d.opponent === me) {
            status = `${escapeHTML(getProfileName(d.challenger))} te desafiou!`;
            actions = `<div class="elo-duel-actions"><button data-click="event.stopPropagation();respondDuel('${m.id}', false)" class="secondary">Agora não</button><button data-click="event.stopPropagation();respondDuel('${m.id}', true)" class="primary">Aceitar</button></div>`;
        } else {
            status = `Esperando ${escapeHTML(getProfileName(other))} aceitar…`;
            actions = `<div class="elo-duel-actions"><button data-click="event.stopPropagation();cancelDuel('${m.id}')" class="secondary">Cancelar desafio</button></div>`;
        }
    } else if (d.status === 'active') {
        status = myTurn ? `Sua vez · você é ${d.marks?.[me] || ''}` : `Vez de ${escapeHTML(getProfileName(d.turn))}`;
    } else if (d.status === 'done') {
        status = d.winner === 'draw' ? 'Deu velha! Empate 🤝' : d.winner === me ? 'Você venceu! 🏆' : `${escapeHTML(getProfileName(d.winner))} venceu 🏆`;
    } else {
        status = d.status === 'declined' ? 'Desafio recusado' : 'Desafio cancelado';
    }
    const showBoard = ['active', 'done'].includes(d.status);
    const cells = showBoard ? `<div class="elo-duel-board">${[...board].map((c, i) => {
        const free = c === '.';
        const playable = myTurn && free;
        return `<button type="button" class="elo-duel-cell ${win.has(i) ? 'is-win' : ''} ${c === 'X' ? 'is-x' : c === 'O' ? 'is-o' : ''}" ${playable ? `data-click="event.stopPropagation();playDuelMove('${m.id}', ${i})"` : 'disabled'} aria-label="Casa ${i + 1}${free ? '' : `: ${c}`}">${free ? '' : c}</button>`;
    }).join('')}</div>` : '';
    return `<div class="elo-chat-duel is-${escapeHTML(d.status || 'pending')} ${myTurn ? 'is-my-turn' : ''}" data-duel-id="${escapeHTML(m.id)}">
        <div class="elo-duel-head"><span>⚔️</span><div><small>Duelo</small><b>${escapeHTML(DUEL_GAMES[d.game]?.name || 'Jogo da velha')}</b></div></div>
        ${stake}${cells}<p class="elo-duel-status">${status}</p>${actions}
    </div>`;
};
