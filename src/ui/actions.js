// Ações declarativas no HTML (Etapa 5): substituem onclick/oninput/onchange/onkeydown inline.
//
//   <button data-click="approveQuest('q1', 'uid', 20, 5)">       → clique
//   <input  data-input="setStoreSearch(this.value)">              → digitação
//   <select data-change="setStoreSort(this.value)">               → mudança
//   <input  data-enter="joinElo()">                               → Enter (sem Shift)
//   <svg    data-enter="pulseEloThread(event)" data-enter-space>  → Enter ou Espaço
//
// O valor NÃO é executado como JavaScript. Um parser pequeno aceita só uma sequência de
// chamadas a funções globais (window.*) com argumentos literais ('texto', números, true,
// false, null), referências a funções (setTimeout(openX, 80)), `this`, `this.value`,
// `this.checked` e `event`; além de event.stopPropagation()/preventDefault().
// Só funções do próprio app: as do navegador (eval, open, fetch…) são recusadas, para que um texto
// de outra pessoa que escape das aspas não vire código.

const IDENT = /[A-Za-z_$][\w$]*/y;
const NUMBER = /-?\d+(?:\.\d+)?/y;
const WS = /\s*/y;

const compileCache = new Map();

function tokenize(src) {
    // Devolve uma lista de chamadas: [{ callee: ['a','b'], args: [arg...] }]
    let i = 0;
    const skip = () => { WS.lastIndex = i; WS.exec(src); i = WS.lastIndex; };
    const fail = msg => { throw new SyntaxError(`${msg} em "${src.slice(0, 80)}"`); };
    const ident = () => { IDENT.lastIndex = i; const m = IDENT.exec(src); if (!m) return null; i = IDENT.lastIndex; return m[0]; };
    const string = () => {
        const q = src[i]; if (q !== "'" && q !== '"') return undefined;
        let out = ''; i++;
        while (i < src.length && src[i] !== q) {
            if (src[i] === '\\' && i + 1 < src.length) { out += src[i + 1]; i += 2; continue; }
            out += src[i++];
        }
        if (src[i] !== q) fail('Texto sem fechar');
        i++; return { kind: 'lit', value: out };
    };
    const arg = () => {
        skip();
        const s = string(); if (s) return s;
        NUMBER.lastIndex = i; const n = NUMBER.exec(src);
        if (n) { i = NUMBER.lastIndex; return { kind: 'lit', value: Number(n[0]) }; }
        const id = ident(); if (!id) fail('Argumento inválido');
        if (id === 'true') return { kind: 'lit', value: true };
        if (id === 'false') return { kind: 'lit', value: false };
        if (id === 'null') return { kind: 'lit', value: null };
        if (id === 'undefined') return { kind: 'lit', value: undefined };
        if (id === 'event') return { kind: 'event' };
        if (id === 'this') {
            if (src[i] === '.') { i++; const prop = ident(); if (!['value', 'checked'].includes(prop)) fail('Só this.value e this.checked'); return { kind: 'thisProp', prop }; }
            return { kind: 'this' };
        }
        return { kind: 'ref', name: id }; // referência a função global (ex.: setTimeout(openX, 80))
    };
    const calls = [];
    while (true) {
        skip(); if (i >= src.length) break;
        const callee = [ident()]; if (!callee[0]) fail('Nome de função inválido');
        while (src[i] === '.' || (src[i] === '?' && src[i + 1] === '.')) { i += src[i] === '?' ? 2 : 1; const p = ident(); if (!p) fail('Nome inválido'); callee.push(p); }
        skip(); if (src[i] !== '(') fail('Esperava "("'); i++;
        const args = [];
        skip();
        if (src[i] !== ')') {
            while (true) { args.push(arg()); skip(); if (src[i] === ',') { i++; continue; } break; }
        }
        skip(); if (src[i] !== ')') fail('Esperava ")"'); i++;
        calls.push({ callee, args });
        skip(); if (src[i] === ';') { i++; continue; }
        skip(); if (i < src.length) fail('Sobrou texto');
    }
    return calls;
}

export function compileAction(src) {
    const key = String(src || '');
    if (!compileCache.has(key)) {
        if (compileCache.size > 2000) compileCache.clear();
        compileCache.set(key, tokenize(key));
    }
    return compileCache.get(key);
}

const EVENT_METHODS = new Set(['stopPropagation', 'preventDefault', 'stopImmediatePropagation']);

const appFunction = name => {
    const fn = Object.prototype.hasOwnProperty.call(window, name) ? window[name] : undefined;
    return typeof fn === 'function' && !/\{\s*\[native code\]\s*\}\s*$/.test(Function.prototype.toString.call(fn)) ? fn : null;
};

function runAction(src, el, event) {
    let calls;
    try { calls = compileAction(src); }
    catch (e) { console.warn('[Elo] Ação recusada:', e.message); return; }
    for (const { callee, args } of calls) {
        const values = args.map(a => a.kind === 'lit' ? a.value : a.kind === 'event' ? event : a.kind === 'this' ? el
            : a.kind === 'thisProp' ? el?.[a.prop] : appFunction(a.name) || undefined);
        if (callee[0] === 'event') {
            if (callee.length === 2 && EVENT_METHODS.has(callee[1])) event?.[callee[1]]?.();
            continue;
        }
        const name = callee[0] === 'window' ? callee[1] : callee[0];
        const alone = callee.length === (callee[0] === 'window' ? 2 : 1);
        // setTimeout(openX, 80): a única do navegador, e só com uma função do app.
        const fn = !alone ? null : name === 'setTimeout' ? (typeof values[0] === 'function' ? setTimeout : null) : appFunction(name);
        if (!fn) { console.warn(`[Elo] Ação sem função do app: ${callee.join('.')}`); continue; }
        try {
            const out = fn.apply(undefined, values);
            if (out && typeof out.catch === 'function') out.catch(err => console.error(`[Elo] ${callee.join('.')}:`, err));
        } catch (err) { console.error(`[Elo] ${callee.join('.')}:`, err); }
    }
}

// Mesma propagação do onclick inline: do elemento clicado para cima, até alguém parar.
function dispatch(event, attr) {
    let el = event.target instanceof Element ? event.target.closest(`[${attr}]`) : null;
    while (el) {
        runAction(el.getAttribute(attr), el, event);
        if (event.cancelBubble) break;
        el = el.parentElement?.closest(`[${attr}]`);
    }
}

let installed = false;
export function installActionDelegation() {
    if (installed) return;
    installed = true;
    document.addEventListener('click', e => dispatch(e, 'data-click'));
    document.addEventListener('input', e => dispatch(e, 'data-input'));
    document.addEventListener('change', e => dispatch(e, 'data-change'));
    document.addEventListener('keydown', e => {
        const el = e.target instanceof Element ? e.target.closest('[data-enter]') : null;
        if (!el || e.isComposing) return;
        const isEnter = e.key === 'Enter' && !e.shiftKey;
        const isSpace = e.key === ' ' && el.hasAttribute('data-enter-space');
        if (!isEnter && !isSpace) return;
        e.preventDefault();
        runAction(el.getAttribute('data-enter'), el, e);
    });
}

// ---------- Auxiliares para o que antes era código solto no onclick ----------
// Fecha um overlay quando o clique foi no fundo (não no conteúdo).
window.eloCloseIfBackdrop = (event, el) => { if (event?.target === el) el.remove(); };
window.eloRemoveById = id => document.getElementById(id)?.remove();
// Fecha o modal e, depois da animação, abre outra tela (ex.: o visualizador de fotos).
window.eloAfterModal = (fnName, delay = 80, ...args) => {
    window.closeGenericModal?.();
    setTimeout(() => appFunction(fnName)?.(...args), Number(delay) || 0);
};
// Textarea que cresce com o texto, até um limite.
window.eloAutoGrow = (el, max = 100) => { if (!el) return; el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, Number(max) || 100)}px`; };
