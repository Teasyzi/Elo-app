// C2 · Consultas direcionadas ao histórico do chat (Etapa 5).
// Antes, abrir UMA foto, o perfil do parceiro ou a busca baixava a conversa inteira
// (150 por página, até 100 páginas). Agora cada tela pede só o que mostra:
//  - fotos/áudios/arquivos: where('type', 'in', …) + orderBy('timestamp') (índice composto
//    em database/firestore.indexes.json);
//  - contagens: agregação count() (1 leitura a cada 1000 documentos);
//  - favoritos: where('favorites.<uid>', '==', true) (índice automático, sem cache).
// Se a consulta falhar (ex.: índice ainda não publicado), cai no arquivo completo, como antes.

import { getCountFromServer, getDocs, limit, orderBy, query, startAfter, where } from 'firebase/firestore';
import { S } from '../core/state.js';
import { chatCollection, mergeChatMessages, messagesFromDocs } from './messages.js';

const PAGE = 200;
const cache = new Map(); // chave → { coupleId, list }

const cached = key => {
    const hit = cache.get(key);
    return hit && hit.coupleId === coupleId ? hit.list : null;
};
const remember = (key, list) => { cache.set(key, { coupleId, list }); return list; };

// Mensagens novas que chegam pelo listener entram nas listas já carregadas.
export const mergeIntoHistoryCache = recent => {
    for (const [key, hit] of cache) {
        if (hit.coupleId !== coupleId) { cache.delete(key); continue; }
        const extra = recent.filter(m => keyMatches(key, m));
        if (extra.length) hit.list = mergeChatMessages(hit.list, extra);
    }
};
// Mensagem apagada, por qualquer um dos dois: some da conversa, da busca e das listas de mídia.
export const forgetChatMessages = ids => {
    const gone = new Set(ids);
    if (!gone.size) return;
    const left = list => list.filter(m => !gone.has(m.id));
    S.chatMessages = left(S.chatMessages);
    S.chatArchiveMessages = left(S.chatArchiveMessages);
    for (const hit of cache.values()) hit.list = left(hit.list);
};
const keyMatches = (key, m) => {
    if (key.startsWith('type:')) return key.slice(5).split(',').includes(m.type);
    if (key.startsWith('batch:')) return m.mediaBatchId === key.slice(6);
    return false;
};

const pagedFetch = async (constraints, { max }) => {
    let all = [], cursor = null;
    while (all.length < max) {
        const parts = [...constraints, orderBy('timestamp', 'desc')];
        if (cursor) parts.push(startAfter(cursor));
        parts.push(limit(Math.min(PAGE, max - all.length)));
        const snap = await getDocs(query(chatCollection(), ...parts));
        all = all.concat(messagesFromDocs(snap.docs));
        if (snap.docs.length < PAGE) break;
        cursor = snap.docs[snap.docs.length - 1];
    }
    return mergeChatMessages(all);
};

const fromArchive = async (filter, fallback) => {
    console.warn('Histórico do chat: consulta direcionada falhou, usando o arquivo completo.');
    const all = await fallback();
    return all.filter(filter);
};

// Fotos/áudios/arquivos em ordem cronológica (mais antigas primeiro), como o arquivo completo.
export const fetchMessagesByType = async (types, { max = 1000, fallback } = {}) => {
    const key = `type:${types.join(',')}`;
    const hit = cached(key); if (hit) return hit;
    try {
        const constraints = [types.length === 1 ? where('type', '==', types[0]) : where('type', 'in', types)];
        return remember(key, await pagedFetch(constraints, { max }));
    } catch (e) {
        if (!fallback) throw e;
        return remember(key, await fromArchive(m => types.includes(m.type), fallback));
    }
};

export const fetchMediaBatch = async (batchId, { fallback } = {}) => {
    const key = `batch:${batchId}`;
    const hit = cached(key); if (hit) return hit;
    try {
        // Igualdade simples: usa o índice automático; a ordem é feita aqui.
        const snap = await getDocs(query(chatCollection(), where('mediaBatchId', '==', batchId), limit(60)));
        return remember(key, mergeChatMessages(messagesFromDocs(snap.docs)));
    } catch (e) {
        if (!fallback) throw e;
        return remember(key, await fromArchive(m => m.mediaBatchId === batchId, fallback));
    }
};

// Sem cache: marcar uma mensagem antiga como favorita não passa pelo listener da janela recente.
export const fetchFavoriteMessages = async (uid, { fallback } = {}) => {
    try {
        const snap = await getDocs(query(chatCollection(), where(`favorites.${uid}`, '==', true), limit(500)));
        return mergeChatMessages(messagesFromDocs(snap.docs));
    } catch (e) {
        if (!fallback) throw e;
        return fromArchive(m => !!m.favorites?.[uid], fallback);
    }
};

// Contagens do perfil (total, fotos, áudios) sem baixar as mensagens.
export const countChatMessages = async () => {
    const count = async (...c) => (await getCountFromServer(query(chatCollection(), ...c))).data().count;
    const [total, images, audios] = await Promise.all([count(), count(where('type', '==', 'image')), count(where('type', '==', 'audio'))]);
    return { total, images, audios };
};

export const resetHistoryCache = () => cache.clear();
