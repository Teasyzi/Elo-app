// A surpresa do dia: em que pé ela está para cada um dos dois, o que dá e os textos. Qual é a de hoje sai de surpriseFor
// (shared/recanto-segredo.js), igual para o casal; quem pegou fica no Worker. O que se vê e se faz está em surpresa.js.
import { recantoOrderDay } from '../../shared/recanto.js';
import { WORM_KEY } from '../../shared/recanto-fishing.js';
import { RECANTO_LUCKY } from '../../shared/recanto-perks.js';
import { surpriseFor } from '../../shared/recanto-segredo.js';
import { openWay } from './chicken-chase.js';
import { SEG, nameOf, partnerId } from './segredo-roteiro.js';

// Três lugares para cada uma, [x, z]. A galinha e a estrela vão para o ponto livre mais perto: a fazenda de cada um é diferente.
export const SPOTS = {
    garrafa: [[-15.2, 12.4], [-17.2, 13.2], [-15.9, 15.6]],
    galinha: [[16.4, 3.8], [-9.5, -13.5], [2, 17.5]],
    estrela: [[15.4, 5.2], [-17, -4.5], [8.5, 17]]
};
const WORMS = 5, EGGS = 3, LUCKY = 2, LAMP = 'lamp_star', LAMPS = 2;

// O papel da garrafa: coisas curtas, que dá para fazer perto ou longe.
export const CHALLENGES = [
    'Mandem um para o outro uma foto de agora, sem pose.',
    'Cada um conta uma coisa boa que o outro fez nesta semana.',
    'Lembrem juntos como foi a primeira conversa de vocês.',
    'Mandem um áudio de dez segundos imitando o jeito de falar do outro.',
    'Escolham juntos a comida do próximo encontro.',
    'Cada um canta um pedaço de uma música que lembra o outro.',
    'Contem um sonho que vocês ainda não tinham contado.',
    'Façam uma pergunta que vocês nunca fizeram um ao outro.',
    'Digam qual foi o dia mais engraçado que vocês passaram juntos.',
    'Escrevam em uma frase por que vocês se escolheram.',
    'Marquem uma coisa para fazer a dois nos próximos sete dias.',
    'Fiquem um minuto inteiro só se elogiando, um de cada vez.'
];
const ALONE = [
    'Mande uma mensagem para alguém que você não vê há tempo.',
    'Escreva uma coisa boa que aconteceu com você hoje.',
    'Ouça do começo ao fim uma música de que você gosta muito.',
    'Anote um lugar aonde você quer levar alguém especial.'
];
const paper = (seed, pair) => { const list = pair ? CHALLENGES : ALONE; return list[Math.floor(seed / 3) % list.length]; }; // uma garrafa a cada três dias

// status: 'livre', 'minha' (peguei, falta receber), 'feita' (peguei e recebi) ou 'dele' (o par pegou). left: quem deixou para o outro ver.
export function surpriseToday({ seg, state, id, uid, now, farm }) {
    if (seg < SEG.papel) return null;
    // A galinha que peguei ontem e ainda não levei para a Cora continua valendo.
    const today = recantoOrderDay(now), late = state?.day?.d === today - 1 && state.day.by === uid && farm.stats?.sur !== today - 1 && surpriseFor(state, id, today - 1)?.kind === 'galinha';
    const day = late ? today - 1 : today, what = surpriseFor(state, id, day);
    if (!what) return null;
    const { by = '', left = '' } = state.day?.d === day ? state.day : {};
    return { ...what, day, by, left, status: !by ? 'livre' : by !== uid ? 'dele' : farm.stats?.sur === day ? 'feita' : 'minha' };
}

// O lugar da lista mais perto do ponto escolhido. ok(lugar): serve?
export function nearestSpot([x, z], spots, ok = () => true) {
    const far = s => Math.hypot(s.x - x, s.z - z);
    return [...spots].sort((a, b) => far(a) - far(b)).find(ok) || null;
}

// ---------- A galinha fujona ----------
// Quem corre perto dela não alcança; quem anda chega. me: { x, z, fast }; free(x, z): dá para pisar ali? Devolve o chão andado e a pose.
const ALERT = 4.6, CALM = 7, SCARED = 4.7;
export function henStep(hen, me, dt, free, random = Math.random) {
    const dx = hen.x - me.x, dz = hen.z - me.z, d = Math.hypot(dx, dz) || 1;
    hen.scared = !!me.fast && d < (hen.scared ? CALM : ALERT);
    let speed = 0;
    if (hen.scared) {
        const way = openWay(hen.x, hen.z, Math.atan2(dx, dz), free);
        if (way !== null) { hen.yaw = way; speed = SCARED; }
        hen.rest = 1.5;
    } else if ((hen.rest -= dt) <= 0 && d > 3.4) { // passeia um pouco e para
        if (hen.rest < -1.3) hen.rest = 2 + random() * 3;
        else { hen.to ??= random() * Math.PI * 2; hen.yaw = openWay(hen.x, hen.z, hen.to, free, 0.8) ?? hen.yaw; speed = 0.75; }
    }
    if (hen.rest > 0) hen.to = null;
    const nx = hen.x + Math.sin(hen.yaw) * speed * dt, nz = hen.z + Math.cos(hen.yaw) * speed * dt;
    if (!speed || !free(nx, nz)) return { moved: 0, pose: 'idle' };
    hen.x = nx; hen.z = nz;
    return { moved: speed * dt, pose: hen.scared ? 'run' : 'walk' };
}
// Depois de pega, vem atrás da pessoa.
export function henFollow(hen, me, dt) {
    const dx = me.x - hen.x, dz = me.z - hen.z, d = Math.hypot(dx, dz);
    if (d > 9) { hen.x = me.x - me.dir.x; hen.z = me.z - me.dir.z; return { moved: 0, pose: 'idle' }; } // entrou na vila ou saiu de casa
    if (d < (hen.moving ? 1.05 : 1.6)) { hen.moving = false; return { moved: 0, pose: 'idle' }; }
    hen.moving = true;
    const step = Math.min(d - 1, Math.max(1.2, (d - 0.7) * 2.6) * dt);
    hen.yaw = Math.atan2(dx, dz); hen.x += dx / d * step; hen.z += dz / d * step;
    return { moved: step, pose: step / dt > 2.6 ? 'run' : 'walk' };
}

const lampsOf = farm => (farm.furn?.[LAMP] || 0) + Object.values(farm.plots || {}).reduce((n, p) => n + (p?.it || []).filter(item => item.i === LAMP).length, 0);
export const surprisePrize = (farm, kind) => (kind === 'garrafa' ? ['📜', `Desafio e ${WORMS} minhocas`] : kind === 'galinha' ? ['🥚', `${EGGS} ovos e um agrado da Cora`]
    : lampsOf(farm) < LAMPS ? ['🌟', 'Luminária de estrela para a casa'] : [RECANTO_LUCKY.emoji, `${LUCKY} adubos da sorte`]);

// Põe na fazenda de quem pegou, uma vez por dia. null: já tinha recebido. item: móvel que foi para Guardados.
export function giveSurprise(farm, { kind, seed, day }, pair) {
    if (farm.stats.sur === day) return null;
    const add = (key, n) => { farm.inv[key] = (farm.inv[key] || 0) + n; }, prize = surprisePrize(farm, kind);
    farm.stats.sur = day;
    if (kind === 'garrafa') { add(WORM_KEY, WORMS); return { prize, challenge: paper(seed, pair) }; }
    if (kind === 'galinha') { add('prod:egg', EGGS); return { prize }; }
    if (lampsOf(farm) >= LAMPS) { add(RECANTO_LUCKY.key, LUCKY); return { prize }; }
    farm.furn[LAMP] = (farm.furn[LAMP] || 0) + 1;
    return { prize, item: LAMP };
}

// ---------- Textos ----------
const CARDS = {
    garrafa: ['Uma garrafa no lago', 'Pesque a garrafa. Dentro tem um papel com um desafio curto para fazer com o seu amor.', 'Vou pescar'],
    galinha: ['Uma galinha fujona', 'Ela escapou da vila. Chegue perto devagar: se correr, ela foge. Depois leve até a Cora.', 'Vou atrás dela'],
    estrela: ['Uma estrela caída', 'Ela está quente: jogue água do regador e pegue antes que o dia clareie.', 'Vou pegar']
};
export function surpriseCard({ today, farm, uid, users }) {
    const partner = partnerId(users, uid), mate = nameOf(users, partner), [title, text, go] = CARDS[today.kind];
    return {
        title, text: partner ? text : text.replace(' para fazer com o seu amor', ''), prize: surprisePrize(farm, today.kind), go,
        leave: partner && !today.left ? `Deixar para ${mate} ver` : '',
        note: !today.left ? '' : today.left === uid ? `Você deixou para ${mate} ver.` : `${mate} deixou para você.`
    };
}

// O cartão do objetivo. begun: já leu o que é e quis pegar; cool: a estrela já esfriou.
const view = (e, title, text, at = 'surpresa', more = {}) => ({ id: 'surpresa', e, title, text, prize: '', bar: null, at, ...more });
export function surpriseView({ today, uid, users, night, place, begun, cool }) {
    if (!today || (today.status !== 'livre' && today.status !== 'minha')) return null;
    if (today.status === 'minha') {
        if (today.kind !== 'galinha') return null;
        return place === 'vila' ? view('🐔', 'Leve a galinha até a Cora', 'Ela está com você. Fale com a Cora.', 'cora') : view('🐔', 'Leve a galinha até a Cora', 'Ela vem atrás de você. A Cora mora na vila.', 'gate');
    }
    if (today.left === uid && !begun) return null;
    const news = today.left ? `${nameOf(users, today.left)} deixou algo para você ver` : 'Hoje tem algo diferente na fazenda';
    if (today.kind === 'estrela' && !night) return view('✨', news, 'Só dá para ver quando anoitecer.', '', { soft: true });
    if (!begun) return view('✨', news, 'Siga a seta para ver o que é.');
    if (today.kind === 'garrafa') return view('🍾', 'Pesque a garrafa', 'Lance a linha bem perto dela.');
    if (today.kind === 'galinha') return view('🐔', 'Pegue a galinha fujona', 'Chegue perto andando. Se correr, ela foge.');
    return cool ? view('⭐', 'Pegue a estrela', 'Ela já esfriou.') : view('⭐', 'Esfrie a estrela', 'Jogue água do regador nela.');
}

// O que a pessoa lê ao entrar quando o par já pegou a de hoje. O desafio da garrafa é para os dois.
export const foundCard = ({ kind, seed, by }, users) => ({
    title: `${nameOf(users, by)} ${{ garrafa: 'pescou a garrafa de hoje', galinha: 'pegou a galinha fujona', estrela: 'pegou a estrela que caiu aqui' }[kind]}`,
    text: kind === 'garrafa' ? 'Tinha um papel dentro, para vocês dois:' : 'Amanhã tem algo novo na fazenda.', paper: kind === 'garrafa' ? paper(seed, true) : ''
});
