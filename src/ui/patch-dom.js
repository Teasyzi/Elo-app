// Atualiza a aba aberta mexendo só no que mudou. Trocar o innerHTML inteiro recriava as
// imagens e reiniciava animações a cada moeda ou missão, e a tela piscava.

// Atributos que o app põe nas imagens depois do render (src/ui/fluidity.js).
const TUNED = new Set(['data-elo-fluid-image', 'decoding', 'loading']);

const sameKind = (a, b) => a.nodeType === b.nodeType && a.nodeName === b.nodeName && (a.id || '') === (b.id || '');

function patchAttributes(el, next) {
    for (const { name, value, namespaceURI } of [...next.attributes]) {
        if (el.getAttribute(name) === value) continue;
        if (namespaceURI) el.setAttributeNS(namespaceURI, name, value); else el.setAttribute(name, value);
    }
    for (const { name } of [...el.attributes]) {
        if (!next.hasAttribute(name) && !(el.nodeName === 'IMG' && TUNED.has(name))) el.removeAttribute(name);
    }
    // O campo em uso fica com o que a pessoa está digitando.
    if (el === document.activeElement) return;
    if (el.nodeName === 'INPUT') {
        if (el.type !== 'file' && el.value !== next.value) el.value = next.value;
        if (el.checked !== next.checked) el.checked = next.checked;
    } else if (el.nodeName === 'OPTION' && el.selected !== next.selected) el.selected = next.selected;
}

function patchNode(node, next) {
    if (node.nodeType !== Node.ELEMENT_NODE) {
        if (node.nodeValue !== next.nodeValue) node.nodeValue = next.nodeValue;
        return;
    }
    patchAttributes(node, next);
    patchChildren(node, next);
    if (node.nodeName === 'TEXTAREA' && node !== document.activeElement && node.value !== next.value) node.value = next.value;
}

function patchChildren(parent, nextParent) {
    let node = parent.firstChild;
    for (const next of [...nextParent.childNodes]) {
        if (!node) { parent.appendChild(next); continue; }
        const following = node.nextSibling;
        if (sameKind(node, next)) patchNode(node, next); else parent.replaceChild(next, node);
        node = following;
    }
    while (node) { const following = node.nextSibling; node.remove(); node = following; }
}

export function patchHTML(parent, html) {
    const template = document.createElement('template');
    template.innerHTML = html;
    patchChildren(parent, document.importNode(template.content, true));
}
