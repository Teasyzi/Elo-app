// Código e link de convite do Elo.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

// Código do Elo: o fluxo principal não depende mais do link.
// Também aceitamos um link inteiro colado no campo por compatibilidade.
export const normalizeEloJoinCode = (value = '') => {
    let raw = String(value || '').trim();

    try {
        if (/^https?:\/\//i.test(raw)) {
            const parsed = new URL(raw);
            raw = parsed.searchParams.get('join') || '';
        }
    } catch (_) {}

    // Os Elos atuais usam exatamente 4 dígitos.
    return raw.replace(/\D/g, '').slice(0, 4);
};

window.normalizeEloCodeInput = input => {
    if (!input) return;
    const normalized = normalizeEloJoinCode(input.value);
    if (input.value !== normalized) input.value = normalized;
};

export const inviteCode = normalizeEloJoinCode(
    new URLSearchParams(window.location.search).get('join') || ''
);

export const getInviteUrl = (code = coupleId) => {
    if (!code) return window.location.href;
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('join', code);
    return url.toString();
};

export const updateInviteUI = () => {
    const banner = document.getElementById('invite-banner');
    const text = document.getElementById('invite-banner-text');
    if (!banner) return;
    if (inviteCode) {
        banner.classList.remove('hidden');
        if (text) text.textContent = `Código ${inviteCode}. Entre com Google e, se o Elo estiver disponível, você será conectado automaticamente.`;
        const codeInput = document.getElementById('elo-code');
        if (codeInput) codeInput.value = inviteCode;
    } else {
        banner.classList.add('hidden');
    }
};
