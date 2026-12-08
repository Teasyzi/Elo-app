// Recanto do Elo, bloco C6: máquinas que transformam produtos (vendem por mais que o produto cru).
// Cada máquina faz um lote por vez: coloca até `cap` vezes a receita, espera `ms`, retira tudo junto.
// Entrada dourada vira saída dourada (vale o dobro). O Moinho (construção) mói colheita em ração.

const MIN = 60 * 1000;
const HOUR = 60 * MIN;

export const RECANTO_MACHINES = {
    batedeira: { id: 'batedeira', name: 'Batedeira', emoji: '🥣', price: 1800, input: 'prod:egg', per: 2, out: 'prod:mayo', outN: 1, ms: 1 * HOUR, cap: 5 },
    queijeira: { id: 'queijeira', name: 'Queijeira', emoji: '🧀', price: 3000, input: 'prod:milk', per: 1, out: 'prod:cheese', outN: 1, ms: 3 * HOUR, cap: 5 },
    tear: { id: 'tear', name: 'Tear', emoji: '🧵', price: 4500, input: 'prod:wool', per: 1, out: 'prod:cloth', outN: 1, ms: 4 * HOUR, cap: 5 },
    // Moinho: precisa da construção (estate.js). Qualquer colheita (a escolhida na barra, ou a mais barata) → ração.
    moinho: { id: 'moinho', name: 'Moinho', emoji: '🌬️', building: 'moinho', input: 'crop:*', per: 1, out: 'item:racao', outN: 4, ms: 20 * MIN, cap: 10 }
};
export const RECANTO_MACHINE_IDS = Object.keys(RECANTO_MACHINES);
export const RECANTO_WORKSHOP_IDS = RECANTO_MACHINE_IDS.filter(id => !RECANTO_MACHINES[id].building);

// Oficina: 3 lugares ao sul da estrada, perto da caixa de venda; placa à esquerda.
export const RECANTO_WORKSHOP = {
    slots: { batedeira: { x: 12.8, z: 4.6 }, queijeira: { x: 14.5, z: 4.6 }, tear: { x: 16.2, z: 4.6 } },
    sign: { x: 11.8, z: 6 },
    moinho: { x: -16, z: -13.3 }
};

// 0..1 do lote; -1 = parada (vazia).
export const machineProgress = (m, def, now, speed = 1) => {
    if (!m || !(m.n > 0) || !m.s) return -1;
    return Math.max(0, Math.min(1, ((now - m.s) * speed) / def.ms));
};

// Quantos lotes dá para colocar com o que a pessoa tem: primeiro os normais, depois os dourados.
export const machinePlan = (def, normal, gold) => {
    const nB = Math.min(def.cap, Math.floor(normal / def.per));
    const gB = def.out.startsWith('prod:') ? Math.min(def.cap - nB, Math.floor(gold / def.per)) : 0;
    return { normal: nB, gold: gB, total: nB + gB };
};

export const cleanMachines = (raw, builds = []) => {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    RECANTO_MACHINE_IDS.forEach(id => {
        const m = raw[id], def = RECANTO_MACHINES[id];
        if (!m || typeof m !== 'object') return;
        if (def.building && !builds.includes(def.building)) return;
        const n = Math.max(0, Math.min(def.cap, m.n | 0));
        out[id] = { n, g: Math.max(0, Math.min(n, m.g | 0)), s: n && Number.isFinite(m.s) ? m.s : 0, ...(m.k && /^crop:[a-z]+$/.test(m.k) ? { k: m.k } : {}) };
    });
    return out;
};
