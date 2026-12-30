// As linhas da tela de notificações: chave, nome, explicação e se está ligada.
import { RECANTO_NOTICES, noticeOn, noticePref } from '../../shared/recanto-avisos.js';

const RECANTO_ICONS = { segredo: '🗝️', colheita: '🌾' };

export const settingsRows = prefs => [
    ['messages','💬 Mensagens','Novas mensagens do seu parceiro'],
    ['quests','🎯 Missões','Missões concluídas e aprovações'],
    ['streak','🔥 Chama','Check-ins e alertas da Chama'],
    ['vouchers','🎁 Vouchers','Vouchers enviados ou usados'],
    ['moments','📸 Momentos','Novos momentos adicionados'],
    ['achievements','🏆 Conquistas','Conquistas e recompensas'],
    ['daily','💭 Pergunta do Dia','Respostas e novidades da pergunta'],
    ['games','🎲 Jogos','Novas rodadas e desafios do seu amor'],
    ['recanto','🌱 Recanto do Elo','Quando seu amor visita e ajuda na sua fazenda'],
    ...RECANTO_NOTICES.map(({ kind, name, text }) => [noticePref(kind), `${RECANTO_ICONS[kind]} ${name}`, `No Recanto: ${text[0].toLowerCase()}${text.slice(1)}`, noticeOn(prefs, kind)]),
    ['system','✨ Sistema','Avisos gerais do Elo'],
    ['hideContent','🔐 Ocultar conteúdo','Mostra apenas “Você recebeu uma nova notificação no Elo” na tela bloqueada', prefs?.hideContent === true]
].map(([key, title, text, on = prefs?.[key] !== false]) => ({ key, title, text, on }));
