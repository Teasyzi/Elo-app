// Recanto do Elo · transição do portal (bloco D1): o aka-ito, fio vermelho do destino.
// Dois corações (você e seu amor) ligados por um fio frouxo. O fio estica, puxa um para perto do outro,
// eles se encontram num brilho e a tela abre na outra fazenda. Fica por cima de tudo (fora do .recanto-root),
// então continua na tela enquanto um mundo fecha e o outro abre. CSS: .recanto-travel em runtime.css.

const heartPath = (g, x, y, s) => {
    g.beginPath();
    g.moveTo(x, y + s * 0.35);
    g.bezierCurveTo(x - s * 0.1, y + s * 0.25, x - s * 0.55, y + s * 0.05, x - s * 0.5, y - s * 0.2);
    g.bezierCurveTo(x - s * 0.45, y - s * 0.5, x - s * 0.1, y - s * 0.55, x, y - s * 0.28);
    g.bezierCurveTo(x + s * 0.1, y - s * 0.55, x + s * 0.45, y - s * 0.5, x + s * 0.5, y - s * 0.2);
    g.bezierCurveTo(x + s * 0.55, y + s * 0.05, x + s * 0.1, y + s * 0.25, x, y + s * 0.35);
    g.closePath();
};
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// Abre a transição. Devolve { finish() } — chame quando o outro mundo estiver pronto; ela fecha sozinha.
export function startTravel({ fromName = 'Você', toName = 'Seu amor', text = '' } = {}) {
    const el = document.createElement('div');
    el.className = 'recanto-travel';
    el.innerHTML = `<canvas></canvas><div class="recanto-travel-text"></div>`;
    el.querySelector('.recanto-travel-text').textContent = text;
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('is-on'));
    const canvas = el.querySelector('canvas');
    const g = canvas.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => { canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr; };
    resize();
    window.addEventListener('resize', resize);

    const start = performance.now();
    const PULL = 1.5;          // fio esticando e puxando (s)
    let finishAt = 0;          // quando o mundo novo ficou pronto
    const MEET = 0.55, FADE = 0.5;
    const sparks = [];
    let raf = 0, done = false;

    const frame = now => {
        const W = canvas.width, H = canvas.height, t = (now - start) / 1000;
        g.setTransform(1, 0, 0, 1, 0, 0);
        // Fundo: rosa escuro com vinheta.
        const bg = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.7);
        bg.addColorStop(0, '#fbcfe8'); bg.addColorStop(0.45, '#f472b6'); bg.addColorStop(1, '#4c0519');
        g.fillStyle = bg; g.fillRect(0, 0, W, H);

        // Quanto o fio já puxou (0..1). Depois de PULL, espera o mundo novo com os corações quase juntos.
        const pull = ease(Math.min(1, t / PULL));
        const meet = finishAt ? Math.min(1, (now - finishAt) / 1000 / MEET) : 0;
        const gap = (0.36 - 0.26 * pull) * (1 - ease(meet)) + 0.012;
        const cy = H * 0.48, s = Math.min(W, H) * 0.13;
        const ax = W / 2 - W * gap, bx = W / 2 + W * gap;
        const bob = Math.sin(t * 3) * s * 0.04;

        // Fio: frouxo e ondulado no começo, reto e tenso no fim.
        const slack = (1 - pull) * H * 0.22 + (finishAt ? 0 : Math.sin(t * 2.5) * H * 0.008 * (1 - pull * 0.6));
        g.lineCap = 'round';
        g.shadowColor = '#be123c'; g.shadowBlur = 18 * dpr;
        g.strokeStyle = '#e11d48'; g.lineWidth = 5 * dpr;
        g.beginPath();
        const steps = 40;
        for (let k = 0; k <= steps; k++) {
            const u = k / steps;
            const x = ax + (bx - ax) * u;
            const sag = Math.sin(Math.PI * u) * slack;
            const wave = Math.sin(u * Math.PI * 6 + t * 8) * (1 - pull) * H * 0.012;
            const y = cy + s * 0.15 + sag + wave;
            if (k) g.lineTo(x, y); else g.moveTo(x, y);
        }
        g.stroke();
        g.shadowBlur = 0;

        // Corações (o fio amarrado embaixo de cada um, como no dedinho).
        [[ax, '#ffffff', fromName], [bx, '#ffe4e6', toName]].forEach(([x, color, name], i) => {
            const tilt = (i ? -1 : 1) * (1 - pull) * 0.15;
            g.save();
            g.translate(x, cy + (i ? -bob : bob));
            g.rotate(tilt);
            g.shadowColor = 'rgba(136,19,55,.45)'; g.shadowBlur = 20 * dpr;
            g.fillStyle = color; heartPath(g, 0, 0, s); g.fill();
            g.shadowBlur = 0;
            g.strokeStyle = '#e11d48'; g.lineWidth = 3 * dpr; heartPath(g, 0, 0, s); g.stroke();
            g.restore();
            if (!meet) {
                g.fillStyle = 'rgba(255,255,255,.92)';
                g.font = `800 ${Math.round(12 * dpr)}px system-ui, sans-serif`;
                g.textAlign = 'center';
                g.fillText(name, x, cy + s * 0.75);
            }
        });

        // Encontro: brilho e faíscas.
        if (meet > 0) {
            if (sparks.length === 0) for (let k = 0; k < 26; k++) { const a = Math.random() * Math.PI * 2; sparks.push({ a, v: 0.5 + Math.random(), r: 2 + Math.random() * 3 }); }
            const glow = g.createRadialGradient(W / 2, cy, 0, W / 2, cy, s * 3 * (0.4 + meet));
            glow.addColorStop(0, `rgba(255,255,255,${0.9 * meet})`); glow.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = glow; g.fillRect(0, 0, W, H);
            sparks.forEach(p => {
                const d = meet * s * 2.4 * p.v;
                g.fillStyle = `rgba(255,${200 + Math.round(p.v * 40)},${220},${1 - meet})`;
                g.beginPath(); g.arc(W / 2 + Math.cos(p.a) * d, cy + Math.sin(p.a) * d, p.r * dpr, 0, Math.PI * 2); g.fill();
            });
        }
        // Clarão branco no final, para abrir o mundo novo.
        const fade = finishAt ? Math.max(0, (now - finishAt) / 1000 - MEET * 0.6) / FADE : 0;
        if (fade > 0) { g.fillStyle = `rgba(255,245,250,${Math.min(1, fade * 1.4)})`; g.fillRect(0, 0, W, H); }
        if (finishAt && (now - finishAt) / 1000 > MEET + FADE * 0.6 && !done) {
            done = true;
            el.classList.remove('is-on');
            setTimeout(() => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); el.remove(); }, 420);
        }
        if (!done || el.isConnected) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return {
        // Espera o fio terminar de puxar antes de deixar os corações se encontrarem.
        finish: () => new Promise(resolve => {
            const wait = Math.max(0, PULL * 1000 - (performance.now() - start));
            setTimeout(() => { finishAt = performance.now(); setTimeout(resolve, (MEET + FADE) * 1000); }, wait);
        }),
        cancel: () => { done = true; cancelAnimationFrame(raf); window.removeEventListener('resize', resize); el.remove(); }
    };
}
