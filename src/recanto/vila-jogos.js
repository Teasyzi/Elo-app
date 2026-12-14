// Recanto do Elo · os jogos da vila em janela: Trio da Colheita na estalagem e memória no gazebo (a pesca é no mundo, fishing.js).
// Cada janela é montada uma vez e depois só muda o que precisa: refazer a tela no meio do jogo engolia toques e animações.
// As regras do Trio estão em shared/recanto-trio.js. As moedas (pay) usam o limite diário de todos os jogos.

import { RECANTO_TRIO_DAILY_CAP, RECANTO_TRIO_MOVES, RECANTO_TRIO_SIZE, RECANTO_TRIO_TILES, createRecantoTrio, playRecantoTrio, recantoTrioMove, recantoTrioReward } from '../../shared/recanto-trio.js';
import { balcao, mostrar, receber } from './balcao.js';

const MEMORY = ['🍓', '🐣', '🧀', '🐝', '🌻', '🥕', '🐄', '🍇'];
const wait = ms => new Promise(done => setTimeout(done, ms));
const shuffle = list => { const out = [...list]; for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; };

// ctx: { modal(), isOpen(id), sfx, toast, pay(base) → moedas pagas, left() → quanto ainda dá para ganhar hoje }
export function createVilaGames(ctx) {
    const { sfx, toast } = ctx;
    const $ = sel => ctx.modal()?.querySelector(sel);
    const limit = () => `Hoje ainda dá para ganhar 🪙 ${ctx.left()} nos jogos da vila.`;
    const write = (sel, text) => { const n = $(sel); if (n && n.textContent !== text) n.textContent = text; };
    const full = `Você já ganhou as 🪙 ${RECANTO_TRIO_DAILY_CAP} de hoje. Dá para jogar por diversão.`;

    // ---------- Trio da Colheita ----------
    let trio = null, trioNote = '', lastScore = 0, busy = false, hintAt = 0, drag = null;
    const tileText = id => RECANTO_TRIO_TILES[id].emoji;
    const trioDraw = () => {
        const on = !!trio, goals = [[150, 50], [300, 80]];
        const el = mostrar(ctx.modal(), balcao({
            place: 'estalagem', title: 'Trio da Colheita', sub: 'Estalagem de Akai Ville', close: 'recantoVilaClose()', tela: on ? 'jogando' : 'trio',
            body: `<div class="toalha">${on ? `<div class="tabuleiro" role="group" aria-label="Tabuleiro">${trio.board.flat().map((id, i) => `<button data-click="recantoTrioTap(${i})" aria-label="${RECANTO_TRIO_TILES[id].name}">${tileText(id)}</button>`).join('')}</div>` : ''}
                <div class="comanda"><strong><span data-pontos>${on ? trio.score : lastScore}</span> <small>pontos</small></strong><p data-nota aria-live="polite"></p>
                    <ul>${goals.map(([p, c]) => `<li data-meta="${p}"><span>${p} pontos</span><span>🪙 ${c}</span></li>`).join('')}</ul>
                    ${on ? '<button class="balcao-receber" data-click="recantoTrioFinish()"></button>' : receber(`Começar, ${RECANTO_TRIO_MOVES} trocas`, 'recantoTrioStart()')}</div></div>`,
            foot: ctx.left() ? limit() : full
        }));
        if (on) {
            const board = el.querySelector('.tabuleiro');
            board.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (b) drag = { i: [...board.children].indexOf(b), x: e.clientX, y: e.clientY, size: b.offsetWidth }; });
            board.addEventListener('pointermove', e => { // arrastar troca com a vizinha
                if (!drag || drag.done) return;
                const dx = e.clientX - drag.x, dy = e.clientY - drag.y, far = Math.max(Math.abs(dx), Math.abs(dy)); if (far < drag.size * 0.45) return;
                const x = drag.i % RECANTO_TRIO_SIZE, y = Math.floor(drag.i / RECANTO_TRIO_SIZE), nx = x + (Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0), ny = y + (Math.abs(dx) > Math.abs(dy) ? 0 : Math.sign(dy));
                drag.done = true;
                if (nx < 0 || ny < 0 || nx >= RECANTO_TRIO_SIZE || ny >= RECANTO_TRIO_SIZE || busy || !trio) return;
                trio = { ...trio, selected: drag.i }; trioPlay(ny * RECANTO_TRIO_SIZE + nx);
            });
            board.addEventListener('click', e => { if (drag?.done) { e.stopPropagation(); e.preventDefault(); } drag = null; }, true);
        }
        trioSync();
    };
    const trioSync = () => {
        const tiles = $('.tabuleiro')?.children, score = trio ? trio.score : lastScore;
        if (trio && tiles) trio.board.flat().forEach((id, i) => { const b = tiles[i], text = tileText(id); if (b.textContent !== text) { b.textContent = text; b.ariaLabel = RECANTO_TRIO_TILES[id].name; } b.classList.toggle('is-selected', trio.selected === i); });
        write('[data-pontos]', String(score));
        write('[data-nota]', trio ? `${trio.notice ? `${trio.notice} ` : ''}${trio.moves === 1 ? 'Falta 1 troca.' : `Faltam ${trio.moves} trocas.`}${trio.notice ? '' : ' Arraste uma peça, ou toque em duas vizinhas, para juntar três iguais.'}` : trioNote || 'Junte três peças iguais. Quanto mais de uma vez, mais pontos.');
        ctx.modal().querySelectorAll('[data-meta]').forEach(li => li.classList.toggle('is-on', score >= Number(li.dataset.meta)));
        if (trio) write('.comanda .balcao-receber', recantoTrioReward(score) ? `Parar e receber 🪙 ${Math.min(recantoTrioReward(score), ctx.left())}` : 'Parar');
        hintAt = Date.now();
    };
    // Parado por um tempo: duas peças que formam um trio balançam.
    const hint = setInterval(() => {
        if (!trio || busy || !ctx.isOpen('trio') || trio.selected >= 0 || Date.now() - hintAt < 7000) return;
        hintAt = Date.now();
        (recantoTrioMove(trio.board) || []).forEach(i => { const b = $('.tabuleiro')?.children[i]; if (!b) return; b.classList.remove('is-hint'); void b.offsetWidth; b.classList.add('is-hint'); });
    }, 1000);
    const trioPlay = async index => {
        const before = trio, next = playRecantoTrio(trio, index); if (next === before) return;
        trio = next;
        const tiles = $('.tabuleiro')?.children, mark = (cells, cls) => cells.forEach(i => { const b = tiles?.[i]; if (!b) return; b.classList.remove(cls); void b.offsetWidth; b.classList.add(cls); });
        if (!next.steps?.length) { if (next.notice) { sfx('error'); mark([before.selected, index], 'is-no'); } else sfx('select'); trioSync(); return; }
        // Mostra cada passo: as iguais somem, as de cima caem.
        busy = true;
        for (const [k, step] of next.steps.entries()) {
            step.board.flat().forEach((id, i) => { if (tiles?.[i]) { tiles[i].textContent = tileText(id); tiles[i].classList.remove('is-selected', 'is-gone', 'is-fall'); } });
            await wait(k ? 160 : 110); mark(step.gone, 'is-gone'); sfx(k ? 'claim' : 'select'); await wait(230);
            const after = next.steps[k + 1]?.board || next.board, cols = new Map();
            step.gone.forEach(i => { const x = i % RECANTO_TRIO_SIZE, y = Math.floor(i / RECANTO_TRIO_SIZE), c = cols.get(x) || { n: 0, low: 0 }; c.n++; c.low = Math.max(c.low, y); cols.set(x, c); });
            after.flat().forEach((id, i) => {
                const b = tiles?.[i], c = cols.get(i % RECANTO_TRIO_SIZE); if (!b) return;
                b.classList.remove('is-gone'); b.textContent = tileText(id);
                if (c && Math.floor(i / RECANTO_TRIO_SIZE) <= c.low) { b.style.setProperty('--n', c.n); b.classList.remove('is-fall'); void b.offsetWidth; b.classList.add('is-fall'); }
            });
            await wait(240);
        }
        busy = false;
        if (trio !== next) return;
        trioSync();
        if (trio.done) trioFinish();
    };
    const trioTap = index => { if (trio && !busy) trioPlay(Number(index)); };
    const trioStart = () => { trioNote = ''; lastScore = 0; busy = false; trio = createRecantoTrio(); sfx('select'); trioDraw(); };
    const trioFinish = () => {
        if (!trio) return;
        const { score } = trio, base = recantoTrioReward(score), paid = ctx.pay(base);
        trio = null; busy = false; lastScore = score;
        trioNote = paid ? `Você fez ${score} pontos e ganhou 🪙 ${paid}.` : base ? `Você fez ${score} pontos. As moedas de hoje já acabaram.` : `Você fez ${score} pontos. Chegue a 150 para ganhar moedas.`;
        if (ctx.isOpen('trio')) trioDraw(); else toast(trioNote);
    };

    // ---------- Memória ----------
    let memory = null, memoryNote = '', timer = null;
    const player = i => `<div class="jogador" data-jogador="${i}">Jogador ${i + 1}<strong>0</strong><span></span></div>`;
    const memoryDraw = () => {
        const on = !!memory;
        mostrar(ctx.modal(), balcao({
            place: 'gazebo', title: 'Memória a dois', sub: 'Joguem no mesmo aparelho, um de cada vez', close: 'recantoVilaClose()', tela: on ? 'cartas' : 'memoria',
            body: on ? `<div class="mesa">${player(0)}<div class="cartas" role="group" aria-label="16 cartas viradas">${memory.board.map((_, i) => `<button data-click="recantoMemoryTap(${i})"><span class="verso"></span><span class="frente"></span></button>`).join('')}</div>${player(1)}</div>`
                : `<div class="convite"><div class="cartas is-mostra" aria-hidden="true">${MEMORY.map(e => `<button class="is-open" tabindex="-1"><span class="verso"></span><span class="frente">${e}</span></button>`).join('')}</div><p>${memoryNote || 'São 8 pares. Quem acha um par joga de novo.'}</p>${receber('Começar a partida', 'recantoMemoryStart()')}</div>`,
            foot: ctx.left() ? `Quem vence ganha 🪙 40; empate dá 🪙 20. ${limit()}` : full
        }));
        memorySync();
    };
    const memorySync = () => {
        if (!memory) return;
        const { board, found, open, scores, turn } = memory;
        ctx.modal().querySelectorAll('.cartas>button').forEach((b, i) => {
            const up = found.has(i) || open.includes(i);
            if (up) b.querySelector('.frente').textContent = board[i]; // só aparece no código da página depois de virada
            b.classList.toggle('is-open', up); b.classList.toggle('is-found', found.has(i)); b.ariaLabel = up ? board[i] : `Carta ${i + 1}, virada`;
        });
        ctx.modal().querySelectorAll('.jogador').forEach((n, i) => { n.classList.toggle('is-turn', i === turn); n.querySelector('strong').textContent = scores[i]; n.querySelector('span').textContent = i === turn ? 'É a sua vez' : 'Espera'; });
    };
    const memoryStart = () => { memory = { board: shuffle([...MEMORY, ...MEMORY]), found: new Set(), open: [], scores: [0, 0], turn: 0 }; memoryNote = ''; sfx('select'); memoryDraw(); };
    const turnBack = () => { clearTimeout(timer); timer = null; if (!memory) return; memory.open = []; memory.turn = 1 - memory.turn; memorySync(); };
    const memoryTap = index => {
        const i = Number(index);
        if (!memory || !Number.isInteger(i) || i < 0 || i >= memory.board.length) return;
        if (memory.open.length === 2) turnBack(); // não precisa esperar as duas desvirarem
        if (memory.found.has(i) || memory.open.includes(i)) return;
        memory.open.push(i);
        if (memory.open.length < 2) { sfx('select'); memorySync(); return; }
        const [a, b] = memory.open;
        if (memory.board[a] !== memory.board[b]) { sfx('select'); memorySync(); timer = setTimeout(turnBack, 1300); return; }
        memory.found.add(a).add(b); memory.scores[memory.turn]++; memory.open = []; sfx('claim'); memorySync();
        if (memory.found.size === memory.board.length) timer = setTimeout(memoryFinish, 900);
    };
    const memoryFinish = () => {
        timer = null; if (!memory) return;
        const [one, two] = memory.scores, winner = one === two ? -1 : one > two ? 0 : 1, paid = ctx.pay(winner < 0 ? 20 : 40);
        memoryNote = `${winner < 0 ? 'Empate' : `O Jogador ${winner + 1} venceu`}, ${Math.max(one, two)} a ${Math.min(one, two)}.${paid ? ` 🪙 ${paid} para a fazenda.` : ' As moedas de hoje já acabaram.'}`;
        memory = null;
        if (ctx.isOpen('memory')) memoryDraw(); else toast(memoryNote);
    };

    return {
        draw: id => ({ trio: trioDraw, memory: memoryDraw })[id]?.(),
        // Fechar no meio: o jogo espera a pessoa voltar.
        leave: () => { if (timer && memory) { if (memory.found.size === memory.board.length) memoryFinish(); else turnBack(); } },
        trioStart, trioTap, trioFinish, memoryStart, memoryTap,
        get state() { return { trio, memory, busy }; },
        dispose: () => { clearInterval(hint); clearTimeout(timer); trio = memory = null; }
    };
}
