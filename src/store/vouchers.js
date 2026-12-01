// Conclusão e revisão de vales.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { getProfileName } from '../core/people.js';
import { callEconomy } from '../core/worker-client.js';
import { createPartnerNotification } from '../notifications/center.js';

window.markVoucherCompleted = async messageId => {
    try{
        await callEconomy('voucher.claim',{messageId});
        createPartnerNotification({title:'✅ Voucher marcado como realizado',body:`${getProfileName(currentUser.uid)} informou que cumpriu o combinado. Confirme no Chat.`,type:'vouchers',data:{chatMessageId:messageId,voucherReview:true}});
        showToast('Agora falta a confirmação do parceiro.','success');
    }catch(e){showToast(e.message||'Não foi possível atualizar.','error')}
};

window.reviewVoucherCompletion = async (messageId, accepted) => {
    try{
        await callEconomy('voucher.review',{messageId,accepted:accepted===true});
        createPartnerNotification({title:accepted?'❤️ Voucher concluído':'↩️ Ainda está pendente',body:accepted?'O combinado foi confirmado.':'O parceiro informou que o combinado ainda não foi concluído.',type:'vouchers',data:{chatMessageId:messageId}});
        showToast(accepted?'Voucher concluído! ❤️':'Voltou para pendente.','reward');
    }catch(e){showToast(e.message||'Não foi possível confirmar.','error')}
};
