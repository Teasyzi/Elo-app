// Elo V37 · Duelos no chat (Etapa 5). Usado pelo app (desenho do tabuleiro) e pelo Worker
// (que valida cada jogada e decide o vencedor). Primeiro jogo: jogo da velha.
//
// Estado do duelo, guardado na própria mensagem do chat (type 'duel'):
//   { game: 'velha', status: 'pending'|'active'|'done'|'declined'|'cancelled',
//     challenger, opponent, marks: { [uid]: 'X'|'O' }, board: '.........', turn: uid|null,
//     stake: { id, title } | null, winner: uid|'draw'|null, line: [a,b,c]|null,
//     createdAt, updatedAt, voucherMessageId? }

export const DUEL_GAMES = {
    velha: { id: 'velha', name: 'Jogo da velha', emoji: '⭕', cells: 9 }
};

// Vales que podem ser apostados. São favores entre o casal: não custam Elo Coins.
export const DUEL_STAKES = [
    { id: 'filme', title: 'Escolher o filme da noite', emoji: '🎬' },
    { id: 'massagem', title: 'Massagem de 10 minutos', emoji: '💆' },
    { id: 'cafe', title: 'Café da manhã na cama', emoji: '☕' },
    { id: 'louca', title: 'Lavar a louça', emoji: '🍽️' },
    { id: 'sobremesa', title: 'Uma sobremesa surpresa', emoji: '🍰' },
    { id: 'playlist', title: 'Montar uma playlist para o outro', emoji: '🎧' },
    { id: 'passeio', title: 'Escolher o próximo passeio', emoji: '🗺️' },
    { id: 'carinho', title: '15 minutos de cafuné', emoji: '🫶' }
];
export const getDuelStake = id => DUEL_STAKES.find(s => s.id === String(id || '')) || null;

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export const EMPTY_BOARD = '.........';

// { mark: 'X'|'O', line: [a,b,c] } quando alguém fechou uma linha; 'draw' quando encheu; null se segue.
export function velhaOutcome(board) {
    const b = String(board || '');
    for (const line of LINES) {
        const [a, c, d] = line;
        if (b[a] !== '.' && b[a] === b[c] && b[a] === b[d]) return { mark: b[a], line };
    }
    return b.includes('.') ? null : 'draw';
}

// Aplica uma jogada. Lança Error com .code quando a jogada não vale.
export function applyVelhaMove(duel, uid, cell) {
    const fail = (message, code) => { throw Object.assign(new Error(message), { code }); };
    if (duel?.status !== 'active') fail('Este duelo não está em andamento.', 'duel_not_active');
    if (duel.turn !== uid) fail('Ainda não é a sua vez.', 'not_your_turn');
    const i = Number(cell);
    if (!Number.isInteger(i) || i < 0 || i > 8) fail('Casa inválida.', 'invalid_cell');
    const board = String(duel.board || EMPTY_BOARD);
    if (board[i] !== '.') fail('Essa casa já foi marcada.', 'cell_taken');
    const mark = duel.marks?.[uid];
    if (mark !== 'X' && mark !== 'O') fail('Você não está neste duelo.', 'not_player');
    const next = board.slice(0, i) + mark + board.slice(i + 1);
    const other = duel.challenger === uid ? duel.opponent : duel.challenger;
    const outcome = velhaOutcome(next);
    if (!outcome) return { ...duel, board: next, turn: other };
    if (outcome === 'draw') return { ...duel, board: next, turn: null, status: 'done', winner: 'draw', line: null };
    return { ...duel, board: next, turn: null, status: 'done', winner: uid, line: outcome.line };
}
