// Confirmação genérica e explicação da sinergia.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { escapeHTML } from './html.js';

let eloConfirmAction = null;
window.openEloConfirm = ({title='Confirmar ação',message='',confirmLabel='Confirmar',danger=false,onConfirm=null}={}) => {
    eloConfirmAction = typeof onConfirm === 'function' ? onConfirm : null;
    openGenericModal(`<div class="space-y-4"><div class="flex items-start justify-between gap-3"><div><p class="text-[10px] uppercase tracking-widest font-black ${danger?'text-red-400':'text-pink-400'}">Confirmação</p><h3 class="text-xl font-black text-white mt-1">${escapeHTML(title)}</h3></div><button data-click="closeGenericModal()" class="w-9 h-9 rounded-full bg-slate-900 text-slate-400">✕</button></div><p class="text-sm text-slate-300 leading-relaxed">${escapeHTML(message)}</p><div class="grid grid-cols-2 gap-2"><button data-click="closeGenericModal()" class="py-3 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 font-black text-xs">Cancelar</button><button data-click="runEloConfirmAction()" class="py-3 rounded-xl ${danger?'bg-red-600':'bg-pink-600'} text-white font-black text-xs">${escapeHTML(confirmLabel)}</button></div></div>`);
};
window.runEloConfirmAction = async () => { const action=eloConfirmAction; eloConfirmAction=null; closeGenericModal(); if(action) await action(); };
window.openSynergyInfo = () => openGenericModal(`<div class="space-y-4"><div class="flex items-start justify-between gap-3"><div><p class="text-[10px] uppercase tracking-widest font-black text-rose-400">❤️ Sinergia</p><h3 class="text-xl font-black text-white mt-1">A conexão de vocês no Elo</h3></div><button data-click="closeGenericModal()" class="text-slate-500">✕</button></div><p class="text-sm text-slate-300 leading-relaxed">A Sinergia cresce com interações dentro do Elo, como conversar e compartilhar mídia no Chat. Ela é um indicador leve de participação, não uma nota do relacionamento.</p><div class="rounded-2xl bg-slate-900 border border-slate-800 p-4"><p class="text-[10px] uppercase tracking-widest font-black text-slate-500">Importante</p><p class="text-xs text-slate-400 mt-1">Não existe “relacionamento melhor” por ter um número maior. É só uma brincadeira de progresso do app.</p></div></div>`);
