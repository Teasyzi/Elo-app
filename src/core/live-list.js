// Listas que vêm do Firestore em tempo real (chat, momentos, cápsulas, mural).
// Parte do que elas trazem é escrita por outra pessoa: o par ou um Elo amigo.

// Vai dentro de atributos e de data-click="abrir('…')": sem aspas, sinais de HTML nem espaço.
const BREAKS_OUT = /[\s<>&'"`\\();=]/;
export const isPlainToken = (value, max = 300) => typeof value === 'string' && value.length > 0 && value.length <= max && !BREAKS_OUT.test(value);

// O id é o do documento. Um campo `id` dentro dele não vale: quem escreve o documento o escolhe.
export const docsWithId = docs => docs.filter(d => isPlainToken(d.id)).map(d => ({ ...d.data(), id: d.id }));

export const cleanReactions = reactions => Object.fromEntries(Object.entries(reactions || {}).filter(([, emoji]) => isPlainToken(emoji, 32)));

// Ids que saíram da janela em tempo real porque foram apagados. Com a janela cheia, um documento
// também sai quando chega outro mais novo: esse é mais velho que tudo o que ficou e continua valendo.
export const deletedFrom = (snap, windowSize) => {
    const gone = snap.docChanges().filter(change => change.type === 'removed').map(change => change.doc);
    const last = snap.docs[snap.docs.length - 1];
    const oldest = snap.docs.length < windowSize ? -Infinity : Number(last.data().timestamp || 0);
    return new Set(gone.filter(d => Number(d.data().timestamp || 0) > oldest).map(d => d.id));
};
