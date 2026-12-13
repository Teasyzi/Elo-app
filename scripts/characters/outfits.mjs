// Corpo e roupas do boneco do Elo (espaço de desenho de rig.mjs).
// Cada roupa devolve peças { part, shape, min, max, color, weight, cell }, em três partes: body, legs e feet.
//
// Cores: 'skin' / 'top' / 'pants' seguem o avatar; [cor, ajuste] clareia ou escurece; '#rrggbb' é fixa.
// ['pants', ajuste, padrão]: cor da calça quando o avatar não escolheu uma.

import { box, clamp, cone, ellipsoid, flatten, mirror, mix, ringY, smax, smoothstep, strand, union } from './sdf.mjs';

const ARM_Y = 0.765, CREAM = '#fff7ea', GOLD = '#f2c14e';
export const near = (c, r) => ({ min: c.map(v => v - r), max: c.map(v => v + r) });
export const band = (x0, y0, y1, z0) => ({ min: [-x0, y0, -z0], max: [x0, y1, z0] });

// Coração de frente: largura ≈ size, centro em (cx, cy).
export const heart = (cx, cy, size) => (x, y) => {
    const px = Math.abs(x - cx) / size, py = (y - cy) / size + 0.55;
    if (py + px > 1) return (Math.hypot(px - 0.25, py - 0.75) - Math.SQRT2 / 4) * size;
    const m = 0.5 * Math.max(px + py, 0);
    return Math.sqrt(Math.min(px * px + (py - 1) ** 2, (px - m) ** 2 + (py - m) ** 2)) * Math.sign(px - py) * size;
};

export const kit = body => {
    const f = body === 'f', list = [];
    const add = (part, shape, bounds, color, weight, cell = 0.012, extra = {}) => { list.push({ part, shape, ...bounds, color, weight, cell, ...extra }); };
    // Tronco inflado em g metros: é a base de toda roupa de cima.
    // Da cintura para baixo cai reto, para a barra ficar por fora da calça.
    const torso = (g = 0) => { const s = trunk(g); return (x, y, z) => s(x, Math.max(y, 0.515), z); };
    const trunk = g => flatten(union(0.05, cone([0, 0.545, 0], [0, 0.735, 0], (f ? 0.122 : 0.132) + g, (f ? 0.088 : 0.1) + g), ellipsoid([0, 0.765, 0], [0.105 + g, 0.05 + g, 0.085 + g])), 0.86);
    const sleeve = (end, r0, r1) => { const c = cone([0.085, 0.762, 0], [end, ARM_Y, 0], r0, r1); return mirror((x, y, z) => smax(c(x, y, z), x - end, 0.012)); };

    const k = {
        add, torso, f,
        neck: () => add('body', cone([0, 0.8, 0], [0, 0.93, 0], 0.052, 0.05), { min: [-0.07, 0.73, -0.07], max: [0.07, 0.99, 0.07] }, 'skin', 'neck'),
        // Braços e mãos (com o polegar); `from` é onde a pele aparece, depois da manga.
        arms: () => {
            const a = mirror(union(0.02, cone([0.13, ARM_Y, 0], [0.365, ARM_Y, 0], 0.043, 0.037), ellipsoid([0.415, 0.763, 0.002], [0.058, 0.036, 0.047]), cone([0.385, 0.76, 0.03], [0.42, 0.755, 0.068], 0.02, 0.0165)));
            for (const s of [-1, 1]) add('body', a, { min: [s > 0 ? 0.08 : -0.5, 0.69, -0.07], max: [s > 0 ? 0.5 : -0.08, 0.84, 0.1] }, 'skin', 'arm', 0.0115);
        },
        shirt: (color, { end = 0.205, r0 = 0.066, r1 = 0.068, hem = 0.47, g = 0.012, open = null } = {}) => {
            const s = union(0.03, torso(g), sleeve(end, r0, r1));
            add('body', (x, y, z) => { const d = smax(s(x, y, z), hem - y, 0.014); return open ? smax(d, open(x, y, z), 0.012) : d; }, { min: [-0.42, 0.42, -0.2], max: [0.42, 0.88, 0.2] }, color, 'torso', 0.012, {
                printable: (x, y, z) => (torso(g)(x, y, z) < 0.03 ? 1 : Math.abs(x) > 0.1 ? -1 : 0),
                seam: (x, y, z) => Math.min(y - hem - 0.014, end - 0.013 - Math.abs(x), open ? -open(x, y, z) - 0.014 : 1)
            });
        },
        collar: (color, R = 0.066, r = 0.0155, y = 0.822) => { const ring = ringY([0, 0, 0], R, r, 0.95); add('body', (x, yy, z) => ring(x, yy - y + z * 0.12, z), band(0.12, 0.76, 0.89, 0.12), color, 'chest', 0.009); },
        // Faixa colada no tronco (listra, barra, cinto).
        stripe: (y, half, g, color, part = 'body') => { const t = torso(g); add(part, (x, yy, z) => smax(t(x, yy, z), Math.abs(yy - y) - half, 0.007), band(0.22, y - half - 0.03, y + half + 0.03, 0.2), color, 'spine', 0.01); },
        // Desenho colado no peito: `flat(x, y)` é a forma de frente.
        // `g` é a altura da tinta: ela só pega na roupa que está por baixo.
        print: (flat, g, color, c, r) => k.paint({ mode: 'front', flat, g, color, y: [c[1] - r, c[1] + r] }),
        // Tinta (prints.mjs): mode 'front', 'back', 'around' ou 'sleeves'.
        paint: decal => { list.push({ decal }); },
        cuffs: (x, color, R = 0.05) => {
            for (const s of [-1, 1]) add('body', (a, y, z) => smax(Math.hypot(y - ARM_Y, z) - R, Math.abs(Math.abs(a) - x) - 0.014, 0.01), { min: [s * x - 0.04, ARM_Y - R - 0.025, -R - 0.025], max: [s * x + 0.04, ARM_Y + R + 0.025, R + 0.025] }, color, 'arm', 0.01);
        },
        button: (x, y, z, color = GOLD, r = 0.0105) => add('body', ellipsoid([x, y, z], [r, r, 0.007]), near([x, y, z], 0.03), color, 'torso', 0.0034, { error: 0.0006 }),
        pants: (color, { hem = 0.105, r1 = f ? 0.061 : 0.066, cuff = null } = {}) => {
            // As pernas não se encostam abaixo do gancho: coladas, elas rasgariam ao andar.
            const tube = cone([0.072, 0.43, 0], [0.085, 0.1, 0], 0.079, r1), side = mirror((x, y, z) => smax(tube(x, y, z), 0.009 * smoothstep(0.43, 0.38, y) - x, 0.01));
            const s = union(0.03, ellipsoid([0, 0.475, 0], [0.135, 0.075, 0.112]), side);
            add('legs', (x, y, z) => smax(smax(s(x, y, z), hem - y, 0.012), y - 0.53, 0.01), band(0.2, 0.06, 0.56, 0.15), color, 'leg', 0.012, { printable: () => 1, seam: (x, y) => y - hem - (cuff ? 0.04 : 0.011) });
            if (cuff) add('legs', mirror((x, y, z) => smax(Math.hypot(x - 0.0845, z) - r1 - 0.011, Math.abs(y - hem - 0.014) - 0.017, 0.012)), band(0.2, hem - 0.03, hem + 0.06, 0.12), cuff, 'leg', 0.01);
        },
        // Perna (pele, meia ou meia-calça) entre as alturas low e top.
        legs: (color, { r0 = 0.062, r1 = 0.043, low = 0, top = 9 } = {}) => {
            const c = mirror(cone([0.075, 0.43, 0], [0.084, 0.09, -0.005], r0, r1));
            add('legs', (x, y, z) => smax(smax(c(x, y, z), y - top, 0.008), low - y, 0.008), band(0.17, Math.max(0.02, low - 0.03), Math.min(0.52, top + 0.03), 0.1), color, 'leg');
        },
        sole: (color, e = 0) => add('feet', mirror((x, y, z) => smax(ellipsoid([0.087, 0.016, 0.036], [0.067 + e, 0.06, 0.106 + e])(x, y, z), Math.abs(y - 0.0155) - 0.0145, 0.008)), { min: [-0.18, -0.015, -0.1], max: [0.18, 0.05, 0.17] }, color, 'foot', 0.01),
        sneakers: (color, sole = '#fbf6ec', lace = '#ffffff') => {
            const s = union(0.03, ellipsoid([0.087, 0.05, 0.04], [0.062, 0.047, 0.098]), ellipsoid([0.085, 0.075, -0.02], [0.052, 0.05, 0.052]));
            add('feet', mirror((x, y, z) => smax(s(x, y, z), 0.02 - y, 0.008)), { min: [-0.17, 0, -0.1], max: [0.17, 0.15, 0.16] }, color, 'foot', 0.011);
            k.sole(sole);
            add('feet', mirror(union(0, cone([0.06, 0.088, 0.065], [0.112, 0.088, 0.065], 0.0075, 0.0075), cone([0.064, 0.099, 0.04], [0.11, 0.099, 0.04], 0.0075, 0.0075))), { min: [-0.14, 0.06, 0.02], max: [0.14, 0.12, 0.09] }, lace, 'foot', 0.007);
        },
        // Botas; `shaft` é a altura do cano (menor quando a calça vai por cima).
        boots: (color, dark, shaft = 0.175) => {
            const s = union(0.03, ellipsoid([0.087, 0.052, 0.036], [0.064, 0.052, 0.1]), cone([0.085, 0.06, -0.012], [0.0845, 0.165, -0.008], 0.058, 0.062));
            add('feet', mirror((x, y, z) => smax(s(x, y, z), Math.max(0.018 - y, y - shaft), 0.01)), { min: [-0.18, 0, -0.1], max: [0.18, shaft + 0.03, 0.16] }, color, 'boot', 0.011);
            k.sole(dark, 0.002);
        },
        // Saia rodada com pregas; com g > 0 vira a barra colorida, a partir da altura `from`.
        skirt: (color, { top = 0.53, hem = 0.345, r0 = 0.125, r1 = 0.18, pleats = 9, wave = 0.011, g = 0, from = hem, part = 'legs' } = {}) => add(part, (x, y, z) => {
            const t = clamp((top - y) / (top - hem), 0, 1), R = mix(r0, r1, Math.pow(t, 0.8)) + Math.abs(Math.sin(Math.atan2(x, z) * pleats)) * wave * t + g;
            return smax(smax((Math.hypot(x, z / 0.9) - R) * 0.8, y - (g ? from + 0.02 : top), g ? 0.005 : 0.02), from - y, 0.008);
        }, band(r1 + 0.06, from - 0.04, g ? from + 0.06 : top + 0.04, r1 + 0.05), color, 'skirt', g ? 0.011 : 0.012, { printable: () => (g ? 0 : 1), seam: (x, y) => (g ? 1 : y - from - 0.012) })
    };
    return { k, list };
};

const JEANS = (dl = 0) => ['pants', dl, '#41557d'];
export const OUTFITS = {
    tshirt: k => {
        k.neck(); k.arms(); k.shirt('top', k.f ? { end: 0.19, r1: 0.064 } : {}); k.collar(['top', -0.09]);
        if (k.f) k.print(heart(0, 0.672, 0.062), 0.018, CREAM, [0, 0.672], 0.07); else k.paint({ mode: 'around', g: 0.018, color: CREAM, y: [0.62, 0.69], flat: (u, y) => Math.abs(y - 0.655) - 0.02 });
        k.pants(JEANS(), { cuff: JEANS(0.12) }); k.sneakers(['shoes', 0, k.f ? '#f6f2ea' : '#e05252'], k.f ? '#f2a7bd' : '#fbf6ec', k.f ? '#f2a7bd' : '#ffffff');
    },
    hoodie: k => {
        const edge = ['top', -0.09], c = dl => ['pants', dl, k.f ? '#4a4560' : '#3c3f58'];
        k.neck(); k.arms(); k.shirt('top', { end: 0.35, r0: 0.07, r1: 0.06, hem: 0.475, g: 0.022 }); k.stripe(0.487, 0.013, 0.027, edge); k.cuffs(0.35, edge, 0.06);
        // Capuz caído nas costas, bolso e cordões.
        const hood = ringY([0, 0, -0.01], 0.092, 0.034, 1.05);
        k.add('body', union(0.03, (x, y, z) => hood(x, y - 0.815 + z * 0.16, z), ellipsoid([0, 0.79, -0.115], [0.095, 0.065, 0.05])), { min: [-0.18, 0.69, -0.21], max: [0.18, 0.9, 0.16] }, ['top', -0.05], 'chest');
        const t = k.torso(0.031), pocket = box([0, 0.545, 0.14], [0.072, 0.034, 0.06], 0.014);
        k.add('body', (x, y, z) => smax(t(x, y, z), pocket(x, y, z), 0.008), { min: [-0.12, 0.49, 0.06], max: [0.12, 0.6, 0.2] }, ['top', -0.06], 'torso', 0.009);
        for (const s of [-1, 1]) k.add('body', strand([[s * 0.035, 0.795, 0.112], [s * 0.038, 0.75, 0.13], [s * 0.04, 0.7, 0.137]], 0.007, 0.0095, 5), { min: [s * 0.038 - 0.03, 0.67, 0.08], max: [s * 0.038 + 0.03, 0.82, 0.17] }, CREAM, 'torso', 0.006);
        k.pants(c(0), { hem: 0.115, cuff: c(-0.06) }); k.sneakers(['shoes', 0, '#f4f1ea'], '#e05a5a', '#e05a5a');
    },
    sweater: k => {
        const edge = ['top', -0.08];
        k.neck(); k.arms(); k.shirt('top', { end: 0.35, r0: 0.068, r1: 0.058, hem: 0.49, g: 0.018 });
        for (const y of [0.565, 0.62, 0.675]) { // três listras em zigue-zague
            k.paint({ mode: 'around', g: 0.0265, color: '#fff3df', y: [y - 0.04, y + 0.04], flat: (u, yy) => { const zig = (Math.acos(Math.cos(u / 0.14 * 11)) / Math.PI - 0.5) * 0.024; return (Math.abs(yy - y + zig) - 0.0075) * 0.85; } });
        }
        k.stripe(0.5, 0.013, 0.024, edge); k.cuffs(0.35, edge, 0.058); k.collar(['top', -0.05], 0.062, 0.024, 0.83);
        if (k.f) { k.skirt(['pants', 0, '#7a4a3a'], { r1: 0.178 }); k.legs('#54404c'); k.boots(['shoes', 0, '#9a6640'], '#6d4527'); }
        else { k.pants(JEANS(-0.02), { cuff: JEANS(0.1) }); k.boots(['shoes', 0, '#8a5a3c'], '#5f3b25', 0.125); }
    },
    overall: k => {
        const c = dl => ['pants', dl, '#4f7fb5'];
        k.neck(); k.arms(); k.shirt('top', { end: 0.215, r0: 0.067, r1: 0.07, hem: 0.5 }); k.collar(['top', -0.09]); k.pants(c(0), { cuff: c(0.14) });
        const bib = k.torso(0.025), strap = k.torso(0.027), front = k.torso(0.034), pocket = box([0, 0.625, 0.13], [0.042, 0.032, 0.06], 0.01);
        k.add('body', (x, y, z) => smax(smax(bib(x, y, z), y - 0.59 - smoothstep(0, 0.1, z) * 0.115, 0.012), smax(0.465 - y, Math.abs(x) - 0.09 - smoothstep(0.64, 0.56, y) * 0.2, 0.015), 0.012), band(0.21, 0.43, 0.75, 0.19), c(0), 'torso', 0.0105);
        for (const s of [-1, 1]) k.add('body', (x, y, z) => smax(strap(x, y, z), smax(Math.abs(x - s * 0.06) - 0.0165, 0.585 - y, 0.004), 0.005), { min: [s * 0.06 - 0.04, 0.55, -0.18], max: [s * 0.06 + 0.04, 0.88, 0.18] }, c(0), 'torso', 0.009);
        k.add('body', (x, y, z) => smax(front(x, y, z), pocket(x, y, z), 0.006), { min: [-0.08, 0.57, 0.06], max: [0.08, 0.68, 0.2] }, c(0.09), 'torso', 0.0085);
        for (const s of [-1, 1]) k.button(s * 0.06, 0.688, 0.127, GOLD, 0.0135);
        k.boots(['shoes', 0, '#a86b3f'], '#74462a', 0.125);
    },
    blazer: k => {
        const white = '#fff7f0', edge = ['top', -0.09];
        k.neck(); k.arms();
        // Camisa: só a frente que aparece no decote.
        const inner = k.torso(0.012);
        k.add('body', (x, y, z) => smax(smax(smax(inner(x, y, z), Math.abs(x) - 0.085, 0.01), 0.53 - y, 0.01), 0.01 - z, 0.01), { min: [-0.12, 0.5, -0.02], max: [0.12, 0.86, 0.17] }, white, 'torso', 0.01);
        k.shirt('top', { end: 0.335, r0: 0.071, r1: 0.058, hem: 0.455, g: 0.026, open: (x, y, z) => (z > 0 ? mix(0, 0.064, smoothstep(0.6, 0.83, y)) + mix(0.032, 0, smoothstep(0.45, 0.56, y)) - Math.abs(x) : -0.05) });
        for (const s of [-1, 1]) k.add('body', strand([[s * 0.07, 0.83, 0.07], [s * 0.064, 0.77, 0.12], [s * 0.02, 0.64, 0.15]], 0.024, 0.008, 7), { min: [s * 0.05 - 0.08, 0.6, 0.02], max: [s * 0.05 + 0.08, 0.88, 0.2] }, edge, 'torso', 0.009);
        k.button(0.02, 0.6, 0.157); k.button(0.02, 0.555, 0.161); k.collar(white, 0.06, 0.016, 0.832); k.cuffs(0.345, white, 0.049);
        if (k.f) {
            for (const s of [-1, 1]) k.add('body', ellipsoid([s * 0.026, 0.79, 0.11], [0.025, 0.018, 0.012]), near([s * 0.026, 0.79, 0.11], 0.04), '#e05272', 'chest', 0.007);
            k.skirt(['pants', 0, '#3d3a5c'], { r1: 0.184, pleats: 8, wave: 0.012 }); k.legs('skin', { low: 0.19 }); k.legs('#fffaf5', { r0: 0.0645, r1: 0.047, top: 0.215 }); k.sneakers(['shoes', 0, '#5b3b34'], '#3b2622', GOLD);
        } else {
            // Gravata.
            const tie = strand([[0, 0.79, 0.112], [0, 0.72, 0.132], [0, 0.63, 0.149]], 0.013, 0.023, 6);
            k.add('body', union(0.003, tie, ellipsoid([0, 0.796, 0.11], [0.019, 0.016, 0.014])), { min: [-0.05, 0.58, 0.06], max: [0.05, 0.84, 0.2] }, '#c23b55', 'torso', 0.008);
            k.pants(['pants', 0, '#33364a'], { hem: 0.095, r1: 0.064 }); k.sneakers(['shoes', 0, '#3a2a26'], '#241917', '#3a2a26');
        }
    },
    dress: k => {
        const trim = '#fff3ee', full = { top: 0.6, hem: 0.295, r0: 0.1, r1: 0.225, wave: 0.014, part: 'body' };
        k.neck(); k.arms(); k.shirt('top', { end: 0.19, r0: 0.068, r1: 0.08, hem: 0.55, g: 0.008 });
        k.skirt('top', full); k.skirt(trim, { ...full, g: 0.009, from: 0.312 }); k.stripe(0.575, 0.014, 0.019, trim);
        for (const s of [-1, 1]) k.add('body', ellipsoid([s * 0.034, 0.578, 0.137], [0.032, 0.022, 0.015]), near([s * 0.034, 0.578, 0.137], 0.05), trim, 'torso', 0.008); // laço do cinto
        k.button(0, 0.578, 0.151, GOLD, 0.013); k.collar(trim, 0.068, 0.017);
        k.pants('top', { hem: 0.365 }); k.legs('skin', { low: 0.125 }); k.legs(trim, { r0: 0.0645, r1: 0.046, top: 0.15 }); k.sneakers(['shoes', 0, '#c2505a'], '#8a3238', GOLD);
    }
};
export const outfitPieces = (body, name) => { const { k, list } = kit(body); OUTFITS[name](k); return list; };
