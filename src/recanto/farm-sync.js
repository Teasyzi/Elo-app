// Recanto do Elo: qual fazenda vale, a da conta ou a do aparelho (sem Firebase, para testar sozinho).
// A versão de uma fazenda é o `updatedAt`. Cada aparelho guarda as versões da conta que ele já conhece:
//   base = a última que ele leu ou confirmou na conta · sent = as que ele enviou e ainda não confirmou.
// Se a conta tem uma versão que o aparelho não conhece, outro aparelho jogou: nunca gravar por cima sem perguntar.

const SENT_KEEP = 30;
const version = farm => Number(farm?.updatedAt) || 0;

// A próxima versão é sempre maior que a anterior, mesmo com o relógio deste aparelho atrasado.
export const nextVersion = (farm, now = Date.now()) => Math.max(now, version(farm) + 1);
export const newSync = farm => ({ base: version(farm), sent: [] });
export const cleanSync = raw => (raw && Number.isFinite(raw.base)
    ? { base: raw.base, sent: (Array.isArray(raw.sent) ? raw.sent : []).filter(Number.isFinite).slice(-SENT_KEEP) } : null);

export const knowsFarm = (sync, farm) => !!sync && (version(farm) <= sync.base || sync.sent.includes(version(farm)));
export const markSent = (sync, farm) => ({ base: sync?.base || 0, sent: [...(sync?.sent || []), version(farm)].slice(-SENT_KEEP) });
export const markSaved = (sync, farm) => {
    const base = Math.max(sync?.base || 0, version(farm));
    return { base, sent: (sync?.sent || []).filter(v => v > base) };
};

// Ao abrir o jogo. `read`: deu para ler a conta? (remote = null: lida, e não existe fazenda lá)
//   'remote' / 'local' = usa essa · 'new' = fazenda nova
//   'ask'    = as duas mudaram sem se encontrar: a pessoa escolhe
//   'unread' = não leu a conta e não há cópia no aparelho: não dá para começar sem arriscar a fazenda da conta
export const chooseFarm = ({ local, remote, read, sync }) => {
    const hasLocal = version(local) > 0;
    if (!read) return hasLocal ? 'local' : 'unread';
    if (!remote) return hasLocal ? 'local' : 'new';
    if (!hasLocal || version(remote) >= version(local)) return 'remote';
    // sync = null: aparelho de antes deste controle, vale a mais nova (como sempre foi).
    return !sync || knowsFarm(sync, remote) ? 'local' : 'ask';
};

// Quem grava a fazenda durante o jogo. Só passa por cima de uma versão que este aparelho conhece, porque
// a mesma conta pode estar com o jogo aberto no celular e no computador.
// Jogando sem parar, cada gravação confirmada já prova isso. Depois de FARM_RECHECK_MS sem gravar, a próxima
// lê a conta antes, na mesma transação (uma leitura a mais, só nessa hora).
//   farm(): a fazenda de agora · read: a conta foi lida ao abrir · saved: e o que está na tela é o que está lá
//   send(farm): grava · sendChecked(farm, check): lê, chama check(fazenda da conta) e grava, tudo ou nada
export const FARM_RECHECK_MS = 20000;
export function createFarmWriter({ farm, loadSync, storeSync, send, sendChecked, readAccount, read = false, saved = false, now = Date.now }) {
    let sync = loadSync(); // na memória: outra aba do mesmo navegador mexe no que está guardado
    let seenAt = read ? now() : -Infinity;
    let savedText = saved ? JSON.stringify(farm()) : '';
    const keep = next => { sync = next; storeSync(next); };
    const fresh = () => now() - seenAt <= FARM_RECHECK_MS;
    const check = remote => {
        if (!remote || knowsFarm(sync, remote)) return;
        seenAt = -Infinity;
        throw Object.assign(new Error('A conta tem uma fazenda que este aparelho não conhece.'), { code: 'conflict' });
    };
    return {
        // Grava se algo mudou desde a última gravação confirmada.
        async write() {
            const text = JSON.stringify(farm());
            if (text === savedText) return;
            const copy = JSON.parse(text), before = sync;
            const checked = !fresh();
            keep(markSent(sync, copy));
            try {
                if (checked) await sendChecked(copy, check);
                else await send(copy);
            } catch (error) {
                if (error?.code === 'conflict') keep(before);
                throw error;
            }
            keep(markSaved(sync, copy));
            seenAt = now();
            savedText = text;
        },
        // Voltou para o jogo: 'same' = nada novo na conta · 'newer' = outro aparelho gravou e aqui nada mudou ·
        // 'conflict' = mudou nos dois.
        async look() {
            if (fresh()) return 'same';
            const remote = await readAccount();
            if (!remote || knowsFarm(sync, remote)) { seenAt = now(); return 'same'; }
            return JSON.stringify(farm()) === savedText ? 'newer' : 'conflict';
        },
        // O servidor mudou a fazenda da conta a pedido deste aparelho (câmbio).
        know(updatedAt) { if (Number(updatedAt) > 0) keep(markSaved(sync, { updatedAt })); }
    };
}
