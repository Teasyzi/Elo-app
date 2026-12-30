// Aviso "Colheita pronta": ao sair do jogo, com a fazenda já salva, o Worker marca a hora de avisar. Ao voltar, desmarca.
//   farm(): a fazenda da própria pessoa · leave(saved): saved é a promessa do save, com o status · call(on): recanto.colheita · wanted(): a chave está ligada
import { harvestReady } from '../../shared/recanto-segredo.js';

export function createHarvestMark({ uid, farm, call, wanted, now = Date.now, storage = globalThis.localStorage }) {
    const key = `elo-recanto-colheita:${uid}`;
    let turn = 0;
    const marked = () => { try { return !!storage?.getItem(key); } catch (_) { return false; } };
    const note = on => { try { if (on) storage?.setItem(key, '1'); else storage?.removeItem(key); } catch (_) { /* sem armazenamento */ } };
    const ask = on => call(on).catch(error => console.warn('[Recanto] Aviso de colheita:', error?.message || error));
    const off = async () => { if (!marked()) return; note(false); await ask(false); };
    return {
        async leave(saved) {
            const mine = ++turn, crop = wanted() ? harvestReady(farm(), now()) : null;
            if (!crop || crop.at <= now()) return off();
            if (await saved !== 'on' || mine !== turn) return;
            note(true);
            await ask(true);
        },
        async back() { turn++; await off(); }
    };
}
