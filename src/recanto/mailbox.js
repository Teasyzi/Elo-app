// Recanto do Elo · caixa de correio e placa de recados (bloco D3), ao lado da porta da casa principal.
// Dono: abre o correio (os presentes das visitas vão para o inventário) e lê os bilhetes.
// Visita: deixa um presente do próprio inventário e escreve um bilhete (vão pelo Worker, no lote da visita).

import * as THREE from 'three';
import { RECANTO_GIFT_MAX, RECANTO_NOTE_MAX, giftInfo, isGiftKey } from '../../shared/recanto-visits.js';

const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ago = at => {
    const min = Math.max(0, Math.round((Date.now() - at) / 60000));
    if (min < 1) return 'agora';
    if (min < 60) return `há ${min} min`;
    const h = Math.round(min / 60);
    return h < 24 ? `há ${h} h` : `há ${Math.round(h / 24)} d`;
};

export function createMailbox(ctx) {
    const { scene, lambert, root, sfx, toast, getSave, house, visiting, getMine, invAdd, fx, slotFor, persist, onGift, onNote, left } = ctx;
    const save = () => getSave();
    const group = new THREE.Group();
    scene.add(group);
    const mailHit = { type: 'circle', x: 0, z: 0, r: 0.3 }, boardHit = { type: 'box', minX: 0, maxX: 0, minZ: 0, maxZ: 0 }, colliders = [mailHit, boardHit];

    // Ao lado esquerdo da porta da casa do terreno principal (o dono, na visita, fica do lado direito).
    // O casal pode mudar a porta de lugar: place() leva as duas junto.
    const MAIL = { x: 0, z: 0 }, BOARD = { x: 0, z: 0 };
    const place = () => {
        const door = house.doorOf('p1') || { x: -8.8, z: -2.7, front: 'south' }, side = door.front === 'north' ? -1 : 1;
        Object.assign(MAIL, { x: door.x - 1.35 * side, z: door.z + 0.55 * side });
        Object.assign(BOARD, { x: door.x - 2.6 * side, z: door.z + 0.35 * side });
        mailbox.position.set(MAIL.x, 0, MAIL.z); board.position.set(BOARD.x, 0, BOARD.z);
        mailbox.rotation.y = board.rotation.y = side < 0 ? Math.PI : 0;
        Object.assign(mailHit, MAIL);
        Object.assign(boardHit, { minX: BOARD.x - 0.6, maxX: BOARD.x + 0.6, minZ: BOARD.z - 0.15, maxZ: BOARD.z + 0.15 });
    };

    const box = (parent, w, h, d, color, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lambert(color)); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };

    // Caixa de correio: poste, caixa rosa com tampa redonda e a bandeirinha que sobe quando tem presente.
    const mailbox = new THREE.Group();
    group.add(mailbox);
    box(mailbox, 0.1, 0.95, 0.1, '#7c4f2c', 0, 0.47, 0);
    box(mailbox, 0.42, 0.3, 0.62, '#f472b6', 0, 1.08, 0);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.62, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), lambert('#f472b6'));
    lid.position.set(0, 1.23, 0);
    mailbox.add(lid);
    box(mailbox, 0.36, 0.26, 0.02, '#be185d', 0, 1.12, 0.32); // portinha
    const flag = new THREE.Group();
    flag.position.set(0.24, 1.05, -0.12);
    mailbox.add(flag);
    box(flag, 0.03, 0.34, 0.04, '#e11d48', 0, 0.17, 0);
    box(flag, 0.03, 0.12, 0.16, '#e11d48', 0, 0.3, 0.08);

    // Placa de recados: quadro de madeira com bilhetinhos presos.
    const board = new THREE.Group();
    group.add(board);
    box(board, 0.09, 1.25, 0.09, '#7c4f2c', -0.48, 0.62, 0);
    box(board, 0.09, 1.25, 0.09, '#7c4f2c', 0.48, 0.62, 0);
    box(board, 1.1, 0.72, 0.06, '#c89a6a', 0, 1.05, 0);
    box(board, 1.18, 0.07, 0.1, '#7c4f2c', 0, 1.45, 0);
    const papers = [];
    const paperMat = new THREE.MeshLambertMaterial({ color: '#fffbeb' });
    const pinMat = new THREE.MeshBasicMaterial({ color: '#e11d48' });
    [[-0.3, 1.12, -0.12], [0.02, 0.98, 0.1], [0.3, 1.14, 0.06]].forEach(([x, y, r]) => {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.3), paperMat);
        p.position.set(x, y, 0.035);
        p.rotation.z = r;
        const pin = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), pinMat);
        pin.position.set(0, 0.12, 0.01);
        p.add(pin);
        board.add(p);
        papers.push(p);
    });
    place();

    let flagUp = 0;
    const sync = () => {
        const s = save();
        const n = Math.min(3, (s.notes || []).length);
        papers.forEach((p, i) => { p.visible = i < n; });
    };
    const update = (dt, time) => {
        const want = (save().mail || []).length ? 1 : 0;
        flagUp += (want - flagUp) * Math.min(1, dt * 6);
        flag.rotation.z = -flagUp * Math.PI / 2;
        if (want) flag.rotation.x = Math.sin(time * 4) * 0.08;
    };
    sync();

    // ---------- Janelas ----------
    root.insertAdjacentHTML('beforeend', '<div class="recanto-modal is-hidden" data-recanto="mailbox"></div>');
    const el = root.querySelector('[data-recanto="mailbox"]');
    let view = ''; // 'gift' | 'note' | 'notes'
    let pick = '', qty = 1;
    const giftable = () => {
        const mine = getMine?.();
        return mine ? Object.keys(mine.inv || {}).filter(k => isGiftKey(k) && mine.inv[k] > 0).sort() : [];
    };
    const head = (title, eyebrow) => `<div class="recanto-settings-head"><div>${eyebrow ? `<p class="recanto-eyebrow">${esc(eyebrow)}</p>` : ''}<b>${title}</b></div><button class="recanto-btn is-small" data-click="recantoMailClose()"><i class="ph-bold ph-x"></i></button></div>`;
    const render = () => {
        if (!view) { el.classList.add('is-hidden'); el.innerHTML = ''; return; }
        if (view === 'gift') {
            const items = giftable();
            if (pick && !items.includes(pick)) pick = '';
            const have = pick ? getMine().inv[pick] : 0;
            qty = Math.max(1, Math.min(qty, have || 1, RECANTO_GIFT_MAX));
            const list = items.length
                ? `<div class="recanto-gift-grid">${items.map(k => { const g = giftInfo(k); return `<button class="recanto-gift ${k === pick ? 'is-active' : ''}" data-click="recantoMailPick('${k}')" title="${esc(g.name)}"><span>${g.emoji}</span><small>${getMine().inv[k]}</small></button>`; }).join('')}</div>`
                : '<p class="recanto-settings-note">Você não tem colheita, produto, ração nem adubo para dar. Colha alguma coisa na sua fazenda primeiro.</p>';
            const g = pick ? giftInfo(pick) : null;
            const send = g ? `
                <div class="recanto-gift-send">
                    <button class="recanto-btn is-small" data-click="recantoMailQty(-1)"><i class="ph-bold ph-minus"></i></button>
                    <b>${qty} ${g.emoji} ${esc(g.name)}</b>
                    <button class="recanto-btn is-small" data-click="recantoMailQty(1)"><i class="ph-bold ph-plus"></i></button>
                    <button class="recanto-pill is-active" data-click="recantoMailGive()">Deixar 🎁</button>
                </div>` : '';
            el.innerHTML = `<div class="recanto-modal-card recanto-estate">${head('🎁 Deixar um presente', `Hoje ainda dá: ${left().gift} presente${left().gift === 1 ? '' : 's'}`)}${list}${send}
                <p class="recanto-settings-note">Sai do seu inventário e espera na caixa de correio até abrirem. Até ${RECANTO_GIFT_MAX} de cada vez.</p></div>`;
        } else if (view === 'note') {
            el.innerHTML = `<div class="recanto-modal-card recanto-estate">${head('✉️ Deixar um bilhete', `Hoje ainda dá: ${left().note} bilhete${left().note === 1 ? '' : 's'}`)}
                <textarea class="recanto-note-input" data-recanto="noteText" maxlength="${RECANTO_NOTE_MAX}" rows="3" placeholder="Escreva algo carinhoso…"></textarea>
                <div class="recanto-gift-send"><small data-recanto="noteCount">0/${RECANTO_NOTE_MAX}</small><button class="recanto-pill is-active" data-click="recantoMailSendNote()">Prender na placa 📌</button></div></div>`;
            const ta = el.querySelector('textarea');
            const count = el.querySelector('[data-recanto="noteCount"]');
            ta.addEventListener('input', () => { count.textContent = `${ta.value.length}/${RECANTO_NOTE_MAX}`; });
            setTimeout(() => ta.focus(), 60);
        } else {
            const notes = save().notes || [];
            const rows = notes.length
                ? notes.map(n => `<div class="recanto-note"><p>${esc(n.t)}</p><small>${esc(n.f)} · ${ago(n.at)}</small></div>`).join('')
                : '<p class="recanto-settings-note">Nenhum bilhete ainda.</p>';
            el.innerHTML = `<div class="recanto-modal-card recanto-estate">${head('📌 Placa de recados', visiting ? '' : 'Os últimos 10 bilhetes')}${rows}</div>`;
        }
        el.classList.remove('is-hidden');
    };
    const open = v => { view = v; pick = ''; qty = 1; render(); sfx('open'); };
    const close = () => { if (!view) return; view = ''; render(); sfx('close'); };

    const give = () => {
        const mine = getMine?.();
        if (!mine || !pick || !(mine.inv[pick] > 0)) return;
        if (left().gift <= 0) { sfx('error'); toast('Já deu o máximo de presentes hoje'); return; }
        const n = Math.max(1, Math.min(qty, mine.inv[pick], RECANTO_GIFT_MAX));
        const g = giftInfo(pick);
        onGift(pick, n);
        sfx('claim');
        toast(`${n} ${g.emoji} na caixa de correio 💗`);
        fx.float({ x: MAIL.x, z: MAIL.z }, `🎁 ${n} ${g.emoji}`, 'crop', { y: 1.8 });
        view = ''; render();
    };
    const sendNote = () => {
        const ta = el.querySelector('[data-recanto="noteText"]');
        const text = ta?.value.replace(/\s+/g, ' ').trim() || '';
        if (!text) { sfx('error'); toast('Escreva alguma coisa primeiro'); return; }
        if (left().note <= 0) { sfx('error'); toast('Já deixou o máximo de bilhetes hoje'); return; }
        onNote(text.slice(0, RECANTO_NOTE_MAX));
        sync();
        sfx('claim');
        toast('Bilhete preso na placa 📌');
        fx.float({ x: BOARD.x, z: BOARD.z }, '✉️💗', 'energy', { y: 1.9 });
        view = ''; render();
    };

    // Dono abre o correio: tudo vai para o inventário.
    const collect = () => {
        const s = save();
        const mail = s.mail || [];
        if (!mail.length) return;
        const from = [...new Set(mail.map(m => m.f))];
        const total = {};
        mail.forEach(m => { invAdd(s, m.k, m.n); total[m.k] = (total[m.k] || 0) + m.n; });
        s.mail = [];
        const keys = Object.keys(total);
        keys.slice(0, 5).forEach((k, i) => fx.fly(MAIL, giftInfo(k)?.emoji || '🎁', () => slotFor(k), { y: 1.3, delay: i * 0.1 }));
        fx.float(MAIL, `🎁 ${keys.map(k => `${total[k]} ${giftInfo(k)?.emoji || ''}`).join(' ')}`, 'crop', { y: 1.9 });
        toast(`Presentes de ${from.join(' e ')} 💗`);
        sfx('claim');
        persist();
    };

    const near = (p, spot, d = 1.4) => Math.hypot(p.x - spot.x, p.z - spot.z) < d;
    // Cada ação leva o ponto do objeto (at): rótulo flutuante e clique do mouse.
    const actionAt = player => {
        const a = actionAtRaw(player);
        if (a && !a.at) a.at = near(player, MAIL) ? MAIL : BOARD;
        return a;
    };
    const actionAtRaw = player => {
        if (house.inside) return null;
        const s = save();
        if (near(player, MAIL)) {
            if (visiting) {
                return left().gift > 0
                    ? { kind: 'house', label: 'Deixar presente 🎁', icon: 'ph-gift', visitOk: true, run: () => open('gift') }
                    : { kind: 'idle', label: 'Limite de presentes de hoje', icon: 'ph-gift', disabled: true, visitOk: true };
            }
            const n = (s.mail || []).length;
            return n
                ? { kind: 'house', label: `Abrir correio 📬 (${n})`, icon: 'ph-envelope-open', anim: { name: 'Open', speed: 1.3 }, run: collect }
                : { kind: 'idle', label: 'Caixa de correio vazia', icon: 'ph-envelope-simple', disabled: true };
        }
        if (near(player, BOARD, 1.5)) {
            const n = (s.notes || []).length;
            if (visiting) {
                return left().note > 0
                    ? { kind: 'house', label: 'Deixar bilhete ✉️', icon: 'ph-note-pencil', visitOk: true, run: () => open('note') }
                    : { kind: 'house', label: `Ler recados (${n})`, icon: 'ph-note', visitOk: true, run: () => open('notes') };
            }
            return n
                ? { kind: 'house', label: `Ler recados 📌 (${n})`, icon: 'ph-note', run: () => open('notes') }
                : { kind: 'idle', label: 'Placa de recados · sem bilhetes', icon: 'ph-note', disabled: true };
        }
        return null;
    };

    return {
        colliders, sync, update, actionAt, close, render,
        place,
        get reserved() { return [{ x: MAIL.x, z: MAIL.z, r: 0.8 }, { x: BOARD.x, z: BOARD.z, r: 1 }]; },
        pick: k => { pick = k; qty = Math.min(qty, getMine()?.inv[k] || 1); render(); sfx('select'); },
        qty: d => { qty += d; render(); },
        give, sendNote,
        get open() { return !!view; }
    };
}
