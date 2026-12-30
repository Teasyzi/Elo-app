// Recanto do Elo · Akai Ville: a conversa com os moradores. O morador para, vira para você, a câmera chega perto e a fala
// aparece embaixo (conversa.js). Dali saem os assuntos, os presentes e os pedidos, com a recompensa junto da pergunta.
// As falas estão em shared/recanto-vila-falas.js e o andamento dos pedidos em shared/recanto-vila-missoes.js.

import * as THREE from 'three';
import { RECANTO_CROPS } from '../../shared/recanto.js';
import { readCatch, takeCatch } from '../../shared/recanto-fishing.js';
import { giftList } from '../../shared/recanto-peixaria.js';
import { RECANTO_VILLAGERS } from '../../shared/recanto-vila.js';
import { villagerPlace } from '../../shared/recanto-vila-rotina.js';
import { VILLAGER_LINES } from '../../shared/recanto-vila-falas.js';
import { VILA_HEARTS, acceptMission, addHearts, deliverParcel, finishMission, parcelsFor, trackMissions, villagerMission } from '../../shared/recanto-vila-missoes.js';
import { createTalkBox } from './conversa.js';
import { createFishTalk, fishInfo, giftReply } from './vila-peixes.js';

const personOf = id => RECANTO_VILLAGERS.find(p => p.id === id);
const he = id => id === 'ivo' || id === 'teo';
const named = (id, m, f) => `${he(id) ? m : f} ${personOf(id).name}`; // named(id, 'ao', 'à') → "ao Ivo", "à Lina"
const one = list => list[Math.floor(Math.random() * list.length)];
const part = line => (Array.isArray(line) ? line : ['', line]); // [gesto, texto]

// Sinal em cima da cabeça: ! tem pedido novo, ✓ dá para entregar ou contar.
const SIGNS = { new: ['!', '#f5b72b', '#4a2a05'], ready: ['✓', '#2fa35c', '#ffffff'] };
const signMaps = {};
const signMap = kind => {
    if (signMaps[kind]) return signMaps[kind];
    const [mark, back, ink] = SIGNS[kind], c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 96; c.height = 120;
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(48, 46, 44, 0, 7); g.fill(); g.beginPath(); g.moveTo(30, 80); g.lineTo(48, 116); g.lineTo(66, 80); g.fill();
    g.fillStyle = back; g.beginPath(); g.arc(48, 46, 36, 0, 7); g.fill();
    g.fillStyle = ink; g.font = '900 56px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(mark, 48, 50);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return signMaps[kind] = t;
};

// ctx: o da vila · state(): campo vila limpo · today(): dia de Brasília · season(), hour() · origin: centro da vila no mapa
// villagers: os moradores em cena (vila-moradores.js)
export function createVillagerTalks({ ctx, villagers, state, today, season, hour, origin, onOpen, onClose }) {
    const box = createTalkBox(ctx.root, { sfx: ctx.sfx });
    const turn = {}; // assunto da vez de cada morador, enquanto a página está aberta
    let npc = null, player = null, run = 0, view = null;

    const have = key => ctx.invCount(ctx.save, key);
    const missionOf = id => villagerMission(id, state().r[id], { season: season(), day: today(), animals: (ctx.save.animals || []).some(a => a.s === 'chicken'), have });
    const labelOf = m => m.label || `${m.thing[0].toUpperCase()}${m.thing.slice(1)} para ${named(m.to, 'o', 'a')}`;
    const prize = r => `<b>🪙 ${r.coins.toLocaleString('pt-BR')}</b><b class="is-amor"><i class="ph-fill ph-heart"></i> ${r.hearts === 1 ? '1 coração' : 'meio coração'}</b>${r.seeds ? `<b>${RECANTO_CROPS[r.seed].emoji} ${r.seeds} sementes de ${RECANTO_CROPS[r.seed].name.toLowerCase()}</b>` : ''}`;
    // Cada um tem a sua rotina: o pedido diz onde a pessoa está agora.
    const whereIs = id => `${named(id, 'O', 'A')} agora está ${villagerPlace(id, ctx.clockNow())}`;
    const card = m => `<div><small>${m.chapter ? `Pedido ${m.chapter} de ${VILLAGER_LINES[m.id].missions.length}` : 'Pedido'}: ${m.title}</small><b><span class="e">${m.icon}</span> ${labelOf(m)}</b>${m.type === 'bring' ? `<small>Você tem ${have(m.key)}</small>` : m.type === 'do' && state().r[m.id].s ? `<small>${m.done} de ${m.goal}</small>` : m.type === 'carry' && m.state === 'active' ? `<small>${whereIs(m.to)}</small>` : ''}</div><div><small>Recompensa</small>${prize(m.reward)}</div>`;

    // ---------- Falar ----------
    const mood = kind => { if (npc) villagers.gesture(npc, kind); };
    // Só continua enquanto esta conversa for a que está aberta.
    const alive = async (id, promise) => { const out = await promise; return id === run ? out : new Promise(() => {}); };
    const say = async (id, lines, m) => { for (const line of lines) { const [kind, text] = part(line); mood(kind); await alive(id, box.say(m ? m.fill(text) : text)); } };
    const ask = (id, line, list, options) => { const [kind, text] = part(line); mood(kind); return alive(id, box.ask(text, list, options)); };
    const tell = (id, text, options = {}) => alive(id, box.say(text, { ...options, narrator: true }));
    const hearts = (who, pulse) => box.hearts(state().f[who] || 0, pulse);

    // Amizade pela conversa do dia (t) ou pelo presente do dia (g).
    const bond = (who, amount, field) => {
        const v = state(); v[field][who] = today();
        if ((v.f[who] || 0) < 5) { addHearts(v, who, amount); hearts(who, true); ctx.sfx('claim'); }
        ctx.persist();
    };

    // O peixe na mão de quem está conversando. cm 0: tamanho médio.
    const show = got => {
        if (!npc) return;
        const fish = got && fishInfo(got.id);
        villagers.hold(npc, fish && { model: fish.model, cm: got.cm || (fish.size ? (fish.size[0] + fish.size[1]) / 2 : 0) });
    };
    const fishTalk = createFishTalk({ ctx, today, say, ask, tell, hold: show, befriend: n => { addHearts(state(), 'nami', n); hearts('nami', true); player?.char?.setMood?.('happy'); ctx.persist(); } });

    const chat = async (id, who) => {
        const { chats } = VILLAGER_LINES[who];
        turn[who] = (turn[who] ?? -1) + 1;
        const { say: lines, pick } = chats[(today() + RECANTO_VILLAGERS.findIndex(p => p.id === who) * 2 + turn[who]) % chats.length];
        await say(id, lines.slice(0, -1));
        const i = await ask(id, lines.at(-1), pick.map(([label]) => ({ label })));
        await say(id, pick[i][1]);
        if (state().t[who] !== today()) bond(who, VILA_HEARTS.talk, 't');
    };

    const gift = async (id, who) => {
        const L = VILLAGER_LINES[who].gift, v = state(), { likes, name } = personOf(who);
        if ((v.f[who] || 0) >= 5) { await say(id, L.full); return; }
        if (v.g[who] === today()) { await say(id, L.enough); return; }
        const list = giftList(ctx.save.inv, who, likes);
        if (!list.length) { await tell(id, `Você não tem nada para dar. Traga uma colheita ou um peixe para ${name}.`); return; }
        const one = list[await ask(id, 'Um presente?', [...list.map(g => ({ label: g.name, icon: g.emoji, fish: g.fish, note: `${g.love ? 'preferido, ' : ''}você tem ${g.n}`, tone: g.love ? 'amor' : '' })), { label: 'Deixa para depois', icon: '👋' }])];
        if (!one) return;
        const reply = one.fish && giftReply(who, one.fish);
        if (reply?.refused) { await say(id, [reply.line]); await tell(id, `${name} não quis. A bota continua com você.`); return; }
        player?.char?.act?.('Interact', { speed: 1.2 });
        if (one.fish) { show({ id: one.fish, cm: readCatch(ctx.save.inv, one.fish).best }); takeCatch(ctx.save.inv, one.fish, 1); } else ctx.invAdd(ctx.save, one.key, -1);
        bond(who, one.love ? VILA_HEARTS.love : VILA_HEARTS.like, 'g');
        await say(id, reply ? [reply.line] : one.love ? L.love : L.like);
        show(null);
    };

    // O pedido: conta, pergunta com a recompensa embaixo, e a pessoa aceita, quer saber mais ou recusa.
    const offer = async (id, m) => {
        await say(id, m.lines.say, m);
        let why = !!m.lines.why;
        for (;;) {
            const i = await ask(id, m.fill(m.lines.ask), [{ label: 'Pode deixar comigo!', icon: '🤝', tone: 'sim' }, ...(why ? [{ label: 'Para que você precisa?', icon: '💭' }] : []), { label: 'Agora não dá', icon: '✋' }], { card: card(m) });
            if (why && i === 1) { await say(id, m.lines.why, m); why = false; continue; }
            if (i) { player?.char?.setMood?.('no'); await say(id, m.lines.no, m); return; }
            acceptMission(state(), m); ctx.persist(); ctx.sfx('orderDone'); player?.char?.setMood?.('yes');
            await say(id, m.lines.yes, m);
            if (m.type === 'carry') await tell(id, `Você recebeu ${m.thing}. Entregue ${named(m.to, 'ao', 'à')}, que agora está ${villagerPlace(m.to, ctx.clockNow())}.`);
            return;
        }
    };
    const conclude = async (id, m) => {
        if (m.type === 'bring') {
            const i = await ask(id, m.fill(part(m.lines.wait[0])[1]), [{ label: `Entregar ${m.label}`, icon: m.icon, tone: 'sim' }, { label: 'Ainda não', icon: '✋' }], { card: card(m) });
            if (i || have(m.key) < m.goal) return;
            ctx.invAdd(ctx.save, m.key, -m.goal);
        }
        const r = m.reward;
        finishMission(state(), m, today());
        ctx.save.coins += r.coins; ctx.save.stats.earned += r.coins;
        if (r.seeds) ctx.invAdd(ctx.save, `seed:${r.seed}`, r.seeds);
        ctx.updateCoins(); ctx.persist();
        await say(id, m.lines.done, m);
        ctx.sfx('claim'); hearts(m.id, true); player?.char?.setMood?.('happy');
        await tell(id, `Pedido concluído: ${m.title}.`, { card: `<div><small>Você recebeu</small>${prize(r)}</div>` });
    };
    const parcel = async (id, from) => {
        const m = missionOf(from);
        player?.char?.act?.('Interact', { speed: 1.2 });
        await say(id, m.lines.there, m);
        deliverParcel(state(), from); ctx.persist(); ctx.sfx('orderDone');
        await tell(id, `Você entregou ${m.thing}. Volte e conte ${named(from, 'ao', 'à')}, que agora está ${villagerPlace(from, ctx.clockNow())}.`);
    };

    // A metade do bilhete da árvore (segredo.js).
    const note = async id => {
        await say(id, ['Achei, sim! O vento deixou na porta da estalagem.', ['yes', 'Guardei porque parecia importante. Toma, é seu.']]);
        if (!await alive(id, ctx.takeNote())) { await say(id, ['Ué, onde eu pus? Volte daqui a pouco que eu procuro.']); return; }
        ctx.sfx('claim');
        await tell(id, 'Você recebeu a outra metade do bilhete. A porta da árvore fica na sua fazenda.');
    };

    // A galinha da surpresa do dia (surpresa.js): os ovos já foram para a mochila quando ela agradece.
    const hen = async id => {
        await say(id, ['Dona Branca! Eu procurei você na vila inteira!', ['yes', 'Ela foge toda vez que esqueço o portão aberto. Obrigada por trazer!']]);
        if (!ctx.giveHen()) return;
        addHearts(state(), 'cora', VILA_HEARTS.love); hearts('cora', true); ctx.sfx('claim'); player?.char?.setMood?.('happy'); ctx.persist();
        await tell(id, 'Cora deu 3 ovos para você.');
        await say(id, ['São dela mesma. Faça uma coisa gostosa com eles!']);
    };

    const converse = async (id, who) => {
        const L = VILLAGER_LINES[who];
        let line;
        if (state().t[who] < 0 && !state().f[who]) { // a primeira vez
            await say(id, L.meet.say.slice(0, -1));
            const i = await ask(id, L.meet.say.at(-1), L.meet.pick.map(([label]) => ({ label })));
            await say(id, L.meet.pick[i][1]);
            bond(who, VILA_HEARTS.talk, 't');
            line = one(L.more);
        } else {
            const h = hour(), slot = h >= 22 || h < 6 ? 3 : h < 12 ? 0 : h < 18 ? 1 : 2;
            line = one(state().f[who] >= 3 && Math.random() < 0.4 ? L.friend : L.hi[slot]);
        }
        for (;;) {
            const m = missionOf(who), options = [];
            const add = (label, icon, go, more) => options.push({ label, icon, go, ...more });
            parcelsFor(state(), who).forEach(from => { const p = missionOf(from); add(`Entregar ${p.thing} ${named(from, 'do', 'da')}`, p.icon, () => parcel(id, from), { tone: 'sim' }); });
            if (m.state === 'ready') add(m.type === 'bring' ? 'Trouxe o que você pediu!' : 'Fiz o que você pediu!', '✅', () => conclude(id, m), { tone: 'sim' });
            else if (m.state === 'active') add('Sobre o seu pedido', m.icon, () => { const [kind, text] = part(m.lines.wait[0]); mood(kind); return alive(id, box.say(m.fill(text), { card: card(m) })); }, { note: m.type === 'carry' ? labelOf(m) : `${labelOf(m)} (${m.done} de ${m.goal})` });
            else if (m.state === 'new') add('Você precisa de alguma coisa?', '❗', () => offer(id, m), { tone: 'novo' });
            else add('Precisa de mais ajuda?', '🌙', () => say(id, L.rest));
            if (who === 'cora' && ctx.noteWaits?.()) options.unshift({ label: 'Você achou um papel rasgado?', icon: '📜', tone: 'sim', go: () => note(id) });
            if (who === 'cora' && ctx.henWaits?.()) options.unshift({ label: 'Esta galinha é sua?', icon: '🐔', tone: 'sim', go: () => hen(id) });
            if (who === 'nami') fishTalk.options().forEach(({ label, icon, tone, go }) => (tone === 'sim' ? options.unshift({ label, icon, tone, go: () => go(id) }) : add(label, icon, () => go(id), { tone })));
            add('Conversar', '💬', () => chat(id, who));
            add('Dar um presente', '🎁', () => gift(id, who));
            add('Até mais!', '👋', null);
            const { go } = options[await ask(id, line, options)];
            if (!go) { await say(id, [one(L.bye)]); break; }
            if (await go() === true) break; // aceitou pescar: vai para o lago
            line = one(L.more);
        }
        onClose();
    };

    const start = (who, p) => {
        npc = villagers.list.find(v => v.person.id === who); player = p;
        if (!npc) return;
        const { person } = npc, id = ++run, dx = p.x - origin.x - npc.x, dz = p.z - origin.z - npc.z, a = Math.atan2(dx, dz), now = ctx.camYaw?.() ?? 0;
        onOpen(who);
        p.dir.set(-dx, 0, -dz).normalize();
        // A câmera fica de lado, vendo os dois e o rosto de quem fala: onde a vista está livre e, empatando, do lado mais perto
        // de onde já estava. Com um balcão no meio, olha por cima do ombro de quem compra.
        const counter = npc.phase !== 'walk' && !!npc.place.reach, upright = ctx.root.clientHeight > ctx.root.clientWidth, dist = counter ? 3.6 : 4.3;
        const mid = counter ? 1.1 : upright ? 0.1 : 0.5; // com a tela em pé só cabe quem fala
        const at = { x: npc.x + Math.sin(a) * mid, z: npc.z + Math.cos(a) * mid }, face = npc.sit || npc.task === 'fish' ? npc.yaw : a; // quem está sentado não vira
        const turnTo = t => Math.abs(Math.atan2(Math.sin(t - now), Math.cos(t - now)));
        const score = side => {
            const t = a + side, eye = { x: at.x + Math.sin(t) * dist, z: at.z + Math.cos(t) * dist };
            return Math.min(villagers.sight(at, eye, npc), villagers.sight(npc, eye, npc)) - 0.2 * turnTo(t) + 1.1 * Math.cos(t - face) - (Math.abs(side) < 1 ? 0.5 : 0);
        };
        const yaw = a + (counter ? [0.55, -0.55, 0.35, -0.35] : [1.2, -1.2, 0.7, -0.7, 1.7, -1.7]).sort((x, y) => score(y) - score(x))[0];
        view = { x: origin.x + at.x, z: origin.z + at.z, yaw, pitch: 0.17, dist, look: 1.15 - 0.3 * npc.sit, el: '.conversa-caixa', clear: true };
        box.open({ name: person.name, sub: person.role, color: person.color, pitch: VILLAGER_LINES[who].pitch });
        hearts(who); mood('wave');
        converse(id, who);
    };
    const stop = () => { run++; show(null); npc = null; view = null; box.close(); };

    // ---------- Sinais em cima da cabeça ----------
    let signAge = 9;
    const signs = (dt, time) => {
        if ((signAge += dt) > 0.7) {
            signAge = 0;
            const v = state();
            villagers.list.forEach(n => {
                if (!n.character) return;
                const m = missionOf(n.person.id), fish = n.person.id === 'nami' ? fishTalk.sign : '';
                const kind = parcelsFor(v, n.person.id).length || m.state === 'ready' || fish === 'ready' ? 'ready' : m.state === 'new' || fish === 'new' ? 'new' : '';
                if (!n.sign) { n.sign = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })); n.sign.scale.set(0.34, 0.425, 1); n.sign.renderOrder = 6; n.tag.add(n.sign); }
                if (n.signKind !== kind) { n.signKind = kind; if (kind) { n.sign.material.map = signMap(kind); n.sign.material.needsUpdate = true; } }
            });
        }
        villagers.list.forEach((n, i) => {
            if (n.plate) n.plate.visible = !npc; // na conversa, o nome já está na caixa
            if (n.sign) { n.sign.position.y = 0.43 + Math.sin(time * 2.6 + i) * 0.045; n.sign.visible = !!n.signKind && !npc && !(n.talk > 0); } // o balão de fala fica no lugar do sinal
        });
    };

    // Conta o que aconteceu na fazenda ou na vila para quem pediu.
    const track = (act, n = 1) => {
        const v = state(), before = JSON.stringify(v.r), ready = trackMissions(v, act, n);
        if (before !== JSON.stringify(v.r)) ctx.persist();
        ready.forEach(id => ctx.toast(`${personOf(id).emoji} Pedido pronto! Volte e conte ${named(id, 'ao', 'à')}.`));
    };
    // Pedidos aceitos, para a lista de pedidos da fazenda.
    const active = () => [fishTalk.mission(whereIs('nami')), ...RECANTO_VILLAGERS.map(p => [p, missionOf(p.id)]).filter(([, m]) => m.state === 'active' || m.state === 'ready')
        .map(([p, m]) => ({ name: p.name, icon: m.icon, label: labelOf(m), done: m.done, goal: m.goal, ready: m.state === 'ready', type: m.type, where: whereIs(m.type === 'carry' && m.state === 'active' ? m.to : p.id), coins: m.reward.coins }))].filter(Boolean);

    return { box, start, stop, signs, track, active, missionOf, get npc() { return npc; }, get player() { return player; }, get stage() { return view; } };
}
