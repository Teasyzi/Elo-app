// O segredo do Recanto, capítulo 1, na tela: a abertura, as batidas na porta, o bilhete rasgado, a senha, o Nó, os pedidos, a
// árvore acordando, a sala e o cartão de quem sai. A árvore e a câmera ficam em segredo-cena.js; os textos e o que vem depois
// de quê, em segredo-roteiro.js; as regras, em shared/recanto-segredo.js (o Worker confere e grava).
import { cleanSecret, codeOf, coraHasHalf, knock, secretId, wholeNote } from '../../shared/recanto-segredo.js';
import { recantoOrderDay } from '../../shared/recanto.js';
import { takeCatch } from '../../shared/recanto-fishing.js';
import { DOOR_AT, ROOM } from './segredo-momentos.js';
import { SEG, breadToGive, doorStep, firstCropDone, fishToGive, leaveLines, nameOf, noTalk, noteParts, openingStep, partnerId, requestRows, secretView, seenBy, treeLook } from './segredo-roteiro.js';
import { createTalkBox } from './conversa.js';
import { esc } from './balcao.js';

const DUSK = 0.738, NIGHT = 0.87, INDOORS = 0.4;     // hora do dia em cada momento (0 a 1)
const PAUSE = 850, MAX_KNOCKS = 6;                   // quanto esperar para saber que a pessoa parou de bater
const STILL = new Set(['metade', 'juntar', 'ateja']); // telas de ler: a fazenda para atrás delas
const NEAR = 9;                                      // o Nó aparece para quem chega a esta distância da árvore
const LABELS = { silencio: 'Ouvir a porta', bater: 'Bater na porta', metade: 'Ver o bilhete', senha: 'Bater a senha', conhecer: 'Falar com o Nó', pedidos: 'Falar com o Nó', acordar: 'Falar com o Nó', entrar: 'Entrar na árvore', espera: 'Bater na porta' };

// A mesma linha de rasgo dos dois lados: juntas, as metades encaixam.
const TEETH = Array.from({ length: 15 }, (_, i) => [i / 14 * 100, 8 + 7 * Math.sin(i * 2.4) + (i % 3) * 1.6 - 1.6]);
const TORN = `--rasgo-esq:polygon(0 0,${TEETH.map(([y, x]) => `calc(100% - ${(18 - x).toFixed(1)}px) ${y.toFixed(1)}%`).join(',')},0 100%);--rasgo-dir:polygon(${TEETH.map(([y, x]) => `${x.toFixed(1)}px ${y.toFixed(1)}%`).join(',')},100% 100%,100% 0)`;
const TIMES = ['', 'uma vez', 'duas vezes', 'três vezes', 'quatro vezes'];

// ctx: root, set (segredo-cena.js), uid, users, coupleId, visiting, sfx, toast(texto, ms), farm(): a fazenda de quem joga, keep(): grava,
// today(): a surpresa do dia (surpresa.js), place(): 'farm' | 'house' | 'vila', busy(): há outra janela ou viagem, player(), put(x, z, yaw), hide(on), stand(lugar ou null),
// toScreen(x, y, z), fade(texto, fn), call(passo, dados), watch(caminho, onDoc), crop(): a colheita que vem (harvestReady), quit(), look(): refaz o cartão, toCora().
export function createSecret(ctx) {
    const { root, set, uid, users, visiting, sfx, toast } = ctx;
    const partner = partnerId(users, uid), mate = nameOf(users, partner), spot = secretId({ uid, coupleId: ctx.coupleId, partner }), code = codeOf(spot.id);
    const calm = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    root.insertAdjacentHTML('beforeend', `<div class="recanto-segredo is-hidden" data-recanto="segredo" style="${TORN}"></div>`);
    const el = root.lastElementChild, talk = createTalkBox(root, { sfx }), $ = sel => el.querySelector(sel);
    let state = null, screen = '', shownAt = 0, timers = [], run = 0, wait = 0, synced = false, paper = false, busy = false, seen = new Set(), looked = '', asking = false, wantDoor = !!ctx.toDoor;

    const seg = () => ctx.farm().stats.seg || 0;
    const reach = n => { if (n > seg()) { ctx.farm().stats.seg = n; ctx.keep(); } };
    const at = () => ({ seg: seg(), state, uid, users, now: Date.now(), inv: ctx.farm().inv, place: ctx.place(), visiting });
    const near = () => { const p = ctx.player(); return ctx.place() === 'farm' ? Math.hypot(p.x - DOOR_AT.x, p.z - DOOR_AT.z) : Infinity; };
    const later = (ms, fn) => { const id = run, t = setTimeout(() => { if (id === run && root.isConnected) fn(); }, ms); timers.push(t); return t; };
    const sleep = ms => new Promise(done => later(ms, done));

    // ---------- Telas ----------
    const button = (what, text, kind = '') => `<button class="pilula ${kind}" data-click="recantoSecret('${what}')">${text}</button>`;
    const hint = (text, low = '') => `<span class="dica ${low}" role="status">${text}</span>`;
    const leaveButton = '<button class="sair" data-click="recantoSecret(\'sair\')" aria-label="Fechar"><i class="ph-bold ph-x"></i></button>';
    const show = (name, html) => {
        const swap = screen !== name;
        screen = name;
        if (swap) shownAt = performance.now();
        el.className = `recanto-segredo is-${name}`; el.innerHTML = html;
        root.classList.add('is-secret'); root.classList.toggle('is-secret-still', STILL.has(name));
        if (swap) el.querySelector('.pilula,.ponto')?.focus({ preventScroll: true });
    };
    const say = text => { const d = $('.dica'); if (d) d.textContent = text; };
    const stopTimers = () => { run++; timers.forEach(clearTimeout); timers = []; };
    const paint = () => { if (set.ready && !screen) { const now = at(); looked = treeLook(now); set.rest(looked, Math.min(1, (ctx.farm().stats.harvested || 0) / 9)); } };
    const close = ({ cut = false } = {}) => {
        if (!screen) return;
        stopTimers(); talk.close(); busy = false; screen = '';
        el.classList.add('is-hidden'); el.innerHTML = '';
        root.classList.remove('is-secret', 'is-secret-still');
        ctx.hide(false); ctx.stand(null); set.eyes(false);
        set.showNo(null); set.pose(null, { cut });
        paint(); ctx.look();
    };

    // ---------- Servidor ----------
    // Um passo do casal. Devolve true quando valeu; o estado novo já vem na resposta.
    const step = async (name, extra, quiet = false) => {
        try {
            const out = await ctx.call(name, extra);
            if (!root.isConnected) return false;
            take(out.state);
            return true;
        } catch (error) {
            if (root.isConnected && !quiet) toast(error?.code ? error.message : 'A árvore não responde sem internet. Tente de novo daqui a pouco.', 3200);
            return false;
        }
    };
    const take = raw => {
        state = cleanSecret(raw);
        reach(seenBy(state, uid));
        if (screen === 'metade' && wholeNote(state)) { sfx('claim'); showCode(); }
        else if (screen === 'senha' && !busy && state.open) opened();
        else if (screen === 'pedidos' && !busy) { drawRequests(); if (state.awake) later(1200, wake); }
        else if (!screen) { paint(); ctx.look(); }
    };
    const stop = ctx.watch(spot.path, raw => {
        take(raw);
        // Pegou o papel e o servidor ainda não sabe (sem internet na hora, ou par novo): conta agora.
        if (!synced && seg() >= SEG.papel && !state.half[uid]) { synced = true; step('achar', {}, true); }
    });

    // ---------- Os momentos em movimento ----------
    const film = (name, { text = '', onKnock, onEnd, cut }) => {
        show('filme', `${cut ? '<i class="veu"></i>' : ''}${text ? hint(text) : ''}${button('pular', 'Pular', 'pular')}`);
        ctx.hide(name === 'wake');
        set.play(name, { cut, onKnock, onEnd });
        if (calm) set.skip();
    };
    const playOpening = () => {
        film('open', { cut: true, onEnd() { reach(SEG.visto); show('comeco', `<div class="centro">${button('fechar', 'Começar a jogar')}</div>`); } });
    };
    // Quem já joga começa daqui: a árvore cresceu de um dia para o outro.
    const playSpark = () => {
        const first = seg() === SEG.novo;
        sfx('corre');
        film('spark', {
            text: first ? 'Uma árvore apareceu na sua fazenda' : '',
            onKnock() { $('.dica')?.remove(); toc(true); },
            onEnd() { reach(SEG.bateram); show('bateu', `${hint('Alguém bateu. De dentro da árvore.')}<div class="centro">${button('ir', 'Ir até a porta')}</div>`); }
        });
    };

    // ---------- Bater ----------
    let count = 0, answers = 0, pause = 0, side = 0, progress = { step: 0, miss: 0 };
    const toc = (his, event) => {
        sfx('madeira', { dele: his }); set.knock();
        side = (side + 1) % 3;
        const box = el.getBoundingClientRect(), p = !his && event?.clientX ? { x: event.clientX - box.left, y: event.clientY - box.top - 26 } : ctx.toScreen(DOOR_AT.x + [-0.35, 0, 0.35][side], his ? 2.25 : 1.1, -8.6);
        el.insertAdjacentHTML('beforeend', `<span class="toc${his ? ' dele' : ''}" style="left:${p.x.toFixed(0)}px;top:${p.y.toFixed(0)}px" aria-hidden="true">toc</span>`);
        const word = el.lastElementChild;
        setTimeout(() => word.remove(), 820);
    };
    const atDoor = () => { set.pose('door', { day: DUSK }); ctx.hide(true); set.eyes(false); };
    const DOOR = { x: DOOR_AT.x, z: -8.75, half: 0.86, top: 2.5 };
    const placeDoor = () => {
        const b = $('.bate'); if (!b) return;
        const low = ctx.toScreen(DOOR.x - DOOR.half, 0.02, DOOR.z), high = ctx.toScreen(DOOR.x + DOOR.half, DOOR.top, DOOR.z);
        Object.assign(b.style, { left: `${low.x.toFixed(0)}px`, top: `${high.y.toFixed(0)}px`, width: `${(high.x - low.x).toFixed(0)}px`, height: `${(low.y - high.y).toFixed(0)}px` });
    };
    const doorArea = what => `<button class="bate" data-click="recantoSecret('${what}', event)" aria-label="Bater na porta"></button>`;
    const startKnocks = () => {
        count = answers = 0; busy = false;
        show('bater', `${doorArea('bater')}${hint('Toque na porta para bater')}${leaveButton}`);
        atDoor();
        if (paper) offerPaper();
    };
    const offerPaper = () => {
        busy = true; set.eyes(true); say('Tem alguma coisa passando por baixo da porta.');
        el.insertAdjacentHTML('beforeend', `<button class="papelzinho" data-click="recantoSecret('papel')" aria-label="Pegar o papel"></button>`);
        const p = ctx.toScreen(DOOR_AT.x - 0.1, 0.1, -7.75); $('.papelzinho').style.cssText = `left:${p.x.toFixed(0)}px;top:${Math.min(p.y, el.clientHeight - 40).toFixed(0)}px`;
        later(700, () => { el.insertAdjacentHTML('beforeend', `<div class="centro direita">${button('papel', 'Pegar o papel')}</div>`); $('.centro .pilula').focus({ preventScroll: true }); });
    };
    // Quem está dentro responde com o mesmo número. Na segunda resposta, o bilhete sai por baixo da porta.
    const answer = () => {
        const n = count; count = 0; busy = true; set.eyes(false);
        for (let i = 0; i < n; i++) later(250 + i * 330, () => toc(true));
        later(250 + n * 330 + 350, () => {
            answers++; busy = false; set.eyes(true);
            if (answers < 2) { say('Ele responde igual! Bata outro número.'); return; }
            paper = true; offerPaper();
        });
    };
    const knockDoor = event => {
        if (busy || count >= MAX_KNOCKS) return;
        count++; toc(false, event); clearTimeout(pause); pause = later(PAUSE, answer);
    };

    // ---------- Bilhete ----------
    const half = (which, parts) => (which === 'ordem'
        ? `<div class="metade esq"><div class="corpo"><p>Batam nesta ordem:</p><p class="sinais">${parts.order.map(s => `<span>${s}</span>`).join('')}</p><p>Parem entre eles.</p></div></div>`
        : `<div class="metade dir"><div class="corpo">${parts.numbers.map(c => `<p>${c.sign} ${TIMES[c.n]}</p>`).join('')}</div></div>`);
    const takePaper = async () => {
        if (asking) return;
        asking = true;
        const fine = await step('achar');
        asking = false;
        if (screen !== 'bater') return;
        if (!fine) { close(); return; }
        reach(SEG.papel); paper = false; sfx('claim');
        if (wholeNote(state)) showJoin(); else showHalf();
    };
    const calledToday = () => state?.called[uid] && recantoOrderDay(state.called[uid]) === recantoOrderDay(Date.now());
    const showHalf = () => {
        const parts = noteParts({ state, uid, users, id: spot.id }), cora = coraHasHalf(state, uid, users, Date.now());
        const text = cora ? (partner ? 'A Cora, que mora em Akai Ville, achou a outra metade. Fale com ela.' : 'A Cora, que mora em Akai Ville, guarda tudo o que o vento leva. Fale com ela.') : `A outra metade está com ${esc(mate)}, no outro celular.`;
        const first = cora ? button('cora', 'Procurar a Cora') : calledToday() ? '<button class="pilula" disabled>Aviso enviado hoje</button>' : button('chamar', `Chamar ${esc(mate)}`);
        show('metade', `<div class="lado"><div>${half(parts.mine || 'ordem', parts)}</div><div class="fala"><h3>Falta metade do bilhete</h3><p>${text}</p><div class="botoes">${first}${button('fechar', 'Guardar para depois', 'clara')}</div></div></div>`);
        ctx.hide(true); set.pose('door', { day: DUSK });
    };
    const callPartner = async () => {
        if (asking) return;
        asking = true; const b = $('.pilula'); b.disabled = true;
        const fine = await step('chamar'); asking = false;
        if (screen !== 'metade') return;
        if (!fine) { b.disabled = false; return; }
        b.textContent = 'Aviso enviado'; sfx('orderDone'); later(1400, close);
    };
    const showJoin = () => {
        const parts = noteParts({ state, uid, users, id: spot.id }), other = parts.mine === 'ordem' ? parts.numbersOwner : parts.orderOwner, whose = other === 'Cora' ? 'a Cora' : esc(other);
        show('juntar', `<div class="lado"><div class="fala"><h3>Esta é a sua metade</h3><p>${parts.mine === 'ordem' ? `A ordem está aqui. Os números estão com ${whose}.` : `Os números estão aqui. A ordem está com ${whose}.`}</p><div class="botoes">${button('juntar', other === 'Cora' ? 'Juntar as duas' : `Juntar com a de ${whose}`)}</div></div><div>${half(parts.mine, parts)}</div></div>`);
        ctx.hide(true); set.pose('door', { day: DUSK });
    };

    // ---------- Senha: três grupos de batidas, separados por uma pausa ----------
    const pills = () => code.map((c, i) => `<span class="${i < progress.step ? 'sim' : i === progress.step ? 'vez' : ''}">${c.sign}${i < progress.step ? ` ${c.n}` : ''}</span>`).join('');
    const drawPills = wrong => { const box = $('.senha'); box.innerHTML = pills(); box.classList.remove('erro'); if (wrong) { void box.offsetWidth; box.classList.add('erro'); } };
    const showCode = () => {
        const parts = noteParts({ state, uid, users, id: spot.id });
        progress = { step: 0, miss: 0 }; count = 0; busy = false;
        const tag = owner => `<span class="quem">${owner === 'Você' ? 'Sua metade' : owner === 'Cora' ? 'Metade da Cora' : `Metade de ${esc(owner)}`}</span>`;
        show('senha', `${doorArea('senha')}<div class="codigo">${half('ordem', parts).replace('<div class="corpo">', `${tag(parts.orderOwner)}<div class="corpo">`)}${half('numeros', parts).replace('<div class="corpo">', `${tag(parts.numbersOwner)}<div class="corpo">`)}</div>
            <div class="senha" role="img" aria-label="Os três desenhos, na ordem">${pills()}</div>${hint(`Bata o número do ${code[0].sign} e espere um instante`, 'baixo')}${leaveButton}`);
        atDoor();
    };
    const knockCode = event => {
        if (busy) return;
        count++; toc(false, event); clearTimeout(pause);
        pause = later(PAUSE - 50, () => {
            const n = count; count = 0;
            const out = knock(code, progress, n);
            progress = { step: out.step, miss: out.miss };
            if (out.result === 'errado') { sfx('riso'); set.eyes(true); later(1200, () => set.eyes(false)); set.loosen(0); drawPills(true); say(`Hihi! ${out.hint || `Quase. Comece de novo pelo ${code[0].sign}.`}`); return; }
            sfx('senha', { n: progress.step }); set.loosen(progress.step / code.length);
            const box = $('.senha');
            if (out.result === 'aberta') { box.innerHTML = code.map(c => `<span class="sim">${c.sign} ${c.n}</span>`).join(''); say('O nó da porta está se soltando…'); unlock(); return; }
            drawPills(); say('Isso! Agora o próximo.');
        });
    };
    const unlock = async () => {
        busy = true; later(500, () => { sfx('magia'); set.eyes(true); });
        const [fine] = await Promise.all([state?.open ? true : step('abrir', { code: code.map(c => c.n) }), sleep(2300)]);
        if (screen !== 'senha') return;
        if (!fine) { busy = false; progress = { step: 0, miss: 0 }; set.loosen(0); set.eyes(false); drawPills(); say(`Bata de novo, começando pelo ${code[0].sign}`); return; }
        opened();
    };
    // A porta abre para quem bateu a senha e para o par que estava olhando.
    const opened = () => { busy = true; set.eyes(false); set.openDoor(); sfx('open'); show('filme', ''); later(1300, seg() < SEG.no ? meet : showRequests); };

    // ---------- O Nó ----------
    const line = text => talk.say(text);
    const meet = async () => {
        const id = run, going = () => id === run && screen === 'conversa', words = noTalk(at());
        show('conversa', '');
        busy = false; set.rest('aberta'); set.pose('meet', { day: NIGHT });
        ctx.put(12.75, -6.7, Math.PI - 0.9); ctx.hide(false);
        await sleep(350); set.showNo('porta'); sfx('riso');
        await sleep(1100);
        if (!going()) return;
        talk.open({ name: 'Nó', sub: 'Um novelo do fio vermelho', color: '#8f1734', pitch: 1.9 });
        set.pose('talk', { day: NIGHT });
        await line(words.hello); if (!going()) return;
        set.pose('face', { day: NIGHT }); set.showNo('perto', 0.6); ctx.hide(true);
        const chosen = words.questions[await talk.ask(words.name, words.questions.map(q => ({ label: q.label })))];
        if (!going()) return;
        reach(SEG.no); step('perguntar', { pick: chosen.pick }, true);
        await line(chosen.answer); if (!going()) return;
        if (words.asked) { await line(words.asked); if (!going()) return; }
        talk.close(); showRequests();
    };

    // ---------- Os três pedidos ----------
    const OK = '<span class="ok"><i class="ph-bold ph-check" aria-label="Feito"></i></span>';
    const drawRequests = () => {
        const initials = [uid, partner].map((id, i) => `<span class="${state.gifts.fio[id] ? 'sim' : ''}">${esc((i || partner ? nameOf(users, id) : 'V')[0].toUpperCase())}</span>`).join('');
        show('pedidos', `<div class="pedidos"><h3>O Nó pediu três coisas</h3><p>Pode ser uma de cada vez, na hora que der.</p><ol>${requestRows(at()).map(r => `
            <li><span class="e">${r.e}</span><b>${r.title}<small>${esc(r.note)}</small></b>${r.done ? OK : r.go ? `<button class="puxa" data-click="recantoSecret('entregar','${r.id}')">${esc(r.go)}</button>` : r.id === 'fio' && partner ? `<span class="dupla">${initials}</span>` : ''}</li>`).join('')}</ol></div>${leaveButton}`);
    };
    const showRequests = () => {
        if (!state) { close(); return; }
        busy = false; drawRequests();
        set.pose('asks', { day: NIGHT }); set.showNo('porta'); ctx.hide(true);
        if (state.awake) later(900, wake);
    };
    const giveNo = async what => {
        if (busy || !state) return;
        const farm = ctx.farm(), bread = breadToGive(farm.inv), fish = fishToGive(farm.inv);
        if ((what === 'pao' && !bread) || (what === 'peixe' && !fish)) return;
        busy = true; el.querySelectorAll('.puxa').forEach(b => { b.disabled = true; });
        if (what === 'fio') { sfx('puxa'); set.knock(); }
        const fine = await step('pedido', { gift: what });
        busy = false;
        if (screen !== 'pedidos') return;
        // O que saiu do cesto é o que o Nó aceitou de mim: se o par entregou antes, o meu fica comigo.
        if (fine && what !== 'fio' && state.gifts[what]?.by === uid) {
            if (what === 'pao') { farm.inv[bread] -= 1; if (farm.inv[bread] <= 0) delete farm.inv[bread]; } else takeCatch(farm.inv, fish.id, 1);
            ctx.keep(); sfx('orderDone');
        }
        if (fine) { set.showNo('porta', 1); later(1600, () => screen === 'pedidos' && set.showNo('porta', 0)); }
        drawRequests();
        if (state.awake) { busy = true; later(1100, wake); }
    };

    // ---------- A árvore acorda ----------
    const wake = () => {
        if (screen !== 'pedidos') return;
        busy = false; sfx('magia');
        film('wake', { onEnd() { reach(SEG.acordou); sfx('magia'); show('acordou', `<div class="capitulo baixo"><h3>A árvore acordou</h3><div class="botoes">${button('entrar', 'Entrar na árvore')}${button('fechar', 'Agora não', 'clara')}</div></div>`); } });
        set.showNo(null);
    };

    // ---------- A sala ----------
    const POINTS = [['threads', 'sparkle', 'Ver os fios acesos', 'Cada fio aceso é um casal que já passou por aqui.'], ['cut', 'scissors', 'Ver o fio cortado', 'Este está cortado. E o corte é velho.'], ['scissors', 'hand-pointing', 'Ver a tesoura', '']];
    const drawRoom = text => show('sala', `${POINTS.map(([id, icon, label]) => `<button class="ponto${seen.has(id) ? ' visto' : ''}" data-point="${id}" data-click="recantoSecret('ver','${id}')" aria-label="${label}"><i class="ph-fill ph-${icon}"></i></button>`).join('')}${hint(text)}${leaveButton}`);
    const enter = () => {
        show('filme', '');
        ctx.fade('Dentro da árvore', () => {
            seen = new Set(); set.enter(true); set.showNo('sala'); set.pose('room', { day: INDOORS, cut: true });
            ctx.hide(false); ctx.stand({ x: ROOM.x - 0.75, y: 0.02, z: ROOM.z + 0.55, yaw: Math.PI - 0.85 });
            drawRoom(partner ? 'Olhem em volta' : 'Olhe em volta');
        });
    };
    const lookAt = id => {
        seen.add(id);
        if (id === 'scissors') {
            show('tesoura', `${hint('Tem uma marca na lâmina: um martelo')}<div class="centro">${button(seg() < SEG.fim ? 'no' : 'voltar', seg() < SEG.fim ? 'Perguntar ao Nó' : 'Voltar')}</div>`);
            set.room.look('scissors'); set.pose('scissors', { day: INDOORS });
            return;
        }
        sfx('senha', { n: id === 'cut' ? -4 : 1 });
        drawRoom(POINTS.find(p => p[0] === id)[3]);
        $(`[data-point="${id}"]`)?.focus({ preventScroll: true });
    };
    const backToRoom = () => { set.room.look(''); set.pose('room', { day: INDOORS }); };
    const askNo = async () => {
        if (asking) return;
        asking = true; const fine = state?.end ? true : await step('fim'); asking = false;
        if (screen !== 'tesoura') return;
        if (!fine) { backToRoom(); drawRoom('O Nó ficou quieto.'); return; }
        reach(SEG.fim); backToRoom(); sfx('senha', { n: -4 });
        show('fim', `<div class="capitulo"><h3>Quem cortou o fio?</h3><p>O Nó ficou quieto. Fim do capítulo 1.<br>O capítulo 2 ainda está sendo escrito. Ele vai começar em Akai Ville.</p>${button('sair', 'Voltar para a fazenda')}</div>`);
    };
    const leaveRoom = () => { show('filme', ''); ctx.fade('Sua fazenda', () => { set.enter(false); ctx.put(14.2, -6.2, 0); close({ cut: true }); }); };

    // ---------- Sair do jogo ----------
    // Mostra o que ficou esperando. false: não há nada para mostrar, ou a pessoa já viu e quer sair.
    const askLeave = () => {
        if (screen === 'ateja' || visiting || !seg()) return false;
        const lines = leaveLines({ ...at(), crop: ctx.crop(), today: ctx.today() });
        if (!lines.length) return false;
        if (screen) close();
        show('ateja', `<div class="mesa"><div class="ateja" role="dialog" aria-label="Antes de sair"><h3>Até já${users[uid]?.name ? `, ${esc(nameOf(users, uid))}` : ''}!</h3><ul>${lines.map(([e, text]) => `<li><span>${e}</span>${esc(text)}</li>`).join('')}</ul><div class="botoes">${button('fechar', 'Continuar jogando', 'clara')}${button('quit', 'Sair')}</div></div></div>`);
        return true;
    };

    // ---------- Na fazenda ----------
    const USE = { silencio: () => toast(visiting ? 'Descubra primeiro a árvore da sua fazenda' : 'Silêncio. Parece que a árvore dorme.'), espera: () => toast('A árvore não responde sem internet. Tente de novo daqui a pouco.', 3200), bater: startKnocks, metade: showHalf, senha: showCode, conhecer: meet, pedidos: showRequests, acordar: showRequests, entrar: enter };
    const useDoor = () => USE[doorStep(at())]();
    const gotoDoor = () => { ctx.put(13.5, -6.9, Math.PI + 0.3); };
    const DO = {
        pular: () => set.skip(), fechar: close, quit: () => ctx.quit(), ir: () => { gotoDoor(); close(); }, bater: knockDoor, papel: takePaper, chamar: callPartner, juntar: showCode, senha: knockCode, entregar: giveNo, entrar: enter, ver: lookAt,
        no: askNo, voltar: () => { backToRoom(); drawRoom('Olhe em volta'); }, sair: () => (set.inside ? leaveRoom() : close()), cora: () => { close(); ctx.toCora(); }
    };

    const BACK = { filme: 'pular', bateu: 'ir', tesoura: 'voltar', sala: 'sair', fim: 'sair' }; // o que o Esc faz em cada tela; nas outras, fecha

    return {
        talk,
        get open() { return !!screen; },
        // A cena precisa continuar sendo desenhada? Nas telas de ler, só enquanto a câmera chega.
        get stage() { return !!screen && (!STILL.has(screen) || (screen !== 'ateja' && performance.now() - shownAt < 1400)); },
        get screen() { return screen; },
        // A abertura está passando ou vai passar: os avisos de novidade ficam para depois dela.
        get first() { return !!screen || (set.ready && !visiting && !seg() && !!ctx.farm().look && !firstCropDone(ctx.farm())); },
        get state() { return state; },
        get id() { return spot.id; },
        act(what, value) { DO[what]?.(value); },
        back() { DO[BACK[screen] || 'fechar'](); },
        key(code, repeat, target) {
            if (!screen) return false;
            if (talk.on) return talk.key(code, repeat);
            if (!['Space', 'Enter', 'NumpadEnter', 'KeyE'].includes(code)) return false;
            if (repeat) return true;
            const focused = target?.closest?.('.recanto-segredo button:not(.bate)');
            if (focused) { focused.click(); return true; }
            if (screen === 'bater') knockDoor(); else if (screen === 'senha') knockCode(); else el.querySelector('.pilula:not(.pular):not([disabled])')?.click();
            return true;
        },
        action(p) {
            if (!set.ready || ctx.place() !== 'farm' || Math.hypot(p.x - DOOR_AT.x, p.z - DOOR_AT.z) > 1.6) return null;
            return { kind: 'tree', label: LABELS[doorStep(at())], icon: 'ph-hand-fist', at: { x: DOOR_AT.x, z: -8 }, visitOk: true, anim: null, run: useDoor };
        },
        view: () => (seg() || visiting ? secretView(at()) : null),
        // Um pé colhido na própria fazenda: a faísca corre até a árvore.
        harvested(n) { if (seg() >= SEG.bateram) return; set.spark(); sfx('fio', { k: Math.min(6, Math.floor(n / 2)) }); paint(); },
        askLeave,
        // Chegou pelo aviso: vai direto para a porta.
        toDoor() { wantDoor = true; },
        step,
        get noteWaits() { return seg() >= SEG.papel && !!state?.half[uid] && !wholeNote(state) && coraHasHalf(state, uid, users, Date.now()); },
        update(dt) {
            if (!set.ready) return;
            if (screen === 'sala') el.querySelectorAll('[data-point]').forEach(b => { const q = set.point(b.dataset.point), p = ctx.toScreen(q.x, q.y, q.z); b.style.left = `${p.x.toFixed(1)}px`; b.style.top = `${p.y.toFixed(1)}px`; });
            placeDoor();
            if (screen) return;
            const far = near();
            if (treeLook(at()) !== looked) paint();
            set.showNo(far < NEAR && seg() >= SEG.no ? (looked === 'acordada' ? 'fora' : looked === 'aberta' ? 'porta' : null) : null);
            if (visiting || !ctx.farm().look || ctx.place() !== 'farm' || ctx.busy()) { wait = 0; return; }
            wait += dt;
            const s = seg(), next = openingStep({ seg: s, done: firstCropDone(ctx.farm()), wait, heard: !!state });
            if (next === 'faisca') playSpark();
            else if (next === 'abertura') playOpening();
            else if (wantDoor && s >= SEG.bateram && state && wait > 0.6) { wantDoor = false; gotoDoor(); if (doorStep(at()) !== 'entrar') useDoor(); }
        },
        dispose() { stop?.(); stopTimers(); talk.close(); }
    };
}
