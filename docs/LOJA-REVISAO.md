# Revisão da Loja — proposta (V37 · Etapa 5)

Hoje a vitrine tem **229 itens** em 7 categorias. Muitos são o mesmo item com outro nome e, às vezes, com outro preço. Exemplo: "Beijo Extra" custa 100 e "Vale-Beijo" custa 150 pela mesma coisa (10 beijos).

**Como funciona a retirada:** o item sai da vitrine (`retired: true` no catálogo), mas continua conhecido pelo app e pelo Worker. Quem já tem o vale na Bolsa continua usando normalmente, e o Worker recusa compra de item retirado. Mudar o preço não mexe em vales já comprados.

Resultado (aplicado na parte 23): **64 saem e 24 entram, ficando 196 itens** à venda (contando os 7 presentes virtuais), sem repetidos.

---

## 1. Mimos

| Grupo repetido | Fica | Sai |
|---|---|---|
| Água | **Água na Mão** (50) | Água Gelada |
| Beijos | **Vale-Beijo** (100 · 10 beijos quando você quiser), **Beijo Surpresa** (100 · o parceiro escolhe a hora) | Beijo Extra |
| Abraços | **Abraço Premium** (100 · 1 minuto), **Vale-Abraço** (150 · 5 abraços no dia) | Abraço Surpresa |
| Colo e carinho | **Colinho** (200 · 15 min de colo), **Chamego** (300 · 30 min de carinho e atenção) | Vale-Colinho, Vale-Carinho, *Carinho Obrigatório* (Controle) |
| Mimo escolhido | **Mimo à Escolha** (300 · você escolhe; junta Mimo Livre + Dengo + Do Jeitinho), **Mimo Surpresa** (300 · o parceiro escolhe), **Vale-Mimo** (500 · presentinho comprado) | Mimo Livre, Dengo, *Do Jeitinho* e *Mimo Obrigatório* (Controle) |
| Lanche | **Lanchinho** (150) | Lanchinho da Noite |
| Spa em casa | **Dia de Spa** (2.000 · beleza e autocuidado em casa) | Dia de Beleza |
| Dia de realeza | **Dia de Realeza** (3.000 · junta Dia da Rainha + Dia do Rei, vale para os dois) | Príncipe/Princesa, Dia da Rainha, Dia do Rei, Rainha do Dia (Épicos) |

## 2. Tarefas

| Grupo repetido | Fica | Sai |
|---|---|---|
| Cama | **Pular a Cama** (40) | Cama Garantida |
| "1 tarefa à escolha" | **Passe Livre** (100 · uma tarefa à sua escolha), **Passe Duplo** (180), **Passe Triplo** (250). Antes eram 200/350/500, mais caros que pular uma tarefa avulsa | Pular a Limpeza, Dia de Preguiça |
| Dia sem tarefas | **Folga Doméstica** (500 · um dia à escolha), **Folga Premium** (1.200 · fim de semana) | Domingo Preguiçoso |

## 3. Controle

| Grupo repetido | Fica | Sai |
|---|---|---|
| Controle da TV (dois itens iguais) | **Controle da TV** (150) | Controle Absoluto, Rainha do Controle |
| Escolher o programa | **Eu Escolho** (150 · próximo programa), **Escolha Absoluta** (300 · você dá 2 opções, o parceiro aceita), **Sem Não Sei** (200 · o parceiro tem que dar opções) | Minha Vez, Última Palavra, Você Decide Depois, Você Escolhe |
| Programação da noite | **Diretor da Noite** (500) | Hoje Eu Mando |
| Jantar | **Escolha do Jantar** (150, em Experiências) | Chef da Noite |
| Sem celular | **Modo Casal** (300 · 1 h sem celular para os dois), **Noite Sem Celular** (800, em Experiências; antes 1.500) | Telefone Proibido |
| Atenção exclusiva | **Olho no Olho** (150 · 10 min) | — |
| Pedidos | **Vale-Pedido** (500 · um pedido razoável), **Pedido Premium** (900 · dois pedidos) | Pedido Especial, Vale-Vontade |
| Encontro | **Vale-Encontro** (1.500, em Experiências) | Encontro Obrigatório |

## 4. Experiências

| Grupo repetido | Fica | Sai |
|---|---|---|
| Delivery | **Delivery** (500) | Jantar Delivery |
| Sorvete a dois | **Sorvete a Dois** (500) | Vale-Sorvete |
| Pizza | **Pizza a Dois** (600) | Pizza |
| Café fora | **Café na Rua** (500) | Vale-Café (600) |
| Passeio | **Passeio no Parque** (500), **Passeio Surpresa** (1.500) | Vale-Passeio |
| Cinema | **Cinema** (1.000), **Cinema Premium** (1.500) | Vale-Cinema (1.500 pelo mesmo que o Cinema) |
| Jantar fora | **Jantar Fora** (1.200), **Jantar Romântico** (2.000), **Jantar Luz Velas** (2.500) | Vale-Jantar |
| Piquenique | **Piquenique** (1.200) | Vale-Piquenique |
| Praia | **Praia** (1.500), **Praia VIP** (3.000) | Vale-Praia |
| Viagem de um dia | **Bate-Volta** (2.500) | Cidade Vizinha, *Bate-Volta VIP* (Épicos) |

## 5. Épicos (onde há mais repetição)

| Grupo repetido | Fica | Sai |
|---|---|---|
| Lua de mel (dois itens idênticos) | **Lua de Mel 2.0** (75.000) | a cópia (id 285) |
| Férias (três iguais a 100.000) | **Férias dos Sonhos** (100.000) | Férias Sonhos, Férias Supremo |
| Viagem dos sonhos | **Viagem dos Sonhos** (30.000) | Viagem Sonhos (40.000) |
| Road trip | **Road Trip** (10.000), **Road Trip Pro** (20.000) | Road Trip Rom. |
| Fim de semana | **Fim de Semana** (7.500), **FDS Premium** (15.000) | FDS VIP, FDS dos Sonhos, Fim de Semana Completo |
| Dia especial | **Dia Perfeito** (5.000), **Dia de Luxo** (12.000) | Dia Perfeito Premium, Dia dos Sonhos |
| "Vales" genéricos (o texto não diz o que é) | **Experiência Inédita** (10.000), **Grande Surpresa** (20.000), **Desejo Supremo** (50.000) | Experiência Inédita Premium, Vale Experiência Especial, Passeio Premium, Vale Premium, Vale Épico, Vale Lendário, Exp. Lendária, O Grande Prêmio |
| Não funcionam (são coringas, que ainda não existem no sistema) | — | Coringa Supremo, Passe Livre Sup. |
| Hotel | **Hotel** (5.000), **Hotel 5 Estrelas** (15.000) | Hotel Premium |

## 6. Lembranças

| Grupo repetido | Fica | Sai |
|---|---|---|
| Carta | **Bilhetinho** (150), **Carta de Amor** (400) | Cartinha |
| Declaração | **Declaração** (200), **Declaração Pública** (1.000) | Dec. Particular |
| Motivos e elogios | **Elogio Extra** (100 · 5 elogios, em Mimos), **10 Motivos** (300), **20 Motivos** (600) | 5 Motivos (igual ao Elogio Extra), Vale-Elogio (igual a 10 Motivos) |

Também: nomes abreviados ganham o nome inteiro ("Dec. Pública" → "Declaração Pública", "Memória Fav." → "Memória Favorita").

---

## 7. Itens novos (24)

**Mimos**
- 💆 **Cafuné** (150): 10 minutos de cafuné.
- 🛁 **Banho Relaxante** (400): o parceiro prepara um banho caprichado (música, toalha, cheirinho).
- 🍳 **Café da Tarde** (300): o parceiro prepara um café da tarde para vocês.
- 📝 **Recadinhos Escondidos** (250): 5 bilhetinhos espalhados pela casa para você achar.

**Tarefas**
- 🛒 **Mercado por Minha Conta** (200): o parceiro faz as compras da semana.
- 👕 **Roupa Lavada** (150): o parceiro lava e estende a roupa.
- 🍝 **Hoje Eu Cozinho** (250): o parceiro cozinha o jantar e lava a louça.
- 🐶 **Pet por Minha Conta** (100): passear e cuidar do pet hoje.
- 🚿 **Banheiro Brilhando** (150): o parceiro limpa o banheiro.

**Controle**
- ✋ **Veto** (300): vetar uma escolha do parceiro, uma vez.
- 📋 **Cardápio da Semana** (400): você escolhe o cardápio dos jantares da semana.

**Experiências**
- 🎲 **Noite de Jogos** (400): jogos de tabuleiro ou de cartas, com petiscos.
- 👩‍🍳 **Cozinhar Juntos** (600): uma receita nova feita a dois.
- 🌌 **Ver as Estrelas** (800): uma noite olhando o céu, com manta e lanche.
- 🧺 **Feirinha** (600): passeio por uma feira ou mercadinho de rua.
- 📷 **Ensaio a Dois** (1.500): uma tarde de fotos do casal.
- 🎨 **Aula a Dois** (2.500): aula de dança, cerâmica, culinária… algo novo para os dois.

**Lembranças**
- ⏳ **Carta para o Futuro** (400): uma carta para abrir daqui a 1 ano (usa a Cápsula do tempo).
- 🗺️ **Mapa do Nosso Amor** (800): um mapa com os lugares importantes de vocês.
- 🫙 **Pote de Recados** (1.200): um pote com 30 bilhetinhos para abrir um por dia.
- 🎞️ **Retrospectiva** (1.500): um vídeo ou slides com o melhor do ano de vocês.

**Épicos**
- 🎤 **Show dos Sonhos** (12.000): ingresso para o show de um artista que você ama.
- 📸 **Ensaio Profissional** (10.000): ensaio com fotógrafo.
- 🏕️ **Acampamento de Verdade** (8.000): um fim de semana acampando.

---

## 8. O que muda no código (depois do ok)
- `shared/elo-economy-v37.js`:
  - `retired: true` nos itens que saem;
  - preços e nomes novos;
  - os 24 itens novos, com ids novos (308+);
  - `isStoreItemLive` passa a ignorar os retirados.
- **Worker:** `store.buy` recusa item retirado (`item_retired`). Usar e presentear vales que já estão na Bolsa continua igual.
- **Testes:**
  - nenhum item à venda com título repetido;
  - comprar item retirado é recusado;
  - um vale retirado que já está na Bolsa ainda pode ser usado.
- **Emojis:** a tabela de emojis da Loja ganha os itens novos.
- ⚠️ **Publicação:** como o catálogo é compartilhado, o app e o Worker V37 têm que ir juntos (já é o plano).
