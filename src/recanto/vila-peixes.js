// Recanto do Elo · Akai Ville: os peixes nas conversas. O que a Nami quer ver hoje, o que a feira vai querer amanhã e a resposta
// de quem ganha um peixe. As regras estão em shared/recanto-peixaria.js; quem abre a conversa é vila-conversas.js.

import { RECANTO_CATCH, WORM_KEY, readCatch } from '../../shared/recanto-fishing.js';
import { NAMI_HEARTS, acceptNami, dayFish, finishNami, readNami } from '../../shared/recanto-peixaria.js';
import { FISH_GIFT_LINES, NAMI_FISH_LINES as LINES } from '../../shared/recanto-vila-falas.js';
import { price } from './balcao.js';

export const fishInfo = id => RECANTO_CATCH.find(fish => fish.id === id);
// O que a pessoa diz quando ganha este peixe. refused: não quis (a bota velha), e o peixe continua com quem deu.
export const giftReply = (who, id) => {
    const lines = FISH_GIFT_LINES[who], refused = id === 'bota' && !!lines.no;
    return { line: refused ? lines.no : lines.love[id] || (id === 'concha' && lines.shell) || lines.like, refused };
};

const labelOf = order => `${order.name} de ${order.cm} cm ou mais`;
const prize = ({ coins, worms }) => `<b>🪙 ${price(coins)}</b><b>🪱 ${worms} minhocas</b><b class="is-amor"><i class="ph-fill ph-heart"></i> um quarto de coração</b>`;
const card = order => `<div><small>Peixe que a Nami quer ver hoje</small><b>${labelOf(order)}</b><small>Você fica com o peixe</small></div><div><small>Você recebe</small>${prize(order)}</div>`;

// say, ask, tell: as da conversa aberta (o primeiro valor é qual conversa) · befriend(n): soma amizade com a Nami
// hold({ id, cm }): ela segura o peixe; null: devolve
export function createFishTalk({ ctx, today, say, ask, tell, befriend, hold }) {
    const inv = () => ctx.save.inv, now = () => readNami(inv(), today());
    const words = marks => ({ fill: text => text.replace(/\{(cm|n|peixe)\}/g, (all, mark) => marks[mark] ?? all) });

    // Os assuntos. Devolve true quando a pessoa aceitou o pedido: a conversa acaba ali.
    const chat = async id => {
        for (;;) {
            const { step, order } = now(), { fem } = fishInfo(order.id), lines = LINES[order.id], m = words({ cm: order.cm });
            const list = [
                ...(step === 'caught' ? [] : [step === 'done' ? { label: 'Quer ver outro peixe?', icon: '🌙' } : step === 'new' ? { label: 'Que peixe você quer ver hoje?', icon: '🎣', tone: 'novo' } : { label: 'Sobre o peixe de hoje', icon: '🎣' }]),
                { label: 'O que a feira vai querer amanhã?', icon: '🧺', fair: true }, { label: 'Outro assunto', icon: '💬', leave: true }
            ];
            const picked = list[await ask(id, LINES.menu, list)];
            if (picked.leave) return false;
            if (picked.fair) { await say(id, [LINES.tomorrow], words({ peixe: dayFish(today() + 1).name.toLowerCase() })); continue; }
            if (step === 'done') { await say(id, [LINES.done], m); continue; }
            if (step === 'active') { await say(id, [fem ? LINES.waitF : LINES.wait], m, { card: card(order) }); continue; }
            await say(id, lines.say, m);
            for (let why = true; ;) {
                const answers = [{ label: 'Pode deixar comigo!', icon: '🤝', tone: 'sim' }, ...(why ? [{ label: 'Para quê?', icon: '💭', why }] : []), { label: 'Agora não dá', icon: '✋', no: true }];
                const answer = answers[await ask(id, m.fill(lines.ask), answers, { card: card(order) })];
                if (answer.why) { await say(id, lines.why, m); why = false; continue; }
                if (answer.no) { await say(id, [LINES.no], m); break; }
                acceptNami(inv(), today()); ctx.persist(); ctx.sfx('orderDone');
                await say(id, [lines.yes], m);
                ctx.toast(`Pesque ${fem ? 'uma' : 'um'} ${order.name.toLowerCase()} de ${order.cm} cm ou mais`);
                return true;
            }
        }
    };
    // Mostrar o peixe pescado: ela olha, devolve e paga.
    const show = async id => {
        const { cm, order } = now(), { fem } = fishInfo(order.id), kept = readCatch(inv(), order.id).n > 0;
        if (!finishNami(inv())) return false;
        ctx.save.coins += order.coins; ctx.save.stats.earned += order.coins;
        ctx.invAdd(ctx.save, WORM_KEY, order.worms);
        ctx.updateCoins(); ctx.persist();
        if (kept) hold({ id: order.id, cm });
        await say(id, [LINES[order.id].done], words({ n: cm }));
        ctx.sfx('claim'); befriend(NAMI_HEARTS);
        await tell(id, kept ? `Ela devolveu ${fem ? 'a' : 'o'} ${order.name.toLowerCase()}. O peixe continua no seu cesto.` : 'Pedido da Nami concluído.', { card: `<div><small>Você recebeu</small>${prize(order)}</div>` });
        if (kept) hold(null);
        return false;
    };

    return {
        options() {
            const { step } = now();
            return [...(step === 'caught' ? [{ label: 'Olha o que eu pesquei!', icon: '✅', tone: 'sim', go: show }] : []), { label: 'Falar de peixe', icon: '🐟', tone: step === 'new' ? 'novo' : '', go: chat }];
        },
        // O sinal em cima da cabeça dela.
        get sign() { return { new: 'new', caught: 'ready' }[now().step] || ''; },
        // Para a lista de pedidos da fazenda; null se não há pedido aceito.
        mission(where = '') {
            const { step, order } = now();
            return step === 'active' || step === 'caught' ? { name: 'Nami', icon: '🐟', label: labelOf(order), done: 0, goal: 1, ready: step === 'caught', type: 'carry', where, coins: order.coins } : null;
        }
    };
}
