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

    // S2 · Convites novos: 6 letras/números (sem I, O, 0, 1). Elos antigos: 4 dígitos.
    const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (/^\d{1,4}$/.test(cleaned)) return cleaned;
    return cleaned.slice(0, 6);
};
export const isValidEloJoinCode = code => /^\d{4}$/.test(code) || /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/.test(code);

// Código que o casal compartilha: o convite de 6 caracteres (Elos novos) ou o próprio ID
// de 4 dígitos (Elos antigos). Elos novos têm ID aleatório, que não serve como convite.
export const myEloInviteCode = () => coupleData?.inviteCode || (/^\d{4}$/.test(String(coupleId || '')) ? String(coupleId) : '');
export const myEloInviteExpired = () => !!coupleData?.inviteExpiresAt && Number(coupleData.inviteExpiresAt) < Date.now();

window.normalizeEloCodeInput = input => {
    if (!input) return;
    const normalized = normalizeEloJoinCode(input.value);
    if (input.value !== normalized) input.value = normalized;
};

export const inviteCode = normalizeEloJoinCode(
    new URLSearchParams(window.location.search).get('join') || ''
);

export const getInviteUrl = (code = myEloInviteCode()) => {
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
