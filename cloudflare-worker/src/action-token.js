// Tokens HMAC para ações do Worker. O tipo do bilhete do Recanto é obrigatório na sala.
const bytes = text => new TextEncoder().encode(text);
const encode = values => btoa(String.fromCharCode(...values)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const decode = part => Uint8Array.from(
    atob(part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=')),
    ch => ch.charCodeAt(0)
);

export function serviceAccount(env) {
    if (!env.FIREBASE_SERVICE_ACCOUNT_JSON) throw new Error('Secret FIREBASE_SERVICE_ACCOUNT_JSON não configurado');
    const account = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
    if (!account.client_email || !account.private_key) throw new Error('Service Account inválida');
    return account;
}

async function hmacKey(env) {
    const digest = await crypto.subtle.digest('SHA-256', bytes(serviceAccount(env).private_key));
    return crypto.subtle.importKey('raw', digest, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function signActionToken(env, payload) {
    const body = encode(bytes(JSON.stringify(payload)));
    const signature = await crypto.subtle.sign('HMAC', await hmacKey(env), bytes(body));
    return body + '.' + encode(new Uint8Array(signature));
}

export async function verifyActionToken(env, token, kind = null, now = Date.now()) {
    const parts = typeof token === 'string' && token.length < 8192 && token.split('.');
    if (parts?.length !== 2) throw new Error('Token de ação inválido');
    const [body, signature] = parts;
    const ok = await crypto.subtle.verify('HMAC', await hmacKey(env), decode(signature), bytes(body));
    if (!ok) throw new Error('Assinatura da ação inválida');
    const payload = JSON.parse(new TextDecoder().decode(decode(body)));
    if (!Number.isFinite(payload?.exp) || now >= payload.exp) throw new Error('Ação expirada');
    if ((payload.kind ?? null) !== kind) throw new Error('Token pertence a outra ação');
    return payload;
}
