// Elo V36.12.1 · Celestial V2: buraco negro em WebGL, leve e adaptativo.
//
// Substitui as 6 implementações antigas (≈50 elementos DOM + animações CSS com blur)
// por um único canvas pequeno ao redor do buraco negro:
//  - lente gravitacional real (lente pontual + arraste de referencial) sobre um campo de estrelas;
//  - disco de acreção inclinado com rotação kepleriana, beaming Doppler e imagem
//    lenteada da parte de trás do disco passando por cima e por baixo da sombra;
//  - ao tocar: o disco aquece, matéria espirala para dentro e uma onda gravitacional se espalha.
// Desempenho: resolução e FPS por nível de aparelho, ajuste automático se o aparelho engasgar,
// pausa com app em segundo plano/aba oculta, quadro estático com "reduzir movimento"
// e fallback em Canvas 2D sem WebGL.

const VERSION = '36.12.1';
if (!window.__eloCelestialV2) {
  window.__eloCelestialV2 = true;

  const TIERS = {
    1: { name: 'leve', scale: 0.55, fps: 30, octaves: 2, starLayers: 1 },
    2: { name: 'médio', scale: 0.8, fps: 45, octaves: 3, starLayers: 2 },
    3: { name: 'alto', scale: 1.0, fps: 60, octaves: 4, starLayers: 3 },
  };
  const MIN_SCALE = 0.35;
  const HALF = 5.0; // metade do quadrado do canvas, em raios da sombra

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  function detectTier() {
    const cores = Number(navigator.hardwareConcurrency || 4);
    const memory = Number(navigator.deviceMemory || 4);
    if (window.ELO_FLUIDITY?.lowEnd || navigator.connection?.saveData || cores <= 4 || memory <= 3) return 1;
    if (cores <= 6 || memory <= 4) return 2;
    return 3;
  }

  const style = document.createElement('style');
  style.textContent = `
#elo-theme-fx.fx-blackhole{background:none!important}
#elo-theme-fx .elo-celestial-v2{position:absolute;pointer-events:none;contain:strict}
#elo-theme-fx .elo-celestial-v2 canvas{display:block;width:100%;height:100%}
#elo-theme-fx .elo-celestial-hit{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);border:0;border-radius:50%;background:transparent;pointer-events:auto;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
#elo-theme-fx .elo-celestial-hit:focus-visible{outline:2px solid rgba(180,150,255,.7);outline-offset:2px}
`;
  document.head.appendChild(style);

  // ---------- Shader ----------
  const VERT = 'attribute vec2 aPos;void main(){gl_Position=vec4(aPos,0.,1.);}';
  const frag = (octaves, starLayers) => `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
#define OCT ${octaves}
#define STAR_LAYERS ${starLayers}
uniform vec2 uRes;
uniform float uHalf;
uniform float uTime;
uniform float uFeed;
uniform float uWave;
uniform float uSpinA;
uniform float uSpinB;
uniform float uSpinMix;

float hash(vec2 p){p=fract(p*vec2(234.34,435.345));p+=dot(p,p+34.23);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<OCT;i++){v+=a*noise(p);p=p*2.07+vec2(13.1,7.7);a*=.5;}return v;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}

vec3 starField(vec2 p){
  vec3 col=vec3(0.);
  for(int l=0;l<STAR_LAYERS;l++){
    float fl=float(l);
    vec2 g=p*(3.0+fl*2.4)+fl*11.3;
    vec2 id=floor(g),f=fract(g)-.5;
    float h=hash(id);
    if(h>.84){
      vec2 o=(vec2(hash(id+1.7),hash(id+4.1))-.5)*.6;
      float d=length(f-o);
      float tw=.65+.35*sin(uTime*(.8+h*2.4)+h*60.);
      float b=exp(-d*d*(220.-fl*50.))*tw*(.45+(h-.84)*5.);
      col+=b*mix(vec3(.62,.74,1.),vec3(1.,.86,.66),hash(id+9.2));
    }
  }
  return col;
}

// Turbulência do disco com rotação kepleriana (cada raio gira numa velocidade).
// Duas fases defasadas evitam que o cisalhamento enrole a textura para sempre.
float diskTurb(float rho,float phi,float spin){
  float omega=pow(1.45/rho,1.5);
  vec2 q=rot(-spin*omega)*vec2(cos(phi),sin(phi))*rho;
  return fbm(q*1.35+vec2(rho*.4,0.));
}

vec3 diskEmission(float rho,float phi,float bright){
  float rin=1.45,rout=4.6;
  if(rho<rin*.9||rho>rout)return vec3(0.);
  float t=clamp((rho-rin)/(rout-rin),0.,1.);
  float prof=smoothstep(0.,.07,t)*pow(1.-t,1.7);
  float turb=mix(diskTurb(rho,phi,uSpinA),diskTurb(rho,phi,uSpinB),uSpinMix);
  float rings=.62+.38*sin(rho*9.+turb*6.);
  float I=prof*(.35+1.05*turb)*rings*bright;
  float D=1./(1.-.5*cos(phi));          // beaming Doppler: lado que se aproxima (direita) mais brilhante
  I*=min(D*D*D,4.);
  vec3 c=mix(vec3(1.,.95,.86),vec3(1.,.62,.24),smoothstep(0.,.35,t));
  c=mix(c,vec3(.72,.2,.07),smoothstep(.35,1.,t));
  c=mix(c,c*vec3(.82,.95,1.3),clamp(D-1.,0.,1.));
  c=mix(c,c*vec3(1.1,.7,.5),clamp(1.-D,0.,1.)*1.4);
  return c*I;
}

void main(){
  vec2 p=((gl_FragCoord.xy/uRes)*2.-1.)*uHalf;   // unidades = raio da sombra, y para cima
  float r=length(p);
  float feed=uFeed;
  vec2 dir=p/max(r,1e-4);

  // Lente pontual (raio de Einstein) + arraste de referencial que gira as estrelas próximas.
  float thetaE=1.75+.45*feed;
  vec2 src=p*(1.-thetaE*thetaE/max(r*r,1e-4));
  src=rot((.3+2.4*feed)*pow(1./max(r,1.),1.5))*src;
  if(uWave>=0.){
    float front=1.+uWave*4.2;
    src+=dir*exp(-pow((r-front)*2.2,2.))*exp(-uWave*.9)*.4;
  }
  vec3 col=starField(src)*.8;
  col+=vec3(.2,.1,.42)*pow(fbm(src*.45+3.),2.)*.45+vec3(.05,.18,.32)*pow(fbm(src*.6-5.),3.)*.4;

  // Disco inclinado: metade de baixo passa na frente da sombra, a de cima fica atrás.
  vec2 q=rot(-.21)*p;
  float ci=.2;
  float rho=length(vec2(q.x,q.y/ci));
  float phi=atan(q.y/ci,q.x);
  float bright=1.+1.8*feed;
  vec3 disk=diskEmission(rho,phi,bright);
  float near=step(q.y,0.);

  // Imagem lenteada da parte de trás do disco: arco sobre a sombra e arco fino por baixo.
  float phiL=acos(clamp(q.x/max(r,1e-3),-1.,1.));
  float up=q.y/max(r,1e-3);
  vec3 arc=diskEmission(1.45+(r-1.03)*2.6,phiL,bright)*smoothstep(-.25,.65,up)*.9
          +diskEmission(1.45+(r-1.03)*4.8,phiL,bright)*smoothstep(-.25,.65,-up)*.38;
  arc*=step(1.,r);

  col+=disk*(1.-near)+arc;
  float shadow=smoothstep(1.035,.965,r);
  col*=1.-shadow;
  col+=vec3(1.,.9,.76)*exp(-pow((r-1.04)*26.,2.))*(.75+.9*feed)*(.75+.35*cos(phiL));
  col+=disk*near;

  // Ao alimentar: braços de matéria espiralando para dentro (espaguetificação ao longo da espiral).
  if(feed>.001){
    vec2 qs=vec2(q.x,q.y/.42);
    float rs2=length(qs);
    float s=atan(qs.y,qs.x)+2.4*log(max(rs2,1e-3))-uTime*3.2;
    float arm=pow(.5+.5*cos(s*3.),22.);
    col+=vec3(1.,.72,.42)*arm*smoothstep(1.,1.45,rs2)*smoothstep(HALF_F,2.,rs2)*feed*1.3;
  }
  col+=vec3(.36,.2,.78)*exp(-r*.9)*.22*(1.+feed)*(1.-shadow);

  col=1.-exp(-col*1.25);
  float edge=smoothstep(uHalf,uHalf*.55,r);
  float lum=max(col.r,max(col.g,col.b));
  gl_FragColor=vec4(col*edge,max(shadow,lum)*edge);   // alfa pré-multiplicado
}`.replace('HALF_F', HALF.toFixed(1));

  // ---------- Estado ----------
  const state = {
    fx: null, wrap: null, canvas: null, hit: null,
    gl: null, prog: null, uni: null, mode: 'none',
    tier: detectTier(), scale: 1, fps: 30,
    raf: 0, last: 0, start: performance.now(), frameCount: 0,
    spin: 0, feedStart: -1, slow: 0, sampled: 0, hiddenTimer: 0,
    sizeCss: 0, rs: 20,
  };
  const cfg = () => TIERS[state.tier];
  state.scale = cfg().scale;
  state.fps = cfg().fps;

  function layout() {
    if (!state.wrap) return;
    const w = window.innerWidth, h = window.innerHeight;
    const rs = Math.max(16, Math.min(34, Math.min(w, h) * 0.05));
    const size = Math.round(rs * HALF * 2);
    const header = document.getElementById('main-header');
    const headerBottom = header && !header.classList.contains('hidden') ? Math.max(0, header.getBoundingClientRect().bottom) : 0;
    const cx = w - 12 - size * 0.36;
    const cy = Math.max(headerBottom, 8) + rs * 4.6;
    Object.assign(state.wrap.style, { width: `${size}px`, height: `${size}px`, left: `${Math.round(cx - size / 2)}px`, top: `${Math.round(cy - size / 2)}px` });
    state.hit.style.width = state.hit.style.height = `${Math.round(rs * 3.2)}px`;
    state.sizeCss = size;
    state.rs = rs;
    resizeCanvas();
  }

  function resizeCanvas() {
    if (!state.canvas || !state.sizeCss) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const px = Math.max(48, Math.round(state.sizeCss * dpr * state.scale));
    if (state.canvas.width !== px) { state.canvas.width = px; state.canvas.height = px; }
    if (state.mode === '2d') draw2d();
    else if (state.mode === 'gl' && !isAnimating()) drawGl(performance.now());
  }

  // ---------- WebGL ----------
  function initGl() {
    const gl = state.canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
    if (!gl) return false;
    const compile = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('[Elo Celestial] shader:', gl.getShaderInfoLog(s)); return null; }
      return s;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT), fs = compile(gl.FRAGMENT_SHADER, frag(cfg().octaves, cfg().starLayers));
    if (!vs || !fs) return false;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('[Elo Celestial] link:', gl.getProgramInfoLog(prog)); return false; }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = n => gl.getUniformLocation(prog, n);
    state.uni = { res: u('uRes'), half: u('uHalf'), time: u('uTime'), feed: u('uFeed'), wave: u('uWave'), spinA: u('uSpinA'), spinB: u('uSpinB'), spinMix: u('uSpinMix') };
    state.gl = gl; state.prog = prog; state.mode = 'gl';
    return true;
  }

  function feedLevel(now) {
    if (state.feedStart < 0) return { feed: 0, wave: -1 };
    const t = (now - state.feedStart) / 1000;
    if (t > 4.6) { state.feedStart = -1; return { feed: 0, wave: -1 }; }
    const ease = x => x * x * (3 - 2 * x);
    const feed = t < 0.5 ? ease(t / 0.5) : t < 2.6 ? 1 : Math.max(0, 1 - ease((t - 2.6) / 2));
    return { feed, wave: t < 3.5 ? t : -1 };
  }

  function drawGl(now, feedInfo = feedLevel(now)) {
    const gl = state.gl; if (!gl || gl.isContextLost()) return;
    const w = state.canvas.width, h = state.canvas.height;
    gl.viewport(0, 0, w, h);
    const period = 40, phase = state.spin / period;
    const time = ((now - state.start) / 1000) % 600;
    gl.uniform2f(state.uni.res, w, h);
    gl.uniform1f(state.uni.half, HALF);
    gl.uniform1f(state.uni.time, time);
    gl.uniform1f(state.uni.feed, feedInfo.feed);
    gl.uniform1f(state.uni.wave, feedInfo.wave);
    gl.uniform1f(state.uni.spinA, (state.spin % period));
    gl.uniform1f(state.uni.spinB, ((state.spin + period / 2) % period));
    gl.uniform1f(state.uni.spinMix, Math.abs(2 * (phase % 1) - 1));
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // ---------- Fallback 2D (sem WebGL): desenho estático e barato ----------
  function draw2d(feed = 0) {
    const ctx = state.canvas.getContext('2d'); if (!ctx) return;
    const s = state.canvas.width, c = s / 2, u = s / (HALF * 2);
    ctx.clearRect(0, 0, s, s);
    const glow = ctx.createRadialGradient(c, c, u, c, c, u * HALF);
    glow.addColorStop(0, `rgba(120,70,220,${0.28 + feed * 0.2})`); glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, s, s);
    ctx.save(); ctx.translate(c, c); ctx.rotate(0.21); ctx.scale(1, 0.2);
    const disk = ctx.createRadialGradient(0, 0, u * 1.4, 0, 0, u * 4.6);
    disk.addColorStop(0, `rgba(255,240,215,${0.95})`); disk.addColorStop(0.35, 'rgba(255,150,60,.75)'); disk.addColorStop(1, 'rgba(160,40,10,0)');
    ctx.fillStyle = disk; ctx.beginPath(); ctx.arc(0, 0, u * 4.6, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.strokeStyle = 'rgba(255,220,170,.8)'; ctx.lineWidth = u * 0.45;
    ctx.beginPath(); ctx.arc(c, c, u * 1.35, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(c, c, u, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,235,200,.85)'; ctx.lineWidth = Math.max(1, u * 0.06);
    ctx.beginPath(); ctx.arc(c, c, u * 1.04, 0, Math.PI * 2); ctx.stroke();
  }

  // ---------- Loop ----------
  const isAnimating = () => state.mode === 'gl' && !reducedMotion?.matches;
  const busy = () => document.body?.classList.contains('elo-ui-busy') || document.body?.classList.contains('elo-input-active')
    || ['profile-modal', 'generic-modal'].some(id => { const m = document.getElementById(id); return m && !m.classList.contains('hidden'); });
  const layerVisible = () => !!state.fx?.isConnected && state.fx.getClientRects().length > 0;

  function frame(now) {
    state.raf = 0;
    if (!state.fx || document.hidden || !isAnimating()) return;
    if (++state.frameCount % 30 === 0 && !layerVisible()) { waitUntilVisible(); return; }
    const budget = 1000 / state.fps * (busy() ? 2.5 : 1);
    const elapsed = now - state.last;
    if (elapsed < budget - 1.5) { state.raf = requestAnimationFrame(frame); return; }
    const dt = Math.min(0.1, elapsed / 1000);
    state.last = now;
    adaptQuality(elapsed, budget);
    const info = feedLevel(now);
    state.spin += dt * (0.55 + 1.9 * info.feed);
    drawGl(now, info);
    state.raf = requestAnimationFrame(frame);
  }

  // Se os quadros chegam bem atrasados com frequência, reduz a resolução do canvas.
  function adaptQuality(elapsed, budget) {
    state.sampled++;
    if (elapsed > budget * 1.6 && elapsed < 400) state.slow++;
    if (state.sampled < 90) return;
    if (state.slow > 30 && state.scale > MIN_SCALE) {
      state.scale = Math.max(MIN_SCALE, state.scale * 0.8);
      if (state.scale === MIN_SCALE && state.fps > 24) state.fps = 24;
      resizeCanvas();
    }
    state.sampled = 0; state.slow = 0;
  }

  function startLoop() {
    clearTimeout(state.hiddenTimer);
    if (!isAnimating()) { if (state.mode === 'gl') drawGl(performance.now(), { feed: 0, wave: -1 }); return; }
    if (!state.raf && !document.hidden) { state.last = performance.now() - 1000; state.raf = requestAnimationFrame(frame); }
  }
  function stopLoop() { if (state.raf) cancelAnimationFrame(state.raf); state.raf = 0; }
  function waitUntilVisible() {
    stopLoop(); clearTimeout(state.hiddenTimer);
    state.hiddenTimer = setTimeout(() => { if (!state.fx) return; layerVisible() ? startLoop() : waitUntilVisible(); }, 800);
  }

  // ---------- Interação ----------
  function feedBlackHole(event) {
    event?.preventDefault?.(); event?.stopPropagation?.();
    if (!state.fx) return false;
    const now = performance.now();
    if (state.feedStart >= 0 && now - state.feedStart < 3000) return false;
    if (state.mode === '2d' || reducedMotion?.matches) {
      if (state.mode === '2d') { draw2d(1); setTimeout(() => state.mode === '2d' && draw2d(0), 900); }
      return true;
    }
    state.feedStart = now;
    startLoop();
    try { navigator.vibrate?.(12); } catch (_) {}
    return true;
  }
  window.reactCelestialBlackHole = feedBlackHole;

  // ---------- Montagem ----------
  function mount(fx) {
    if (!fx || state.fx === fx) return;
    unmount();
    fx.textContent = '';
    const wrap = document.createElement('div'); wrap.className = 'elo-celestial-v2';
    const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true');
    const hit = document.createElement('button');
    hit.type = 'button'; hit.className = 'elo-celestial-hit'; hit.setAttribute('aria-label', 'Alimentar o buraco negro');
    hit.addEventListener('click', feedBlackHole);
    wrap.append(canvas, hit); fx.appendChild(wrap);
    Object.assign(state, { fx, wrap, canvas, hit, mode: 'none', gl: null });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); stopLoop(); state.mode = 'none'; });
    canvas.addEventListener('webglcontextrestored', () => { if (initGl()) { resizeCanvas(); startLoop(); } });
    let ok = false;
    try { ok = initGl(); } catch (err) { console.warn('[Elo Celestial] WebGL indisponível', err); }
    if (!ok) state.mode = '2d';
    layout();
    startLoop();
    window.ELO_CELESTIAL = { version: VERSION, mode: state.mode, tier: cfg().name, get scale() { return state.scale; }, get fps() { return state.fps; } };
  }

  function unmount() {
    stopLoop(); clearTimeout(state.hiddenTimer);
    const ext = state.gl?.getExtension?.('WEBGL_lose_context');
    try { ext?.loseContext(); } catch (_) {}
    state.wrap?.remove();
    Object.assign(state, { fx: null, wrap: null, canvas: null, hit: null, gl: null, prog: null, mode: 'none', feedStart: -1 });
  }

  const currentFx = () => { const fx = document.getElementById('elo-theme-fx'); return fx?.classList.contains('fx-blackhole') ? fx : null; };
  function sync() { const fx = currentFx(); if (fx) mount(fx); else if (state.fx) unmount(); }

  window.addEventListener('elo:celestial-fx', e => mount(e.detail?.fx || currentFx()));
  let resizeTimer = 0;
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(layout, 150); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopLoop(); else if (state.fx) startLoop(); });
  reducedMotion?.addEventListener?.('change', () => { stopLoop(); startLoop(); });
  const boot = () => {
    // Só filhos diretos do body: o app recria #elo-theme-fx a cada troca de tema.
    new MutationObserver(sync).observe(document.body, { childList: true });
    // O cabeçalho aparece depois do login e muda a posição ideal.
    const header = document.getElementById('main-header');
    if (header) new MutationObserver(() => state.fx && layout()).observe(header, { attributes: true, attributeFilter: ['class'] });
    sync();
  };
  if (document.body) boot(); else document.addEventListener('DOMContentLoaded', boot, { once: true });
  console.info(`[Elo] V${VERSION} · Celestial V2 carregado (nível ${cfg().name}).`);
}
