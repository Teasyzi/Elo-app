// Painel de emojis do Chat (V37 · Etapa 5, padrão WhatsApp): abre no lugar do teclado,
// com "Recentes" e categorias. Lista própria, sem baixar nada.

import { escapeHTML } from '../ui/html.js';

const CATS = [
    { id: 'recent', icon: 'ph-clock', name: 'Recentes', list: [] },
    { id: 'faces', icon: 'ph-smiley', name: 'Carinhas', list: '😀 😃 😄 😁 😆 😅 🤣 😂 🙂 😉 😊 😇 🥰 😍 🤩 😘 😗 ☺️ 😚 😙 🥲 😋 😛 😜 🤪 😝 🤗 🤭 🫢 🤫 🤔 🫡 🤐 🤨 😐 😑 😶 🫥 😏 😒 🙄 😬 😮‍💨 😌 😔 😪 🤤 😴 😷 🤒 🥵 🥶 🥴 😵 🤯 🤠 🥳 🥸 😎 🤓 🧐 😕 🫤 😟 🙁 ☹️ 😮 😯 😲 😳 🥺 🥹 😦 😧 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 🤬 😈 👿 💀 🤡 👻 👽 🤖 😺 😸 😹 😻 😼 😽 🙀 😿 😾'.split(' ') },
    { id: 'love', icon: 'ph-heart', name: 'Amor', list: '❤️ 🧡 💛 💚 💙 💜 🤎 🖤 🤍 🩷 🩵 🩶 💖 💗 💓 💞 💕 💘 💝 💟 ❣️ 💔 ❤️‍🔥 ❤️‍🩹 💌 💋 💏 💑 👩‍❤️‍👨 👨‍❤️‍👨 👩‍❤️‍👩 🫶 🥰 😍 😘 😻 💐 🌹 🥀 🌷 🌸 💍 💎 🎁 🧸 🔥 ✨ 💫 ⭐ 🌙 ☀️ 🌈'.split(' ') },
    { id: 'hands', icon: 'ph-hand-waving', name: 'Gestos', list: '👍 👎 👌 🤌 🤏 ✌️ 🤞 🫰 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ 👋 🤚 🖐️ ✋ 🖖 🫱 🫲 👏 🙌 👐 🤲 🤝 🙏 ✍️ 💅 🤳 💪 🦵 🦶 👂 👃 🧠 👀 👁️ 👅 👄 🙋 🙆 🙅 🤷 🤦 🙇 💃 🕺 🚶 🏃 🧘 🛌'.split(' ') },
    { id: 'food', icon: 'ph-hamburger', name: 'Comida', list: '🍕 🍔 🍟 🌭 🥪 🌮 🌯 🥗 🍝 🍜 🍣 🍱 🥟 🍤 🍗 🥩 🥓 🍳 🥞 🧇 🥐 🍞 🧀 🍿 🍩 🍪 🎂 🍰 🧁 🍫 🍬 🍭 🍦 🍨 🍧 🍓 🍒 🍑 🥭 🍍 🍌 🍉 🍇 🍎 🥑 🥥 ☕ 🍵 🧋 🥤 🍺 🍻 🥂 🍷 🍸 🍹 🧉'.split(' ') },
    { id: 'fun', icon: 'ph-soccer-ball', name: 'Atividades', list: '🎉 🎊 🎈 🎁 🎀 🪅 🎂 🎄 🎃 🎆 🎇 🧨 ⚽ 🏀 🏐 🎾 🏓 🎳 🎮 🕹️ 🎲 🧩 ♟️ 🎯 🎬 🎤 🎧 🎵 🎶 🎸 🎹 🥁 🎨 📸 📚 ✈️ 🏖️ 🏕️ 🎡 🎢 🚗 🏍️ 🚲 🛍️ 🏠 🛋️ 🛁 💤'.split(' ') },
    { id: 'nature', icon: 'ph-flower', name: 'Natureza', list: '🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🐔 🐧 🐦 🐤 🦆 🦉 🦋 🐝 🐞 🐢 🐍 🐬 🐳 🐠 🦄 🌵 🌲 🌴 🌱 🍀 🍁 🍂 🌻 🌼 🌺 🌞 🌝 🌛 ⭐ 🌟 ⚡ ☔ ❄️ ☃️ 🌊 🌍'.split(' ') },
    { id: 'symbols', icon: 'ph-hash', name: 'Símbolos', list: '✅ ❌ ❓ ❗ ‼️ ⁉️ 💯 🔥 ✨ 💥 💢 💤 💬 💭 🗯️ ♾️ 🆗 🆒 🆕 🔝 🔜 ⏰ ⏳ 📍 📌 🔔 🔕 💡 📱 💻 💸 💰 🏆 🥇 🎖️ 🍀 🧿 ☮️ ☯️ ♈ ♉ ♊ ♋ ♌ ♍ ♎ ♏ ♐ ♑ ♒ ♓'.split(' ') }
];
const RECENT_KEY = 'elo_emoji_recent';
const recent = () => { try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]').slice(0, 32); } catch (_) { return []; } };
const pushRecent = e => { try { localStorage.setItem(RECENT_KEY, JSON.stringify([e, ...recent().filter(x => x !== e)].slice(0, 32))); } catch (_) {} };
let currentCat = '';

const gridHTML = id => {
    const cat = CATS.find(c => c.id === id) || CATS[1];
    const list = cat.id === 'recent' ? recent() : cat.list;
    if (!list.length) return '<p class="elo-emoji-empty">Os emojis que você usar aparecem aqui.</p>';
    return list.map(e => `<button type="button" data-emoji="${escapeHTML(e)}">${e}</button>`).join('');
};
const render = panel => {
    panel.innerHTML = `<div class="elo-emoji-tabs" role="tablist">${CATS.map(c => `<button type="button" role="tab" data-emoji-cat="${c.id}" class="${c.id === currentCat ? 'is-active' : ''}" aria-label="${c.name}"><i class="ph-bold ${c.icon}"></i></button>`).join('')}</div><div class="elo-emoji-grid">${gridHTML(currentCat)}</div>`;
};

const insertAtCursor = text => {
    const input = document.getElementById('chat-input');
    if (!input) return;
    const start = input.selectionStart ?? input.value.length, end = input.selectionEnd ?? input.value.length;
    input.value = input.value.slice(0, start) + text + input.value.slice(end);
    const pos = start + text.length;
    try { input.setSelectionRange(pos, pos); } catch (_) {}
    window.handleChatComposerInput?.(input);
};

const setToggleIcon = open => {
    const btn = document.getElementById('chat-emoji-toggle');
    if (!btn) return;
    btn.innerHTML = `<i class="ph-bold ${open ? 'ph-keyboard' : 'ph-smiley'}"></i>`;
    btn.setAttribute('aria-label', open ? 'Voltar para o teclado' : 'Emojis');
};
export const closeChatEmojiPanel = () => {
    document.getElementById('elo-chat-emoji-panel')?.remove();
    setToggleIcon(false);
};
window.toggleChatEmojiPanel = () => {
    const existing = document.getElementById('elo-chat-emoji-panel');
    if (existing) {
        // Como no WhatsApp: o ícone vira teclado; tocar volta para o teclado.
        closeChatEmojiPanel();
        document.getElementById('chat-input')?.focus({ preventScroll: true });
        return;
    }
    const composer = document.querySelector('.elo-chat-composer');
    if (!composer) return;
    document.getElementById('chat-input')?.blur();
    currentCat = currentCat || (recent().length ? 'recent' : 'faces');
    const panel = document.createElement('div');
    panel.id = 'elo-chat-emoji-panel';
    panel.className = 'elo-emoji-panel';
    render(panel);
    panel.addEventListener('pointerdown', e => e.preventDefault());
    panel.addEventListener('click', e => {
        const cat = e.target.closest('[data-emoji-cat]');
        if (cat) { currentCat = cat.dataset.emojiCat; render(panel); return; }
        const em = e.target.closest('[data-emoji]');
        if (em) { insertAtCursor(em.dataset.emoji); pushRecent(em.dataset.emoji); }
    });
    composer.after(panel);
    setToggleIcon(true);
    requestAnimationFrame(() => { const list = document.getElementById('chat-messages'); if (list) list.scrollTop = list.scrollHeight; });
};
window.closeChatEmojiPanel = closeChatEmojiPanel;
// Para a reação com "+": recentes primeiro, depois carinhas e amor.
window.eloReactionEmojiList = () => [...new Set([...recent(), ...CATS[2].list, ...CATS[1].list, ...CATS[3].list])].slice(0, 160);
window.eloPushRecentEmoji = pushRecent;
