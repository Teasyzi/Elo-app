// Recanto do Elo: tela de skins (guarda-roupa da casa). O personagem grande de um lado, girando com o dedo ou o
// mouse (wardrobe-stage.js), e os cartões do outro. Tocar numa skin só mostra a prévia; nada é salvo nem
// comprado até o botão grande embaixo do personagem. Na aba "Personagem" (cabelo, rosto, barba, roupa… de
// look.js) é diferente: cada escolha já vale, e dá para desfazer.

import {
    RECANTO_SKINS, RECANTO_SKIN_GROUPS, RECANTO_SKIN_OFFERS, RECANTO_SKIN_RARITIES, RECANTO_WEAR_PARTS,
    recantoShopDaysLeft, recantoSkinBackInDays, recantoSkinOffers, recantoSkinRarity, recantoSkinsFor
} from '../../shared/recanto-skins.js';
import { cleanWear } from './farm-state.js';
import { LOOK_SECTIONS, changeLook, isColor, lookOptions, lookValue, shuffleLook } from './look.js';
import { createWardrobeStage } from './wardrobe-stage.js';

const PHOTOS_URL = `${import.meta.env.BASE_URL || '/'}recanto/skins/`;
const LOOKS_URL = `${import.meta.env.BASE_URL || '/'}recanto/looks/`;
const TABS = [['shop', 'Loja', 'ph-storefront'], ['all', 'Catálogo', 'ph-squares-four'], ['wear', 'Minhas', 'ph-t-shirt'], ['me', 'Personagem', 'ph-user']];
const PARTS = [['', 'Inteira'], ['head', 'Cabeça'], ['body', 'Corpo'], ['legs', 'Pernas'], ['feet', 'Pés']];
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => `🪙 ${Number(n).toLocaleString('pt-BR')}`;
// Cor livre: matiz (0–360), força e luz (0–100) ↔ '#rrggbb'.
const toHex = ({ h, s, l }) => { const f = n => { const k = (n + h / 30) % 12, a = s / 100 * Math.min(l / 100, 1 - l / 100); return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; };
const toHsl = hex => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
    const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: Math.round(h * 60), s: Math.round(d ? 100 * d / (1 - Math.abs(2 * l - 1)) : 0), l: Math.round(l * 100) };
};
const days = n => `${n} ${n === 1 ? 'dia' : 'dias'}`;

// ctx: { el, root, host, getSave, persist, sfx, toast, now, onCoins, setCharacter, avatarLook, keys, onToggle }
export function createWardrobe(ctx) {
    const { el, root, host, getSave, persist, sfx, toast, now, onCoins, setCharacter, avatarLook, keys, onToggle } = ctx;
    let stage = null, tab = 'shop', group = Object.keys(RECANTO_SKIN_GROUPS)[0], part = '', draft = {}, plain = ''; // plain: foto do visual sem skin
    let section = LOOK_SECTIONS[0].id, mixing = null, past = [], touched = false, soon = 0; // aba "Personagem"; mixing: cor livre aberta { key, h, s, l }
    const save = () => getSave();
    const body = () => (save().look?.body === 'f' ? 'f' : 'm');
    const skins = () => save().skins || [];
    const has = id => !id || skins().includes(id);
    const owned = () => skins().filter(id => RECANTO_SKINS[id]?.body === body());
    const worn = () => cleanWear(save().look?.wear, skins(), body());
    const all = id => Object.fromEntries(RECANTO_WEAR_PARTS.map(p => [p, id || '']));
    const same = (a, b) => RECANTO_WEAR_PARTS.every(p => (a[p] || '') === (b[p] || ''));
    const slotPart = () => (tab === 'wear' ? part : ''); // só em "Minhas" dá para escolher uma parte
    const uses = (wear, id) => (slotPart() ? (wear[part] || '') === id : same(wear, all(id)));
    const $ = name => el.querySelector(`[data-dress="${name}"]`);

    // O que está no palco: a skin inteira, o visual do avatar ou uma mistura, e o que dá para fazer com ele.
    let previewId = 0, status = 'ready';
    const picked = () => {
        const id = draft.head || '', whole = same(draft, all(id));
        const base = !whole ? { name: 'Sua mistura', rarity: '' } : id ? { id, name: RECANTO_SKINS[id].name, rarity: recantoSkinRarity(id) } : { name: 'Meu visual', rarity: '' };
        if (status === 'loading') return { ...base, label: 'Carregando…', icon: 'ph-spinner' };
        if (status === 'failed') return { ...base, label: 'Tentar de novo', icon: 'ph-arrow-clockwise', run: () => preview() };
        if (same(draft, worn()) && tab === 'me' && whole && !id) return { ...base, label: 'Pronto', icon: 'ph-check', run: () => close() };
        if (same(draft, worn())) return { ...base, label: 'Usando', icon: 'ph-check-circle' };
        if (RECANTO_WEAR_PARTS.every(p => has(draft[p]))) return { ...base, label: 'Vestir', icon: 'ph-t-shirt', run: wear };
        const price = RECANTO_SKINS[id].price, missing = price - save().coins;
        if (!recantoSkinOffers(body(), now()).includes(id)) return { ...base, price, label: `Volta à loja em ${days(recantoSkinBackInDays(id, now()))}`, icon: 'ph-lock-simple' };
        if (missing > 0) return { ...base, price, label: `Faltam ${money(missing)}`, icon: 'ph-lock-simple' };
        return { ...base, price, label: `Comprar por ${money(price)}`, icon: 'ph-shopping-cart-simple', run: buy };
    };

    // ---------- Cartões ----------
    // A foto vem de scripts/characters/photos.js; o emoji só aparece se ela demorar ou não carregar.
    const photo = id => `<span class="recanto-card-photo ${slotPart() ? `is-${part}` : ''}">${id ? `<img src="${PHOTOS_URL}${id}.webp" alt="" loading="lazy" decoding="async"><i>${RECANTO_SKINS[id].emoji}</i>` : plain ? `<img class="is-ready" src="${plain}" alt="">` : '<i class="is-fixed">🧑‍🌾</i>'}</span>`;
    const card = (id, offers) => {
        const sk = RECANTO_SKINS[id], mine = has(id);
        const back = mine ? 0 : offers.includes(id) ? 0 : recantoSkinBackInDays(id, now());
        const foot = !id ? 'Sem skin' : mine ? (tab === 'wear' ? '' : 'Sua') : back ? `<i class="ph-bold ph-lock-simple"></i> ${days(back)}` : money(sk.price);
        return `<button class="recanto-card ${back ? 'is-away' : ''}" data-skin="${id}" data-rarity="${id ? recantoSkinRarity(id) : ''}" data-click="recantoSkinTry('${id}')">
            ${photo(id)}<b>${esc(id ? sk.name : 'Meu visual')}</b>${foot ? `<small>${foot}</small>` : ''}<em aria-label="Usando"><i class="ph-bold ph-check"></i></em></button>`;
    };
    const chip = (active, action, label) => `<button class="recanto-dress-chip ${active ? 'is-active' : ''}" data-click="${action}" aria-pressed="${active}">${label}</button>`;
    const cards = (ids, cls = '') => { const offers = recantoSkinOffers(body(), now()); return `<div class="recanto-dress-grid ${cls}">${ids.map(id => card(id, offers)).join('')}</div>`; };
    // ---------- Aba "Personagem" ----------
    const look = () => save().look;
    const sections = () => LOOK_SECTIONS.filter(s => !s.only || s.only(look()));
    const current = () => sections().find(s => s.id === section) || sections()[0];
    const lookCard = (field, value, label) => {
        const on = lookValue(look(), field.key) === value;
        return `<button class="recanto-card is-look ${on ? 'is-picked' : ''}" data-click="recantoLook('${field.key}','${value}')" aria-pressed="${on}">
            <span class="recanto-card-photo"><img src="${LOOKS_URL}${field.key}-${value}-${body()}.webp" alt="" loading="lazy" decoding="async"></span><b>${label}</b></button>`;
    };
    const swatches = field => {
        const value = lookValue(look(), field.key), known = field.options.some(o => o[0] === value), open = mixing?.key === field.key;
        const dot = ([id, label]) => `<button class="recanto-swatch ${id ? '' : 'is-text'} ${value === id ? 'is-active' : ''}" ${id ? `style="--c:${id}" title="${label}" aria-label="${label}"` : ''} data-click="recantoLook('${field.key}','${id}')" aria-pressed="${value === id}">${id ? '' : label}</button>`;
        const range = (name, label, max) => `<label><span>${label}</span><input type="range" min="0" max="${max}" value="${mixing[name]}" data-mix="${name}"></label>`;
        return `<div class="recanto-swatches">${field.options.map(dot).join('')}
            <button class="recanto-swatch is-any ${known ? '' : 'is-active'}" ${known || !isColor(value) ? '' : `style="--c:${value}"`} data-click="recantoLookMix('${field.key}')" aria-expanded="${open}"><i class="ph-bold ph-palette"></i> Outra cor</button></div>
            ${open ? `<div class="recanto-mixer" data-dress="mixer" style="${mixStyle()}">${range('h', 'Cor', 360)}${range('s', 'Força', 100)}${range('l', 'Luz', 100)}</div>` : ''}`;
    };
    const mixStyle = () => `--h:${mixing.h};--s:${mixing.s}%;--l:${mixing.l}%`;
    const meHtml = () => {
        const now = look(), skin = Object.values(worn()).find(Boolean);
        const tool = (action, icon, label, off = false) => `<button class="recanto-dress-chip" data-click="${action}" ${off ? 'disabled' : ''}><i class="ph-bold ${icon}"></i>${label}</button>`;
        return `<div class="recanto-dress-tools">${tool('recantoLookShuffle()', 'ph-shuffle', 'Sortear')}${tool('recantoLookAvatar()', 'ph-user-circle', 'Igual ao avatar')}${tool('recantoLookBack()', 'ph-arrow-counter-clockwise', 'Desfazer', !past.length)}</div>
            <div class="recanto-dress-chips">${sections().map(s => chip(s === current(), `recantoLookSection('${s.id}')`, s.label)).join('')}</div>
            ${skin ? `<p class="recanto-dress-note is-top">Você está usando uma skin. Aqui o personagem aparece sem ela, para você ver as mudanças.</p>` : ''}
            ${current().fields.filter(f => !f.only || f.only(now)).map(f => `<p class="recanto-dress-line"><b>${f.title}</b></p>${f.as === 'cards' ? `<div class="recanto-dress-grid is-looks">${lookOptions(f, now).map(([value, label, group]) => (group ? `<p class="recanto-dress-group">${group}</p>` : '') + lookCard(f, value, label)).join('')}</div>`
                : f.as === 'color' ? swatches(f)
                    : `<div class="recanto-dress-chips is-wrap">${f.options.map(([value, label]) => chip(lookValue(now, f.key) === value, `recantoLook('${f.key}','${value}')`, label)).join('')}</div>`}`).join('')}
            ${current().id === 'body' ? '<p class="recanto-dress-note">Cada corpo tem as suas skins. As que você já comprou ficam guardadas.</p>' : ''}`;
    };
    const panelHtml = () => {
        if (tab === 'shop') return `<p class="recanto-dress-line"><b>Novidades da semana</b><span>Troca em ${days(recantoShopDaysLeft(now()))}</span></p>
            ${cards(recantoSkinOffers(body(), now()), 'is-week')}
            <p class="recanto-dress-note">Toda segunda entram ${RECANTO_SKIN_OFFERS} skins, com os mesmos temas para o casal combinar.</p>`;
        if (tab === 'all') {
            const ids = recantoSkinsFor(body());
            return `<p class="recanto-dress-line"><b>Todas as skins</b><span>Você tem ${owned().length} de ${ids.length}</span></p>
                <div class="recanto-dress-chips">${Object.entries(RECANTO_SKIN_GROUPS).map(([id, label]) => chip(group === id, `recantoSkinGroup('${id}')`, label)).join('')}</div>
                ${cards(ids.filter(id => RECANTO_SKINS[id].group === group))}`;
        }
        if (tab === 'wear') return owned().length ? `<div class="recanto-dress-chips">${PARTS.map(([id, label]) => chip(part === id, `recantoWearSlot('${id}')`, label)).join('')}</div>
                ${cards(['', ...owned()])}
                <p class="recanto-dress-note">Escolha uma parte para misturar skins. Pele e cabelo continuam os do seu personagem.</p>`
            : `<div class="recanto-dress-empty"><b>Você ainda não tem skins</b><span>Experimente as da semana à vontade: a prévia é de graça.</span>${chip(true, "recantoWardrobeTab('shop')", 'Ver a loja')}</div>`;
        return meHtml();
    };

    // ---------- Desenhar ----------
    const renderPanel = ({ keep = false } = {}) => {
        const panel = $('panel'), scroll = keep ? panel.scrollTop : 0;
        panel.innerHTML = panelHtml();
        panel.scrollTop = scroll;
        const row = panel.querySelector('.recanto-dress-chips:not(.is-wrap)'), on = row?.querySelector('.is-active');
        if (on) row.scrollLeft = on.offsetLeft - row.offsetLeft - (row.clientWidth - on.clientWidth) / 2; // no celular a faixa corre para o lado
        el.querySelectorAll('[data-tab]').forEach(b => { b.classList.toggle('is-active', b.dataset.tab === tab); b.setAttribute('aria-pressed', b.dataset.tab === tab); });
        $('coins').textContent = money(save().coins);
        renderPick();
    };
    const renderPick = () => {
        const p = picked(), now = worn();

        $('pick').innerHTML = `<div class="recanto-dress-name" data-rarity="${p.rarity}"><b>${esc(p.name)}</b>${p.rarity ? `<span>${RECANTO_SKIN_RARITIES[p.rarity]}${p.price && !p.run ? `, ${money(p.price)}` : ''}</span>` : ''}</div>
            <div class="recanto-dress-cta">${same(draft, now) ? '' : '<button class="recanto-dress-round" data-click="recantoSkinUndo()" aria-label="Voltar para a roupa de agora" title="Voltar para a roupa de agora"><i class="ph-bold ph-arrow-counter-clockwise"></i></button>'}
            <button class="recanto-dress-go" data-click="recantoSkinConfirm()" ${p.run ? '' : 'disabled'}><i class="ph-bold ${p.icon}"></i> ${p.label}</button></div>`;
        el.querySelectorAll('.recanto-card[data-skin]').forEach(c => {
            const on = uses(draft, c.dataset.skin);
            c.classList.toggle('is-picked', on);
            c.classList.toggle('is-worn', uses(now, c.dataset.skin));
            c.setAttribute('aria-pressed', on);
        });
    };
    const preview = async quiet => {
        const id = ++previewId, current = stage;
        if (!current) return;
        if (!quiet) { status = 'loading'; renderPick(); } // arrastando a cor, o botão não pisca
        const shown = await current.show({ ...save().look, wear: { ...draft } }, picked().rarity, quiet);
        if (stage !== current || id !== previewId) return;
        status = shown ? 'ready' : 'failed';
        if (!shown) toast('Não deu para carregar a prévia. Confira sua conexão e tente de novo.');
        renderPick();
    };
    const setView = name => {
        stage?.view(name);
        const b = $('zoom'), face = name === 'face';
        b.innerHTML = `<i class="ph-bold ${face ? 'ph-person' : 'ph-user-focus'}"></i>`;
        b.title = face ? 'Ver o corpo inteiro' : 'Ver de perto';
        b.setAttribute('aria-label', b.title);
    };

    // ---------- Ações ----------
    const portrait = () => { // foto do cartão "Meu visual"
        const mine = stage;
        stage.portrait({ ...save().look, wear: all('') }).then(url => { if (mine === stage && url) { plain = url; if (tab === 'wear') renderPanel({ keep: true }); } });
    };
    const remember = () => { past.push(look()); if (past.length > 40) past.shift(); };
    // Guarda o visual novo e mostra no palco. O personagem do jogo só é refeito ao fechar a tela.
    const setLook = (next, { quiet = false } = {}) => {
        const turned = next.body !== look().body;
        save().look = { ...next, wear: cleanWear(next.wear, skins(), next.body === 'f' ? 'f' : 'm') };
        touched = true;
        if (turned || !same(draft, all(''))) draft = all('');
        preview(quiet);
    };
    const showSection = () => { const v = current().view; if (stage.viewing !== v) setView(v); };
    const leaveMe = () => { mixing = null; if (touched) portrait(); };
    const commit = next => {
        save().look = { ...save().look, wear: cleanWear(next, skins(), body()) };
        draft = worn();
        persist();
        setCharacter(save().look); touched = false;
        stage?.mood('wave');
        renderPanel({ keep: true });
    };
    const wear = () => { commit(draft); sfx('claim'); };
    const buy = () => {
        const s = save(), id = draft.head, sk = RECANTO_SKINS[id];
        if (!sk || has(id) || s.coins < sk.price) return;
        s.coins -= sk.price;
        s.skins = [...skins(), id];
        onCoins();
        sfx('buy');
        commit(all(id));
        toast(`${sk.emoji} ${sk.name} é sua! Já está usando.`);
    };
    const open = () => {
        if (stage || !save().look) return;
        draft = worn(); part = '';
        tab = owned().length ? 'wear' : 'shop';
        past = []; mixing = null; touched = false;
        el.innerHTML = `
            <div class="recanto-dress-title"><button class="recanto-dress-round" data-click="recantoCloseWardrobe()" aria-label="Fechar"><i class="ph-bold ph-arrow-left"></i></button><h2>Guarda-roupa</h2></div>
            <div class="recanto-dress-top"><nav>${TABS.map(([id, label, icon]) => `<button data-tab="${id}" data-click="recantoWardrobeTab('${id}')"><i class="ph-fill ${icon}"></i>${label}</button>`).join('')}</nav><span class="recanto-dress-coins" data-dress="coins"></span></div>
            <div class="recanto-dress-slot" data-dress="slot" role="img" aria-label="Seu personagem com a roupa escolhida. Arraste para girar.">
                <span class="recanto-dress-hint"><i class="ph-bold ph-arrows-left-right"></i> Arraste para girar</span>
                <button class="recanto-dress-round is-zoom" data-click="recantoSkinZoom()" data-dress="zoom"></button>
                <i class="ph-bold ph-spinner recanto-dress-wait"></i>
            </div>
            <div class="recanto-dress-pick" data-dress="pick" aria-live="polite"></div>
            <div class="recanto-dress-panel" data-dress="panel"></div>`;
        el.classList.remove('is-hidden');
        root.classList.add('is-dressing');
        stage = createWardrobeStage({ host, slot: $('slot') });
        onToggle(true);
        setView('body');
        renderPanel();
        const mine = stage;
        preview().then(() => mine === stage && stage.mood('wave'));
        portrait();
        sfx('open');
    };
    const close = () => {
        if (!stage) return;
        stage.dispose(); stage = null;
        clearTimeout(soon);
        if (touched) { persist(); setCharacter(save().look); touched = false; }
        el.classList.add('is-hidden'); el.innerHTML = '';
        root.classList.remove('is-dressing');
        onToggle(false);
        sfx('close');
    };
    el.addEventListener('load', e => e.target.classList.add('is-ready'), true);
    // Cor livre: o palco acompanha o dedo (no máximo um personagem novo a cada 90 ms) e o save grava ao soltar.
    el.addEventListener('input', e => {
        const name = e.target.dataset?.mix;
        if (!name || !mixing || !stage) return;
        if (!mixing.moved) { remember(); mixing.moved = true; }
        mixing[name] = Number(e.target.value);
        $('mixer').setAttribute('style', mixStyle());
        const next = changeLook(look(), mixing.key, toHex(mixing));
        save().look = next; touched = true;
        soon ||= setTimeout(() => { soon = 0; if (stage) setLook(look(), { quiet: true }); }, 90);
    });
    el.addEventListener('change', e => { if (!e.target.dataset?.mix || !mixing) return; mixing.moved = false; persist(); renderPanel({ keep: true }); });

    return {
        open, close,
        get isOpen() { return !!stage; },
        get stage() { return stage; },
        render: (renderer, dt) => stage?.render(renderer, dt, keys()),
        setTab(id) {
            if (!stage || !TABS.some(t => t[0] === id)) return;
            const before = tab;
            tab = id;
            if (before === 'me' && id !== 'me') { leaveMe(); setView('body'); draft = worn(); preview(); }
            // Para mexer no personagem, ele aparece sem skin.
            if (id === 'me' && before !== 'me') { showSection(); if (!same(draft, all(''))) { draft = all(''); preview(); } }
            // Em "Minhas" só entra o que já é seu: a prévia de uma skin à venda volta para a roupa de agora.
            if (id === 'wear' && !RECANTO_WEAR_PARTS.every(p => has(draft[p]))) { draft = worn(); preview(); }
            renderPanel(); sfx('select');
        },
        setGroup(id) { if (!stage || !RECANTO_SKIN_GROUPS[id]) return; group = id; renderPanel(); sfx('select'); },
        setPart(id) { if (!stage || !PARTS.some(p => p[0] === id)) return; part = id; renderPanel(); sfx('select'); },
        tryOn(id) {
            if (!stage || (id && RECANTO_SKINS[id]?.body !== body())) return;
            sfx('select');
            const next = slotPart() ? { ...draft, [part]: id } : all(id);
            if (same(next, draft)) {
                if (status === 'failed') preview();
                return;
            }
            draft = next;
            renderPick(); preview();
        },
        undo() { if (!stage) return; draft = worn(); renderPick(); preview(); sfx('select'); },
        confirm() { if (stage) picked().run?.(); },
        zoom() { if (!stage) return; setView(stage.viewing === 'face' ? 'body' : 'face'); sfx('select'); },
        setSection(id) { if (!stage || tab !== 'me' || !sections().some(s => s.id === id)) return; section = id; mixing = null; showSection(); renderPanel(); sfx('select'); },
        change(key, value) {
            const next = stage && tab === 'me' && lookValue(look(), key) !== value && changeLook(look(), key, value);
            if (!next) return;
            remember(); setLook(next); persist();
            if (mixing) mixing = mixing.key === key && isColor(value) ? { key, ...toHsl(value) } : null;
            renderPanel({ keep: true }); sfx('select');
        },
        mix(key) {
            if (!stage || tab !== 'me') return;
            const value = lookValue(look(), key);
            mixing = mixing?.key === key ? null : { key, ...toHsl(isColor(value) ? value : isColor(look()[key]) ? look()[key] : '#d93b6f') };
            renderPanel({ keep: true }); sfx('select');
            $('mixer')?.scrollIntoView({ block: 'nearest' });
        },
        shuffle() { if (!stage || tab !== 'me') return; remember(); mixing = null; setLook(shuffleLook(look())); persist(); setView('body'); renderPanel({ keep: true }); stage.mood('yes'); sfx('select'); },
        fromAvatar() {
            if (!stage || tab !== 'me') return;
            remember(); mixing = null;
            setLook({ ...avatarLook(look().body), wear: look().wear }); persist(); renderPanel({ keep: true }); sfx('select');
        },
        back() { if (!stage || tab !== 'me' || !past.length) return; mixing = null; setLook({ ...past.pop(), wear: look().wear }); persist(); renderPanel({ keep: true }); sfx('select'); }
    };
}
