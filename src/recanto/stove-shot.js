// Onde a pessoa fica e de onde a câmera olha enquanto cozinha e no jantar à mesa. Só conta, sem three.js; o 3D fica em stove-scene.js.
// A boca da frente, à direita (a frigideira do modelo some embaixo da panela), a partir do meio do fogão, com a frente dele para z+.
export const PAN_SPOT = { x: 0.115, y: 0.792, z: 0.088 };
// at: a pessoa. rot: para onde ela olha. look e from: a câmera. mid: o x em volta do qual tudo troca de lado.
const SHOTS = {
    pan: { at: [0.06, 0.66], rot: Math.PI - 0.42, look: [0.12, 0.93, 0.17], from: [1.42, 1.42, 0.63], mid: PAN_SPOT.x },
    plate: { at: [0.25, 0.638], rot: 0.62, look: [0.48, 0.86, 0.588], from: [1.55, 1.3, 2.238], mid: 0 }
};
const BELOW = 0.6; // a câmera do jogo conta a altura a partir daqui para baixo do ponto para onde olha (update em game.js)
// A câmera em eye olhando para aim. É o que houseStage (game.js) espera; clear: true = o caminho não está livre, e a câmera chega perto do que estiver na frente.
const stageOf = (aim, eye, blocked) => {
    const dx = eye.x - aim.x, dy = eye.y - aim.y + BELOW, dz = eye.z - aim.z, flat = Math.hypot(dx, dz);
    return { x: aim.x, z: aim.z, look: aim.y, yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, flat), dist: Math.hypot(flat, dy), out: true, clear: blocked };
};

// stove: { x, z, rot }, no mundo. clear(de, até): dá para ver sem nada no meio? free(lugar): cabe uma pessoa? me: onde ela está agora.
export function stoveShot(stove, what, { clear, free, me }) {
    const { at, rot, look, from, mid } = SHOTS[what], s = Math.sin(stove.rot), c = Math.cos(stove.rot);
    const world = (x, z) => ({ x: stove.x + x * c + z * s, z: stove.z - x * s + z * c });
    const view = side => {
        const flip = x => mid + (x - mid) * side, place = ([x, y, z]) => ({ y, ...world(flip(x), z) });
        return { side, at: world(flip(at[0]), at[1]), rot: stove.rot + (side > 0 ? rot : -rot), look: place(look), from: place(from) };
    };
    const views = [view(1), view(-1)], good = views.find(v => clear(v.from, v.look)), { look: aim, from: eye, ...pick } = good || views[0];
    const stage = stageOf(aim, eye, !good);
    if (free(pick.at)) return { at: pick.at, rot: pick.rot, stage };
    const pan = world(PAN_SPOT.x, PAN_SPOT.z);
    return { at: { x: me.x, z: me.z }, rot: what === 'pan' ? Math.atan2(pan.x - me.x, pan.z - me.z) : pick.rot, stage };
}

// O jantar: os dois de lado, com o prato no meio. table: { x, z, seats: [{ x, z }×2] }, no mundo. clear como em stoveShot.
// De que lado: com as cadeiras em canto, do outro lado da mesa, para não ficar nas costas de ninguém; na mesa grande, na ponta em que os dois sentaram;
// no resto, o da câmera de sempre (z+). Sem espaço, gira um pouco, passa para o outro lado e só então chega mais perto.
const FAR = [2.6, 2.2, 1.8, 1.5], CORNER = 0.42, OFF_CENTER = 0.1, TURNS = [0, 0.5, -0.5];
export function tableShot({ x, z, seats: [a, b] }, clear) {
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, long = Math.hypot(b.x - a.x, b.z - a.z) || 1, n = { x: (a.z - b.z) / long, z: (b.x - a.x) / long };
    const lean = n.x * (x - mx) + n.z * (z - mz), across = Math.abs(lean);
    const side = across > long * CORNER ? Math.sign(lean) : across > OFF_CENTER ? -Math.sign(lean) : n.z + n.x * 0.1 >= 0 ? 1 : -1;
    const aim = { x: (x + mx) / 2, y: 0.84, z: (z + mz) / 2 }, way = Math.atan2(n.x, n.z);
    const eye = (s, d, turn) => ({ x: aim.x + Math.sin(way + turn) * s * d, y: aim.y + 0.2 + d * 0.27, z: aim.z + Math.cos(way + turn) * s * d });
    const spots = FAR.flatMap(d => [side, -side].flatMap(s => TURNS.map(turn => eye(s, d, turn)))), good = spots.find(spot => clear(spot, aim));
    return stageOf(aim, good || spots[0], !good);
}
// O prato, na beira do tampo mais perto da câmera: o bule e o enfeite do meio nunca ficam na frente dele. A altura do tampo é a do modelo já posto na casa.
const TOPS = { table_small: 0.5, table_large: 0.58 }, TO_CAMERA = 0.28;
export const platePlace = ({ id, x, z }, { yaw }) => ({ x: x + Math.sin(yaw) * TO_CAMERA, y: TOPS[id], z: z + Math.cos(yaw) * TO_CAMERA });
