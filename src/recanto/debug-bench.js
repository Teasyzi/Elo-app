// Medição de desenvolvimento: mantém a mesma câmera e cena para isolar o custo do desenho.
export async function benchmarkRecanto({ renderer, scene, camera, post, sun, width, height, frames = 120 }) {
    const gl = renderer.getContext();
    const size = renderer.getSize({ set(x, y) { this.x = x; this.y = y; return this; } });
    const previous = { ratio: renderer.getPixelRatio(), aspect: camera.aspect, shadow: sun.shadow.mapSize.x };
    const shadowSize = size => {
        if (sun.shadow.mapSize.x === size) return;
        sun.shadow.mapSize.set(size, size);
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
        sun.shadow.needsUpdate = true;
    };
    const scenarios = [
        ['direto', 0, false, false, 4096],
        ['sem MSAA', 0, true, true, 4096],
        ['sem oclusão', 4, false, true, 4096],
        ['sem brilho', 4, true, false, 4096],
        ['sombra 2048', 4, true, true, 2048],
        ['Ultra completo', 4, true, true, 4096]
    ];
    const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
    const rows = [];
    try {
        renderer.setPixelRatio(1);
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        post.setSize(width, height);
        for (const [name, samples, occlusion, bloom, shadow] of scenarios) {
            shadowSize(shadow);
            post.configure({ samples, occlusion, bloom });
            const draw = name === 'direto' ? () => renderer.render(scene, camera) : () => post.render();
            const collected = [];
            for (let frame = -8; frame < frames; frame++) {
                await nextFrame();
                if (gl.isContextLost()) throw new Error('O WebGL perdeu o contexto durante a medição.');
                const start = performance.now();
                draw();
                gl.finish();
                if (frame >= 0) collected.push(performance.now() - start);
            }
            collected.sort((a, b) => a - b);
            rows.push({ cenário: name, médiaMs: +(collected.reduce((a, b) => a + b, 0) / frames).toFixed(1),
                p95Ms: +collected[Math.ceil(frames * 0.95) - 1].toFixed(1) });
        }
        const info = gl.getExtension('WEBGL_debug_renderer_info');
        return { gpu: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), width, height, frames, rows };
    } finally {
        shadowSize(previous.shadow);
        camera.aspect = previous.aspect;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(previous.ratio);
        renderer.setSize(size.x, size.y, false);
        post.setSize(size.x, size.y);
    }
}
