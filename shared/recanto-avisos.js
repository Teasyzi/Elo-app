// Os avisos do Recanto: as chaves de cada um e o link que abre o jogo. Usado pelo app, pelo jogo e pelo Worker.
// Quando cada aviso sai fica em recanto-segredo.js e cloudflare-worker/src/notices.js.

export const RECANTO_NOTICES = [
    { kind: 'segredo', name: 'O segredo de vocês', text: 'Quando o par acha algo ou quando abre um capítulo' },
    { kind: 'colheita', name: 'Colheita pronta', text: 'Quando a plantação inteira ficar pronta' }
];

// Cada tipo tem a sua chave em notificationPrefs. Sem ela, vale a chave antiga do Recanto.
export const noticePref = kind => `recanto_${kind}`; // recanto_segredo, recanto_colheita
export const noticeOn = (prefs, kind) => (prefs?.[noticePref(kind)] ?? prefs?.recanto) !== false;

// 'segredo', 'colheita' ou '' (não é um destes avisos).
const known = kind => RECANTO_NOTICES.find(notice => notice.kind === kind)?.kind || '';
export const noticeKind = type => { const [, kind = ''] = /^recanto_(\w+)$/.exec(String(type || '').toLowerCase()) || []; return known(kind); };
export const noticeLink = type => { const kind = noticeKind(type); return `./index.html${kind && `?abrir=${kind}`}`; };
export const linkNotice = search => known(new URLSearchParams(search).get('abrir'));
