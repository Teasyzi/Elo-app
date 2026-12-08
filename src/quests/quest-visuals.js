// Visual das Missões (V37 · Etapa 5, design): emoji por missão e comemorações.
// - Quando uma missão sua é aprovada, +Coins e +XP sobem na tela (uma vez por missão).
// - Ao fechar todas as missões do dia, aparece "Dia completo!" (uma vez por dia).
// O que esta pessoa já viu fica no aparelho: elo_quests_seen_<elo>_<uid>.

const QUEST_EMOJI = [
    ['eu te amo', '💗'], ['beijo', '💋'], ['abraço', '🤗'], ['cafuné', '💆'], ['massagem', '💆'], ['carinho', '🥰'],
    ['música', '🎶'], ['playlist', '🎶'], ['trilha sonora', '🎶'], ['áudio', '🎙️'], ['vídeo', '🎥'], ['meme', '😂'], ['rir', '😂'],
    ['foto', '📸'], ['álbum', '📔'], ['carta', '💌'], ['bilhete', '💌'], ['escrever', '✍️'], ['lista', '📝'], ['motivos', '📜'],
    ['piquenique', '🧺'], ['refeição', '🍝'], ['receita', '👩‍🍳'], ['café da manhã', '🥐'], ['sobremesa', '🍰'], ['lanche', '🥪'], ['snack', '🍿'], ['comida', '🍕'], ['bebida', '🥤'],
    ['filme', '🎬'], ['jogo', '🎲'], ['caminhada', '🚶'], ['lugares', '🗺️'], ['lugar', '🗺️'], ['mapa', '🗺️'], ['encontro', '💑'], ['noite temática', '🎭'],
    ['surpresa', '🎁'], ['vale-mimo', '🎁'], ['cápsula', '⏳'], ['futuro', '🔮'], ['sonho', '✨'], ['lembrança', '🧠'], ['relembrar', '🧠'], ['primeiro encontro', '💞'],
    ['sem redes', '📵'], ['sem distrações', '📵'], ['conversa', '💬'], ['pergunta', '❓'], ['perguntar', '❓'], ['ligação', '📞'], ['chamada surpresa', '📞'],
    ['mensagem', '💬'], ['elogi', '🌟'], ['agradecer', '🙏'], ['grato', '🙏'], ['ajuda', '🤝'], ['tarefa', '🧹'], ['gentileza', '🌷'], ['apelido', '🏷️'], ['emoji', '😊'],
    ['bom dia', '🌅'], ['boa noite', '🌙'], ['saudade', '🥺'], ['relaxamento', '🛀'], ['cantinho', '🛋️'], ['vulnerável', '🫶'], ['melhorar', '🌱'], ['aprender', '📚']
];
export const questEmoji = quest => {
    const t = String(quest?.title || '').toLowerCase();
    const hit = QUEST_EMOJI.find(([w]) => t.includes(w));
    return hit ? hit[1] : '🎯';
};

const memKey = () => `elo_quests_seen_${coupleId}_${currentUser?.uid || ''}`;
const readMem = () => { try { return JSON.parse(localStorage.getItem(memKey()) || 'null'); } catch (_) { return null; } };
const writeMem = m => { try { localStorage.setItem(memKey(), JSON.stringify(m)); } catch (_) {} };

// Chamado ao desenhar a aba Missões com a lista do dia e o estado de cada uma.
export const noticeQuestProgress = (dayKey, quests, stateOf) => {
    if (!coupleId || !currentUser) return;
    const done = quests.filter(q => stateOf(q) === 'completed');
    let mem = readMem();
    if (!mem || mem.day !== dayKey) {
        // Primeira vez no dia: guarda sem festa (para não comemorar o que já estava feito).
        writeMem({ day: dayKey, done: done.map(q => q.instanceId), party: done.length >= quests.length && quests.length > 0 });
        return;
    }
    const fresh = done.filter(q => !mem.done.includes(q.instanceId));
    if (!fresh.length) return;
    const allDone = quests.length > 0 && done.length >= quests.length;
    writeMem({ day: dayKey, done: done.map(q => q.instanceId), party: mem.party || allDone });
    setTimeout(() => {
        fresh.forEach((q, i) => setTimeout(() => floatReward(q), i * 450));
        if (allDone && !mem.party) setTimeout(() => celebrateDay(quests), fresh.length * 450 + 1900);
    }, 250);
};

const floatReward = q => {
    const el = document.createElement('div');
    el.className = 'elo-quest-float';
    el.innerHTML = `<span>${questEmoji(q)}</span> <b>+${Number(q.reward) || 0}</b> <i class="ph-fill ph-coin"></i> <b class="is-xp">+${Number(q.xp) || 0} XP</b>`;
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('is-in'));
    setTimeout(() => el.remove(), 2200);
};

const celebrateDay = quests => {
    const coins = quests.reduce((s, q) => s + (Number(q.reward) || 0), 0);
    const xp = quests.reduce((s, q) => s + (Number(q.xp) || 0), 0);
    const el = document.createElement('div');
    el.className = 'elo-quest-party';
    el.innerHTML = `
        <div class="elo-quest-confetti">${Array.from({ length: 28 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${(i % 7) * 0.12}s;--h:${(i * 47) % 360}"></i>`).join('')}</div>
        <div class="elo-quest-party-card">
            <span class="elo-quest-party-emoji">🏆</span>
            <h2>Dia completo!</h2>
            <p>Você fez todas as ${quests.length} missões de hoje.</p>
            <p class="elo-quest-party-total"><b>+${coins}</b> Coins · <b>+${xp}</b> XP</p>
            <small>Toque para continuar</small>
        </div>`;
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('is-in'));
    const close = () => { el.classList.remove('is-in'); setTimeout(() => el.remove(), 300); };
    setTimeout(() => el.addEventListener('click', close), 500);
    setTimeout(close, 7000);
    try { navigator.vibrate?.([30, 50, 30, 50, 60]); } catch (_) {}
};
// Sandbox (console): eloTestQuestParty()
window.eloTestQuestParty = () => celebrateDay(window.ALL_QUESTS || []);
