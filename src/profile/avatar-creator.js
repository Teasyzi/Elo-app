// Criador de personagem em tela cheia: o avatar no palco e cada opção desenhada nele.
// Abre pelo Perfil. Salva só o personagem; nome e foto continuam no Perfil.

import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../core/firebase.js';
import { partnerUidOf } from '../notifications/center.js';
import { lookFromCharacter, lookUri } from './avatar-draw.js';
import { AVATAR_COLORS, AVATAR_PARTS, DEFAULT_LOOK, isChosen, lookToCharacter, partChoices, randomLook, stageColor } from './avatar-options.js';

const UNDO_LIMIT = 60;
const SAVE_TIMEOUT = 12000;

let dialog = null, $ = null;
let look = null, saved = null, opened = null; // personagem na tela, o da conta e o de quando abriu
let undo = [], part = AVATAR_PARTS[0], choices = [];
let saving = false, historyArmed = false, noticeTimer = 0;

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const icon = paths => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

const build = () => {
    dialog = document.createElement('dialog');
    dialog.id = 'avatar-creator';
    dialog.className = 'elo-creator';
    dialog.setAttribute('aria-label', 'Criador de personagem');
    dialog.innerHTML = `
        <div class="elo-creator-screen">
            <section class="elo-creator-stage">
                <div class="elo-creator-top">
                    <button type="button" class="elo-creator-round" data-creator="close" aria-label="Fechar">${icon('<path d="M5 5l14 14M19 5L5 19"/>')}</button>
                    <button type="button" class="elo-creator-pill" data-creator="pair" aria-pressed="false">Ver com seu par</button>
                    <button type="button" class="elo-creator-save" data-creator="save">Salvar</button>
                </div>
                <div class="elo-creator-pair"><div data-part="partner" aria-hidden="true"></div><img data-part="me" alt="Seu personagem"></div>
                <div class="elo-creator-side">
                    <button type="button" class="elo-creator-round" data-creator="undo" aria-label="Desfazer">${icon('<path d="M8 5L4 9l4 4"/><path d="M4 9h10a6 6 0 010 12h-3"/>')}</button>
                    <button type="button" class="elo-creator-round" data-creator="random" aria-label="Sortear personagem">${icon('<rect x="4" y="4" width="16" height="16" rx="4"/><g fill="currentColor" stroke="none"><circle cx="8.6" cy="8.6" r="1.5"/><circle cx="15.4" cy="8.6" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="8.6" cy="15.4" r="1.5"/><circle cx="15.4" cy="15.4" r="1.5"/></g>')}</button>
                </div>
            </section>
            <div class="elo-creator-panel">
                <nav class="elo-creator-parts" data-part="parts" aria-label="Partes do personagem">${AVATAR_PARTS.map(p => `<button type="button" data-creator="part" data-id="${p.id}">${p.title}</button>`).join('')}</nav>
                <p class="elo-creator-now" data-part="now" aria-live="polite"></p>
                <div class="elo-creator-colors" data-part="colors" role="group" aria-label="Cor"></div>
                <div class="elo-creator-grid" data-part="grid" role="group"></div>
            </div>
            <div class="elo-creator-ask" data-part="ask" role="alertdialog" aria-label="Salvar antes de sair?" hidden>
                <p>Salvar o personagem antes de sair?</p>
                <div><button type="button" data-creator="discard">Sair sem salvar</button><button type="button" data-creator="save-close">Salvar e sair</button></div>
                <button type="button" data-creator="stay">Continuar editando</button>
            </div>
            <p class="elo-creator-notice" data-part="notice" role="status"></p>
        </div>`;
    const parts = Object.fromEntries([...dialog.querySelectorAll('[data-part]')].map(el => [el.dataset.part, el]));
    const buttons = Object.fromEntries([...dialog.querySelectorAll('.elo-creator-stage [data-creator]')].map(el => [el.dataset.creator, el]));
    $ = { ...parts, buttons, stage: dialog.querySelector('.elo-creator-stage') };
    dialog.addEventListener('click', onClick);
    // A cor livre mostra o resultado enquanto a pessoa arrasta e só entra no "desfazer" ao soltar.
    dialog.addEventListener('input', e => { if (e.target.type === 'color') paintStage({ ...look, [e.target.dataset.key]: e.target.value }); });
    dialog.addEventListener('change', e => { if (e.target.type === 'color') change({ [e.target.dataset.key]: e.target.value }); });
    dialog.addEventListener('cancel', e => { e.preventDefault(); askToClose(); });
    document.body.appendChild(dialog);
};

const notice = text => {
    $.notice.textContent = text;
    $.notice.classList.add('is-on');
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => $.notice.classList.remove('is-on'), 2600);
};

const change = set => {
    const next = { ...look, ...set };
    if (same(next, look)) return paint();
    undo.push(look);
    if (undo.length > UNDO_LIMIT) undo.shift();
    look = next;
    paint();
};

const paintStage = shown => {
    $.me.src = lookUri(shown);
    $.stage.style.setProperty('--stage', stageColor(shown.clothesColor));
};

// Cada parte monta a grade uma vez; depois só troca as imagens, para nada piscar.
const buildPart = () => {
    choices = partChoices(part);
    const cell = ({ name }, i) => `<button type="button" class="elo-creator-option" data-creator="choose" data-index="${i}" aria-label="${name}" title="${name}"><img alt=""></button>`;
    const prints = choices.findIndex(choice => choice.print);
    $.grid.innerHTML = prints < 0 ? choices.map(cell).join('')
        : `${choices.slice(0, prints).map(cell).join('')}<h3>Camisetas com estampa</h3>${choices.slice(prints).map((c, i) => cell(c, i + prints)).join('')}`;
    $.grid.setAttribute('aria-label', part.title);
    $.grid.scrollTop = 0;
    $.colors.dataset.key = '';
    for (const button of $.parts.children) button.setAttribute('aria-pressed', button.dataset.id === part.id);
};

const swatch = color => (color.includes(',') ? `linear-gradient(${color}) border-box` : color);

const paintColors = () => {
    const key = part.color?.(look) || '';
    $.colors.hidden = !key;
    if (!key) return;
    if ($.colors.dataset.key !== key) {
        $.colors.dataset.key = key;
        $.colors.innerHTML = AVATAR_COLORS[key].map((color, i) => `<button type="button" class="elo-creator-color" data-creator="color" data-value="${color}" style="background:${swatch(color)}" aria-label="${color.includes(',') ? 'Duas cores' : 'Cor'} ${i + 1}"></button>`).join('')
            + `<label class="elo-creator-color is-free" title="Outra cor"><input type="color" data-key="${key}" aria-label="Outra cor"></label>`;
        $.colors.scrollLeft = 0;
    }
    const free = $.colors.lastElementChild;
    for (const button of $.colors.children) if (button !== free) button.setAttribute('aria-pressed', button.dataset.value === look[key]);
    free.classList.toggle('is-chosen', !AVATAR_COLORS[key].includes(look[key]));
    free.firstElementChild.value = look[key].split(',')[0];
};

const paintButtons = () => {
    const { save, undo: back } = $.buttons;
    save.disabled = saving || same(look, saved);
    save.textContent = saving ? 'Salvando…' : 'Salvar';
    back.disabled = !undo.length;
};

const paint = () => {
    paintStage(look);
    paintButtons();
    paintColors();
    const cells = $.grid.querySelectorAll('.elo-creator-option');
    let chosen = '';
    choices.forEach((choice, i) => {
        const on = isChosen(look, choice.set);
        if (on) chosen = choice.name;
        cells[i].setAttribute('aria-pressed', on);
        cells[i].firstElementChild.src = lookUri({ ...look, ...choice.set }, part.crop);
    });
    $.now.innerHTML = `${part.title}: <b>${chosen || 'personalizado'}</b>`;
};

const showPair = on => {
    $.stage.classList.toggle('is-pair', on);
    $.buttons.pair.setAttribute('aria-pressed', on);
    $.buttons.pair.textContent = on ? 'Ver só você' : 'Ver com seu par';
};

const save = async () => {
    if (saving || same(look, saved)) return true;
    if (!currentUser?.uid || !coupleId) { notice('Entre na sua conta para salvar.'); return false; }
    if (navigator.onLine === false) { notice('Sem internet. Conecte e toque em Salvar de novo.'); return false; }
    const sent = look, uid = currentUser.uid, character = lookToCharacter(sent);
    saving = true;
    paintButtons();
    let timer = 0;
    try {
        await Promise.race([
            updateDoc(doc(db, 'relationships', coupleId), { [`users.${uid}.character`]: character }),
            new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), SAVE_TIMEOUT); })
        ]);
        saved = opened = sent;
        notice('Personagem salvo');
        window.refreshProfileAvatar?.(character);
        return true;
    } catch (error) {
        console.error('Personagem não salvo:', error);
        notice(error.message === 'timeout' ? 'A internet está lenta. Toque em Salvar de novo.' : 'Não foi possível salvar. Tente de novo.');
        return false;
    } finally {
        clearTimeout(timer);
        saving = false;
        paintButtons();
    }
};

const close = () => {
    $.ask.hidden = true;
    dialog.close();
    clearTimeout(noticeTimer);
    $.notice.classList.remove('is-on');
    if (historyArmed) {
        historyArmed = false;
        if (history.state?.eloOverlay === 'avatar-creator') history.back();
    }
};
const askToClose = () => {
    if (saving) return;
    if (same(look, opened)) return close();
    $.ask.hidden = !$.ask.hidden;
    $.notice.classList.remove('is-on');
    if (!$.ask.hidden) $.ask.querySelector('[data-creator="save-close"]').focus();
};

const actions = {
    close: askToClose,
    discard: close,
    stay: () => { $.ask.hidden = true; $.buttons.close.focus(); },
    save,
    'save-close': async () => { $.ask.hidden = true; if (await save()) close(); },
    undo: () => { if (undo.length) { look = undo.pop(); paint(); } },
    random: () => change(randomLook()),
    pair: () => showPair(!$.stage.classList.contains('is-pair')),
    choose: button => change(choices[Number(button.dataset.index)].set),
    color: button => change({ [$.colors.dataset.key]: button.dataset.value }),
    part: button => {
        part = AVATAR_PARTS.find(p => p.id === button.dataset.id);
        buildPart();
        paint();
        button.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    }
};
function onClick(event) {
    const button = event.target.closest('[data-creator]');
    if (button && !button.disabled) actions[button.dataset.creator]?.(button);
}

window.openAvatarCreator = () => {
    const users = coupleData?.users, uid = currentUser?.uid;
    if (!users?.[uid]) return;
    if (!dialog) build();
    if (dialog.open) return;
    // Quem ainda tem o personagem antigo do app começa do padrão e já pode salvar.
    saved = lookFromCharacter(users[uid].character, uid);
    look = opened = saved || DEFAULT_LOOK;
    undo = [];
    saving = false;
    part = AVATAR_PARTS[0];
    const partnerUid = partnerUidOf(), partner = partnerUid && users[partnerUid];
    $.buttons.pair.style.visibility = partner?.character ? '' : 'hidden';
    $.partner.innerHTML = partner?.character ? window.renderAvatar(partner.character, partnerUid) : '';
    $.ask.hidden = true;
    showPair(false);
    buildPart();
    paint();
    dialog.showModal();
    $.parts.scrollLeft = 0;
    try { history.pushState({ ...history.state, eloOverlay: 'avatar-creator' }, '', location.href); historyArmed = true; } catch (_) {}
};

// Voltar do Android: fecha a pergunta, depois o criador. Devolve true quando tratou.
window.avatarCreatorBack = () => {
    if (!dialog?.open) return false;
    askToClose();
    return true;
};
// Voltar do navegador: com mudança sem salvar, a tela fica e pergunta.
window.addEventListener('popstate', () => {
    if (!dialog?.open || !historyArmed) return;
    historyArmed = false;
    if (saving || !same(look, opened)) {
        try { history.pushState({ ...history.state, eloOverlay: 'avatar-creator' }, '', location.href); historyArmed = true; } catch (_) {}
    }
    askToClose();
});
