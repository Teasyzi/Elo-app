// Recanto do Elo · a luta com o peixe (fishing.js): só as contas, sem desenho, para dar para testar.
// Segurar puxa e estica a linha; soltar afrouxa. O peixe descansa e corre: puxar na corrida estica demais e arrebenta.
// tension: 0 frouxa, passou de 1 por um instante arrebenta. wind: o fôlego do peixe, de 1 a 0. dist: metros até a pessoa.
// Vara melhor (line) recolhe e cansa mais depressa, e o peixe gigante só deixa segurar sem parar nela.
// p: a força do peixe (0 lambari, 1 dourado enorme, 1,25 pirarucu). end: '' | 'landed' | 'snapped' | 'loose'.
// land: a que distância ele sai da água. Da margem é onde a água acaba (fishing.js muda durante a luta).

const { exp, max, min } = Math;
const clamp = (v, a, b) => min(b, max(a, v));
const SNAP = 0.28, SLACK = 3.4; // segundos com a linha no limite, e com ela frouxa
export const LAND_AT = 1.25;

export const fishPower = cm => clamp((cm - 8) / 62, 0, 1.25);

// heavy: bota ou concha, que só pesa. line: quanto a vara aguenta.
export const newFight = ({ cm = 0, heavy = false, dist, line = 1, random = Math.random }) => ({
    p: heavy ? 0.3 : fishPower(cm), heavy, line, dist, far: dist + 2.2, land: LAND_AT, wind: 1, tension: 0.35,
    dash: 0, rest: 0.7 + random() * 0.5, swing: random() < 0.5 ? -1 : 1, over: 0, loose: 0, end: ''
});

// Avança dt segundos. Devolve true quando o peixe dispara numa corrida nova.
export const fightStep = (f, dt, held, random = Math.random) => {
    if (f.end) return false;
    const { p, line } = f, calm = min(p, 1), giant = p - calm, power = line ** 0.8, tired = f.wind < 0.18;
    let bolt = false;
    if (f.dash > 0) {
        f.dash -= dt;
        if (f.dash <= 0) f.rest = (0.8 + random() * 0.7) * (1.6 - 0.85 * calm);
    } else if ((f.rest -= dt) <= 0 && !f.heavy && !tired) {
        f.dash = (0.6 + 0.95 * p) * (0.55 + 0.45 * f.wind);
        if (random() < 0.6) f.swing = -f.swing;
        bolt = true;
    }
    const dash = f.dash > 0;
    const goal = held ? (dash ? 0.78 + 0.72 * p : 0.34 + 0.3 * p + 1.6 * giant) / line : dash ? 0.3 : 0.04;
    f.tension += (goal - f.tension) * (1 - exp(-dt * (held ? 1.7 : 3.4)));
    if (f.dist < f.land + 0.5 && f.wind > 0.22 && p > 0.25 && !dash) f.rest = min(f.rest, 0); // perto da beira e ainda forte: corre de novo
    f.dist = clamp(f.dist + dt * (held ? -(1.3 - 0.85 * calm) * power * (dash ? 0.3 : 1) : dash ? 0.9 + 1.1 * p : 0.12 * p), 0.2, f.far);
    f.wind = max(0, f.wind - dt * (held ? (0.16 + f.tension * 0.16) * power : dash ? 0.1 : 0.02) / (0.5 + 2.2 * p));
    f.over = f.tension > 1 ? f.over + dt : 0;
    f.loose = !held && f.tension < 0.07 && !f.heavy ? f.loose + dt : 0;
    if (f.over > SNAP) f.end = 'snapped';
    else if (f.loose > SLACK) f.end = 'loose';
    else if (f.dist < f.land) f.end = 'landed';
    return bolt;
};

const turn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const WIDE = 0.44; // até onde o peixe vai para os lados, a partir de para onde a linha foi lançada (home)

// Para que lado o peixe está agora (ângulo visto da pessoa). Barco ou píer no caminho (blocked): dá a volta pelo lado mais perto.
export const fightAngle = (f, angle, home, dt, blocked) => {
    const next = angle + f.swing * dt * (f.dash > 0 ? 0.75 + 0.4 * f.p : 0.16) / max(1, f.dist * 0.55);
    if (blocked(next, f.dist)) {
        for (let step = 0.03; step < 1.1; step += 0.03) for (const side of [f.swing, -f.swing]) {
            if (!blocked(angle + side * step, f.dist)) { f.swing = side; return angle + side * min(step, dt * 2.4); }
        }
        return angle;
    }
    const off = turn(home, next);
    if (Math.abs(off) > WIDE) f.swing = -Math.sign(off);
    return next;
};

// De que lado das costas a câmera fica: o de sempre (1) ou o outro (-1), quando um telhado ou uma parede tapa a pessoa.
// shot: { x, z (para onde olha), back, side, pitch, dist }; clear({ x, y, z }): dá para ver a pessoa desse lugar?
export function openSide({ x, z, back, side, pitch, dist }, clear) {
    const eye = s => { const a = back + Math.PI + side * s; return { x: x + Math.sin(a) * Math.cos(pitch) * dist, y: Math.sin(pitch) * dist + 1, z: z + Math.cos(a) * Math.cos(pitch) * dist }; };
    return clear(eye(1)) || !clear(eye(-1)) ? 1 : -1;
}
