// Recanto do Elo: tela de skins (guarda-roupa da casa). O personagem grande de um lado, girando com o dedo ou o
// mouse (wardrobe-stage.js), e os cartões do outro. Tocar num cartão só mostra a prévia; nada é salvo nem
// comprado até o botão grande embaixo do personagem.

import {
    RECANTO_SKINS, RECANTO_SKIN_GROUPS, RECANTO_SKIN_OFFERS, RECANTO_SKIN_RARITIES, RECANTO_WEAR_PARTS,
    recantoShopDaysLeft, recantoSkinBackInDays, recantoSkinOffers, recantoSkinRarity, recantoSkinsFor
} from '../../shared/recanto-skins.js';
import { cleanWear } from './farm-state.js';
import { createWardrobeStage } from './wardrobe-stage.js';

const PHOTOS_URL = `${import.meta.env.BASE_URL || '/'}recanto/skins/`;
const TABS = [['shop', 'Loja', 'ph-storefront'], ['all', 'Catálogo', 'ph-squares-four'], ['wear', 'Minhas', 'ph-t-shirt'], ['face', 'Rosto', 'ph-smiley']];
const PARTS = [['', 'Inteira'], ['head', 'Cabeça'], ['body', 'Corpo'], ['legs', 'Pernas'], ['feet', 'Pés']];
// [campo do visual, título, opções, é cor?]; o que faceOption aceita sai daqui.
const FACE = [
    ['skin', 'Tom de pele', [['#f7d8c0', 'Claro'], ['#edb98a', 'Pêssego'], ['#c9875b', 'Dourado'], ['#9b5e3c', 'Moreno'], ['#663b2c', 'Escuro']], true],
    ['eyeColor', 'Cor dos olhos', [['#59402f', 'Castanho'], ['#27715d', 'Verde'], ['#3979ad', 'Azul'], ['#98733c', 'Mel'], ['#6b7280', 'Cinza']], true],
    ['eyes', 'Olhos', [['default', 'Normal'], ['happy', 'Felizes'], ['hearts', 'Corações'], ['wink', 'Piscando'], ['surprised', 'Surpresos'], ['squint', 'Apertados'], ['closed', 'Fechados']]],
    ['mouth', 'Boca', [['smile', 'Sorriso'], ['serious', 'Neutra'], ['open', 'Aberta'], ['tongue', 'Língua']]],
    ['browStyle', 'Sobrancelhas', [['soft', 'Suaves'], ['natural', 'Naturais'], ['defined', 'Marcadas']]],
    ['freckles', 'Sardas', [['none', 'Sem sardas'], ['few', 'Poucas'], ['many', 'Mais sardas']]],
    ['blush', 'Bochechas', [['none', 'Sem cor'], ['soft', 'Leves'], ['strong', 'Rosadas']]]
];
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => `🪙 ${Number(n).toLocaleString('pt-BR')}`;
const days = n => `${n} ${n === 1 ? 'dia' : 'dias'}`;

// ctx: { el, root, host, getSave, persist, sfx, toast, now, onCoins, setCharacter, keys, onToggle }
export function createWardrobe(ctx) {
    const { el, root, host, getSave, persist, sfx, toast, now, onCoins, setCharacter, keys, onToggle } = ctx;
    let stage = null, tab = 'shop', group = Object.keys(RECANTO_SKIN_GROUPS)[0], part = '', draft = {}, plain = ''; // plain: foto do visual do avatar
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
    const picked = () => {
        const id = draft.head || '', whole = same(draft, all(id));
        const base = !whole ? { name: 'Sua mistura', rarity: '' } : id ? { id, name: RECANTO_SKINS[id].name, rarity: recantoSkinRarity(id) } : { name: 'Meu visual', rarity: '' };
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
        const foot = !id ? 'Roupa do avatar' : mine ? (tab === 'wear' ? '' : 'Sua') : back ? `<i class="ph-bold ph-lock-simple"></i> ${days(back)}` : money(sk.price);
        return `<button class="recanto-card ${back ? 'is-away' : ''}" data-skin="${id}" data-rarity="${id ? recantoSkinRarity(id) : ''}" data-click="recantoSkinTry('${id}')">
            ${photo(id)}<b>${esc(id ? sk.name : 'Meu visual')}</b>${foot ? `<small>${foot}</small>` : ''}<em aria-label="Usando"><i class="ph-bold ph-check"></i></em></button>`;
    };
    const chip = (active, action, label) => `<button class="recanto-dress-chip ${active ? 'is-active' : ''}" data-click="${action}" aria-pressed="${active}">${label}</button>`;
    const cards = (ids, cls = '') => { const offers = recantoSkinOffers(body(), now()); return `<div class="recanto-dress-grid ${cls}">${ids.map(id => card(id, offers)).join('')}</div>`; };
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
                <p class="recanto-dress-note">Escolha uma parte para misturar skins. Pele e cabelo seguem o seu avatar.</p>`
            : `<div class="recanto-dress-empty"><b>Você ainda não tem skins</b><span>Experimente as da semana à vontade: a prévia é de graça.</span>${chip(true, "recantoWardrobeTab('shop')", 'Ver a loja')}</div>`;
        const look = save().look || {};
        return FACE.map(([key, title, options, color]) => `<p class="recanto-dress-line"><b>${title}</b></p><div class="recanto-dress-chips is-wrap">${options.map(([value, label]) =>
            chip((look[key] || '') === value, `recantoFace('${key}','${value}')`, `${color ? `<span style="background:${value}"></span>` : ''}${label}`)).join('')}</div>`).join('');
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
        el.querySelectorAll('.recanto-card').forEach(c => {
            const on = uses(draft, c.dataset.skin);
            c.classList.toggle('is-picked', on);
            c.classList.toggle('is-worn', uses(now, c.dataset.skin));
            c.setAttribute('aria-pressed', on);
        });
    };
    const preview = () => stage?.show({ ...save().look, wear: { ...draft } }, picked().rarity);
    const setView = name => {
        stage?.view(name);
        const b = $('zoom'), face = name === 'face';
        b.innerHTML = `<i class="ph-bold ${face ? 'ph-person' : 'ph-user-focus'}"></i>`;
        b.title = face ? 'Ver o corpo inteiro' : 'Ver de perto';
        b.setAttribute('aria-label', b.title);
    };

    // ---------- Ações ----------
    const commit = next => {
        save().look = { ...save().look, wear: cleanWear(next, skins(), body()) };
        draft = worn();
        persist();
        setCharacter(save().look);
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
        stage.portrait({ ...save().look, wear: all('') }).then(url => { if (mine === stage && url) { plain = url; if (tab === 'wear') renderPanel({ keep: true }); } });
        sfx('open');
    };
    const close = () => {
        if (!stage) return;
        stage.dispose(); stage = null;
        el.classList.add('is-hidden'); el.innerHTML = '';
        root.classList.remove('is-dressing');
        onToggle(false);
        sfx('close');
    };
    el.addEventListener('load', e => e.target.classList.add('is-ready'), true);

    return {
        open, close,
        get isOpen() { return !!stage; },
        get stage() { return stage; },
        render: (renderer, dt) => stage?.render(renderer, dt, keys()),
        setTab(id) {
            if (!stage || !TABS.some(t => t[0] === id)) return;
            const before = tab;
            tab = id;
            if (before === 'face' || id === 'face') setView(id === 'face' ? 'face' : 'body');
            // Em "Minhas" e no rosto só entra o que já é seu: a prévia de uma skin à venda volta para a roupa de agora.
            if ((id === 'wear' || id === 'face') && !RECANTO_WEAR_PARTS.every(p => has(draft[p]))) { draft = worn(); preview(); }
            renderPanel(); sfx('select');
        },
        setGroup(id) { if (!stage || !RECANTO_SKIN_GROUPS[id]) return; group = id; renderPanel(); sfx('select'); },
        setPart(id) { if (!stage || !PARTS.some(p => p[0] === id)) return; part = id; renderPanel(); sfx('select'); },
        tryOn(id) {
            if (!stage || (id && RECANTO_SKINS[id]?.body !== body())) return;
            sfx('select');
            const next = slotPart() ? { ...draft, [part]: id } : all(id);
            if (same(next, draft)) return;
            draft = next;
            renderPick(); preview();
        },
        undo() { if (!stage) return; draft = worn(); renderPick(); preview(); sfx('select'); },
        confirm() { if (stage) picked().run?.(); },
        zoom() { if (!stage) return; setView(stage.viewing === 'face' ? 'body' : 'face'); sfx('select'); },
        face(key, value) {
            const field = FACE.find(f => f[0] === key);
            if (!stage || !field?.[2].some(o => o[0] === value) || save().look[key] === value) return;
            save().look = { ...save().look, [key]: value };
            persist();
            setCharacter(save().look);
            renderPanel({ keep: true }); preview(); sfx('select');
        }
    };
}
