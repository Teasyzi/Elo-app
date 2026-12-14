// Recanto do Elo · pega-pega das galinhas, na fazenda toda (aberto pela janela do galinheiro, em animals.js).
// - No começo elas fogem do cercado e aparecem espalhadas, só em lugares aonde a pessoa consegue ir a pé.
// - Com alguém perto, correm para o lado mais livre, desviando de tudo, e cansam: é aí que dá para alcançar.
// - Encostar já pega; de um pouco mais longe, o botão de ação dá o bote. Quem foi pega volta para o cercado.
// - Setas na borda da tela mostram para que lado estão as que não aparecem.
// Com uma janela aberta o tempo para; ao sair da fazenda a brincadeira termina e conta o que já foi pego.

import { RECANTO_CHASE } from '../../shared/recanto-animals.js';

const AREA = 20.5;      // metade do lado da área da brincadeira (o miolo da fazenda)
const BODY = 0.3;       // folga da galinha: maior que a da pessoa, para ela nunca entrar onde ninguém alcança
const CELL = 0.5;
const TOUCH = 0.85, REACH = 2;
const ALERT = 4.3, CALM = 6.2;
const FAST = 3.35, SLOW = 1.7;
const TURNS = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 1.95, -1.95, 2.5, -2.5, Math.PI];
const around = a => Math.atan2(Math.sin(a), Math.cos(a));

// Para onde correr: a direção livre mais perto da que se quer. free(x, z) diz se dá para pisar ali.
export const openWay = (x, z, want, free, far = 1.5) => {
    let best = null;
    for (const turn of TURNS) {
        const a = want + turn, dx = Math.sin(a), dz = Math.cos(a);
        if (!free(x + dx * 0.45, z + dz * 0.45)) continue;
        if (free(x + dx * far, z + dz * far) && free(x + dx * far * 0.6, z + dz * far * 0.6)) return a;
        best ??= a; // só cabe um passo: serve se não houver nada melhor
    }
    return best;
};

// Quadradinhos aonde se chega andando a partir de (x, z).
export const walkable = (x, z, free, half = AREA) => {
    const n = Math.floor(half * 2 / CELL), seen = new Uint8Array(n * n), cell = v => Math.floor((v + half) / CELL), mid = i => -half + (i + 0.5) * CELL;
    const list = [], push = (i, j) => { if (i < 0 || j < 0 || i >= n || j >= n || seen[j * n + i]) return; seen[j * n + i] = 1; if (free(mid(i), mid(j))) list.push([i, j]); else seen[j * n + i] = 2; };
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) push(cell(x) + i, cell(z) + j);
    for (let k = 0; k < list.length; k++) { const [i, j] = list[k]; push(i + 1, j); push(i - 1, j); push(i, j + 1); push(i, j - 1); }
    return { spots: list.map(([i, j]) => ({ x: mid(i), z: mid(j) })), has: (px, pz) => { const i = cell(px), j = cell(pz); return i >= 0 && j >= 0 && i < n && j < n && seen[j * n + i] === 1; } };
};

// ctx: { root, sfx, burst, fx, screen(x, y, z), obstacles(), housed(x, z, r), paused(), away(), home(ent), say(ent, mood, least), pay(caught) }
export function createChickenChase(ctx) {
    const { root, sfx, burst, fx } = ctx;
    root.insertAdjacentHTML('beforeend', '<div class="recanto-pega is-hidden" data-recanto="chickenChase" aria-live="polite"></div>');
    const el = root.querySelector('[data-recanto="chickenChase"]');
    let run = null, result = null, hideAt = 0;

    let walls = [];
    const hit = (x, z, r) => walls.some(c => (c.type === 'circle' ? Math.hypot(x - c.x, z - c.z) < c.r + r : x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r)) || ctx.housed(x, z, r);
    const free = (x, z) => Math.abs(x) < AREA && Math.abs(z) < AREA && !hit(x, z, BODY) && (!run?.map || run.map.has(x, z));

    // ---------- Placar ----------
    const icons = () => run.hens.map(h => `<i class="${h.caught ? 'is-caught' : ''}">🐔</i>`).join('');
    const draw = () => {
        el.classList.remove('is-ending');
        if (!run && !result) { el.classList.add('is-hidden'); el.innerHTML = ''; return; }
        el.innerHTML = run
            ? `<div class="recanto-pega-placar"><div class="recanto-pega-galinhas" aria-label="${run.hens.filter(h => h.caught).length} de ${run.hens.length} galinhas">${icons()}</div><b data-chase-time>${RECANTO_CHASE.seconds}</b>
                <button data-click="recantoChickenChaseFinish()" aria-label="Encerrar o pega-pega"><i class="ph-bold ph-x"></i></button><span class="recanto-pega-tempo"><i data-chase-bar></i></span></div>
                <strong class="recanto-pega-conta" data-chase-count></strong>${run.hens.map(() => '<span class="recanto-pega-seta" hidden><i></i>🐔</span>').join('')}`
            : `<div class="recanto-pega-placar is-result"><p><b>${result.title}</b><small>${result.text}</small></p><button class="is-again" data-click="recantoChickenChaseStart()">De novo</button>
                <button data-click="recantoChickenChaseFinish()" aria-label="Fechar"><i class="ph-bold ph-x"></i></button></div>`;
        el.classList.remove('is-hidden');
    };
    const arrows = () => {
        const nodes = el.querySelectorAll('.recanto-pega-seta'), w = root.clientWidth, h = root.clientHeight, pad = { x: 34, top: 92, bottom: 96 };
        run.hens.forEach((hen, i) => {
            const node = nodes[i]; if (!node) return;
            const p = hen.caught ? null : ctx.screen(hen.ent.group.position.x, 0.4, hen.ent.group.position.z);
            if (!p || (!p.behind && p.x > 10 && p.x < w - 10 && p.y > 30 && p.y < h - 20)) { node.hidden = true; return; }
            const cx = w / 2, cy = h / 2, k = p.behind ? -1 : 1, dx = (p.x - cx) * k, dy = (p.y - cy) * k;
            const s = Math.min((cx - pad.x) / Math.max(1, Math.abs(dx)), (dy < 0 ? cy - pad.top : h - pad.bottom - cy) / Math.max(1, Math.abs(dy)), 1);
            node.hidden = false;
            node.style.transform = `translate(${cx + dx * s}px, ${cy + dy * s}px) translate(-50%, -50%)`;
            node.firstElementChild.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
        });
    };

    // ---------- Começo e fim ----------
    const puff = at => { burst(at, 'eat', 0.5); burst(at, 'plant', 0.3); };
    const at = ent => ({ x: ent.group.position.x, z: ent.group.position.z });
    const start = (ents, player) => {
        if (run || !ents.length) return false;
        result = null; walls = ctx.obstacles();
        const map = walkable(player.x, player.z, free), spots = map.spots.filter(s => Math.hypot(s.x - player.x, s.z - player.z) > 6 && free(s.x + 0.5, s.z) && free(s.x - 0.5, s.z));
        const taken = [];
        const hens = ents.map(ent => {
            let best = null, gap = -1;
            for (let k = 0; k < 24 && spots.length; k++) { // a mais longe das outras, entre alguns sorteios
                const s = spots[Math.floor(Math.random() * spots.length)], d = taken.reduce((m, t) => Math.min(m, Math.hypot(s.x - t.x, s.z - t.z)), 12);
                if (d > gap) { gap = d; best = s; }
            }
            puff(at(ent));
            if (best) { taken.push(best); ent.group.position.set(best.x, 0, best.z); puff(best); }
            return { ent, caught: false, heading: Math.random() * 6.28, scared: false, stamina: 2.2, rest: 0, calm: 1 + Math.random() * 2, slow: 0, phase: Math.random() * 9 };
        });
        run = { hens, left: RECANTO_CHASE.seconds, count: 2.4, shown: '', map };
        draw(); sfx('select'); ctx.say(hens[0].ent, 'flee', 0.8);
        return true;
    };
    const goHome = hen => { puff(at(hen.ent)); ctx.home(hen.ent); };
    const finish = () => {
        if (!run) { result = null; draw(); return; } // já acabou: só fecha o resultado
        const { hens } = run, caught = hens.filter(h => h.caught).length;
        hens.filter(h => !h.caught).forEach(goHome);
        run = null;
        const paid = ctx.pay(caught);
        result = {
            title: caught === hens.length ? 'Pegou todas!' : caught ? `Pegou ${caught} de ${hens.length}` : 'Elas escaparam desta vez',
            text: paid ? `+${paid} 🪙` : caught ? 'Você já ganhou o máximo de moedas dos jogos de hoje.' : 'Corra quando elas cansarem.'
        };
        hideAt = 9; draw();
    };
    const grab = hen => {
        if (!run || hen.caught || run.count > 0) return;
        hen.caught = true; sfx('claim'); fx.float(at(hen.ent), `${hen.ent.a.n}!`, 'coin', { y: 1.2 });
        goHome(hen);
        el.querySelector('.recanto-pega-galinhas').innerHTML = icons();
        if (run.hens.every(h => h.caught)) finish();
    };

    // ---------- A cada quadro ----------
    const tick = dt => {
        if (result && (hideAt -= dt) <= 0) { result = null; draw(); }
        if (!run) return;
        if (ctx.away()) { finish(); return; }
        if (ctx.paused()) return;
        walls = ctx.obstacles();
        if (run.count > 0) {
            run.count -= dt;
            const label = run.count > 0 ? String(Math.ceil(run.count / 0.8)) : 'Já!', node = el.querySelector('[data-chase-count]');
            if (label !== run.shown && node) { run.shown = label; node.textContent = label; node.classList.remove('is-pop'); void node.offsetWidth; node.classList.add('is-pop'); sfx(run.count > 0 ? 'select' : 'bell'); }
        } else {
            run.left = Math.max(0, run.left - dt);
            const s = String(Math.ceil(run.left)), timer = el.querySelector('[data-chase-time]'), bar = el.querySelector('[data-chase-bar]');
            if (timer && timer.textContent !== s) { timer.textContent = s; el.classList.toggle('is-ending', run.left <= 10); if (run.left <= 5) sfx('select'); }
            if (bar) bar.style.transform = `scaleX(${run.left / RECANTO_CHASE.seconds})`;
            if (!run.left) { finish(); return; }
        }
        arrows();
    };
    // Move uma galinha que está no jogo. Devolve quanto ela andou e se está correndo.
    const move = (ent, dt, time, player) => {
        const hen = run.hens.find(h => h.ent === ent), p = ent.group.position;
        if (ctx.paused()) return { moved: 0, pose: 'idle' };
        const dx = p.x - player.x, dz = p.z - player.z, d = Math.hypot(dx, dz);
        if (run.count <= 0 && d < TOUCH) { grab(hen); return { moved: 0, pose: 'idle' }; }
        if (!hen.scared && d < ALERT) { hen.scared = true; ctx.say(ent, 'flee', 0.6); } else if (hen.scared && d > CALM) { hen.scared = false; hen.calm = 0.8 + Math.random() * 2; }
        let speed = 0;
        if (hen.scared) {
            // Corre até cansar; aí passa um segundo mais devagar, que é a hora de pegar.
            if (hen.rest > 0) hen.rest -= dt; else if ((hen.stamina -= dt) <= 0) { hen.stamina = 1.8 + Math.random() * 1.1; hen.rest = 1.1; }
            speed = hen.rest > 0 ? SLOW : FAST;
            hen.want = openWay(p.x, p.z, Math.atan2(dx, dz) + Math.sin(time * 2.6 + hen.phase) * 0.55, free);
        } else {
            hen.stamina = Math.min(2.6, hen.stamina + dt * 0.5);
            // Sem ninguém por perto: cisca e muda de lugar de vez em quando.
            if ((hen.calm -= dt) <= 0) { hen.slow = hen.slow ? 0 : 0.7; hen.calm = hen.slow ? 1.2 + Math.random() * 1.6 : 1.5 + Math.random() * 3; if (hen.slow) hen.want = openWay(p.x, p.z, Math.random() * 6.28, free); }
            speed = hen.slow;
        }
        let moved = 0;
        if (speed && hen.want !== null && hen.want !== undefined) {
            hen.heading += around(hen.want - hen.heading) * Math.min(1, dt * (hen.scared ? 11 : 4));
            for (const a of [hen.heading, hen.want]) { // a curva aberta bateria em algo: vira de uma vez
                const nx = p.x + Math.sin(a) * speed * dt, nz = p.z + Math.cos(a) * speed * dt;
                if (!free(nx, nz)) continue;
                p.x = nx; p.z = nz; hen.heading = a; moved = speed * dt; break;
            }
            if (!moved) hen.want = openWay(p.x, p.z, hen.heading + Math.PI, free);
        }
        ent.group.rotation.y = hen.heading;
        return { moved, pose: moved ? (hen.scared && hen.rest <= 0 ? 'run' : 'walk') : hen.scared ? 'idle' : 'eat' };
    };
    // Botão de ação: o bote, na galinha mais perto.
    const action = player => {
        if (!run) return null;
        const near = run.count > 0 ? [] : run.hens.filter(h => !h.caught).map(h => ({ h, d: Math.hypot(h.ent.group.position.x - player.x, h.ent.group.position.z - player.z) })).filter(n => n.d < REACH).sort((a, b) => a.d - b.d);
        if (!near.length) return { kind: 'idle', label: '', disabled: true };
        const { h } = near[0], spot = at(h.ent);
        return { kind: 'house', label: `Pegar ${h.ent.a.n}`, icon: 'ph-hand-grabbing', at: spot, anim: { name: 'PickUp', speed: 1.6 }, run: () => { const dx = spot.x - player.x, dz = spot.z - player.z, l = Math.hypot(dx, dz); if (l > 0.05) player.dir.set(dx / l, 0, dz / l); grab(h); } };
    };

    return {
        start, finish, tick, move, action,
        owns: ent => !!run && run.hens.some(h => h.ent === ent && !h.caught),
        get running() { return !!run; },
        get state() { return run && { left: run.left, count: run.count, hens: run.hens.map(h => ({ name: h.ent.a.n, caught: h.caught, x: h.ent.group.position.x, z: h.ent.group.position.z, scared: h.scared })) }; }
    };
}
