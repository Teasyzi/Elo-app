// Cliente do Cloudflare Worker (economia, social e ciclo de vida do Elo).
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { ELO_MEDIA_ENDPOINT } from '../notifications/config.js';
import { nativePlatform } from './platform.js';

// V37 · Etapa 3: o Worker é OBRIGATÓRIO para tudo que vale moedas, cria/apaga Elos
// ou mexe no Elo de outro casal. As Rules do Firestore recusam essas escritas
// vindas do app, então não existe mais "fluxo antigo" de reserva.
const callEloWorker = async (route, action, payload = {}, { needsCouple = true, signal } = {}) => {
    if (!currentUser) throw new Error('Entre com sua conta Google primeiro.');
    if (needsCouple && !coupleId) throw new Error('Entre no seu Elo primeiro.');
    const idToken = await currentUser.getIdToken();
    const android = nativePlatform === 'android';
    const app = { p: android ? 'android' : 'web', v: android ? (window.__ELO_BUILD_INFO__?.android?.versionCode ?? 0) : 0 };
    let res;
    try {
        res = await fetch(`${ELO_MEDIA_ENDPOINT}${route}`, {
            method: 'POST',
            signal,
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${idToken}` },
            body: JSON.stringify({ action, ...(coupleId ? { coupleId } : {}), ...payload, app })
        });
    } catch (error) {
        if (signal?.aborted) throw error;
        throw new Error('Sem conexão com o servidor do Elo. Tente de novo.');
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 404 && /Rota não encontrada/i.test(String(data.error || ''))) {
        throw Object.assign(new Error('O servidor do Elo está desatualizado. Tente de novo mais tarde.'), { code: 'worker_outdated' });
    }
    if (!res.ok || !data.ok) throw Object.assign(new Error(data.error || 'Não foi possível concluir agora.'), { code: data.code });
    return data;
};
export const callEconomy = (action, payload) => callEloWorker('/economy', action, payload);
export const callSocial = (action, payload) => callEloWorker('/social', action, payload);
export const callEloLifecycle = (action, payload, options) => callEloWorker('/elo', action, payload, options);
export const callRecanto = (action, payload, options) => callEloWorker('/recanto', action, payload, options);
window.eloCallEconomy = callEconomy;
