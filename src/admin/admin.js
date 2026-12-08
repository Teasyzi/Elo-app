// Painel ADM e Sandbox técnico permanente (V36.11.7). Contas em admins/{uid} com enabled=true
// entram sempre no Elo de testes `__admin_<uid>`, com um "parceiro técnico" simulado.
// Antes vivia em v36-11.js e envolvia missões/jogo por monkey-patch; agora o app.js consulta
// isAdminSandboxActive() diretamente.
import { doc, getDoc, setDoc, updateDoc, runTransaction, increment, collection, query, orderBy, limit, getDocs } from 'firebase/firestore';
import { db } from '../core/firebase.js';
import { getQuestByInstanceId } from '../core/progress.js';
import { resetAppearanceByAdmin } from '../themes/appearance-sync.js';
import { adminTestsHtml } from './admin-tests.js';

const state = { user: null, isAdmin: false, adminDoc: null };
const toast = (text, type = 'info') => { try { if (typeof window.showToast === 'function') return window.showToast(text, type); } catch (_) {} console.log('[Elo ADM]', text); };
const uid = () => state.user?.uid || '';
const coupleId = () => window.coupleId || localStorage.getItem('elo_coupleId') || '';
const sandboxId = () => `__admin_${uid()}`;
const sandboxPartnerId = () => `__admin_partner_${uid()}`;
const isSandbox = () => !!coupleId() && coupleId() === sandboxId();

export const isAdminSandboxActive = () => state.isAdmin && isSandbox();

function addAdminFab() {
    if (document.getElementById('elo-admin-fab')) return;
    const b = document.createElement('button');
    b.id = 'elo-admin-fab';
    b.innerHTML = '<span>◆</span> ADM';
    b.onclick = openAdminPanel;
    document.body.appendChild(b);
}
function removeAdminFab() {
    document.getElementById('elo-admin-fab')?.remove();
    document.getElementById('elo-admin-overlay')?.remove();
    document.body.classList.remove('elo-admin-sandbox');
}

async function ensureAdminSandbox(user) {
    const sid = `__admin_${user.uid}`, pid = `__admin_partner_${user.uid}`, relRef = doc(db, 'relationships', sid), profileRef = doc(db, 'userProfiles', user.uid);
    try {
        const relSnap = await getDoc(relRef), rel = relSnap.exists() ? relSnap.data() : {}, owner = rel.users?.[user.uid] || {}, partner = rel.users?.[pid] || {};
        await setDoc(relRef, {
            isAdminSandbox: true, adminOwnerUid: user.uid, sandboxSolo: true, createdAt: rel.createdAt || Date.now(),
            users: {
                [user.uid]: { ...owner, name: owner.name || user.displayName || 'ADM', email: user.email || owner.email || '', photoUrl: user.photoURL || owner.photoUrl || '', coins: Number.isFinite(Number(owner.coins)) ? Number(owner.coins) : 10000, xp: Number(owner.xp || 0), streak: Number(owner.streak || 0) },
                [pid]: { ...partner, name: 'Parceiro de Teste', email: '', photoUrl: '', coins: Number.isFinite(Number(partner.coins)) ? Number(partner.coins) : 10000, xp: Number(partner.xp || 0), streak: Number(partner.streak || 0), isSandboxPartner: true }
            }
        }, { merge: true });
        await setDoc(profileRef, { coupleId: sid, adminSandbox: { active: true, permanent: true, updatedAt: Date.now() } }, { merge: true });
        const local = localStorage.getItem('elo_coupleId') || '';
        if (local !== sid) {
            localStorage.setItem('elo_coupleId', sid);
            window.coupleId = sid;
            sessionStorage.setItem('elo_admin_bootstrap_reload', '1');
            location.reload();
            return false;
        }
        window.coupleId = sid;
        document.body?.classList.add('elo-admin-sandbox');
        sessionStorage.removeItem('elo_admin_bootstrap_reload');
        return true;
    } catch (e) {
        console.error('Sandbox ADM permanente:', e);
        toast('Não foi possível preparar o ambiente ADM.', 'error');
        return false;
    }
}
async function repairSandbox() { if (!state.isAdmin) return false; return ensureAdminSandbox(state.user); }
async function ensureAdminWebScreen() {
    if (!state.isAdmin || !isSandbox()) return;
    await new Promise(r => setTimeout(r, 700));
    const authScreen = document.getElementById('auth-screen'), main = document.getElementById('main-content');
    if (authScreen && !authScreen.classList.contains('hidden') && main?.classList.contains('hidden')) {
        if (sessionStorage.getItem('elo_admin_web_retry') !== '1') { sessionStorage.setItem('elo_admin_web_retry', '1'); location.reload(); }
        else { sessionStorage.removeItem('elo_admin_web_retry'); toast('Sandbox ADM carregado. Reabra a página se a interface não aparecer.', 'info'); }
    } else sessionStorage.removeItem('elo_admin_web_retry');
}

// Jogo rápido: o parceiro técnico responde (a cada 3 rodadas, discorda).
// Devolve true quando respondeu; só então reabre o jogo para mostrar o resultado.
export async function adminAnswerGamePartner(expectedId = '') {
    if (!state.isAdmin || !isSandbox()) return false;
    const pid = sandboxPartnerId();
    try {
        let answered = false;
        await runTransaction(db, async tx => {
            const ref = doc(db, 'relationships', coupleId()), snap = await tx.get(ref);
            answered = false;
            if (!snap.exists()) return;
            const d = snap.data(), g = d.quickGame;
            if (!g || g.status === 'done' || (expectedId && g.id !== expectedId) || g.choices?.[pid] !== undefined) return;
            const myChoice = g.choices?.[uid()];
            if (myChoice === undefined) return;
            answered = true;
            const partnerChoice = (Number(g.sequence || 0) % 3 === 0) ? 1 - Number(myChoice) : Number(myChoice), same = partnerChoice === Number(myChoice), now = Date.now(), choices = { ...(g.choices || {}), [pid]: partnerChoice };
            tx.update(ref, { 'quickGame.choices': choices, 'quickGame.status': 'done', 'quickGame.finishedAt': now, 'quickStats.rounds': increment(1), ...(same ? { 'quickStats.matches': increment(1) } : {}), quickGameLastResult: { ...g, choices, status: 'done', finishedAt: now, seenBy: { [uid()]: true, [pid]: true } } });
        });
        if (answered) setTimeout(() => window.openCoupleGame?.(), 80);
        return answered;
    } catch (e) { console.warn('Resposta técnica do jogo:', e); return false; }
}

// Recompensa vem do catálogo (mesma fonte do fluxo normal de aprovação). Antes era lida do
// texto do card com /\+N Coins/, mas o card mostra só o ícone de moeda e "+N": as Coins saíam 0.
function missionReward(questId) {
    const q = getQuestByInstanceId(questId, uid());
    return { reward: Number(q?.reward || 0), xp: Number(q?.xp || 0) };
}
// Missões no Sandbox: concluir já finaliza e recompensa a conta ADM.
export async function adminCompleteMission(questId) {
    if (!state.isAdmin || !isSandbox() || !questId) return;
    const key = `${questId}_${uid()}`, rx = missionReward(questId);
    try {
        let awarded = false;
        await runTransaction(db, async tx => {
            const ref = doc(db, 'relationships', coupleId()), snap = await tx.get(ref);
            if (!snap.exists()) throw new Error('Elo não encontrado.');
            const d = snap.data(), current = d.quests?.[key];
            if (current === 'completed') return;
            awarded = true;
            tx.update(ref, { [`quests.${key}`]: 'completed', ...(rx.reward ? { [`users.${uid()}.coins`]: increment(rx.reward) } : {}), ...(rx.xp ? { [`users.${uid()}.xp`]: increment(rx.xp) } : {}) });
        });
        try { window.closeGenericModal?.(); } catch (_) {}
        toast(awarded ? `Missão concluída pelo ADM${rx.reward ? ` · +${rx.reward} Coins` : ''}.` : 'Essa missão já estava concluída.', awarded ? 'success' : 'info');
    } catch (e) { console.error('Missão ADM:', e); toast('Não foi possível concluir a missão de teste.', 'error'); }
}

async function adminResolveVouchers() {
    if (!state.isAdmin || !isSandbox()) return;
    try {
        const q = query(collection(db, 'relationships', coupleId(), 'messages'), orderBy('timestamp', 'desc'), limit(120)), snap = await getDocs(q);
        const targets = snap.docs.filter(d => ['pending', 'awaiting_confirmation'].includes(d.data()?.voucher?.status));
        if (!targets.length) return toast('Nenhum voucher pendente encontrado.', 'info');
        await runTransaction(db, async tx => {
            const relRef = doc(db, 'relationships', coupleId()), relSnap = await tx.get(relRef);
            if (!relSnap.exists()) return;
            const ids = new Set();
            for (const m of targets) {
                const data = m.data();
                if (data.voucher?.invId) ids.add(data.voucher.invId);
                tx.update(m.ref, { 'voucher.status': 'completed', 'voucher.completedAt': Date.now(), 'voucher.confirmedByAdmin': true });
            }
            // Bolsa (E2): cada vale é um documento em inventory/; Elos ainda não migrados têm o array.
            const legacy = relSnap.data().inventory;
            if (Array.isArray(legacy) && legacy.length) {
                tx.update(relRef, { inventory: legacy.map(i => ids.has(i.id) ? { ...i, status: 'used', usedAt: Date.now(), confirmedByAdmin: true } : i) });
            }
            for (const id of ids) {
                if (Array.isArray(legacy) && legacy.some(i => i.id === id)) continue;
                tx.set(doc(db, 'relationships', coupleId(), 'inventory', id), { status: 'used', usedAt: Date.now(), confirmedByAdmin: true }, { merge: true });
            }
        });
        toast(`${targets.length} voucher${targets.length > 1 ? 's' : ''} concluído${targets.length > 1 ? 's' : ''} pelo parceiro técnico.`, 'success');
    } catch (e) { console.error(e); toast('Não foi possível concluir os vouchers de teste.', 'error'); }
}
async function adminSendPartnerMessage() {
    if (!state.isAdmin || !isSandbox()) return;
    try {
        const ref = doc(collection(db, 'relationships', coupleId(), 'messages')), now = Date.now();
        await setDoc(ref, { id: ref.id, senderId: sandboxPartnerId(), recipientUid: uid(), type: 'text', text: 'Mensagem de teste enviada pelo parceiro técnico 🤖', timestamp: now, reactions: {}, readBy: { [sandboxPartnerId()]: true } });
        toast('Parceiro técnico enviou uma mensagem.', 'success');
    } catch (e) { console.error(e); toast('Não foi possível enviar a mensagem técnica.', 'error'); }
}

const panelVersion = () => document.querySelector('meta[name="elo-version"]')?.content || '';
function adminHtml() {
    return `<div id="elo-admin-overlay" class="elo-admin-overlay" data-click="eloCloseIfBackdrop(event, this)"><div class="elo-admin-panel"><div class="elo-admin-head"><div><span class="elo-admin-badge">AMBIENTE ADM PERMANENTE</span><h2>Painel ADM · Elo V${panelVersion()}</h2></div><button class="elo-admin-btn" data-click="eloRemoveById('elo-admin-overlay')">Fechar</button></div><p class="elo-admin-note">Conta exclusiva de testes. No Web, PWA e APK ela entra sempre no mesmo Sandbox técnico.</p><div class="elo-admin-section"><h3>Elo Coins</h3><input id="elo-admin-coins" class="elo-admin-input" type="number" inputmode="numeric" placeholder="Valor personalizado, ex.: 500"><div class="elo-admin-grid"><button class="elo-admin-btn good" data-click="eloAdminCoins(100)">+100</button><button class="elo-admin-btn good" data-click="eloAdminCoins(1000)">+1000</button><button class="elo-admin-btn danger" data-click="eloAdminCoins(-100)">-100</button><button class="elo-admin-btn danger" data-click="eloAdminCoins(-1000)">-1000</button></div><button class="elo-admin-btn" style="width:100%;margin-top:8px" data-click="eloAdminApplyCustomCoins()">Aplicar valor</button></div><div class="elo-admin-section"><h3>Simular parceiro</h3><div class="elo-admin-grid"><button class="elo-admin-btn good" data-click="eloAdminAnswerGame()">Responder jogo atual</button><button class="elo-admin-btn good" data-click="eloAdminResolveVouchers()">Concluir vouchers</button><button class="elo-admin-btn good" data-click="eloAdminSendPartnerMessage()">Enviar mensagem</button><button class="elo-admin-btn" data-click="eloAdminRepairSandbox()">Reparar Sandbox</button></div><p class="elo-admin-note" style="margin-top:8px">Nas Missões, tocar em concluir já finaliza e recompensa a conta ADM sem esperar aprovação.</p></div><div class="elo-admin-section"><h3>Limpeza</h3><div class="elo-admin-grid"><button class="elo-admin-btn" data-click="eloAdminResetThemes()">Resetar temas para Akai</button></div></div>${adminTestsHtml()}</div></div>`;
}
function openAdminPanel() {
    if (!state.isAdmin) return;
    document.getElementById('elo-admin-overlay')?.remove();
    document.body.insertAdjacentHTML('beforeend', adminHtml());
}

window.openEloAdmin = openAdminPanel;
window.eloAdminEnterSandbox = async () => ensureAdminSandbox(state.user);
window.eloAdminRepairSandbox = async () => { const ok = await repairSandbox(); if (ok) toast('Sandbox reparado.', 'success'); };
window.eloAdminAnswerGame = async () => {
    if (!(await adminAnswerGamePartner(window.coupleData?.quickGame?.id || ''))) toast('Nenhuma rodada esperando o parceiro. Escolha sua resposta no Jogo rápido primeiro.', 'info');
};
window.eloAdminResolveVouchers = adminResolveVouchers;
window.eloAdminSendPartnerMessage = adminSendPartnerMessage;
window.eloAdminCoins = async delta => {
    if (!state.isAdmin || !Number.isFinite(delta) || delta === 0) return;
    try {
        await updateDoc(doc(db, 'relationships', coupleId()), { [`users.${uid()}.coins`]: increment(Math.trunc(delta)) });
        toast(`${delta > 0 ? '+' : ''}${Math.trunc(delta)} Elo Coins aplicado.`, 'success');
    } catch (e) { console.error(e); toast('Não foi possível alterar as moedas.', 'error'); }
};
window.eloAdminApplyCustomCoins = () => window.eloAdminCoins(Number(document.getElementById('elo-admin-coins')?.value || 0));
window.eloAdminResetThemes = async () => {
    if (!state.isAdmin || !confirm('Remover todos os temas comprados desta conta e voltar ao Akai?')) return;
    try { await resetAppearanceByAdmin(); window.applyEloTheme?.(); toast('Temas de teste removidos.', 'success'); }
    catch (e) { console.error(e); toast('Falha ao resetar temas.', 'error'); }
};

// Chamado pelo runtime a cada mudança de login (depois da sincronização de aparência).
export async function onAdminUser(user) {
    state.user = user;
    if (!user) { removeAdminFab(); return; }
    try {
        const s = await getDoc(doc(db, 'admins', user.uid));
        state.isAdmin = !!(s.exists() && s.data()?.enabled === true);
        state.adminDoc = s.exists() ? s.data() : null;
    } catch (e) { state.isAdmin = false; state.adminDoc = null; console.warn('ADM indisponível:', e); }
    window.ELO_V36_11.isAdmin = state.isAdmin;
    if (!state.isAdmin) { removeAdminFab(); return; }
    const ready = await ensureAdminSandbox(user);
    if (!ready) return;
    addAdminFab();
    await repairSandbox();
    ensureAdminWebScreen();
}
