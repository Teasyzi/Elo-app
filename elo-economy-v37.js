// Elo V37 · Catálogo econômico compartilhado.
// Fonte ÚNICA de preços: importado pelo app (index.html → app.js) e pelo Worker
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
export const STORE_ITEMS = [...VIRTUAL_GIFTS, ...baseStoreItems];

export const STORE_LIVE_CATEGORIES = new Set(['presentes','tarefas','mimos','experiencias','controle','lembrancas','epicos']);
export const isStoreItemLive = item => !!item && STORE_LIVE_CATEGORIES.has(item.category);
export const getStoreItem = id => STORE_ITEMS.find(item => String(item.id) === String(id));

// Preços de aparência. Temas fora desta lista (akai, red, blue, green, museum, cinema, rustic) são gratuitos.
export const THEME_PRICES = { akai: 0, sakura: 1200, midnight: 1700, cozy: 800, celestial: 3200 };
export const CUSTOM_THEME_PRICE = 900;
export const CUSTOM_PARTICLE_PRICES = { none: 0, hearts: 250, petals: 350, stars: 400, bubbles: 300, sparks: 450 };
