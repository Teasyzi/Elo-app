// Recanto do Elo · as telas da pesca: a barra (isca, vara, cesto, sair), o anel de força no botão, a ficha do peixe e a
// caixa de pesca com cesto, álbum, iscas e varas. Estilo em src/styles/pesca.css.

import {
    RECANTO_BAITS, RECANTO_CATCH, RECANTO_FISH, RECANTO_RODS, baitCount, catchList, fishHint, fishWeight, readCatch, rodLevel
} from '../../shared/recanto-fishing.js';
import { abas, balcao, esc, esconder, foto, mostrar, pagar, price, pronto } from './balcao.js';

const TABS = [['cesto', 'Cesto', 'ph-basket'], ['album', 'Álbum', 'ph-book-open'], ['iscas', 'Iscas', 'ph-bug'], ['varas', 'Varas', 'ph-fish']];
const item = (id, { name, lines, count = 0, missing = false }) => `<div class="pesca-item ${missing ? 'is-falta' : ''}">${foto('peixe', id)}<b>${name}</b>${lines.map(text => `<small>${text}</small>`).join('')}${count ? `<em>${count}</em>` : ''}</div>`;

const specOf = id => RECANTO_CATCH.find(fish => fish.id === id);

// ---------- A ficha do peixe que saiu da água ----------
const sizeOf = got => (got.cm ? `${got.cm} cm, ${fishWeight(got.cm)}` : 'Veio do fundo do lago');
const feiraLine = coins => (coins ? `<small class="is-feira">A feira paga 🪙 ${price(coins)} hoje</small>` : '');
// done: { worth, full, fresh, record } de addCatch. free: sem energia, voltou para o lago. news: { nami, want, feira } de fishNews.
// mate: o nome do par, quando dá para dar o peixe para ele.
export const catchCard = (got, done, { free = false, news, mate = '' }) => {
    const badge = news.nami === 'yes' ? '<em class="is-nami">A Nami vai gostar de ver</em>' : done.fresh ? '<em>Novo no álbum</em>' : done.record ? '<em class="is-recorde">Seu recorde</em>' : '';
    const where = free ? 'Sem energia: voltou para o lago' : done.full ? 'O cesto está cheio: voltou para o lago' : `No cesto. Vale 🪙 ${price(done.worth)} na caixa de venda`;
    return `${badge}<b>${got.name}</b><span>${sizeOf(got)}</span><small>${where}</small>${feiraLine(news.feira)}${news.nami === 'small' ? `<small class="is-nami">A Nami quer ver ${specOf(got.id).fem ? 'uma' : 'um'} de ${news.want} cm ou mais</small>` : ''}
        ${mate ? `<button data-click="recantoFishGive()"><i class="ph-fill ph-gift"></i> Dar para ${esc(mate)}</button>` : ''}`;
};
// O presente, para quem deu (given) e para quem ganhou.
export const giftCard = (got, { name, given = false, worth = 0, feira = 0 }) => (given
    ? `<em class="is-presente">Presente</em><b>${esc(name)} adorou!</b><span>${got.name}${got.cm ? ` de ${got.cm} cm` : ''}</span><small>Foi para o cesto de ${esc(name)}.${got.cm ? ' O recorde continua seu.' : ''}</small>`
    : `<em class="is-presente">Presente de ${esc(name)}</em><b>${got.name}</b><span>${sizeOf(got)}</span><small>No seu cesto. Vale 🪙 ${price(worth)} na caixa de venda</small>${feiraLine(feira)}`);

// O conteúdo de cada aba.
export const tacklePages = {
    cesto(inv) {
        const list = catchList(inv);
        return list.length ? `<div class="pesca-lista">${list.map(({ id, name, n, sum, best }) => item(id, { name, count: n, lines: [best ? `maior: ${best} cm` : specOf(id).size ? 'ganhou de presente' : 'do fundo do lago', `🪙 ${price(sum)}`] })).join('')}</div>`
            : '<p class="pesca-vazio">Seu cesto está vazio. Lance a linha!</p>';
    },
    album: inv => `<div class="pesca-lista">${RECANTO_FISH.map(fish => {
        const { best } = readCatch(inv, fish.id);
        return best ? item(fish.id, { name: fish.name, lines: [`recorde: ${best} cm`] }) : item(fish.id, { name: '???', lines: [fishHint(fish) || 'Ainda não pescado'], missing: true });
    }).join('')}</div>`,
    iscas: (inv, bait) => `<div class="pesca-opcoes">${Object.entries(RECANTO_BAITS).map(([id, { name, emoji, text }]) => {
        const n = baitCount(inv, id);
        return `<button data-click="recantoFishBait('${id}')" aria-pressed="${bait === id}" ${n ? '' : 'disabled'}><span>${emoji}</span><b>${name}${id === 'nada' ? '' : ` (${price(n)})`}</b><small>${text}</small></button>`;
    }).join('')}</div>`,
    varas(inv, coins) {
        const level = rodLevel(inv);
        return `<div class="pesca-opcoes">${RECANTO_RODS.map((rod, i) => `<article class="${i === level ? 'is-sua' : ''}">${foto('vara', i)}<b>${rod.name}</b><small>${rod.text}</small>
            ${i > level ? pagar(rod.price, `recantoFishRod(${i})`, { off: coins < rod.price }) : i === level ? pronto('É a sua') : '<span></span>'}</article>`).join('')}</div>`;
    }
};

// own(): quem está pescando (inv, coins). onRod(nível): compra, devolve se deu certo. onBait(id): trocou de isca.
export function createFishUi({ root, own, onRod, onBait }) {
    const el = document.createElement('div');
    el.className = 'pesca'; el.hidden = true;
    el.innerHTML = `<div class="pesca-barra">${['iscas', 'varas', 'cesto'].map(id => `<button data-click="recantoFishBox('${id}')" data-p="${id}"></button>`).join('')}
        <button data-click="recantoFishLeave()" aria-label="Parar de pescar"><i class="ph-bold ph-x"></i></button></div><div class="pesca-ficha" role="status" hidden></div>`;
    root.append(el);
    root.insertAdjacentHTML('beforeend', '<div class="recanto-modal is-hidden" data-recanto="tackle"></div>');
    const modal = root.querySelector('[data-recanto="tackle"]'), card = el.querySelector('.pesca-ficha');
    const ring = document.createElement('span');
    ring.className = 'pesca-anel';
    root.querySelector('.recanto-action-wrap').prepend(ring);
    let tab = '', wanted = 'minhoca', drawn = '';

    // A isca escolhida, se ainda há. O milho só é usado quando a pessoa escolhe.
    const bait = () => (baitCount(own().inv, wanted) > 0 ? wanted : 'nada');
    const bar = () => {
        const { inv } = own(), b = RECANTO_BAITS[bait()], n = baitCount(inv, bait()), fish = catchList(inv).reduce((sum, one) => sum + one.n, 0);
        const parts = { iscas: [b.emoji, b.name, n === Infinity ? '' : n], varas: ['🎣', RECANTO_RODS[rodLevel(inv)].short, ''], cesto: ['🧺', 'Cesto', fish] }, sig = JSON.stringify(parts);
        if (sig === drawn) return;
        drawn = sig;
        for (const [id, [emoji, name, count]] of Object.entries(parts)) el.querySelector(`[data-p="${id}"]`).innerHTML = `<span>${emoji}</span>${name}${count === '' ? '' : ` <b>${price(count)}</b>`}`;
    };
    const render = () => {
        if (!tab) { esconder(modal); return; }
        const { inv, coins } = own(), known = RECANTO_FISH.filter(fish => readCatch(inv, fish.id).best).length;
        const sub = { cesto: 'Venda na caixa da fazenda ou na feira de Akai Ville', album: `${known} de ${RECANTO_FISH.length} espécies`, iscas: 'Cada peixe tem a sua preferida', varas: 'A sua melhor vara é a que você usa' }[tab];
        mostrar(modal, balcao({ place: 'pesca', title: 'Caixa de pesca', sub, coins: tab === 'varas' ? coins : null, close: 'recantoFishClose()', nav: abas(TABS, tab, 'recantoFishBox'), tela: tab, body: tacklePages[tab](inv, tab === 'iscas' ? bait() : coins) }));
    };
    return {
        get bait() { return bait(); },
        get open() { return !!tab; },
        show(id) { if (!tacklePages[id]) return; tab = id; render(); },
        close() { tab = ''; render(); },
        choose(id) { if (!RECANTO_BAITS[id] || !baitCount(own().inv, id)) return; wanted = id; bar(); render(); onBait?.(id); },
        buy(level) { if (onRod(level)) { bar(); render(); } },
        bar,
        phase(name) {
            const on = name !== 'off';
            el.hidden = !on;
            root.classList.toggle('is-pescando', on);
            if (on) root.dataset.pesca = name; else delete root.dataset.pesca;
            if (name !== 'show') card.hidden = true;
            if (name !== 'fight') { ring.style.setProperty('--k', 0); ring.classList.remove('is-quente'); }
            el.querySelectorAll('[data-p]').forEach(button => { button.disabled = name !== 'stance'; });
            if (on) bar();
        },
        power(k) { ring.style.setProperty('--k', k.toFixed(3)); ring.style.setProperty('--c', '#ffd93b'); },
        tension(k) {
            ring.style.setProperty('--k', Math.min(1, k).toFixed(3));
            ring.style.setProperty('--c', k > 0.75 ? '#ff3b30' : k > 0.5 ? '#ffb020' : '#4ade80');
            ring.classList.toggle('is-quente', k > 0.75);
        },
        // html: catchCard ou giftCard. Aparece de novo a cada vez, com a animação.
        card(html) { card.hidden = true; card.innerHTML = html; void card.offsetWidth; card.hidden = false; },
        giving() { card.querySelector('button')?.setAttribute('disabled', ''); },
        dispose() { el.remove(); modal.remove(); ring.remove(); root.classList.remove('is-pescando'); delete root.dataset.pesca; }
    };
}
