// Versão do app web e notas da versão (modal de novidades).
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

const appId = "elo-app-v2";
// V36.7 · Chat Messenger: seleção múltipla, mídia em tela cheia, fixadas, favoritos, links e informações de mensagem.
export const ELO_WEB_VERSION = '37.0-rc1';
// V37 · Notas novas: o modal reaparece uma vez para quem já tinha visto as do V36.12.
// (As antigas falavam do Celestial, que está suspenso.)
export const ELO_WHATSNEW_VERSION = '37.0';
export const ELO_RELEASE_NOTES = [
    '🎨 Temas comprados agora ficam salvos na sua conta: trocar de aparelho ou reinstalar não apaga mais o que você comprou.',
    '💭 125 perguntas do dia e muito mais rodadas no Jogo rápido, sem repetir até acabar.',
    '📅 Pergunta do dia, humor e cápsulas viram o dia à meia-noite do seu horário (antes viravam às 21h).',
    '⚡ App mais leve e mais rápido para abrir, com várias correções nos temas.',
];
