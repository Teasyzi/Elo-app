// Chat incremental (V36.11.14): ao redesenhar a lista de mensagens, só as linhas que mudaram
// são trocadas. Isso mantém mídia carregada, foco e rolagem estáveis enquanto chegam mensagens.
// Antes era um monkey-patch do setter `innerHTML` do #chat-messages.
import { fluidityStats } from '../ui/fluidity.js';

const messageIds = root => [...root.querySelectorAll('[data-chat-message]')].map(el => el.dataset.chatMessage).filter(Boolean);
const topRowForMessage = (root, id) => [...root.querySelectorAll('[data-chat-message]')].find(el => el.dataset.chatMessage === id)?.closest('.elo-message-row') || null;
const comparableRow = row => {
    if (!row) return '';
    const copy = row.cloneNode(true);
    copy.querySelectorAll('[data-elo-gesture-bound]').forEach(node => node.removeAttribute('data-elo-gesture-bound'));
    copy.removeAttribute?.('data-elo-gesture-bound');
    return copy.outerHTML;
};

export function setChatMessagesHtml(el, html) {
    const template = document.createElement('template');
    template.innerHTML = String(html);
    const next = template.content, oldIds = messageIds(el), newIds = messageIds(next);
    // Sem mensagens antigas, ou com a ordem alterada: redesenho completo.
    if (!oldIds.length || newIds.length < oldIds.length || !oldIds.every((id, i) => newIds[i] === id)) {
        fluidityStats.chatFallbacks++;
        el.innerHTML = html;
        return;
    }
    for (const id of oldIds) {
        const oldRow = topRowForMessage(el, id), newRow = topRowForMessage(next, id);
        if (!oldRow || !newRow) { fluidityStats.chatFallbacks++; el.innerHTML = html; return; }
        if (comparableRow(oldRow) !== comparableRow(newRow)) oldRow.replaceWith(newRow.cloneNode(true));
    }
    const nextTyping = next.querySelector('.elo-typing-row');
    el.querySelector('.elo-typing-row')?.remove();
    if (newIds.length > oldIds.length) {
        const lastOld = oldIds[oldIds.length - 1];
        const lastRow = [...next.querySelectorAll('[data-chat-message]')].find(x => x.dataset.chatMessage === lastOld)?.closest('.elo-message-row');
        let node = lastRow?.nextSibling;
        while (node) {
            const copy = node.cloneNode(true);
            if (!(copy.nodeType === 1 && copy.classList?.contains('elo-typing-row'))) el.appendChild(copy);
            node = node.nextSibling;
        }
    }
    if (nextTyping) el.appendChild(nextTyping.cloneNode(true));
    fluidityStats.chatPatches++;
}
