// Bolsa (E2, Etapa 5): os vales vivem em relationships/{id}/inventory/{invId}.
// O Worker grava; aqui só escutamos os vales ativos (disponíveis e pendentes) e montamos
// coupleData.inventory, a lista que a Bolsa, a Loja e o chat já liam. Enquanto um Elo antigo
// ainda tiver o array no documento do casal, as duas fontes são unidas (a subcoleção vence)
// e o app pede ao Worker para migrar ('inventory.migrate'), uma vez por sessão.

import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../core/firebase.js';
import { S } from '../core/state.js';
import { docsWithId } from '../core/live-list.js';
import { callEconomy } from '../core/worker-client.js';
import { updateUI } from '../ui/render.js';

const ACTIVE = ['available', 'pending'];
let migrationRequestedFor = '';
let legacyItems = []; // array antigo do documento do casal (some depois da migração)

export const mergeInventory = (legacy, items) => {
    const byId = new Map();
    for (const i of Array.isArray(legacy) ? legacy : []) if (i?.id) byId.set(i.id, i);
    for (const i of Array.isArray(items) ? items : []) if (i?.id) byId.set(i.id, i);
    return [...byId.values()].sort((a, b) => Number(a.purchasedAt || 0) - Number(b.purchasedAt || 0));
};
const currentInventory = () => mergeInventory(legacyItems, S.inventoryCoupleId === coupleId ? S.inventoryItems : []);

// Chamado a cada snapshot do documento do casal: devolve a lista unificada.
export const inventoryForSnapshot = parentData => {
    legacyItems = Array.isArray(parentData?.inventory) ? parentData.inventory : [];
    if (legacyItems.length && migrationRequestedFor !== coupleId) {
        migrationRequestedFor = coupleId;
        callEconomy('inventory.migrate', {}).catch(e => console.warn('Migração da Bolsa:', e?.message || e));
    }
    return currentInventory();
};

export const stopInventorySync = () => {
    if (S.unsubscribeInventory) { S.unsubscribeInventory(); S.unsubscribeInventory = null; }
    S.inventoryItems = [];
    S.inventoryCoupleId = '';
    legacyItems = [];
};

export const startInventorySync = () => {
    if (!coupleId) return;
    if (S.unsubscribeInventory && S.inventoryCoupleId === coupleId) return;
    if (S.unsubscribeInventory) { S.unsubscribeInventory(); S.unsubscribeInventory = null; }
    S.inventoryItems = [];
    const listenerCoupleId = coupleId;
    S.inventoryCoupleId = listenerCoupleId;
    S.unsubscribeInventory = onSnapshot(
        query(collection(db, 'relationships', listenerCoupleId, 'inventory'), where('status', 'in', ACTIVE)),
        snap => {
            if (listenerCoupleId !== coupleId) return;
            S.inventoryItems = docsWithId(snap.docs);
            if (!coupleData) return;
            coupleData = { ...coupleData, inventory: currentInventory() };
            if (['inventory', 'store'].includes(window.activeTab)) updateUI();
        },
        err => console.warn('Sincronização da Bolsa:', err)
    );
};
