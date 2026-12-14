// Trio da Colheita (E5): combinar três peças para ganhar moedas da fazenda.
export const RECANTO_TRIO_SIZE = 7;
export const RECANTO_TRIO_MOVES = 12;
export const RECANTO_TRIO_TILES = [
    { id: 0, emoji: '🍓', name: 'morango' },
    { id: 1, emoji: '🥕', name: 'cenoura' },
    { id: 2, emoji: '🌽', name: 'milho' },
    { id: 3, emoji: '🍇', name: 'uva' },
    { id: 4, emoji: '🍄', name: 'cogumelo' }
];
export const RECANTO_TRIO_DAILY_CAP = 200;

const tile = () => Math.floor(Math.random() * RECANTO_TRIO_TILES.length);
const copyBoard = board => board.map(row => [...row]);
const swap = (board, a, b) => {
    const ax = a % RECANTO_TRIO_SIZE, ay = Math.floor(a / RECANTO_TRIO_SIZE);
    const bx = b % RECANTO_TRIO_SIZE, by = Math.floor(b / RECANTO_TRIO_SIZE);
    [board[ay][ax], board[by][bx]] = [board[by][bx], board[ay][ax]];
};

const findMatches = board => {
    const found = new Set();
    for (let y = 0; y < RECANTO_TRIO_SIZE; y++) {
        for (let x = 0; x < RECANTO_TRIO_SIZE; x++) {
            const value = board[y][x];
            let end = x + 1;
            while (end < RECANTO_TRIO_SIZE && board[y][end] === value) end++;
            if (end - x >= 3) for (let i = x; i < end; i++) found.add(y * RECANTO_TRIO_SIZE + i);
            end = y + 1;
            while (end < RECANTO_TRIO_SIZE && board[end][x] === value) end++;
            if (end - y >= 3) for (let i = y; i < end; i++) found.add(i * RECANTO_TRIO_SIZE + x);
        }
    }
    return found;
};

// Uma troca que forma um trio: as duas casas, ou null se não há nenhuma.
export const recantoTrioMove = board => {
    for (let y = 0; y < RECANTO_TRIO_SIZE; y++) for (let x = 0; x < RECANTO_TRIO_SIZE; x++) {
        const from = y * RECANTO_TRIO_SIZE + x;
        for (const to of [x + 1 < RECANTO_TRIO_SIZE ? from + 1 : -1, y + 1 < RECANTO_TRIO_SIZE ? from + RECANTO_TRIO_SIZE : -1]) {
            if (to < 0) continue;
            const next = copyBoard(board); swap(next, from, to);
            if (findMatches(next).size) return [from, to];
        }
    }
    return null;
};

const makeBoard = () => {
    const board = Array.from({ length: RECANTO_TRIO_SIZE }, () => Array(RECANTO_TRIO_SIZE).fill(0));
    for (let y = 0; y < RECANTO_TRIO_SIZE; y++) for (let x = 0; x < RECANTO_TRIO_SIZE; x++) {
        const choices = RECANTO_TRIO_TILES.map(item => item.id).filter(value =>
            !(x >= 2 && board[y][x - 1] === value && board[y][x - 2] === value)
            && !(y >= 2 && board[y - 1][x] === value && board[y - 2][x] === value));
        board[y][x] = choices[Math.floor(Math.random() * choices.length)];
    }
    return board;
};

const makePlayableBoard = () => {
    let board = makeBoard();
    for (let attempt = 0; attempt < 30 && !recantoTrioMove(board); attempt++) board = makeBoard();
    return board;
};

export const createRecantoTrio = () => ({
    board: makePlayableBoard(), score: 0, moves: RECANTO_TRIO_MOVES, selected: -1, done: false, notice: ''
});

export const playRecantoTrio = (run, index) => {
    if (!run || run.done || !Number.isInteger(index) || index < 0 || index >= RECANTO_TRIO_SIZE ** 2) return run;
    if (run.selected < 0) return { ...run, selected: index, notice: '', steps: null };
    if (run.selected === index) return { ...run, selected: -1, notice: '', steps: null };
    const ax = run.selected % RECANTO_TRIO_SIZE, ay = Math.floor(run.selected / RECANTO_TRIO_SIZE);
    const bx = index % RECANTO_TRIO_SIZE, by = Math.floor(index / RECANTO_TRIO_SIZE);
    if (Math.abs(ax - bx) + Math.abs(ay - by) !== 1) return { ...run, selected: index, notice: '', steps: null };

    const board = copyBoard(run.board);
    swap(board, run.selected, index);
    if (!findMatches(board).size) return { ...run, selected: -1, notice: 'Essa troca não junta três iguais.', steps: null };

    let score = run.score, cascades = 0, matches = findMatches(board);
    const steps = []; // para a tela: o tabuleiro antes de cada sumiço e as casas que somem
    while (matches.size && cascades++ < 12) {
        score += matches.size * 10;
        steps.push({ board: copyBoard(board), gone: [...matches] });
        for (const cell of matches) board[Math.floor(cell / RECANTO_TRIO_SIZE)][cell % RECANTO_TRIO_SIZE] = -1;
        for (let x = 0; x < RECANTO_TRIO_SIZE; x++) {
            const remaining = [];
            for (let y = RECANTO_TRIO_SIZE - 1; y >= 0; y--) if (board[y][x] >= 0) remaining.push(board[y][x]);
            while (remaining.length < RECANTO_TRIO_SIZE) remaining.push(tile());
            for (let y = RECANTO_TRIO_SIZE - 1, i = 0; y >= 0; y--, i++) board[y][x] = remaining[i];
        }
        matches = findMatches(board);
    }
    const moves = run.moves - 1;
    const settled = matches.size ? makePlayableBoard() : moves > 0 && !recantoTrioMove(board) ? makePlayableBoard() : board;
    return { board: settled, score, moves, selected: -1, done: moves <= 0, notice: cascades > 1 ? 'Combinação em sequência!' : 'Boa colheita!', steps };
};

export const recantoTrioReward = score => score >= 300 ? 80 : score >= 150 ? 50 : 0;
