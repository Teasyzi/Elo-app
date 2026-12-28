// Sincronização do documento do relacionamento (onSnapshot).
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { db } from './firebase.js';
import { doc, getDocFromServer, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { S } from './state.js';
import { updateChatPresenceOnly } from '../chat/interactions.js';
import { ensurePresenceSync } from '../chat/presence.js';
import { getLegacyMigrationState, runServerLegacyMigration, startChatSync } from '../chat/sync.js';
import { stopSessionListeners } from './auth.js';
import { isNativeApp } from './platform.js';
import { stableSerialize } from './utils.js';
import { renderCoupleGameModal } from '../games/quick-game.js';
import { evaluateAchievements } from '../home/achievements.js';
import { runEloIdle } from '../home/extras.js';
import { startMomentsSync } from '../moments/moments.js';
import { updateNotificationDot } from '../notifications/center.js';
import { cacheNativeNotificationAvatars } from '../notifications/config.js';
import { consumeDeferredNativeAction, consumeNativeNotificationAction } from '../notifications/native-push.js';
import { initForegroundPush, scheduleFirstEntryExperience } from '../notifications/onboarding.js';
import { ensureSocialProfile } from '../social/social.js';
import { scheduleSocialSync } from '../social/social-cards.js';
import { checkPendingFriendInvite } from '../social/social-invite.js';
import { inventoryForSnapshot, startInventorySync } from '../store/inventory.js';
import { noticePartnerThinking } from '../home/thinking.js';
import { updateUI } from '../ui/render.js';

let syncedCoupleId = '';
export const setupSync = () => {
    // Outro Elo: o chat, os momentos e a presença do anterior não podem continuar ligados.
    if (syncedCoupleId && syncedCoupleId !== coupleId) stopSessionListeners();
    syncedCoupleId = coupleId;
    if (S.unsubscribeSnapshot) S.unsubscribeSnapshot();
    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('main-header').classList.remove('hidden');
    document.getElementById('main-content').classList.remove('hidden');
    document.getElementById('main-nav').classList.remove('hidden');

    S.unsubscribeSnapshot = onSnapshot(
        doc(db, 'relationships', coupleId),
        async (snap) => {
            try {
                if (snap.exists()) {
                    const parentData = snap.data();
                    // 'moments' vive em subcoleção. Um snapshot do documento pai
                    // não pode apagar da memória as fotos que o listener de momentos já carregou.
                    const preservedMoments =
                        S.momentsLoadedCoupleId === coupleId
                            ? S.momentsCache
                            : (Array.isArray(coupleData?.moments) ? coupleData.moments : []);

                    coupleData = {
                        ...parentData,
                        moments: preservedMoments,
                        // Bolsa (E2): subcoleção + array antigo enquanto o Elo não migra.
                        inventory: inventoryForSnapshot(parentData)
                    };
                    // Jogo Rápido: se o parceiro respondeu/trocou a rodada, atualiza o modal aberto nos dois aparelhos imediatamente.
                    if(document.getElementById('quick-game-content')) setTimeout(()=>renderCoupleGameModal(),0);
                    const users = coupleData.users || {};
                    // Cache local dos avatares para notificações Android. Isso inclui a foto
                    // personalizada do Elo em data:image, que não cabe no payload do FCM.
                    cacheNativeNotificationAvatars(users).catch(()=>{});
                    if (isNativeApp) {
                        consumeNativeNotificationAction().catch(()=>{});
                        consumeDeferredNativeAction().catch(()=>{});
                    }

                    // Sincronização de foto movida do caminho crítico do login para o listener já aberto.
                    if (
                        currentUser?.photoURL &&
                        users[currentUser.uid] &&
                        !users[currentUser.uid].photoUrl &&
                        S.googlePhotoSyncedForCouple !== coupleId
                    ) {
                        S.googlePhotoSyncedForCouple = coupleId;
                        updateDoc(doc(db,'relationships',coupleId),{
                            [`users.${currentUser.uid}.photoUrl`]:currentUser.photoURL
                        }).catch(()=>{});
                        setDoc(doc(db,'userProfiles',currentUser.uid),{
                            photoUrl:currentUser.photoURL,
                            updatedAt:Date.now()
                        },{merge:true}).catch(()=>{});
                    }

                    // V37 · Elos antigos (schema < 4) são migrados pelo servidor, uma vez.
                    if (getLegacyMigrationState(coupleData).any) runServerLegacyMigration();

                    // "Pensando em você": aviso na hora se o parceiro acabou de mandar.
                    noticePartnerThinking(coupleData);

                    // V35: não serializa imagens dos Momentos nem estados voláteis só para
                    // decidir se a interface precisa redesenhar. Isso era especialmente caro
                    // em Android quando a galeria crescia.
                    const renderUsers = Object.fromEntries(
                        Object.entries(coupleData.users || {}).map(([uid,user]) => {
                            const {typing, lastSeen, ...stableUser} = user || {};
                            return [uid, stableUser];
                        })
                    );
                    const {messages, moments, logs, ...stableRelationshipData} = coupleData;
                    const signature = stableSerialize({
                        ...stableRelationshipData,
                        users: renderUsers
                    });
                    const meaningfulRelationshipChange = signature !== S.lastRelationshipRenderSignature;

                    if (meaningfulRelationshipChange) {
                        S.lastRelationshipRenderSignature = signature;
                        updateUI();
                        updateNotificationDot();
                        runEloIdle(()=>evaluateAchievements(coupleData));
                    } else {
                        // typing/lastSeen: atualiza somente o cabeçalho do chat.
                        updateChatPresenceOnly();
                    }

                    if (!S.chatInitialized) {
                        S.chatInitialized = true;
                        startChatSync();
                    }

                    if (!S.unsubscribeMoments) startMomentsSync();
                    startInventorySync();
                    ensurePresenceSync();

                    // V36.6: sem central interna; push continua pelo Worker/FCM.
                    initForegroundPush();
                    // V36.6.3: novidades + onboarding de notificações, uma vez por versão/runtime e sem spam.
                    scheduleFirstEntryExperience();

                    // V34: cria o perfil social apenas quando o Elo já possui as duas pessoas.
                    if (Object.keys(coupleData.users || {}).length >= 2) {
                        ensureSocialProfile().catch(()=>{});
                        scheduleSocialSync();
                        setTimeout(() => checkPendingFriendInvite().catch(()=>{}), 1200);
                    }
                } else {
                    // V37 · Um snapshot vindo do cache (app aberto offline ou rede ruim)
                    // chega "sem documento" mesmo quando o Elo existe. Só desfazemos o
                    // vínculo depois que o servidor confirmar que o Elo realmente sumiu.
                    if (snap.metadata?.fromCache) return;
                    const missingCoupleId = coupleId;
                    let confirmedMissing = false;
                    try {
                        const fresh = await getDocFromServer(doc(db, 'relationships', missingCoupleId));
                        confirmedMissing = !fresh.exists();
                    } catch (confirmError) {
                        console.warn('Confirmação do Elo ausente:', confirmError);
                    }
                    if (!confirmedMissing || coupleId !== missingCoupleId) return;

                    localStorage.removeItem('elo_coupleId');
                    const staleUid = currentUser?.uid;
                    coupleId = null;
                    S.googlePhotoSyncedForCouple = '';
                    if (staleUid) {
                        // Só limpa o perfil se ele ainda aponta para o Elo que sumiu.
                        getDocFromServer(doc(db,'userProfiles',staleUid))
                            .then(profileSnap => {
                                if (String(profileSnap.data()?.coupleId || '') !== String(missingCoupleId)) return;
                                return setDoc(doc(db,'userProfiles',staleUid),{coupleId:null,updatedAt:Date.now()},{merge:true});
                            })
                            .catch(()=>{});
                    }
                    stopSessionListeners();
                    document.getElementById('main-header').classList.add('hidden');
                    document.getElementById('main-content').classList.add('hidden');
                    document.getElementById('main-nav').classList.add('hidden');
                    document.getElementById('auth-screen').classList.remove('hidden');
                    showToast('Este Elo não existe mais.', 'error');
                }
            } catch (err) {
                console.error('Erro ao sincronizar Elo:', err);
                showToast('Erro ao sincronizar o Elo. Recarregue a página.', 'error');
            }
        },
        (error) => {
            console.error('Erro do Firestore ao sincronizar Elo:', error);
            showToast('Não foi possível sincronizar o Elo. Verifique sua conexão e as regras do Firebase.', 'error');
        }
    );
};
