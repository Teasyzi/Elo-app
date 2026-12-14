const MARGIN = 8;
const GAP = 6;
const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max));
let savedPosition;

export function attachLiveBubble({ root, hud, button, card, toggle, dismiss }) {
    let drag, suppressClick = false;
    const bounds = () => ({
        x: Math.max(0, root.clientWidth - button.offsetWidth - MARGIN * 2),
        y: Math.max(0, root.clientHeight - button.offsetHeight - MARGIN * 2)
    });
    function layout() {
        if (hud.hidden || !button.offsetWidth) return;
        if (savedPosition) {
            const limit = bounds();
            hud.style.left = MARGIN + savedPosition.x * limit.x + 'px';
            hud.style.top = MARGIN + savedPosition.y * limit.y + 'px';
            hud.style.right = 'auto';
        }
        if (card.hidden) return;
        const left = hud.offsetLeft, top = hud.offsetTop;
        const below = root.clientHeight - top - button.offsetHeight - GAP - MARGIN;
        const above = top - GAP - MARGIN;
        const openAbove = card.scrollHeight > below && above > below;
        card.classList.toggle('opens-above', openAbove);
        card.style.maxHeight = Math.max(0, openAbove ? above : below) + 'px';
        card.style.left = clamp(left + button.offsetWidth - card.offsetWidth, MARGIN,
            root.clientWidth - card.offsetWidth - MARGIN) - left + 'px';
    }
    function start(event) {
        if (drag || event.button !== 0 || !event.isPrimary) return;
        suppressClick = false;
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: hud.offsetLeft, top: hud.offsetTop };
        button.setPointerCapture(event.pointerId);
    }
    function move(event) {
        if (event.pointerId !== drag?.id) return;
        const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
        if (!suppressClick && Math.hypot(dx, dy) < 7) return;
        suppressClick = true;
        dismiss();
        const limit = bounds();
        savedPosition = {
            x: limit.x ? clamp((drag.left + dx - MARGIN) / limit.x, 0, 1) : 0,
            y: limit.y ? clamp((drag.top + dy - MARGIN) / limit.y, 0, 1) : 0
        };
        layout();
    }
    function finish(event) {
        if (event.pointerId === drag?.id) drag = null;
    }
    function click(event) {
        if (event.detail && suppressClick) return;
        toggle();
    }
    function outside(event) { if (!hud.contains(event.target)) dismiss(); }
    function escape(event) {
        if (event.key !== 'Escape' || card.hidden) return;
        event.preventDefault();
        event.stopPropagation();
        dismiss();
        button.focus({ preventScroll: true });
    }
    const events = new AbortController();
    const options = { signal: events.signal };
    const capture = { ...options, capture: true };
    button.addEventListener('pointerdown', start, options);
    window.addEventListener('pointermove', move, capture);
    window.addEventListener('pointerup', finish, capture);
    window.addEventListener('pointercancel', finish, capture);
    window.addEventListener('blur', () => { drag = null; }, options);
    button.addEventListener('click', click, options);
    root.addEventListener('pointerdown', outside, capture);
    window.addEventListener('keydown', escape, capture);
    const resize = new ResizeObserver(layout);
    resize.observe(root);
    return { layout, dispose() { events.abort(); resize.disconnect(); } };
}
