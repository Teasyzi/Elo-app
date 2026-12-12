// Recanto do Elo: qual fazenda vale, a da conta ou a do aparelho (sem Firebase, para testar sozinho).
// A versão de uma fazenda é o `updatedAt`. Cada aparelho guarda as versões da conta que ele já conhece:
//   base = a última que ele leu ou confirmou na conta · sent = as que ele enviou e ainda não confirmou.
// Se a conta tem uma versão que o aparelho não conhece, outro aparelho jogou: nunca gravar por cima sem perguntar.

const SENT_KEEP = 30;
const version = farm => Number(farm?.updatedAt) || 0;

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
