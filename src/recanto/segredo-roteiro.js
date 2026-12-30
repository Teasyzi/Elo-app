// O segredo do Recanto, capítulo 1: o roteiro. Em que ponto cada pessoa está, o que a porta faz agora, o que o cartão do objetivo
// pede, as linhas dos pedidos do Nó e o cartão de quem sai. Só contas e textos: a tela fica em segredo.js.
import { RECANTO_ORDER_TZ_MS, RECANTO_CROPS, recantoOrderDay } from '../../shared/recanto.js';
import { RECANTO_FISH, catchTotal, readCatch } from '../../shared/recanto-fishing.js';
import { dishKey } from '../../shared/recanto-cozinha.js';
import { canPullForPartner, codeOf, coraHasHalf, doneWhen, knownHalf, threadDone, wholeNote } from '../../shared/recanto-segredo.js';

// Até onde a pessoa já viu (stats.seg no save dela). O que o casal já fez está no estado do segredo.
export const SEG = { novo: 0, visto: 1, bateram: 2, papel: 3, no: 4, acordou: 5, fim: 6 };
const FIRST = 9; // pés da plantação do começo

export const firstCropDone = farm => (farm.stats?.harvested || 0) >= FIRST || (farm.stats?.goal || 0) > 0;
// O que passa sozinho na chegada: 'abertura' para quem começa, 'faisca' depois da primeira colheita. Quem já joga vai direto para a faísca.
// done: firstCropDone · wait: segundos parado na fazenda, sem nada aberto · heard: o servidor já respondeu
export function openingStep({ seg, done, wait, heard }) {
    if (seg >= SEG.bateram) return '';
    if (!done) return seg === SEG.novo && wait > 0.25 ? 'abertura' : '';
    // O avanço de quem já joga pode estar só no servidor (seenBy): espera ele responder antes de contar a história do começo.
    return wait > (seg ? 1.4 : heard ? 2 : 6) ? 'faisca' : '';
}
// Até onde o servidor sabe que a pessoa foi: vale quando o save perdeu o avanço, por ter passado por um aparelho com a versão antiga.
export const seenBy = (state, uid) => (!state?.half[uid] ? SEG.novo : state.end?.by === uid ? SEG.fim : uid in state.asked ? SEG.no : SEG.papel);
export const partnerId = (users, uid) => Object.keys(users || {}).find(id => id !== uid) || '';
export const nameOf = (users, id) => String(users?.[id]?.name || '').trim().split(/\s+/)[0].slice(0, 20) || 'seu amor';
const Who = (users, id, uid) => (id === uid ? 'Você' : nameOf(users, id));

// ---------- Porta e árvore ----------
// Tudo recebe { seg, state, uid, users, now, inv, place, visiting }. state: o do casal, já limpo, ou null sem resposta do servidor.
// Quem já viu mais do que o casal de agora fez (trocou de par) volta para onde este casal está.
const pointOf = ({ seg, state }) => (state && seg > SEG.papel ? Math.min(seg, state.awake ? SEG.fim : state.open ? SEG.no : SEG.papel) : seg);
export function doorStep(ctx) {
    const { state } = ctx, seg = pointOf(ctx);
    if (seg < SEG.bateram) return 'silencio';
    if (seg >= SEG.acordou) return 'entrar';
    if (seg === SEG.bateram && !state?.open) return 'bater';
    if (!state) return 'espera';
    if (state.open && seg < SEG.no) return 'conhecer';
    if (seg === SEG.no) return state.awake ? 'acordar' : 'pedidos';
    return wholeNote(state) ? 'senha' : 'metade';
}
export function treeLook(ctx) {
    const { state, visiting } = ctx, seg = pointOf(ctx);
    if (seg >= SEG.acordou || (visiting && state?.awake)) return 'acordada';
    if (seg >= SEG.bateram || visiting) return state?.open ? 'aberta' : seg >= SEG.bateram ? 'bate' : 'dorme';
    return 'dorme';
}

// ---------- Bilhete ----------
const LIST = ['🌾', '🌙', '🐟']; // a ordem em que os números aparecem é sempre esta: não conta a da senha
export function noteParts({ state, uid, users, id }) {
    const code = codeOf(id), partner = partnerId(users, uid), mine = knownHalf(state, uid);
    const other = partner && state?.half[partner] ? nameOf(users, partner) : state?.cora ? 'Cora' : partner ? nameOf(users, partner) : 'Cora';
    return {
        order: code.map(c => c.sign), numbers: LIST.map(sign => code.find(c => c.sign === sign)), mine,
        orderOwner: mine === 'numeros' ? other : 'Você', numbersOwner: mine === 'numeros' ? 'Você' : other
    };
}

// ---------- Pedidos do Nó ----------
export const fishToGive = inv => RECANTO_FISH.map(({ id, name }) => ({ id, name, n: readCatch(inv || {}, id).n, worth: catchTotal(inv || {}, id, 1) }))
    .filter(fish => fish.n > 0).sort((a, b) => a.worth - b.worth)[0] || null;
export const breadToGive = inv => [dishKey('pao'), dishKey('pao', true)].find(key => inv?.[key] >= 1) || '';

export function requestRows({ state, uid, users, now, inv }) {
    const partner = partnerId(users, uid), { pao, peixe, fio } = state.gifts, who = id => Who(users, id, uid), fish = fishToGive(inv), done = threadDone(state, users);
    const rows = [
        { id: 'pao', e: '🍞', title: 'Um pão quentinho', done: !!pao, go: pao || !breadToGive(inv) ? '' : 'Entregar',
            note: pao ? doneWhen(who(pao.by), 'assou', pao.at, now) : breadToGive(inv) ? 'Você tem um' : 'Asse no fogão da sua casa' },
        { id: 'peixe', e: '🐟', title: 'Um peixe do lago', done: !!peixe, go: peixe || !fish ? '' : 'Entregar',
            note: peixe ? doneWhen(who(peixe.by), 'pescou', peixe.at, now) : fish ? `Do seu cesto: ${fish.name}` : 'Pesque no lago da fazenda' },
        { id: 'fio', e: '🧶', title: partner ? 'Dois puxões no fio' : 'Um puxão no fio', done, pulled: [!!fio[uid], !!fio[partner]],
            go: done ? '' : !fio[uid] ? 'Puxar o fio' : canPullForPartner(state, uid, users, now) ? `Puxar por ${nameOf(users, partner)}` : '',
            note: done ? (partner ? 'Vocês dois puxaram' : 'Você puxou') : !partner ? 'Puxe devagar' : fio[uid] ? `Falta ${nameOf(users, partner)} puxar` : fio[partner] ? `${nameOf(users, partner)} já puxou. Falta você.` : 'Um de cada' }
    ];
    return rows.map(row => ({ ...row, note: row.note[0].toUpperCase() + row.note.slice(1) }));
}

// ---------- O Nó ----------
export function noTalk({ state, uid, users }) {
    const partner = partnerId(users, uid), taken = partner && state?.asked[partner];
    const questions = [
        { pick: 0, label: 'Quem amarrou a porta?', answer: partner ? 'Fui eu. Eu estava com medo. Agora, com vocês dois, passou um pouco.' : 'Fui eu. Eu estava com medo. Agora, com você aqui, passou um pouco.' },
        { pick: 1, label: 'Por que a árvore dorme?', answer: 'Dormiu quando cortaram um fio lá dentro. Quem cortou? Isso eu não gosto de contar.' }
    ];
    return {
        hello: partner ? 'Vocês são dois! Faz tanto tempo que ninguém vem em dois.' : 'Você bateu de volta! Faz tanto tempo que ninguém responde.',
        name: partner ? 'Eu sou o Nó. Sozinho, sou só um nó. Com vocês, viramos nós.' : 'Eu sou o Nó. Sozinho, sou só um nó. Com você, já dá para começar um laço.',
        questions: questions.filter(q => q.pick !== taken), // cada um do casal faz uma das duas
        asked: taken === 0 || taken === 1 ? `Uma pergunta ${nameOf(users, partner)} já me fez. O que eu contei, só sabe quem perguntou.` : ''
    };
}

// ---------- Cartão do objetivo ----------
const card = (id, e, title, text, at = 'tree', more = {}) => ({ id: `segredo-${id}`, e, title, text, prize: '', bar: null, at, ...more });
// soft: só aparece quando a pessoa não tem outro objetivo.
export function secretView(ctx) {
    const { seg, state, uid, users, now, place } = ctx, step = doorStep(ctx), partner = partnerId(users, uid);
    if (step === 'bater') return card('bater', '🚪', 'Descubra quem bateu', 'Bata de volta na porta.');
    if (!state) return null;
    if (step === 'conhecer') return card('conhecer', '🧶', 'A porta da árvore abriu', partner ? 'Tem alguém lá dentro esperando vocês dois.' : 'Tem alguém lá dentro esperando você.');
    if (step === 'senha') return card('senha', '📜', 'Abra a porta da árvore', 'As duas metades do bilhete estão juntas.');
    if (step === 'metade') return coraHasHalf(state, uid, users, now) ? card('cora', '📜', 'Fale com a Cora', place === 'vila' ? 'Ela achou a outra metade do bilhete.' : 'A Cora achou a outra metade do bilhete. Ela mora na vila.', place === 'vila' ? 'cora' : 'gate') : null;
    if (step === 'pedidos') {
        const rows = requestRows(ctx), ready = rows.filter(r => r.go), left = rows.filter(r => !r.done), bar = 1 - left.length / rows.length;
        if (ready.length) return card('pedidos', ready[0].e, 'Leve para o Nó', ready[0].id === 'pao' ? 'Ele pediu um pão, e você tem um.' : ready[0].id === 'peixe' ? 'Ele pediu um peixe, e você tem um.' : 'Falta puxar o fio, lá na árvore.', 'tree', { bar });
        return card('pedidos', '🧶', 'O Nó pediu três coisas', `${left[0].title}. ${left[0].note}.`, 'tree', { bar, soft: true });
    }
    if (step === 'acordar') return card('acordar', '🌳', 'Volte à árvore', 'O Nó já tem tudo o que pediu.');
    if (seg === SEG.acordou) return card('entrar', '🌳', 'Entre na árvore', 'Ela acordou, e a porta está aberta.');
    return seg === SEG.fim && state.end && recantoOrderDay(state.end.at) === recantoOrderDay(now)
        ? card('capitulo2', '🌸', 'Capítulo 2: A tesoura', 'Ainda está sendo escrito. Vai começar em Akai Ville.', '', { soft: true }) : null;
}

// ---------- "Até já" ----------
const clock = (at, now) => {
    const d = new Date(at + RECANTO_ORDER_TZ_MS), two = n => String(n).padStart(2, '0'), days = recantoOrderDay(at) - recantoOrderDay(now);
    return `${days === 1 ? 'amanhã ' : days > 1 ? `daqui a ${days} dias, ` : ''}às ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`;
};
const yours = name => `${/a$|alface$/i.test(name) ? 'Sua' : 'Seu'} ${name.toLowerCase()}`;
const listed = words => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} e ${words.at(-1)}`);
// crop: o que harvestReady devolve da plantação de agora; today: a surpresa do dia (surpresa-regras.js). Até três linhas, [desenho, texto]; vazio: ninguém segura a saída.
export function leaveLines(ctx) {
    const { seg, state, uid, users, now, crop } = ctx, lines = [], partner = partnerId(users, uid), step = doorStep(ctx);
    if (seg < SEG.bateram) return lines;
    if (crop) {
        const ids = Object.keys(crop.crops), one = ids.length === 1 && RECANTO_CROPS[ids[0]], what = one ? yours(one.name) : 'Sua plantação', she = /^Sua/.test(what);
        lines.push([one ? one.emoji : '🌱', crop.at <= now ? `${what} já está pront${she ? 'a' : 'o'} para colher` : `${what} fica pront${she ? 'a' : 'o'} ${clock(crop.at, now)}`]);
    }
    if (step === 'bater') lines.push(['🚪', 'Alguém ainda espera a sua batida na árvore']);
    if (step === 'metade') {
        lines.push(['📜', partner && !coraHasHalf(state, uid, users, now) ? `${nameOf(users, partner)} ainda não achou a outra metade` : 'A Cora, da vila, achou a outra metade'],
            ['🌳', 'A porta abre quando as metades se juntarem']);
    }
    if (step === 'senha') lines.push(['📜', 'As metades já estão juntas. Falta bater a senha']);
    if (step === 'conhecer') lines.push(['🧶', 'Tem alguém esperando dentro da árvore']);
    if (step === 'pedidos') {
        const wants = { pao: 'um pão', peixe: 'um peixe', fio: partner && !Object.keys(state.gifts.fio).length ? 'dois puxões no fio' : 'um puxão no fio' };
        lines.push(['🧶', `O Nó ainda espera ${listed(requestRows(ctx).filter(r => !r.done).map(r => wants[r.id]))}`]);
    }
    if (step === 'acordar' || seg === SEG.acordou) lines.push(['🌳', 'A árvore acordou, e a porta está aberta']);
    if (state?.at && seg >= SEG.papel) lines.push(['✨', ctx.today?.status === 'livre' ? 'A surpresa de hoje ainda está na fazenda' : 'Amanhã tem algo diferente na fazenda']);
    return lines.slice(0, 3);
}
