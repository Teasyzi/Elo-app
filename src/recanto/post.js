// Recanto do Elo: pós-processamento do nível Ultra (carregado só quando alguém escolhe Ultra).
// Ordem: cena (MSAA ×4, HDR) → oclusão de ambiente (GTAO) → brilho (bloom) → tom de cor + sRGB → acabamento.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// Dia: só o que já passa do branco (moedas, água ao sol) brilha de leve.
// Noite: lampiões, vagalumes e o portal ganham halo.
const BLOOM = {
    day: { strength: 0.22, radius: 0.35, threshold: 0.96 },
    night: { strength: 0.75, radius: 0.5, threshold: 0.42 }
};

// Acabamento de cor (depois do sRGB): um pouco mais de saturação e contraste, vinheta leve.
const GRADE = {
    uniforms: { tDiffuse: { value: null }, saturation: { value: 1.1 }, contrast: { value: 1.05 }, vignette: { value: 0.32 } },
    vertexShader: 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: [
        'uniform sampler2D tDiffuse;',
        'uniform float saturation, contrast, vignette;',
        'varying vec2 vUv;',
        'void main() {',
        '    vec4 c = texture2D(tDiffuse, vUv);',
        '    float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));',
        '    vec3 col = mix(vec3(l), c.rgb, saturation);',
        '    col = (col - 0.5) * contrast + 0.5;',
        '    vec2 d = vUv - 0.5;',
        '    col *= 1.0 - vignette * dot(d, d);',
        '    gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);',
        '}'
    ].join('\n')
};

export function createPost(renderer, scene, camera) {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    // A profundidade do desenho principal vai junto no alvo: a oclusão reaproveita (sem desenhar a cena de novo).
    const depth = new THREE.DepthTexture(size.x, size.y);
    depth.type = THREE.UnsignedIntType;
    const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4, depthTexture: depth });
    const composer = new EffectComposer(renderer, target);

    // Normais reconstruídas da profundidade (o mundo é low-poly: fica igual). Precisa da resolução cheia,
    // porque o shader lê a profundidade pelo tamanho do próprio alvo.
    const ao = new GTAOPass(scene, camera, size.x, size.y, { depthTexture: depth });
    ao.updateGtaoMaterial({ radius: 1.4, distanceExponent: 1.2, thickness: 3, scale: 1.4, samples: 8, distanceFallOff: 1 });
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 8 });
    ao.blendIntensity = 0.85;
    // O compositor alterna entre dois alvos (cada um com a sua profundidade): usa a do quadro atual.
    const aoRender = ao.render.bind(ao);
    ao.render = (r, write, read, dt, mask) => {
        ao.gtaoMaterial.uniforms.tDepth.value = read.depthTexture;
        ao.pdMaterial.uniforms.tDepth.value = read.depthTexture;
        ao.depthRenderMaterial.uniforms.tDepth.value = read.depthTexture;
        aoRender(r, write, read, dt, mask);
    };

    const bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), BLOOM.day.strength, BLOOM.day.radius, BLOOM.day.threshold);

    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(ao);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    const grade = new ShaderPass(GRADE);
    composer.addPass(grade);

    let night = null;
    return {
        render: () => composer.render(),
        setSize(w, h) {
            composer.setPixelRatio(renderer.getPixelRatio());
            composer.setSize(w, h);
        },
        setNight(on) {
            if (on === night) return;
            night = on;
            const b = on ? BLOOM.night : BLOOM.day;
            bloom.strength = b.strength;
            bloom.radius = b.radius;
            bloom.threshold = b.threshold;
        },
        debug: { composer, ao, bloom, grade },
        dispose() {
            composer.passes.forEach(p => p.dispose?.());
            composer.dispose();
            target.dispose();
        }
    };
}
