// Emoji de cada item da Loja/Bolsa (V37 · Etapa 5, design): antes todos os itens de uma
// categoria tinham o mesmo ícone. Usa o emoji do catálogo, senão uma palavra do nome,
// senão o emoji da categoria. A ordem importa: a primeira palavra encontrada vence.

const KEYWORDS = [
    ['experiência', '🌟'], ['exp.', '🏆'],
    ['massagem', '💆'], ['spa', '🧖'], ['beleza', '💅'], ['toalha', '🛁'],
    ['café', '☕'], ['padaria', '🥐'], ['chocolate', '🍫'], ['sorvete', '🍦'], ['açaí', '🍧'], ['sobremesa', '🍰'], ['docinho', '🍬'],
    ['pizza', '🍕'], ['hambúrguer', '🍔'], ['pastel', '🥟'], ['batata', '🍟'], ['mordida', '🍪'], ['lanchinho', '🥪'], ['água', '🥤'],
    ['jantar', '🍽️'], ['almoço', '🍽️'], ['delivery', '🛵'], ['chef', '👨‍🍳'], ['piquenique', '🧺'],
    ['beijo', '💋'], ['abraço', '🤗'], ['colinho', '🫂'], ['chamego', '🥰'], ['dengo', '🥰'], ['carinho', '💞'], ['mão dada', '🤝'], ['olho no olho', '👀'],
    ['flor', '🌷'], ['buquê', '💐'], ['rosa', '🌹'], ['elogio', '🌟'], ['bom dia', '🌅'], ['boa noite', '🌙'], ['nuvens', '☁️'],
    ['dança', '💃'], ['dj', '🎧'], ['playlist', '🎶'], ['karaokê', '🎤'], ['show', '🎸'],
    ['cinema', '🎬'], ['filme', '🎬'], ['série', '📺'], ['teatro', '🎭'], ['museu', '🏛️'], ['roda-gigante', '🎡'], ['parque diversões', '🎢'],
    ['boliche', '🎳'], ['kart', '🏎️'], ['fliperama', '🕹️'], ['escape', '🔐'], ['jogo', '🎲'], ['bicicleta', '🚲'], ['trilha', '🥾'],
    ['praia', '🏖️'], ['piscina', '🏊'], ['nascer do sol', '🌄'], ['pôr do sol', '🌇'], ['acampamento', '⛺'], ['pijama', '🛌'],
    ['road trip', '🚗'], ['carro', '🚗'], ['viagem', '✈️'], ['férias', '🏝️'], ['lua de mel', '💒'], ['hotel', '🏨'], ['pousada', '🏡'], ['chalé', '🏔️'], ['cabana', '🛖'],
    ['passaporte', '🛂'], ['turista', '🗺️'], ['cidade', '🏙️'], ['bate-volta', '🚙'], ['passeio', '🚶'], ['encontro', '💑'], ['noite', '🌃'],
    ['cama', '🛏️'], ['travesseiro', '🛏️'], ['cobertor', '🛋️'], ['sofá', '🛋️'], ['chinelo', '🩴'], ['roupa', '👕'], ['celular', '📵'], ['telefone', '📵'],
    ['louça', '🍽️'], ['limpeza', '🧽'], ['varrição', '🧹'], ['lixo', '🗑️'], ['preguiça', '😴'], ['preguiçoso', '😴'], ['folga', '🏖️'], ['passe', '🎫'],
    ['rainha', '👸'], ['rei', '🤴'], ['princesa', '👸'], ['príncipe', '🤴'], ['mordomo', '🤵'], ['comandante', '🫡'], ['diretor', '🎬'],
    ['carta', '💌'], ['cartinha', '💌'], ['bilhete', '📝'], ['declaração', '📣'], ['dec.', '📣'], ['motivos', '📜'], ['apelido', '🏷️'],
    ['foto', '📸'], ['álbum', '📔'], ['vídeo', '🎥'], ['memória', '🧠'], ['recriar', '🔁'],
    ['caixa', '🎁'], ['roleta', '🎰'], ['coringa', '🃏'], ['escudo', '🛡️'], ['imunidade', '🛡️'], ['proteção', '🛡️'], ['congelar', '🧊'],
    ['xp', '⚡'], ['level', '⚡'], ['moeda', '🪙'], ['dobro', '✖️'], ['dobrado', '✖️'], ['duplicador', '✖️'], ['multiplicador', '✖️'],
    ['reroll', '🔄'], ['troca', '🔄'], ['transferência', '🔄'], ['upgrade', '⬆️'], ['desconto', '🏷️'], ['roubo', '🦹'], ['espelho', '🪞'],
    ['perdão', '🕊️'], ['anistia', '🕊️'], ['segunda chance', '🔁'], ['bloqueio', '⛔'], ['contra-ataque', '⚔️'], ['pular', '⏭️'],
    ['surpresa', '🎉'], ['sonho', '✨'], ['lendári', '🏆'], ['épic', '💎'], ['premium', '💎'], ['vip', '💎'], ['luxo', '💎'], ['supremo', '👑'],
    ['presente', '🎁'], ['mimo', '🎀'], ['pedido', '🙏'], ['escolh', '👉'], ['decide', '👉'], ['vontade', '💭'], ['mando', '🫡'], ['controle', '🎮']
];

export const STORE_CATEGORY_EMOJI = {
    presentes: '💝', tarefas: '🧹', mimos: '🎀', experiencias: '🎟️', buffs: '⚡',
    controle: '🎮', coringas: '🃏', lembrancas: '📸', epicos: '👑'
};

const cache = new Map();
export const storeItemEmoji = item => {
    if (!item) return '🎁';
    if (item.emoji) return item.emoji;
    const key = `${item.category}|${item.title}`;
    if (cache.has(key)) return cache.get(key);
    const title = String(item.title || '').toLowerCase();
    const hit = KEYWORDS.find(([word]) => title.includes(word));
    const emoji = hit ? hit[1] : (STORE_CATEGORY_EMOJI[item.category] || '🎁');
    cache.set(key, emoji);
    return emoji;
};
