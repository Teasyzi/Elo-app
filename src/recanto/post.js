// Recanto: MSAA na cena HDR e alvos simples para o restante do Ultra.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const BLOOM = {
    day: { strength: 0.22, radius: 0.35, threshold: 0.96 },
    night: { strength: 0.75, radius: 0.5, threshold: 0.42 }
};
const QUAD_VERTEX = /* glsl */`
    varying vec2 vUv;
    void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0., 1.);
    }
`;

export function createPost(renderer, scene, camera) {
    if (!renderer.extensions.has('EXT_color_buffer_float')) throw new Error('O WebGL não oferece alvos HDR.');
    const sceneBuffer = new THREE.WebGLRenderTarget(1, 1, {
        type: THREE.HalfFloatType,
        samples: 4,
        depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType)
    });
    const effectsBuffer = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    const reduced = new THREE.WebGLRenderTarget(1, 1, { depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) });
    const downsample = new THREE.ShaderMaterial({
        uniforms: { tDepth: { value: sceneBuffer.depthTexture } },
        glslVersion: THREE.GLSL3,
        vertexShader: QUAD_VERTEX.replace('varying', 'out'),
        fragmentShader: /* glsl */`
            uniform sampler2D tDepth;
            void main() {
                ivec2 limit = textureSize(tDepth, 0) - 1;
                ivec2 p = ivec2(gl_FragCoord.xy) * 2;
                float a = texelFetch(tDepth, min(p, limit), 0).r;
                float b = texelFetch(tDepth, min(p + ivec2(1, 0), limit), 0).r;
                float c = texelFetch(tDepth, min(p + ivec2(0, 1), limit), 0).r;
                float d = texelFetch(tDepth, min(p + ivec2(1, 1), limit), 0).r;
                gl_FragDepth = min(min(a, b), min(c, d));
            }
        `,
        depthFunc: THREE.AlwaysDepth,
        colorWrite: false
    });
    const ao = new GTAOPass(scene, camera, 1, 1, { depthTexture: sceneBuffer.depthTexture });
    ao.updateGtaoMaterial({ radius: 1.4, distanceExponent: 1.2, thickness: 3, scale: 1.4, samples: 8, distanceFallOff: 1 });
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 8 });
    ao.output = GTAOPass.OUTPUT.Off;
    const composite = new THREE.ShaderMaterial({
        uniforms: {
            tColor: { value: sceneBuffer.texture }, tOcclusion: { value: ao.pdRenderTarget.texture },
            intensity: { value: 0.85 }
        },
        vertexShader: QUAD_VERTEX,
        fragmentShader: /* glsl */`
            varying vec2 vUv;
            uniform sampler2D tColor, tOcclusion;
            uniform float intensity;
            void main() {
                vec4 color = texture2D(tColor, vUv);
                vec3 light = mix(vec3(1.), texture2D(tOcclusion, vUv).rgb, intensity);
                gl_FragColor = vec4(color.rgb * light, color.a);
            }
        `,
        toneMapped: false,
        depthTest: false,
        depthWrite: false
    });
    const quad = new FullScreenQuad(composite);
    const bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), BLOOM.day.strength, BLOOM.day.radius, BLOOM.day.threshold);
    bloom.renderToScreen = false;
    const output = new OutputPass();
    // Mantém o tone mapping e a conversão sRGB do three.js, com acabamento no mesmo shader.
    output.material.fragmentShader = output.material.fragmentShader.replace(/\}\s*$/, /* glsl */`
        float luma = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        vec3 color = (mix(vec3(luma), gl_FragColor.rgb, 1.1) - 0.5) * 1.05 + 0.5;
        vec2 d = vUv - 0.5;
        gl_FragColor.rgb = clamp(color * (1.0 - 0.32 * dot(d, d)), 0.0, 1.0);
    }`);
    output.renderToScreen = true;

    let aoScale = 1, glow = true, night = null;
    let width = 1, height = 1;
    const setSize = (w, h) => {
        width = Math.max(1, Math.floor(w * renderer.getPixelRatio()));
        height = Math.max(1, Math.floor(h * renderer.getPixelRatio()));
        sceneBuffer.setSize(width, height);
        effectsBuffer.setSize(width, height);
        bloom.setSize(Math.max(1, width / 2), Math.max(1, height / 2));
        const aw = Math.max(1, Math.ceil(width * aoScale)), ah = Math.max(1, Math.ceil(height * aoScale));
        ao.setSize(aw, ah);
        reduced.setSize(aoScale === 0.5 ? aw : 1, aoScale === 0.5 ? ah : 1);
    };
    const configure = ({ samples = 4, aoScale: scale = 1, occlusion = true, bloom: enabled = true } = {}) => {
        if (sceneBuffer.samples !== samples) {
            sceneBuffer.samples = samples;
            sceneBuffer.dispose();
        }
        aoScale = occlusion ? scale : 0;
        glow = enabled;
        sceneBuffer.resolveDepthBuffer = aoScale > 0;
        const size = renderer.getSize(new THREE.Vector2());
        setSize(size.x, size.y);
    };
    return {
        render() {
            const target = renderer.getRenderTarget();
            const autoClear = renderer.autoClear;
            try {
                renderer.setRenderTarget(sceneBuffer);
                renderer.autoClear = true;
                renderer.render(scene, camera);
                if (aoScale > 0) {
                    if (aoScale < 1) {
                        renderer.setRenderTarget(reduced);
                        quad.material = downsample;
                        quad.render(renderer);
                    }
                    const depth = aoScale < 1 ? reduced.depthTexture : sceneBuffer.depthTexture;
                    ao.gtaoMaterial.uniforms.tDepth.value = depth;
                    ao.pdMaterial.uniforms.tDepth.value = depth;
                    ao.render(renderer, null, sceneBuffer);
                }
                let result = sceneBuffer;
                if (glow || aoScale > 0) {
                    renderer.setRenderTarget(effectsBuffer);
                    composite.uniforms.intensity.value = aoScale ? 0.85 : 0;
                    if (!aoScale) composite.uniforms.tOcclusion.value = sceneBuffer.texture;
                    else composite.uniforms.tOcclusion.value = ao.pdRenderTarget.texture;
                    quad.material = composite;
                    quad.render(renderer);
                    if (glow) bloom.render(renderer, null, effectsBuffer);
                    result = effectsBuffer;
                }
                output.render(renderer, null, result);
            } finally {
                renderer.autoClear = autoClear;
                renderer.setRenderTarget(target);
            }
        },
        setSize,
        configure,
        setNight(on) {
            if (on === night) return;
            night = on;
            Object.assign(bloom, on ? BLOOM.night : BLOOM.day);
        },
        dispose() {
            sceneBuffer.dispose();
            effectsBuffer.dispose();
            reduced.dispose();
            ao.gtaoMaterial.dispose();
            ao.blendMaterial.dispose();
            ao.dispose();
            bloom.dispose();
            output.dispose();
            quad.dispose();
            composite.dispose();
            downsample.dispose();
        }
    };
}
