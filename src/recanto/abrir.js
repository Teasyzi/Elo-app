// Abrir o Recanto por um aviso. O toque no aviso chega antes de o Elo carregar os dados do casal: espera por eles.
//   ready(): já dá para abrir · busy(): o jogo já está aberto · open({ toDoor }): toDoor = começa na porta da árvore
export function createNoticeOpener({ ready, busy, open, every = 300, limit = 30000 }) {
    let timer = 0;
    return kind => {
        clearInterval(timer);
        const until = Date.now() + limit;
        const look = () => {
            const here = busy();
            if (!here && !ready() && Date.now() < until) return;
            clearInterval(timer);
            if (!here && ready()) open({ toDoor: kind === 'segredo' });
        };
        timer = setInterval(look, every);
    };
}
