// Elo V37 · Catálogo econômico compartilhado.
// Fonte ÚNICA de preços: importado pelo app (src/app.js) e pelo Worker
// (cloudflare-worker/src/index.js), que valida e cobra as compras no servidor.
// Não coloque aqui nada que dependa do navegador (DOM, window, localStorage).

const rawStoreItems = `
1|tarefas|Pular a Louça|O parceiro lava a louça hoje.|50
2|tarefas|Pular o Lixo|O parceiro tira o lixo hoje.|40
3|tarefas|Pular a Cama|O parceiro arruma a cama hoje.|40
4|tarefas|Pular a Varrição|O parceiro varre a casa hoje.|60
5|tarefas|Pular a Limpeza|Escolha uma pequena tarefa doméstica.|100
6|mimos|Café na Cama|Prepara e leva seu café na cama.|300
7|mimos|Água na Mão|O parceiro deve buscar sua bebida.|50
8|mimos|Lanchinho|Prepara ou compra um lanche para você.|150
9|mimos|Docinho|Ganhe seu doce favorito.|200
10|mimos|Chocolate|O parceiro deve aparecer com chocolate.|150
11|mimos|Sobremesa|Você escolhe a sobremesa de hoje.|200
12|mimos|Última Mordida|Direito à última mordida da sobremesa.|100
13|mimos|Última Batata|Ganha a última batata frita.|75
14|experiencias|Escolha do Jantar|Você decide o jantar.|150
15|experiencias|Delivery|O parceiro paga o próximo delivery.|500
16|experiencias|Pizza|Providenciar uma pizza.|500
17|experiencias|Hambúrguer|O parceiro paga um hambúrguer.|400
18|experiencias|Açaí|O parceiro paga seu próximo açaí.|300
19|mimos|Sorvete|Ganhe um sorvete escolhido por você.|250
20|mimos|Café Especial|O parceiro compra seu café favorito.|250
21|tarefas|Padaria|Busca café da manhã na padaria.|200
22|mimos|Lanchinho da Noite|Ganhe um lanche noturno.|250
23|mimos|Mimo Surpresa|Um pequeno mimo surpresa.|300
24|mimos|Flor|Ganhe uma flor.|200
25|mimos|Buquê|Ganhe um pequeno buquê.|600
26|lembrancas|Cartinha|O parceiro escreve uma carta.|400
27|lembrancas|Bilhetinho|Bilhete romântico à mão.|150
28|mimos|Elogio Extra|5 elogios sinceros.|100
29|lembrancas|Declaração|Uma declaração romântica.|200
30|mimos|Beijo Extra|Direito a 10 beijos extras.|100
31|mimos|Abraço Premium|Abraço de pelo menos 1 minuto.|150
32|mimos|Chamego|30 min de carinho e atenção.|300
33|mimos|Colinho|Direito a um período de colo.|250
34|mimos|Dengo|Um mimo escolhido por você.|300
35|mimos|Boa Noite VIP|Despedida especial antes de dormir.|150
36|mimos|Bom Dia VIP|Gesto romântico logo cedo.|150
37|mimos|Massagem Rápida|Massagem de 10 minutos.|300
38|mimos|Massagem Premium|Massagem de 30 minutos.|700
39|mimos|Massagem nos Pés|Massagem nos seus pés.|400
40|mimos|Cabeça nas Nuvens|Massagem relaxante na cabeça.|300
41|controle|Cobertor|O parceiro cuida do cobertor.|50
42|controle|Travesseiro VIP|Escolhe o melhor travesseiro.|75
43|controle|Lugar Favorito|Seu lugar favorito no sofá.|50
44|controle|Controle Absoluto|Você controla a TV.|200
45|controle|DJ do Carro|Você controla a música no carro.|75
46|controle|DJ da Casa|Você escolhe a playlist da casa.|100
47|controle|Filme à Escolha|Escolhe o filme sem discussão.|150
48|controle|Série à Escolha|Escolhe a série da noite.|150
49|controle|Jogo à Escolha|Escolhe o jogo do casal.|150
50|tarefas|Cama Garantida|O parceiro arruma a cama.|50
51|tarefas|Roupa Separada|O parceiro separa sua roupa.|100
52|mimos|Toalha Quentinha|Deixa sua toalha pronta.|150
53|tarefas|Chinelo Express|Busca seu chinelo.|50
54|tarefas|Celular Carregado|Deixa seu celular carregando.|50
55|mimos|Água Gelada|Bebida gelada na mão.|50
56|mimos|Cobertura VIP|Cuidar de você durante a noite.|500
57|tarefas|Dia de Preguiça|Passe livre de 1 tarefa.|150
58|tarefas|Domingo Preguiçoso|Sem tarefas no domingo.|400
59|tarefas|Passe Livre|1 tarefa para o parceiro.|200
60|tarefas|Passe Duplo|2 tarefas para o parceiro.|350
61|tarefas|Passe Triplo|3 tarefas para o parceiro.|500
62|tarefas|Folga Doméstica|Livre de tarefas por 1 dia.|600
63|tarefas|Folga Premium|Livre no fim de semana.|1200
64|controle|Rei/Rainha do Sofá|Atende pedidos no filme.|300
65|controle|Mordomo 1h|Pequenos pedidos por 1 hora.|800
66|mimos|Mimo Livre|Escolhe e realiza um mimo.|250
67|controle|Do Jeitinho|Escolhe como receber o mimo.|300
68|controle|Pedido Especial|Faz um pedido especial razoável.|500
69|mimos|Vale-Carinho|Sessão de carinho sem distrações.|300
70|mimos|Vale-Colinho|30 min de colo e carinho.|400
71|mimos|Vale-Beijo|Escolhe quando receber 10 beijos.|150
72|mimos|Vale-Abraço|5 abraços durante o dia.|200
73|lembrancas|Vale-Elogio|10 coisas que ama em você.|250
74|mimos|Vale-Mimo|Compra um pequeno presente.|500
75|mimos|Vale-Presente|Presente de valor combinado.|1000
76|experiencias|Jantar Delivery|Paga o delivery de hoje.|500
77|experiencias|Café na Rua|Paga um café para o casal.|500
78|experiencias|Sorvete a Dois|Passeio para tomar sorvete.|500
79|experiencias|Açaí a Dois|Paga saída para açaí.|500
80|experiencias|Hambúrguer a Dois|Jantar de hambúrguer.|700
81|experiencias|Pizza a Dois|Paga pizza para o casal.|700
82|experiencias|Pastelzinho|Passeio para comer pastel.|400
83|experiencias|Café da Manhã|Paga um café da manhã fora.|800
84|experiencias|Almoço Fora|Paga o próximo almoço.|1000
85|experiencias|Jantar Fora|Paga o próximo jantar.|1200
86|experiencias|Cinema|Paga uma sessão de cinema.|1000
87|experiencias|Cinema Premium|Cinema, pipoca e bebida.|1500
88|experiencias|Filme em Casa VIP|Noite de cinema em casa.|600
89|experiencias|Piquenique|Organiza um piquenique.|1200
90|experiencias|Passeio Surpresa|Passeio sem revelar destino.|1500
91|experiencias|Encontro Surpresa|Organiza um encontro completo.|2000
92|experiencias|Jantar Romântico|Organiza jantar romântico.|2000
93|experiencias|Jantar Luz Velas|Decoração e velas.|2500
94|experiencias|Noite Temática|Noite com tema escolhido.|2000
95|experiencias|Noite do Pijama|Pijama e filmes.|1000
96|experiencias|Acampamento na Sala|Monta cabana na sala.|1000
97|experiencias|Noite Sem Celular|Noite sem usar o celular.|1500
98|mimos|Dia de Spa|Dia de autocuidado em casa.|2000
99|experiencias|Spa Premium|Spa para o casal.|4000
100|mimos|Massagem Pro|Massagem profissional.|3000
101|mimos|Dia de Beleza|Cuidados pessoais.|2000
102|mimos|Príncipe/Princesa|Dia inteiro de mimos.|3000
103|epicos|Dia Perfeito|Dia baseado no que você gosta.|5000
104|experiencias|Passeio no Parque|Organiza ida ao parque.|500
105|experiencias|Pôr do Sol|Passeio para ver o pôr do sol.|600
106|experiencias|Nascer do Sol|Passeio ver nascer do sol.|800
107|experiencias|Praia|Dia de praia.|1500
108|experiencias|Praia VIP|Dia de praia com tudo organizado.|3000
109|experiencias|Piscina|Ganhe um dia de piscina.|1000
110|experiencias|Trilha|Organiza uma trilha.|1500
111|experiencias|Bicicleta|Passeio de bicicleta.|1000
112|experiencias|Boliche|Paga partida de boliche.|1500
113|experiencias|Karaokê|Paga noite de karaokê.|2000
114|experiencias|Fliperama|Paga sessão de jogos.|1500
115|experiencias|Kart|Paga corrida de kart.|2500
116|experiencias|Escape Room|Paga experiência escape room.|2500
117|experiencias|Parque Diversões|Dia de parque.|3000
118|experiencias|Roda-Gigante|Passeio na roda-gigante.|1500
119|experiencias|Teatro|Paga uma ida ao teatro.|2500
120|experiencias|Show|Ingresso para um show.|4000
121|experiencias|Museu|Visita cultural.|1000
122|experiencias|Dia de Turista|Ponto turístico para visitar.|1500
123|experiencias|Cidade Vizinha|Passeio para outra cidade.|2000
124|experiencias|Bate-Volta|Viagem de um dia.|3000
125|epicos|Viagem Curta|Um bate-volta ou fim de semana simples planejado pelo casal.|8000
126|epicos|Hotel|Uma noite em hotel.|5000
127|epicos|Hotel Premium|Noite em hotel especial.|10000
128|epicos|Pousada Romântica|Uma noite em pousada.|7500
129|epicos|Chalé|Escapada para um chalé.|8000
130|epicos|Cabana Sonhos|Noite romântica na cabana.|12000
131|epicos|Fim de Semana|Fim de semana completo.|7500
132|epicos|FDS Premium|Hospedagem + refeições + passeio.|15000
133|epicos|Road Trip|Viagem de carro.|10000
134|epicos|Road Trip Pro|Viagem maior de carro.|20000
135|epicos|Viagem Surpresa|Quem resgatar escolhe ou combina um destino e o parceiro ajuda a organizar.|15000
136|epicos|Viagem dos Sonhos|Começar a planejar grande viagem.|25000
137|epicos|Passaporte do Amor|Viagem internacional.|50000
138|epicos|Férias dos Sonhos|Férias completa.|100000
139|epicos|Lua de Mel 2.0|Viagem romântica especial.|75000
140|epicos|Experiência Inédita|Escolham uma atividade que nenhum dos dois tenha feito antes.|10000
141|buffs|Proteção Seq|Protege sua sequência por 1 dia.|300
142|buffs|Escudo Seq|Protege a sequência por 3 dias.|800
143|buffs|Escudo Supremo|Protege a sequência por 7 dias.|2000
144|buffs|Congelar Seq|Congela sua sequência por 24h.|500
145|buffs|Dobro de Moedas|Duplica moedas de uma recompensa.|500
146|buffs|Moeda Extra|Ganhe um bônus de moedas.|200
147|buffs|Bônus Surpresa|Receba um bônus aleatório.|300
148|buffs|Reroll|Troca missão diária por outra.|150
149|buffs|Reroll Premium|Troca qualquer desafio.|400
150|buffs|Pular Desafio|Pula sem perder sequência.|300
151|buffs|Pular Premium|Pula um desafio difícil.|700
152|buffs|Segunda Chance|Tente novamente missão falhada.|250
153|buffs|Perdão|Remove uma penalidade.|500
154|buffs|Anistia|Remove todas as penalidades.|1500
155|buffs|Moeda Protegida|Evita perder moedas na penalidade.|400
156|buffs|Imunidade|Proteção contra uma penalidade.|600
157|buffs|Imunidade 24h|Nenhuma penalidade em 24h.|800
158|buffs|Imunidade 7D|Proteção por uma semana.|3000
159|coringas|Roubo Permitido|Rouba pequenas moedas do parceiro.|500
160|coringas|Roubo Premium|Rouba grande quantia de moedas.|1000
161|coringas|Transferência Livre|Receba moedas do parceiro.|300
162|coringas|Presente Moedas|Parceiro transfere para você.|500
163|buffs|Taxa Zero|Transferência sem custo.|200
164|buffs|Bônus Casal|Bônus de moedas para os dois.|800
165|buffs|Modo Dobrado|Próxima recompensa do casal dobra.|1000
166|buffs|Combo Amor|Três recompensas com bônus.|1500
167|buffs|XP Extra|Ganhe XP adicional.|300
168|buffs|XP Dobrado|Dobre o XP de uma atividade.|600
169|buffs|Level Up|Grande bônus de experiência.|1500
170|coringas|Caixa Misteriosa|Recompensa aleatória.|500
171|coringas|Caixa Rara|Chance de recompensa rara.|1000
172|coringas|Caixa Épica|Chance de recompensa épica.|3000
173|coringas|Caixa Lendária|Chance de recompensa lendária.|10000
174|coringas|Escolha da Caixa|Escolhe entre 3 recompensas.|800
175|coringas|Roleta do Amor|Gire a roleta de recompensas.|300
176|coringas|Roleta Premium|Roleta com recompensas melhores.|1000
177|buffs|Passe Diário|Vantagem especial por 24h.|500
178|buffs|Passe Semanal|Vantagem durante uma semana.|2000
179|buffs|Passe VIP|Vantagens premium.|5000
180|buffs|VIP do Amor|Benefícios premium por 7 dias.|10000
181|controle|Eu Escolho|Você escolhe o próximo programa.|150
182|controle|Você Decide Depois|O parceiro perde o direito de escolha.|200
183|controle|Minha Vez|Você escolhe a próxima atividade.|150
184|controle|Sem Reclamar|Parceiro não pode reclamar da escolha.|300
185|controle|Escolha Absoluta|Escolhe entre 2 e o parceiro aceita.|400
186|controle|Última Palavra|Decide a próxima atividade.|500
187|controle|Chef da Noite|Você decide o jantar.|200
188|controle|Rainha do Controle|Você controla a TV.|200
189|controle|DJ Supremo|Controla músicas do próximo passeio.|250
190|controle|Diretor Filme|Escolhe filme, pipoca e bebida.|300
191|controle|Diretor Noite|Escolhe toda a programação da noite.|600
192|controle|Comandante Domingo|Escolhe o programa do domingo.|500
193|controle|Comandante FDS|Decide o roteiro do fim de semana.|1000
194|controle|Passeio Obrigatório|Parceiro deve aceitar o passeio.|700
195|controle|Encontro Obrigatório|Parceiro organiza encontro.|1500
196|controle|Mimo Obrigatório|Parceiro escolhe mimo.|500
197|controle|Carinho Obrigatório|30 min de atenção exclusiva.|500
198|controle|Telefone Proibido|Parceiro sem celular no encontro.|300
199|controle|Modo Casal|1h sem celular para os dois.|400
200|controle|Olho no Olho|10 min de dedicação exclusiva.|300
201|controle|Sem Não Sei|Parceiro escolhe opções que der.|200
202|controle|Você Escolhe|Aceita sua escolha entre três.|250
203|controle|Hoje Eu Mando|Escolhe a programação da noite.|500
204|controle|Hoje Você Cuida|Parceiro cuida dos detalhes.|600
205|controle|Dia do Mimado|Parceiro faz três mimos.|1500
206|epicos|Dia da Rainha|Um dia especial para você.|3000
207|epicos|Dia do Rei|Um dia especial para você.|3000
208|controle|Vale-Pedido|Faça um pedido razoável.|700
209|controle|Pedido Premium|Dois pedidos razoáveis.|1200
210|controle|Vale-Vontade|Experiência simples do parceiro.|1000
211|experiencias|Vale-Surpresa|Parceiro prepara surpresa.|1500
212|experiencias|Surpresa Premium|Surpresa maior do parceiro.|3000
213|experiencias|Vale-Encontro|Marcar um encontro.|1500
214|experiencias|Vale-Jantar|Organizar um jantar.|1500
215|experiencias|Vale-Passeio|Organizar um passeio.|1000
216|experiencias|Vale-Cinema|Levar ao cinema.|1500
217|experiencias|Vale-Sorvete|Levar para tomar sorvete.|500
218|experiencias|Vale-Café|Levar para tomar café.|600
219|experiencias|Vale-Praia|Organizar dia de praia.|2000
220|experiencias|Vale-Piquenique|Organizar um piquenique.|1500
221|coringas|Coringa|Troca por vantagem comum.|1000
222|coringas|Coringa Raro|Vantagem de até 3k moedas.|3000
223|coringas|Coringa Épico|Vantagem de até 10k moedas.|10000
224|coringas|Coringa Lendário|Vantagem especial.|25000
225|coringas|Vale Tudo|Qualquer voucher inferior.|2000
226|coringas|Compra em Dobro|Dois vouchers pagando menos.|1500
227|coringas|Desconto Amor|50% de desconto no próximo.|500
228|coringas|Desconto VIP|75% de desconto no próximo.|1500
229|coringas|Compra Grátis|Próximo comum é gratuito.|2000
230|coringas|Roubo Voucher|Escolhe voucher do parceiro.|2500
231|coringas|Troca Justa|Troca seu voucher pelo dele.|500
232|coringas|Troca Secreta|Troca sem revelar qual escolheu.|1000
233|coringas|Bloqueio|Bloqueia vantagem por 24h.|500
234|coringas|Contra-Ataque|Cancela voucher do parceiro.|1500
235|coringas|Escudo Voucher|Protege voucher contra cancelamento.|700
236|coringas|Espelho|Copie último usado pelo parceiro.|1000
237|coringas|Duplicador|Duplica um voucher seu.|2000
238|coringas|Multiplicador|Voucher comum para premium.|3000
239|coringas|Upgrade|Aumente a potência do próximo.|1500
240|coringas|Upgrade Supremo|Transforma vantagem em máxima.|5000
241|coringas|Presente Mist.|Dê voucher aleatório ao parceiro.|500
242|coringas|Presente Escolhido|Dê qualquer voucher ao parceiro.|300
243|coringas|Presente Premium|Dê voucher de até 5k.|1000
244|coringas|Presente Épico|Dê voucher de até 15k.|3000
245|coringas|Presente Lendário|Dê voucher de até 50k.|10000
246|coringas|Vale Amor|Cria vantagem para o parceiro.|1500
247|coringas|Vale Custom|Cria seu próprio voucher.|2000
248|coringas|Vale Especial|Vale flexível para um mimo ou pedido razoável combinado entre vocês.|3000
249|coringas|Vale Secreto|Parceiro descobre só ao usar.|5000
250|coringas|Vale dos Sonhos|Desejo do parceiro em voucher.|10000
251|lembrancas|Carta de Amor|Escreve uma carta para você.|500
252|lembrancas|Dec. Particular|Declaração exclusiva.|300
253|lembrancas|Dec. Pública|Declaração pública de carinho.|1000
254|lembrancas|Playlist|Cria uma playlist para você.|500
255|lembrancas|Foto Favorita|Revela foto favorita de vocês.|300
256|lembrancas|Álbum do Casal|Organiza um pequeno álbum.|1000
257|lembrancas|Vídeo do Amor|Vídeo com memórias.|2000
258|lembrancas|Recriar Encontro|Recria encontro especial.|2500
259|lembrancas|Foto Recriada|Refaz foto antiga juntos.|800
260|lembrancas|Memória Fav.|Conta uma lembrança especial.|200
261|lembrancas|5 Motivos|5 motivos porque ama você.|250
262|lembrancas|10 Motivos|10 motivos porque é especial.|400
263|lembrancas|20 Motivos|20 motivos porque ama você.|700
264|lembrancas|Apelido VIP|Escolhe apelido por um dia.|150
265|mimos|Beijo Surpresa|Surpresa com um beijo.|150
266|mimos|Abraço Surpresa|Abraço inesperado no dia.|150
267|mimos|Mão Dada|De mãos dadas no passeio.|200
268|mimos|Dança a Dois|Dançar música com você.|400
269|experiencias|Noite Romântica|Organiza noite romântica.|2500
270|experiencias|Noite Inesquecível|Experiência romântica completa.|5000
271|epicos|Rainha do Dia|Faz o possível para o seu dia.|5000
272|epicos|FDS VIP|Planeja todo o fim de semana.|7500
273|epicos|FDS dos Sonhos|Organiza experiência completa.|15000
274|epicos|Jantar 5 Estrelas|Restaurante especial.|10000
275|epicos|Hotel 5 Estrelas|Noite em hotel alto padrão.|15000
276|epicos|Dia de Luxo|Dia de experiências especiais.|12000
277|epicos|Spa dos Sonhos|Dia completo de relaxamento.|10000
278|epicos|Passeio Premium|Experiência especial.|8000
279|epicos|Fim de Semana Completo|Fim de semana com roteiro, atividades e organização combinados previamente.|25000
280|epicos|Bate-Volta VIP|Dia planejado.|8000
281|epicos|Road Trip Rom.|Viagem de carro.|20000
282|epicos|Viagem Surpresa Premium|Uma viagem surpresa mais completa, com roteiro e detalhes combinados pelo casal.|30000
283|epicos|Viagem Sonhos|Organizar viagem desejada.|40000
284|epicos|Férias Sonhos|Grande viagem de férias.|100000
285|epicos|Lua de Mel 2.0|Viagem romântica especial.|75000
286|epicos|Sonho Antigo|Ajuda a realizar sonho seu.|50000
287|epicos|Grande Surpresa|Prepara surpresa memorável.|20000
288|epicos|Experiência Inédita Premium|Uma experiência inédita mais elaborada, planejada especialmente para o casal.|15000
289|epicos|Dia Perfeito Premium|Um dia inteiro planejado com base nas preferências de quem usar.|20000
290|epicos|Vale Experiência Especial|Vale para uma experiência especial de maior porte, definida em comum acordo.|10000
291|epicos|Vale Premium|Experiência de alto nível.|20000
292|epicos|Vale Épico|Experiência memorável.|30000
293|epicos|Vale Lendário|Grande experiência para o casal.|50000
294|epicos|Desejo Supremo|Realiza um desejo razoável.|50000
295|epicos|Coringa Supremo|Troca por qualquer voucher.|50000
296|epicos|Passe Livre Sup.|Até três vantagens disponíveis.|25000
297|epicos|Dia dos Sonhos|Organiza tudo para você.|25000
298|epicos|Exp. Lendária|Marcada na história do casal.|50000
299|epicos|O Grande Prêmio|Recompensa previamente combinada.|75000
300|epicos|Férias Supremo|Viagem de férias planejada.|100000`;

// Catálogo da loja. Remove apenas duplicatas realmente idênticas.
const parsedStoreItems = rawStoreItems.trim().split('\n').map(line => {
    const [id, category, title, desc, price] = line.split('|');
    return { id, category, title, desc, price: parseInt(price) };
});
const storeSeen = new Set();
const baseStoreItems = parsedStoreItems.filter(item => {
    const key = `${item.title.trim().toLowerCase()}|${item.desc.trim().toLowerCase()}|${item.price}`;
    if (storeSeen.has(key)) return false;
    storeSeen.add(key);
    return true;
});
// V36.2 · Presentes virtuais são enviados imediatamente pelo Chat e não entram na Bolsa.
export const VIRTUAL_GIFTS = [
    {id:'301',category:'presentes',title:'Rosa Virtual',desc:'Envie uma rosa com uma mensagem personalizada.',price:100,delivery:'chat_gift',emoji:'🌹',giftKind:'rose'},
    {id:'302',category:'presentes',title:'Carta Digital',desc:'Uma carta de amor que chega em um envelope especial no Chat.',price:250,delivery:'chat_gift',emoji:'💌',giftKind:'letter'},
    {id:'303',category:'presentes',title:'Chocolate Virtual',desc:'Um chocolate virtual acompanhado da sua mensagem.',price:300,delivery:'chat_gift',emoji:'🍫',giftKind:'chocolate'},
    {id:'304',category:'presentes',title:'Buquê Virtual',desc:'Um buquê animado para marcar um momento especial.',price:500,delivery:'chat_gift',emoji:'💐',giftKind:'bouquet'},
    {id:'305',category:'presentes',title:'Ursinho Virtual',desc:'Um ursinho carinhoso enviado diretamente no Chat.',price:750,delivery:'chat_gift',emoji:'🧸',giftKind:'teddy'},
    {id:'306',category:'presentes',title:'Coração Especial',desc:'Um coração especial com destaque maior no Chat.',price:1000,delivery:'chat_gift',emoji:'💖',giftKind:'heart'},
    {id:'307',category:'presentes',title:'Chuva de Corações',desc:'Um presente premium com uma chuva de corações no Chat.',price:1500,delivery:'chat_gift',emoji:'💕',giftKind:'heart_rain'}
];
// V37 · Etapa 5 · Revisão da Loja (docs/LOJA-REVISAO.md): itens repetidos saem da vitrine.
// Um item retirado continua no catálogo (quem já tem o vale na Bolsa usa normalmente), mas
// não é mais vendido: isStoreItemLive() devolve false e o Worker recusa a compra.
export const STORE_RETIRED_IDS = new Set([
    // mimos
    '55','30','266','70','69','66','22','101','102',
    // tarefas
    '50','5','57','58',
    // controle
    '197','67','196','188','183','186','182','202','203','187','198','68','210','195',
    // experiências
    '76','217','16','218','215','216','214','220','219','123',
    // épicos
    '285','284','300','283','281','272','273','279','289','297','288','290','278','291','292','293','298','299','295','296','127','271','207','280',
    // lembranças
    '26','252','261','73'
]);
const STORE_EDITS = {
    // mimos
    '71': { price: 100, desc: '10 beijos quando você quiser.' },
    '265': { price: 100, desc: 'O parceiro escolhe a hora de te surpreender com um beijo.' },
    '31': { price: 100 },
    '72': { price: 150 },
    '33': { price: 200, desc: '15 minutos de colo.' },
    '34': { title: 'Mimo à Escolha', desc: 'Você escolhe o mimo e o parceiro realiza.' },
    '98': { desc: 'Um dia de beleza e autocuidado em casa.' },
    // tarefas
    '59': { price: 100, desc: 'O parceiro faz 1 tarefa à sua escolha.' },
    '60': { price: 180, desc: 'O parceiro faz 2 tarefas à sua escolha.' },
    '61': { price: 250, desc: 'O parceiro faz 3 tarefas à sua escolha.' },
    '62': { price: 500, desc: 'Livre das tarefas num dia à sua escolha.' },
    // controle
    '44': { title: 'Controle da TV', price: 150, desc: 'Você controla a TV hoje.' },
    '185': { price: 300, desc: 'Você dá 2 opções e o parceiro aceita uma delas.' },
    '191': { title: 'Diretor da Noite', price: 500 },
    '199': { price: 300 },
    '200': { price: 150 },
    '208': { price: 500 },
    '209': { price: 900 },
    // experiências
    '81': { price: 600 },
    '124': { price: 2500 },
    '97': { price: 800 },
    // épicos
    '136': { price: 30000 },
    '206': { title: 'Dia de Realeza', desc: 'Um dia inteiro de mimos e cuidados para você.' },
    // lembranças
    '251': { price: 400 },
    '262': { price: 300 },
    '263': { price: 600 },
    '253': { title: 'Declaração Pública' },
    '260': { title: 'Memória Favorita' }
};
// Itens novos da revisão (ids a partir de 308).
const STORE_NEW_ITEMS = [
    { id: '308', category: 'mimos', title: 'Cafuné', desc: '10 minutos de cafuné.', price: 150, emoji: '💆' },
    { id: '309', category: 'mimos', title: 'Banho Relaxante', desc: 'O parceiro prepara um banho caprichado: música, toalha e cheirinho.', price: 400, emoji: '🛁' },
    { id: '310', category: 'mimos', title: 'Café da Tarde', desc: 'O parceiro prepara um café da tarde para vocês.', price: 300, emoji: '☕' },
    { id: '311', category: 'mimos', title: 'Recadinhos Escondidos', desc: '5 bilhetinhos espalhados pela casa para você achar.', price: 250, emoji: '📝' },
    { id: '312', category: 'tarefas', title: 'Mercado por Minha Conta', desc: 'O parceiro faz as compras da semana.', price: 200, emoji: '🛒' },
    { id: '313', category: 'tarefas', title: 'Roupa Lavada', desc: 'O parceiro lava e estende a roupa.', price: 150, emoji: '👕' },
    { id: '314', category: 'tarefas', title: 'Hoje Eu Cozinho', desc: 'O parceiro cozinha o jantar e lava a louça.', price: 250, emoji: '🍝' },
    { id: '315', category: 'tarefas', title: 'Pet por Minha Conta', desc: 'O parceiro passeia e cuida do pet hoje.', price: 100, emoji: '🐶' },
    { id: '316', category: 'tarefas', title: 'Banheiro Brilhando', desc: 'O parceiro limpa o banheiro.', price: 150, emoji: '🚿' },
    { id: '317', category: 'controle', title: 'Veto', desc: 'Vete uma escolha do parceiro, uma vez.', price: 300, emoji: '✋' },
    { id: '318', category: 'controle', title: 'Cardápio da Semana', desc: 'Você escolhe o cardápio dos jantares da semana.', price: 400, emoji: '📋' },
    { id: '319', category: 'experiencias', title: 'Noite de Jogos', desc: 'Jogos de tabuleiro ou de cartas, com petiscos.', price: 400, emoji: '🎲' },
    { id: '320', category: 'experiencias', title: 'Cozinhar Juntos', desc: 'Uma receita nova feita a dois.', price: 600, emoji: '👩‍🍳' },
    { id: '321', category: 'experiencias', title: 'Ver as Estrelas', desc: 'Uma noite olhando o céu, com manta e lanche.', price: 800, emoji: '🌌' },
    { id: '322', category: 'experiencias', title: 'Feirinha', desc: 'Passeio por uma feira ou mercadinho de rua.', price: 600, emoji: '🧺' },
    { id: '323', category: 'experiencias', title: 'Ensaio a Dois', desc: 'Uma tarde de fotos do casal.', price: 1500, emoji: '📷' },
    { id: '324', category: 'experiencias', title: 'Aula a Dois', desc: 'Aula de dança, cerâmica, culinária… algo novo para os dois.', price: 2500, emoji: '🎨' },
    { id: '325', category: 'lembrancas', title: 'Carta para o Futuro', desc: 'Uma carta para abrir daqui a 1 ano (use a Cápsula do tempo).', price: 400, emoji: '⏳' },
    { id: '326', category: 'lembrancas', title: 'Mapa do Nosso Amor', desc: 'Um mapa com os lugares importantes de vocês.', price: 800, emoji: '🗺️' },
    { id: '327', category: 'lembrancas', title: 'Pote de Recados', desc: 'Um pote com 30 bilhetinhos para abrir um por dia.', price: 1200, emoji: '🫙' },
    { id: '328', category: 'lembrancas', title: 'Retrospectiva', desc: 'Um vídeo ou slides com o melhor do ano de vocês.', price: 1500, emoji: '🎞️' },
    { id: '329', category: 'epicos', title: 'Show dos Sonhos', desc: 'Ingresso para o show de um artista que você ama.', price: 12000, emoji: '🎤' },
    { id: '330', category: 'epicos', title: 'Ensaio Profissional', desc: 'Ensaio do casal com fotógrafo.', price: 10000, emoji: '📸' },
    { id: '331', category: 'epicos', title: 'Acampamento de Verdade', desc: 'Um fim de semana acampando.', price: 8000, emoji: '🏕️' }
];
const revisedStoreItems = [...baseStoreItems.map(item => {
    const edit = STORE_EDITS[item.id];
    const out = edit ? { ...item, ...edit } : item;
    return STORE_RETIRED_IDS.has(item.id) ? { ...out, retired: true } : out;
}), ...STORE_NEW_ITEMS];

export const STORE_ITEMS = [...VIRTUAL_GIFTS, ...revisedStoreItems];
// Ids dos itens que entraram na revisão (a vitrine mostra em "Novos").
export const STORE_NEW_IDS = new Set(STORE_NEW_ITEMS.map(item => item.id));

export const STORE_LIVE_CATEGORIES = new Set(['presentes','tarefas','mimos','experiencias','controle','lembrancas','epicos']);
export const isStoreItemLive = item => !!item && !item.retired && STORE_LIVE_CATEGORIES.has(item.category);
export const getStoreItem = id => STORE_ITEMS.find(item => String(item.id) === String(id));

// Preços de aparência. Temas fora desta lista (akai, red, blue, green, museum, cinema, rustic) são gratuitos.
export const THEME_PRICES = { akai: 0, sakura: 1200, midnight: 1700, cozy: 800, celestial: 3200 };
export const CUSTOM_THEME_PRICE = 900;
export const CUSTOM_PARTICLE_PRICES = { none: 0, hearts: 250, petals: 350, stars: 400, bubbles: 300, sparks: 450 };

// Missões diárias: a recompensa é validada no servidor por este catálogo.
// REGRA DE PRODUTO: toda missão precisa ser executável e verificável antes do reset diário.
export const DAILY_QUEST_POOL = [
    { id: 'q1', title: 'Dizer "eu te amo" em um momento inesperado hoje', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 20, xp: 15 },
    { id: 'q2', title: 'Mandar uma mensagem carinhosa sem motivo específico', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 25, xp: 20 },
    { id: 'q3', title: 'Fazer um elogio sincero sobre a personalidade do seu amor', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 30, xp: 10 },
    { id: 'q4', title: 'Dar um abraço de 20 segundos ou enviar uma mensagem de abraço se estiverem longe', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 15, xp: 15 },
    { id: 'q5', title: 'Perguntar como foi o dia e ouvir a resposta com atenção', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 20, xp: 20 },
    { id: 'q6', title: 'Enviar uma música que lembre vocês dois e dizer por quê', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 25, xp: 10 },
    { id: 'q7', title: 'Agradecer por uma atitude específica do seu amor', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 30, xp: 15 },
    { id: 'q8', title: 'Dar um beijo inesperado ou mandar um beijo virtual se estiverem longe', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 15, xp: 20 },
    { id: 'q9', title: 'Perguntar qual foi a melhor parte do dia do seu amor', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 20, xp: 10 },
    { id: 'q10', title: 'Fazer seu amor rir de propósito', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 25, xp: 15 },
    { id: 'q11', title: 'Mandar um áudio curto dizendo algo que admira no seu amor', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 30, xp: 20 },
    { id: 'q12', title: 'Compartilhar uma foto simples mostrando um pedacinho do seu dia', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 15, xp: 10 },
    { id: 'q13', title: 'Dar bom dia de um jeito diferente do habitual', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 20, xp: 15 },
    { id: 'q14', title: 'Dar boa noite com uma mensagem carinhosa e específica', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 25, xp: 20 },
    { id: 'q15', title: 'Fazer 5 minutos de carinho ou dedicar 5 minutos de atenção total à distância', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 30, xp: 10 },
    { id: 'q16', title: 'Oferecer ajuda em uma pequena tarefa de hoje sem esperar que peçam', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 15, xp: 15 },
    { id: 'q17', title: 'Levar uma bebida para seu amor ou lembrá-lo com carinho de se hidratar se estiverem longe', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 20, xp: 20 },
    { id: 'q18', title: 'Contar uma lembrança engraçada de vocês', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 25, xp: 10 },
    { id: 'q19', title: 'Dizer três coisas que você gosta no seu amor', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 30, xp: 15 },
    { id: 'q20', title: 'Perguntar se existe alguma pequena coisa que você pode fazer para melhorar o dia dele', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 15, xp: 20 },
    { id: 'q21', title: 'Inventar um apelido carinhoso novo e explicar por que ele combina com seu amor', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 20, xp: 10 },
    { id: 'q22', title: 'Escolher um emoji para representar o relacionamento hoje e explicar a escolha', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 25, xp: 15 },
    { id: 'q23', title: 'Dar as mãos por alguns minutos ou fazer uma chamada curta de companhia se estiverem longe', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 30, xp: 20 },
    { id: 'q24', title: 'Elogiar algo no seu amor que não seja aparência', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 15, xp: 10 },
    { id: 'q25', title: 'Perguntar o que deixaria o dia do seu amor um pouco melhor', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 20, xp: 15 },
    { id: 'q26', title: 'Compartilhar uma pequena conquista ou coisa boa que aconteceu no seu dia', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 25, xp: 20 },
    { id: 'q27', title: 'Mandar uma mensagem dizendo que sentiu saudade em algum momento de hoje', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 30, xp: 10 },
    { id: 'q28', title: 'Relembrar como vocês se conheceram e citar um detalhe daquele começo', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 15, xp: 15 },
    { id: 'q29', title: 'Escolher uma foto favorita de vocês e dizer o que gosta nela', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 20, xp: 20 },
    { id: 'q30', title: 'Preparar uma bebida para seu amor ou combinar uma pausa para beber algo juntos à distância', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 25, xp: 10 },
    { id: 'q31', title: 'Deixar um bilhete carinhoso físico ou digital para seu amor encontrar hoje', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 30, xp: 15 },
    { id: 'q32', title: 'Perguntar qual música seu amor mais ouviu nos últimos dias', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 15, xp: 20 },
    { id: 'q33', title: 'Contar uma coisa de hoje que fez você lembrar do seu amor', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 20, xp: 10 },
    { id: 'q34', title: 'Dar uma sequência de carinho ou mandar cinco beijos virtuais se estiverem longe', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 25, xp: 15 },
    { id: 'q35', title: 'Fazer um elogio sincero sobre o sorriso do seu amor', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 30, xp: 20 },
    { id: 'q36', title: 'Perguntar qual comida seu amor escolheria se pudesse pedir qualquer coisa agora', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 15, xp: 10 },
    { id: 'q37', title: 'Enviar um meme ou vídeo curto que tenha a cara de vocês', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 20, xp: 15 },
    { id: 'q38', title: 'Falar uma qualidade do seu amor que você aprendeu a admirar com o tempo', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 25, xp: 20 },
    { id: 'q39', title: 'Arrumar uma pequena coisa para facilitar o dia do seu amor ou ajudá-lo remotamente com algo simples', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 30, xp: 10 },
    { id: 'q40', title: 'Dizer qual momento recente com seu amor você mais gostou e por quê', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 15, xp: 15 },
    { id: 'q41', title: 'Perguntar qual lugar seu amor gostaria de conhecer com você', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 20, xp: 20 },
    { id: 'q42', title: 'Mandar uma mensagem só com emojis e deixar seu amor adivinhar o significado', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 25, xp: 10 },
    { id: 'q43', title: 'Escolher uma música para ser a trilha sonora de vocês hoje', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 30, xp: 15 },
    { id: 'q44', title: 'Contar uma coisa pela qual você é grato no relacionamento', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 15, xp: 20 },
    { id: 'q45', title: 'Fazer um cafuné por 3 minutos ou mandar um áudio relaxante se estiverem longe', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 20, xp: 10 },
    { id: 'q46', title: 'Surpreender com um abraço ou com uma mensagem inesperada se estiverem longe', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 25, xp: 15 },
    { id: 'q47', title: 'Perguntar qual sobremesa seu amor escolheria agora', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 30, xp: 20 },
    { id: 'q48', title: 'Mostrar que você lembra de um detalhe que seu amor contou recentemente', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 15, xp: 10 },
    { id: 'q49', title: 'Elogiar uma escolha ou decisão recente do seu amor', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 20, xp: 15 },
    { id: 'q50', title: 'Passar 10 minutos sem distrações dando atenção total ao seu amor, presencialmente ou em chamada', difficulty: 'easy', difficultyLabel: 'Fácil', reward: 25, xp: 20 },
    { id: 'q51', title: 'Preparar uma pequena surpresa usando algo que você já tem ou uma mensagem criativa', difficulty: 'medium', difficultyLabel: 'Média', reward: 35, xp: 30 },
    { id: 'q52', title: 'Criar um mini encontro de 20 minutos para acontecer ainda hoje, presencialmente ou em chamada', difficulty: 'medium', difficultyLabel: 'Média', reward: 45, xp: 40 },
    { id: 'q53', title: 'Escrever uma mensagem com cinco motivos específicos pelos quais ama seu parceiro', difficulty: 'medium', difficultyLabel: 'Média', reward: 55, xp: 50 },
    { id: 'q54', title: 'Resolver uma pequena tarefa para aliviar o dia do seu amor', difficulty: 'medium', difficultyLabel: 'Média', reward: 65, xp: 30 },
    { id: 'q55', title: 'Preparar um lanche simples ou escolher algo que vocês possam comer juntos em chamada', difficulty: 'medium', difficultyLabel: 'Média', reward: 35, xp: 40 },
    { id: 'q56', title: 'Criar uma playlist de pelo menos 5 músicas para vocês e enviar hoje', difficulty: 'medium', difficultyLabel: 'Média', reward: 45, xp: 50 },
    { id: 'q57', title: 'Escolher uma foto antiga e recriar hoje algum detalhe dela, presencialmente ou à distância', difficulty: 'medium', difficultyLabel: 'Média', reward: 55, xp: 30 },
    { id: 'q58', title: 'Separar 30 minutos sem distrações só para conversar', difficulty: 'medium', difficultyLabel: 'Média', reward: 65, xp: 40 },
    { id: 'q59', title: 'Perguntar sobre um sonho do seu amor e conversar hoje sobre uma forma de apoiá-lo', difficulty: 'medium', difficultyLabel: 'Média', reward: 35, xp: 50 },
    { id: 'q60', title: 'Escrever um bilhete curto, físico ou digital, e entregar hoje', difficulty: 'medium', difficultyLabel: 'Média', reward: 45, xp: 30 },
    { id: 'q61', title: 'Escolher um filme ou episódio pensando no gosto do seu amor e assistir pelo menos parte juntos hoje', difficulty: 'medium', difficultyLabel: 'Média', reward: 55, xp: 40 },
    { id: 'q62', title: 'Preparar um café da manhã, lanche ou pequena refeição especial ainda hoje', difficulty: 'medium', difficultyLabel: 'Média', reward: 65, xp: 50 },
    { id: 'q63', title: 'Fazer 10 minutos de massagem ou conduzir um momento de relaxamento à distância', difficulty: 'medium', difficultyLabel: 'Média', reward: 35, xp: 30 },
    { id: 'q64', title: 'Fazer uma caminhada curta juntos hoje ou uma chamada enquanto cada um caminha', difficulty: 'medium', difficultyLabel: 'Média', reward: 45, xp: 40 },
    { id: 'q65', title: 'Contar três lembranças do relacionamento que você nunca quer esquecer', difficulty: 'medium', difficultyLabel: 'Média', reward: 55, xp: 50 },
    { id: 'q66', title: 'Preparar juntos uma receita simples hoje ou fazer cada um algo parecido em chamada', difficulty: 'medium', difficultyLabel: 'Média', reward: 65, xp: 30 },
    { id: 'q67', title: 'Fazer uma lista de 10 coisas que admira no seu amor e mostrar hoje', difficulty: 'medium', difficultyLabel: 'Média', reward: 35, xp: 40 },
    { id: 'q68', title: 'Criar uma brincadeira com três pistas e uma mensagem carinhosa no final', difficulty: 'medium', difficultyLabel: 'Média', reward: 45, xp: 50 },
    { id: 'q69', title: 'Passar 45 minutos sem redes sociais focando um no outro, presencialmente ou em chamada', difficulty: 'medium', difficultyLabel: 'Média', reward: 55, xp: 30 },
    { id: 'q70', title: 'Preparar um cantinho confortável ou organizar um momento tranquilo para vocês hoje', difficulty: 'medium', difficultyLabel: 'Média', reward: 65, xp: 40 },
    { id: 'q71', title: 'Surpreender com um snack que já tenham ou com uma escolha simbólica à distância', difficulty: 'medium', difficultyLabel: 'Média', reward: 35, xp: 50 },
    { id: 'q72', title: 'Gravar um vídeo curto contando por que seu amor é importante para você', difficulty: 'medium', difficultyLabel: 'Média', reward: 45, xp: 30 },
    { id: 'q73', title: 'Criar uma mini noite temática que aconteça ainda hoje e caiba na rotina', difficulty: 'medium', difficultyLabel: 'Média', reward: 55, xp: 40 },
    { id: 'q74', title: 'Fazer uma pergunta profunda e conversar sobre a resposta por pelo menos 15 minutos', difficulty: 'medium', difficultyLabel: 'Média', reward: 65, xp: 50 },
    { id: 'q75', title: 'Rever fotos antigas juntos por pelo menos 20 minutos, presencialmente ou compartilhando a tela', difficulty: 'medium', difficultyLabel: 'Média', reward: 35, xp: 30 },
    { id: 'q76', title: 'Escolher cinco lugares que gostariam de conhecer e cada um apontar seu favorito hoje', difficulty: 'medium', difficultyLabel: 'Média', reward: 45, xp: 40 },
    { id: 'q77', title: 'Fazer hoje uma pequena coisa que seu amor comentou que precisava', difficulty: 'medium', difficultyLabel: 'Média', reward: 55, xp: 50 },
    { id: 'q78', title: 'Preparar uma sobremesa, mimo caseiro ou alternativa simples usando o que já tiverem', difficulty: 'medium', difficultyLabel: 'Média', reward: 65, xp: 30 },
    { id: 'q79', title: 'Experimentar hoje uma atividade pequena que vocês nunca fizeram juntos', difficulty: 'medium', difficultyLabel: 'Média', reward: 35, xp: 40 },
    { id: 'q80', title: 'Escrever como imagina vocês dois no futuro e compartilhar o texto hoje', difficulty: 'medium', difficultyLabel: 'Média', reward: 45, xp: 50 },
    { id: 'q81', title: 'Fazer um mini piquenique hoje com o que já têm, até mesmo dentro de casa ou em chamada', difficulty: 'medium', difficultyLabel: 'Média', reward: 55, xp: 30 },
    { id: 'q82', title: 'Montar hoje uma surpresa usando apenas coisas que já têm disponíveis', difficulty: 'medium', difficultyLabel: 'Média', reward: 65, xp: 40 },
    { id: 'q83', title: 'Passar 20 minutos conversando sobre algo que gostariam de viver juntos', difficulty: 'medium', difficultyLabel: 'Média', reward: 35, xp: 50 },
    { id: 'q84', title: 'Criar hoje uma lista compartilhada com pelo menos cinco sonhos do casal', difficulty: 'medium', difficultyLabel: 'Média', reward: 45, xp: 30 },
    { id: 'q85', title: 'Escolher uma lembrança e contar detalhes dela que seu amor talvez não saiba', difficulty: 'medium', difficultyLabel: 'Média', reward: 55, xp: 40 },
    { id: 'q86', title: 'Fazer uma noite de jogo curta hoje, presencialmente ou usando um jogo que funcione à distância', difficulty: 'medium', difficultyLabel: 'Média', reward: 65, xp: 50 },
    { id: 'q87', title: 'Fazer 15 minutos de cuidado: massagem, cafuné ou conversa relaxante', difficulty: 'medium', difficultyLabel: 'Média', reward: 35, xp: 30 },
    { id: 'q88', title: 'Preparar ou providenciar hoje uma refeição simples pensando no gosto do seu amor', difficulty: 'medium', difficultyLabel: 'Média', reward: 45, xp: 40 },
    { id: 'q89', title: 'Escolher três fotos do casal e escrever uma legenda especial para cada uma', difficulty: 'medium', difficultyLabel: 'Média', reward: 55, xp: 50 },
    { id: 'q90', title: 'Perguntar uma coisa que você poderia melhorar no relacionamento e ouvir sem se defender', difficulty: 'medium', difficultyLabel: 'Média', reward: 65, xp: 30 },
    { id: 'q91', title: 'Fazer uma ligação ou chamada surpresa só para conversar alguns minutos', difficulty: 'medium', difficultyLabel: 'Média', reward: 35, xp: 40 },
    { id: 'q92', title: 'Escolher e fazer hoje uma atividade gratuita de pelo menos 20 minutos juntos', difficulty: 'medium', difficultyLabel: 'Média', reward: 45, xp: 50 },
    { id: 'q93', title: 'Criar um vale-mimo personalizado e entregar hoje ao seu amor', difficulty: 'medium', difficultyLabel: 'Média', reward: 55, xp: 30 },
    { id: 'q94', title: 'Passar 30 minutos fazendo hoje uma atividade que seu amor gosta', difficulty: 'medium', difficultyLabel: 'Média', reward: 65, xp: 40 },
    { id: 'q95', title: 'Compartilhar algo vulnerável que você gostaria que seu amor entendesse melhor', difficulty: 'medium', difficultyLabel: 'Média', reward: 35, xp: 50 },
    { id: 'q96', title: 'Montar hoje uma retrospectiva curta com três momentos marcantes do último mês', difficulty: 'medium', difficultyLabel: 'Média', reward: 45, xp: 30 },
    { id: 'q97', title: 'Aprender hoje uma coisa pequena sobre algo que seu amor gosta e contar o que descobriu', difficulty: 'medium', difficultyLabel: 'Média', reward: 55, xp: 40 },
    { id: 'q98', title: 'Escolher juntos três coisas que querem melhorar na relação e registrar uma ação simples para cada', difficulty: 'medium', difficultyLabel: 'Média', reward: 65, xp: 50 },
    { id: 'q99', title: 'Organizar hoje um momento de relaxamento para seu amor, presencialmente ou à distância', difficulty: 'medium', difficultyLabel: 'Média', reward: 35, xp: 30 },
    { id: 'q100', title: 'Criar e realizar hoje um encontro surpresa simples de pelo menos 20 minutos', difficulty: 'medium', difficultyLabel: 'Média', reward: 45, xp: 40 },
    { id: 'q101', title: 'Criar hoje um encontro surpresa de pelo menos 45 minutos usando o que estiver disponível', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 80, xp: 70 },
    { id: 'q102', title: 'Escrever uma carta de amor detalhada e entregar hoje, fisicamente ou em formato digital', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 100, xp: 90 },
    { id: 'q103', title: 'Preparar três pequenos momentos carinhosos e realizar todos eles ao longo de hoje', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 120, xp: 110 },
    { id: 'q104', title: 'Relembrar o primeiro encontro e recriar hoje pelo menos dois detalhes dele', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 140, xp: 130 },
    { id: 'q105', title: 'Criar hoje um álbum digital com pelo menos 15 momentos do casal e mostrar ao seu amor', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 160, xp: 70 },
    { id: 'q106', title: 'Preparar hoje uma refeição especial para os dois ou fazer uma experiência equivalente em chamada', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 80, xp: 90 },
    { id: 'q107', title: 'Pesquisar três lugares que gostariam de conhecer e escolher juntos um favorito hoje', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 100, xp: 110 },
    { id: 'q108', title: 'Ficar pelo menos 90 minutos sem redes sociais para focar um no outro', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 120, xp: 130 },
    { id: 'q109', title: 'Criar hoje uma cápsula do tempo digital ou física com pelo menos cinco itens ou mensagens', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 140, xp: 70 },
    { id: 'q110', title: 'Escrever 20 motivos específicos pelos quais escolheria seu amor novamente e compartilhar hoje', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 160, xp: 90 },
    { id: 'q111', title: 'Criar hoje uma surpresa inspirada em uma lembrança importante do relacionamento', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 80, xp: 110 },
    { id: 'q112', title: 'Experimentar hoje uma experiência nova e simples que nenhum dos dois costuma fazer', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 100, xp: 130 },
    { id: 'q113', title: 'Criar hoje um vídeo curto com fotos, música e mensagens sobre a história de vocês', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 120, xp: 70 },
    { id: 'q114', title: 'Ter hoje uma conversa de uma hora sobre sonhos, medos e planos sem distrações', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 140, xp: 90 },
    { id: 'q115', title: 'Fazer três pequenas gentilezas diferentes para seu amor ao longo de hoje', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 160, xp: 110 },
    { id: 'q116', title: 'Criar hoje um mapa digital ou desenhado com pelo menos cinco lugares importantes da história de vocês', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 80, xp: 130 },
    { id: 'q117', title: 'Montar hoje uma caixa ou pasta digital com pelo menos cinco lembranças do relacionamento', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 100, xp: 70 },
    { id: 'q118', title: 'Escrever hoje duas cartas, uma de cada um para o futuro, e guardá-las em algum lugar combinado', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 120, xp: 90 },
    { id: 'q119', title: 'Escolher hoje uma meta do casal e definir três primeiros passos concretos que podem começar agora', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 140, xp: 110 },
    { id: 'q120', title: 'Escolher um lugar que gostariam de conhecer e criar hoje uma refeição, playlist ou chamada inspirada nele', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 160, xp: 130 },
    { id: 'q121', title: 'Criar hoje um passeio diferente usando um lugar próximo ou uma exploração virtual compartilhada', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 80, xp: 70 },
    { id: 'q122', title: 'Escrever hoje uma história curta do relacionamento dividida em pelo menos quatro capítulos', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 100, xp: 90 },
    { id: 'q123', title: 'Dedicar pelo menos uma hora hoje a uma atividade escolhida pelo seu amor', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 120, xp: 110 },
    { id: 'q124', title: 'Comemorar hoje uma pequena conquista do seu amor de um jeito especial e personalizado', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 140, xp: 130 },
    { id: 'q125', title: 'Criar hoje 12 ideias de encontros e escolher juntos as três favoritas', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 160, xp: 70 },
    { id: 'q126', title: 'Fazer hoje uma entrevista divertida com seu amor com pelo menos 10 perguntas e guardar as respostas', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 80, xp: 90 },
    { id: 'q127', title: 'Criar hoje um momento de memórias com fotos, músicas e uma história marcante', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 100, xp: 110 },
    { id: 'q128', title: 'Escolher juntos três metas do casal e registrar hoje um primeiro passo simples para cada uma', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 120, xp: 130 },
    { id: 'q129', title: 'Inventar hoje uma tradição nova do casal e realizar a primeira versão dela', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 140, xp: 70 },
    { id: 'q130', title: 'Fazer hoje uma surpresa baseada em algo que seu amor comentou recentemente', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 160, xp: 90 },
    { id: 'q131', title: 'Assistir juntos ao pôr do sol, nascer do sol ou outro momento tranquilo do dia, presencialmente ou em chamada', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 80, xp: 110 },
    { id: 'q132', title: 'Criar hoje uma playlist com pelo menos 20 músicas que contem a história do relacionamento', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 100, xp: 130 },
    { id: 'q133', title: 'Preparar hoje uma refeição caprichada com pelo menos duas etapas ou versões equivalentes à distância', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 120, xp: 70 },
    { id: 'q134', title: 'Montar hoje um mural físico ou digital com pelo menos oito sonhos do casal', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 140, xp: 90 },
    { id: 'q135', title: 'Dedicar pelo menos uma hora hoje a aprender ou praticar um hobby que seu amor gosta', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 160, xp: 110 },
    { id: 'q136', title: 'Criar hoje uma tarde ou noite especial com pelo menos três atividades simples em sequência', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 80, xp: 130 },
    { id: 'q137', title: 'Escrever uma carta sobre como o relacionamento mudou você e compartilhar hoje', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 100, xp: 70 },
    { id: 'q138', title: 'Criar hoje um quiz personalizado com pelo menos 10 perguntas sobre a história de vocês e jogar juntos', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 120, xp: 90 },
    { id: 'q139', title: 'Fazer hoje uma sessão de fotos de vocês ou uma sessão à distância com tema combinado', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 140, xp: 110 },
    { id: 'q140', title: 'Preparar três pequenas surpresas e entregar as três ainda hoje', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 160, xp: 130 },
    { id: 'q141', title: 'Criar e viver hoje uma experiência romântica sem gastar dinheiro, com pelo menos três etapas', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 80, xp: 70 },
    { id: 'q142', title: 'Criar hoje uma lista de 30 coisas que ainda querem viver juntos e escolher as cinco favoritas', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 100, xp: 90 },
    { id: 'q143', title: 'Cuidar hoje de todos os detalhes de uma hora tranquila para seu amor descansar', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 120, xp: 110 },
    { id: 'q144', title: 'Aprender juntos hoje alguma coisa nova por pelo menos 45 minutos', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 140, xp: 130 },
    { id: 'q145', title: 'Criar hoje uma retrospectiva com cinco momentos importantes e apresentar ao seu amor', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 160, xp: 70 },
    { id: 'q146', title: 'Fazer hoje uma surpresa simples inspirada em um lugar ou atividade favorita do seu amor', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 80, xp: 90 },
    { id: 'q147', title: 'Criar hoje uma lista visual com 10 ideias de momentos a dois e escolher juntos as três melhores', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 100, xp: 110 },
    { id: 'q148', title: 'Ter hoje uma conversa estruturada sobre o futuro e registrar três decisões ou acordos do casal', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 120, xp: 130 },
    { id: 'q149', title: 'Criar hoje um presente artesanal ou digital personalizado e entregar ao seu amor', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 140, xp: 70 },
    { id: 'q150', title: 'Escolher hoje uma experiência da lista de desejos e realizar uma pequena versão dela ainda hoje', difficulty: 'hard', difficultyLabel: 'Difícil', reward: 160, xp: 90 },
];
export const getQuestById = id => DAILY_QUEST_POOL.find(q => q.id === String(id)) || null;
// Instâncias usam o formato "<prefixos>_<questId>" (ex.: 2026-11-30_q12).
export const getQuestByInstanceId = instanceId => getQuestById(String(instanceId || '').split('_').pop());

// Chama (sequência do casal).
export const STREAK_REWARDS = {7:100,14:200,30:500,50:800,100:2000,180:5000,365:10000};
export const CHECKIN_REWARD_FIRST_DAY = 20;
export const CHECKIN_REWARD = 50;
