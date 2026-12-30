// Recanto do Elo · balcões: a moldura das janelas de cada lugar (o teto da construção em cima, o balcão embaixo).
// Só desenha. A compra continua em cada arquivo (machines.js, tools.js, estate.js, animals.js, vila.js...).
// Estilo em src/styles/balcoes.css, com as cores que o lugar tem no mapa. As fotos dos itens ficam em public/recanto/fotos/
// (feitas a partir dos modelos do jogo: scripts/recanto-fotos.js).

const FOTOS = `${import.meta.env?.BASE_URL || '/'}recanto/fotos/`;
export const foto = (grupo, id) => `<img src="${FOTOS}${grupo}-${id}.webp" alt="" decoding="async">`;

export const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const price = n => Number(n).toLocaleString('pt-BR');
const svg = (box, inner, more = '') => `<svg viewBox="${box}" ${more}>${inner}</svg>`;
const stretch = 'preserveAspectRatio="none"';

const GEAR = `<path d="M${Array.from({ length: 10 }, (_, i) => {
    const at = (r, a) => `${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`, a = i * Math.PI / 5;
    return `${at(48, a - .16)}L${at(48, a + .16)}L${at(37, a + .24)}L${at(37, a + .40)}`;
}).join('L')}Z"/><circle cx="50" cy="50" r="15" class="hole"/>`;

// O teto de cada lugar.
const TOPS = {
    caixa: '<b></b><b></b><span class="corda"></span>',
    cambio: '<b></b><span class="medalha"><i class="ph-fill ph-heart"></i></span>',
    oficina: `${svg('0 0 100 100', GEAR, 'class="roda"')}${svg('0 0 100 100', GEAR, 'class="roda is-menor"')}<b></b>`,
    bancada: '<b></b>',
    planta: '<b></b>',
    celeiro: `${svg('0 0 100 40', '<path class="telha" d="M0 40 5 20 20 3 80 3 95 20 100 40Z"/><path class="friso" d="M0 40 5 20 20 3 80 3 95 20 100 40"/>', stretch)}<span class="palha"></span>`,
    galinheiro: `${svg('0 0 100 40', '<path class="telha" d="M-1 40 50 2 101 40Z"/><path class="friso" d="M-1 40 50 2 101 40"/>', stretch)}<span class="toca">🐔</span>`,
    casa: '<b></b><span></span>',
    quintal: '<span class="flores is-esq">🌷🌻</span><span class="flores is-dir">🌼🪻</span><b></b>',
    feira: '<b></b><b></b><b></b>',
    mural: svg('0 0 100 30', '<path class="telha" d="M0 30 50 4 100 30 100 22 50 -4 0 22Z"/>', stretch),
    estalagem: '<b></b><span class="luzes"></span><i class="ph-fill ph-heart"></i>',
    gazebo: `${svg('0 0 100 40', '<path class="telha" d="M0 40C24 33 41 20 49 5Q50 1 51 5C59 20 76 33 100 40Z"/><path class="ripa" d="M50 4C47 18 37 32 25 40M50 4C49 18 45 32 41 40M50 4C51 18 55 32 59 40M50 4C53 18 63 32 75 40"/>', stretch)}<span class="flores is-esq">🌸</span><span class="flores is-dir">🌸</span>`,
    correio: '<b></b>',
    pesca: '<b></b>'
};

// place: o lugar (chave de TOPS). coins: null quando ali não se gasta. nav: abas já prontas (abas()). style: variáveis CSS.
// tela: nome desta vista; quando ela é redesenhada com o mesmo nome, a rolagem fica onde estava. back: o X vira seta de voltar.
export const balcao = ({ place, title, sub = '', coins = null, close, nav = '', body, foot = '', style = '', kind = '', portrait = '', stamp = '', tela = title, back = false }) => `
    <section class="balcao is-${place} ${kind}" role="dialog" aria-label="${title}" data-tela="${tela}" tabindex="-1" ${style ? `style="${style}"` : ''}>
        <div class="balcao-top" aria-hidden="true">${portrait || TOPS[place] || ''}</div>
        <header>${stamp ? `<span class="selo" aria-hidden="true">${stamp}</span>` : ''}<div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>
            ${coins === null ? '' : `<span class="balcao-coins">🪙 ${price(coins)}</span>`}
            <button class="balcao-x" data-click="${close}" aria-label="${back ? 'Voltar' : 'Fechar'}"><i class="ph-bold ${back ? 'ph-arrow-left' : 'ph-x'}"></i></button></header>
        ${nav}
        <div class="balcao-page">${body}</div>
        ${foot ? `<footer>${foot}</footer>` : ''}
    </section>`;

// Põe a janela na tela (ou redesenha a que está aberta), sem perder a rolagem nem o botão em que a pessoa estava.
export const mostrar = (el, html) => {
    const old = el.classList.contains('is-hidden') ? null : el.querySelector('.balcao'), active = document.activeElement;
    const click = old?.contains(active) ? active.dataset.click : '', top = old?.querySelector('.balcao-page')?.scrollTop || 0;
    el.innerHTML = html; el.classList.remove('is-hidden');
    const now = el.querySelector('.balcao'), same = old?.dataset.tela === now.dataset.tela;
    if (same) now.querySelector('.balcao-page').scrollTop = top;
    if (!old) now.classList.add('is-nova');
    const again = click && [...now.querySelectorAll('[data-click]')].find(b => b.dataset.click === click && !b.disabled);
    if (again) again.focus({ preventScroll: true }); else if (!old || click) now.focus({ preventScroll: true });
    return now;
};
export const esconder = el => { el.classList.add('is-hidden'); el.innerHTML = ''; };
export const nota = text => `<p class="balcao-nota">${text}</p>`;

// Pagar é amarelo, receber é verde. Vale para todos os lugares.
export const pagar = (cost, click, { label = '', off = false } = {}) => `<button class="balcao-pagar" ${off ? 'disabled' : ''} data-click="${click}">${label ? `<span>${label}</span>` : ''}🪙 ${price(cost)}</button>`;
export const receber = (text, click, off = false) => `<button class="balcao-receber" ${off ? 'disabled' : ''} data-click="${click}">${text}</button>`;
export const botao = (text, click, off = false, more = '') => `<button class="balcao-botao ${more}" ${off ? 'disabled' : ''} data-click="${click}">${text}</button>`;
export const pronto = text => `<span class="balcao-pronto"><i class="ph-bold ph-check"></i> ${text}</span>`;
export const abas = (list, now, fn) => `<nav class="balcao-nav">${list.map(([id, label, icon]) => `<button class="${id === now ? 'is-active' : ''}" ${id === now ? 'aria-current="page"' : ''} data-click="${fn}('${id}')">${icon ? `<i class="ph-fill ${icon}"></i>` : ''}<span>${label}</span></button>`).join('')}</nav>`;
export const titulo = (text, note = '') => `<h3><b>${text}</b>${note ? `<span>${note}</span>` : ''}</h3>`;
export const barra = (now, goal) => `<div class="balcao-barra" role="img" aria-label="${now} de ${goal}"><i style="width:${Math.round(Math.min(1, now / goal) * 100)}%"></i></div>`;
// − quantos +: o par de botões que escolhe a quantidade. fn(chave, quanto) é a função da janela.
export const passo = (key, n, { name, low = 0, high, fn }) => {
    const step = (by, sign, label, off) => `<button data-click="${fn}('${key}', ${by})" data-by="${by}" aria-label="${label} ${name}" ${off ? 'disabled' : ''}>${sign}</button>`;
    return `<div class="passo">${step(-1, '−', 'Menos', n <= low)}<output>${price(n)}</output>${step(1, '+', 'Mais', n >= high)}</div>`;
};
// Segurar o − ou o + continua contando, cada vez mais rápido. Os botões ficam dentro de quem tem data-key.
// step(chave, quanto) muda e devolve se deu. Devolve a função que solta (a janela fechou).
const HOLD_MS = 380, REPEAT_MS = 90, FAST_AFTER = 12; // depois de 12 passos, vai de 5 em 5
export const segurar = (el, root, step) => {
    let hold = null, held = false;
    const release = () => { clearTimeout(hold); hold = null; };
    el.addEventListener('pointerdown', e => {
        release(); held = false;
        const button = e.target.closest?.('[data-by]');
        if (!button || button.disabled || e.button > 0) return;
        const { key } = button.closest('[data-key]').dataset, by = Number(button.dataset.by);
        let steps = 0;
        const again = () => { held = true; hold = step(key, by * (++steps > FAST_AFTER ? 5 : 1)) ? setTimeout(again, REPEAT_MS) : null; };
        hold = setTimeout(again, HOLD_MS);
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) root.addEventListener(type, release);
    // Quem segurou já mudou a quantidade: o clique que vem ao soltar não conta mais um. (detail 0 é o teclado.)
    el.addEventListener('click', e => { if (held && e.detail) e.stopPropagation(); held = false; }, true);
    return release;
};
// Alcance de uma ferramenta: os quadrados da plantação que ela pega de uma vez.
export const alcance = cells => `<span class="balcao-alcance" aria-hidden="true">${Array.from({ length: 25 }, (_, i) => `<i class="${cells.includes(i) ? 'is-on' : ''}"></i>`).join('')}</span>`;

// Planta baixa em escala: o terreno tracejado (lot) e, dentro dele, a casa com paredes e porta, ou a plantação (cells × rows).
// old: quantos quadrados já existem, para destacar os novos. Medidas em metros.
export const planta = (w, d, { lot = null, label = `${w}×${d} m`, walls = [], door = null, cells = 0, rows = cells, old = [0, 0] } = {}) => {
    const k = 84 / Math.max(w, d, lot?.w || 0, lot?.d || 0), cy = Math.max(d, lot?.d || 0) * k / 2 + 2, H = cy * 2 + 10;
    const rect = (a, b, cls) => `<rect class="${cls}" x="${50 - a * k / 2}" y="${cy - b * k / 2}" width="${a * k}" height="${b * k}"/>`;
    let inner = w ? rect(w, d, 'casa') : '';
    if (cells) {
        const c = w * k / cells, e = d * k / rows, x = 50 - w * k / 2, y = cy - d * k / 2, ox = (cells - old[0]) / 2, oy = (rows - old[1]) / 2;
        inner = Array.from({ length: cells * rows }, (_, i) => { const a = i % cells, b = Math.floor(i / cells), was = a >= ox && a < cells - ox && b >= oy && b < rows - oy; return `<rect class="${old[0] && !was ? 'novo' : 'velho'}" x="${(x + a * c + .5).toFixed(2)}" y="${(y + b * e + .5).toFixed(2)}" width="${(c - 1).toFixed(2)}" height="${(e - 1).toFixed(2)}"/>`; }).join('');
    } else {
        inner += walls.map(v => `<path class="parede" d="M${50 + v.x0 * k} ${cy + v.z0 * k}L${50 + v.x1 * k} ${cy + v.z1 * k}"/>`).join('');
        if (door !== null) { const x = 50 + door * k, y = cy + d * k / 2, r = 1.2 * k; inner += `<path class="porta" d="M${x - r / 2} ${y}v${-r}a${r} ${r} 0 0 1 ${r} ${r}Z"/>`; }
    }
    return svg(`0 0 100 ${H.toFixed(1)}`, `${lot ? rect(lot.w, lot.d, 'lote') : ''}${inner}<text x="50" y="${(H - 1).toFixed(1)}" text-anchor="middle">${label}</text>`, 'class="balcao-planta"');
};
