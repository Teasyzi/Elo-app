// Nomes e perfis dos membros do casal.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { partnerUidOf } from '../notifications/center.js';

// --- SISTEMA DE JOGO (LOJA, INVENTÁRIO, MISSÕES, CHAT) ---
export const getProfileName = uid => coupleData?.users?.[uid]?.name || (uid === currentUser?.uid ? currentUser?.displayName : '') || 'Amor';
export const getPartnerProfile = () => { const uid=partnerUidOf(); return {uid,name:uid?getProfileName(uid):'Seu amor'}; };
