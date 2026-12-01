// Categorias da Loja e guia de uso de cada item.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

// Seed global para a interface DiceBear

// Formato: ID|Categoria|Título|Descrição|Preço
// V37 · Catálogo da Loja movido para elo-economy-v37.js (compartilhado com o Worker).
export const STORE_CATEGORY_INFO = {
    presentes:{name:'Presentes', icon:'heart', purpose:'um presente virtual enviado imediatamente ao parceiro pelo Chat com uma mensagem personalizada'},
    tarefas:{name:'Tarefas', icon:'broom', purpose:'um combinado prático para aliviar ou trocar uma tarefa do dia a dia'},
    mimos:{name:'Mimos', icon:'gift', purpose:'um gesto de carinho que o parceiro realiza depois que o voucher é ativado'},
    experiencias:{name:'Rolês', icon:'ticket', purpose:'uma experiência ou programa para vocês realizarem juntos'},
    buffs:{name:'Buffs', icon:'sparkle', purpose:'uma vantagem temporária dentro da dinâmica do Elo'},
    controle:{name:'Controle', icon:'game-controller', purpose:'o direito de escolher uma decisão leve e específica dentro do combinado descrito'},
    coringas:{name:'Coringas', icon:'magic-wand', purpose:'um voucher flexível que altera ou substitui uma escolha dentro das regras descritas'},
    lembrancas:{name:'Recordar', icon:'camera', purpose:'uma ação voltada a criar, registrar ou revisitar uma memória do casal'},
    epicos:{name:'Épicos', icon:'crown', purpose:'uma recompensa de maior porte que exige planejamento e acordo entre os dois'}
};
// V36.3 · Venda apenas do que o Elo realmente executa hoje.
// Buffs/Coringas antigos continuam reconhecidos na Bolsa para compatibilidade,
// mas saem da vitrine até seus efeitos sistêmicos existirem de verdade.
export const STORE_RECOMMENDED_ORDER = {presentes:0,mimos:1,tarefas:2,lembrancas:3,experiencias:4,controle:5,epicos:6};
export const getStoreItemGuide = item => {
    const cat = STORE_CATEGORY_INFO[item.category] || {name:'Item', purpose:'uma recompensa para a dinâmica do casal'};
    const activation = item.delivery === 'chat_gift'
        ? 'Ao comprar, você escreve uma mensagem. O presente é entregue imediatamente no Chat do casal e as Coins são descontadas no envio.'
        : item.category === 'buffs'
        ? 'Depois da compra, o item vai para sua Bolsa. Ative-o quando quiser usar a vantagem; o parceiro será avisado.'
        : item.category === 'experiencias' || item.category === 'epicos'
            ? 'Depois da compra, o voucher fica na sua Bolsa. Ao ativá-lo, vocês combinam data, limites, orçamento e detalhes antes de realizar.'
            : 'Depois da compra, o voucher fica na sua Bolsa. Quando você ativar, o parceiro será avisado e o efeito passa a valer conforme o combinado.';
    const rules = item.delivery === 'chat_gift'
        ? 'Presente virtual de uso imediato. Ele não cria dívida, não vai para a Bolsa e não precisa de confirmação.'
        : item.category === 'controle' || item.category === 'coringas'
        ? 'Vale para uma situação razoável e consensual. Não obriga ninguém a fazer algo desconfortável, perigoso, caro ou fora dos limites do casal.'
        : item.category === 'epicos' || item.category === 'experiencias'
            ? 'Custos externos, datas e disponibilidade devem ser combinados entre vocês. O Elo registra o voucher, mas não realiza compras ou reservas.'
            : 'O voucher é de uso único. Depois de usado, ele sai da lista de itens disponíveis.';
    const note = item.delivery === 'chat_gift'
        ? 'A mensagem fica registrada junto ao presente no Chat. Capriche: esta é a parte que o parceiro vai guardar.'
        : ['buffs','controle','coringas'].includes(item.category)
        ? 'O efeito é um combinado entre vocês: o Elo registra a compra/uso e avisa o parceiro, mas não força nem executa a ação automaticamente.'
        : 'Ao usar o voucher, ele fica registrado como utilizado na sua Bolsa.';
    return {categoryName:cat.name,purpose:`Este item representa ${cat.purpose}.`,activation,rules,result:`Na prática: ${item.desc}`,note};
};
