# Recanto que prende (plano, 13/12/2026)

> **Situação:** o bloco 1 (loja, melhorias e sons dos animais) está feito na `feat/etapa5`, sem publicar. O resto é desenho para o usuário aprovar. A parte da vila está em `AKAI-VILLE-PROPOSTA.md`.

## Por que fica entediante
Hoje tudo termina em "ganhar moeda", e a moeda só compra mais do mesmo. Faltam três coisas: **algo para completar**, **algo que só dá para fazer a dois** e **surpresa de um dia para o outro**. Cada bloco abaixo ataca pelo menos uma delas.

## 1. Loja por categorias e melhorias (feito em 13/12/2026)
> Como ficou: `RECANTO-DO-ELO.md` §28.21. Duas diferenças do desenho: o aspersor faz até 24 regas por dia (uma por dia não dava para uma colheita) e a aba Pesca só entra com o bloco 3.

**Abas da loja:** Sementes, Fertilizantes, Animais, Pesca e Melhorias.

**Itens novos:**

| Item | O que faz | Preço sugerido |
|---|---|---|
| Adubo (já existe) | Um pé cresce 2× mais rápido | como hoje |
| Adubo da sorte | Mais chance de colheita dourada | 25 |
| Aspersor | Rega sozinho os 8 quadrados em volta, uma vez por dia | 1.800 |
| Estufa pequena (6 quadrados) | Planta qualquer semente em qualquer estação | 9.000 |
| Muda de árvore frutífera | Dá fruta a cada 12 h, para sempre | 1.200 |
| Semente surpresa | Uma semente fora da estação, sorteada | 40 |
| Iscas e vara | Para a pesca (bloco 3) | 10 a 2.000 |

**Melhorias que ficam para sempre** (5 níveis cada: 500, 1.200, 2.500, 5.000 e 9.000 moedas):

| Melhoria | Por nível | No máximo |
|---|---|---|
| **Companhia**: perto da plantação ela cresce mais rápido, +1% por minuto que você fica | o teto sobe 3% | +15% |
| **Terra boa**: tudo cresce mais rápido, sempre | +4% | +20% |
| **Pernas ligeiras**: andar e correr | +4% | +20% |
| **Fôlego**: energia máxima | +10 | 150 |
| **Mão boa**: chance de colher em dobro | +2% | 10% |
| **Boa de conversa**: preço na feira | +2% | +10% |

**Equilíbrio:** as duas melhorias de crescimento somam no máximo 35% (não multiplicam entre si). Um casal com tudo no máximo colhe perto de 1,5× mais por dia que hoje, e o câmbio por Elo Coins continua preso aos 50 por dia do Worker. Cada linha completa custa 18.200 moedas, um pouco mais que a casa de campo.

## 2. Casas
**Por fora** (✅ feito em 13/12/2026, `RECANTO-DO-ELO.md` §28.28)**:** fachadas próprias para as quatro casas, no estilo dos personagens: telhado com telhas, varanda, chaminé com fumaça, floreiras, caixinhas de luz e janelas acesas à noite. **Cores escolhidas pelo casal** (parede, telhado e porta).

**Partes que o casal muda** (✅ feito em 13/12/2026, `RECANTO-DO-ELO.md` §28.26; toca-se no lugar em vez de arrastar, e não precisou de Rules novas):
- **Porta de entrada:** desliza pela parede da frente; o caminho e o capacho acompanham.
- **Passagens entre os cômodos:** deslizam pela parede interna, com largura de porta ou de arco aberto.
- **Janelas:** mudam de lugar, entram e saem (até um limite por parede).
- **Piso e papel de parede por cômodo**, além das cores de fora.
- **Como se mexe:** no modo Decorar, um botão **Paredes**. Tocar numa porta ou janela acende os lugares onde ela cabe; arrastar leva de um para o outro. Ninguém fica preso: o jogo não deixa tirar a única passagem de um cômodo nem pôr porta atrás de móvel (avisa qual móvel atrapalha).
- **No save:** a posição de cada peça por parede, em passos de meio metro. Precisa de Rules novas. A colisão e a visita do parceiro usam a mesma planta.

**Por dentro, a "Casa dos Sonhos":**
- Os 44 móveis de hoje viram **coleções** por cômodo (Quarto aconchegante, Cozinha de vó, Sala de jogos…). Completar uma coleção dá um móvel que não está à venda.
- Cada cômodo ganha **de 1 a 5 estrelas** pelo que tem dentro, e a casa tem uma nota que aparece na visita.
- **Móveis que servem para algo:** fogão cozinha comida com efeito, cama recupera energia, rádio troca a música, sofá senta os dois.
- **Mercador viajante:** aparece em dias certos da semana com 3 móveis raros.
- Chegar perto de 100 móveis, com os novos feitos por nós.

## 3. Pesca de verdade (lago e píer)
- Peixes nadando no lago da fazenda e no píer da vila.
- O personagem pega a vara, senta no banco ou na beira e arremessa. Boia, mordida e puxada com a linha no ponto certo.
- **Modo tranquilo:** sentar e deixar a vara na água. De tempos em tempos um peixe comum cai no balde, sem precisar jogar.
- Uns 10 peixes, com tamanho, raridade, hora e estação, e um **álbum**. Vendem na feira, viram presente ou comida.

## 4. Os dois juntos, ao vivo
Um entra no Recanto do outro e os dois aparecem andando ali, na hora.
- **Como funciona:** o aparelho do dono da fazenda continua mandando no save. O do visitante envia o que fez (regar, colher, conversar) e o do dono aplica. Assim não existem duas versões da mesma fazenda.
- **No lago:** os dois sentam no banco, **dão as mãos** e pescam lado a lado. Com os dois ali, os peixes raros aparecem mais.
- **Só a dois:** dançar, abraçar, carregar um móvel grande juntos, foto em dupla e os minijogos um contra o outro.
- **Servidor:** uma sala ao vivo no Worker da Cloudflare (Durable Objects com WebSocket). O plano gratuito tem limite diário de 100 mil pedidos; dá para começar, mas a conta por casal precisa ser feita antes de abrir para todo mundo.
- É a parte mais trabalhosa. Entra depois da pesca, para já nascer com algo bom para fazer junto.

## 5. Palco: o jogo de ritmo
Um palco na praça da vila e um rádio na casa. Notas descem por 3 ou 4 faixas e você toca no tempo: no celular com os polegares, no computador com as teclas.
- **A dois:** um faz a melodia e o outro a batida, no mesmo aparelho ou ao vivo (bloco 4).
- **Músicas:** as do Guitar Hero têm dono e não podem ir dentro do app, nem regravadas sem licença. Dá para ter:
  1. **Clássicos em versão rock**, de domínio público, com arranjo nosso: Beethoven, Vivaldi, Grieg, Bach.
  2. **Músicas próprias** do Recanto.
  3. **A música de vocês:** a pessoa escolhe um arquivo do próprio aparelho e o jogo cria as notas pela batida. O arquivo nunca sai do aparelho.

## 6. Sons
- ✅ **Animais:** galinha, vaca e alpaca com sons próprios (parado, feliz, com fome), mais altos de perto.
- **Ambiente:** vento, folhas, água do lago e do poço, passos diferentes na grama, na madeira e na pedra.
- **Música:** um tema por lugar (fazenda, casa, vila, noite) e por estação, no lugar da caixinha de música de hoje.
- ✅ **Gravações de verdade** (13/12/2026, CC0): animais, passos por tipo de chão, pulo, queda e plantação (`RECANTO-DO-ELO.md` §28.24). Faltam ambiente e música.

## 7. Skins que parecem feitas no Paint (✅ feito em 13/12/2026, `RECANTO-DO-ELO.md` §28.25)
Olhei as 160 fotos, 24 delas de perto. São três causas, todas no jeito de gerar o modelo:

**A. Estampa serrilhada.** Estrela, flor, listra e número são relevos de 1 a 2 cm numa malha de cerca de 1 cm. Não há ponto suficiente para desenhar a borda, e ela sai torta ou quebrada.
- Mais visíveis: Oceano (escamas), Galáxia e Mago (estrelas viram risquinhos na saia), Yukata e Akai (flores e bolas tortas), Bombeiro (suspensórios tremidos), Abelha (listras cortadas), Vaca (manchas cortadas na lateral), Ficção científica (o "Y" e as faixas), Operário (colete), Pintor (avental), Praia, Futebol (número), Junina e Detetive (xadrez), Morango, Esqueleto.

**B. Roupa de uma cor só.** Sem costura, dobra nem sombra, o corpo vira um recorte.
- Mais visíveis: todos os macacões de bichinho (urso, coelho, gato, pintinho, dinossauro, raposa, sapo, porco, pinguim, panda, tubarão, unicórnio, dragão), Abóbora, Girassol, Bruxa, Mago, Terno, Casamento, Gala, Detetive, Pijama, Ninja.

**C. Peça chapada.** Asa, pena e lapela são uma placa com a borda picotada.
- Asas do Diabinho, do Anjo e do Dragão, pena da Akai, lapela do Casamento, faixa do Oceano, penas do Carnaval.

**Conserto:**
1. **Estampa vira textura:** desenho em alta resolução projetado sobre a roupa, no lugar do relevo. A borda fica lisa em qualquer tamanho. Resolve A.
2. **Tecido com vida no material:** sombra nas dobras e debaixo dos braços, costura, barra e brilho conforme o pano (algodão, couro, metal, pelúcia). É o que já foi feito nos fios do cabelo. Vale para as 160 de uma vez e resolve B.
3. **Asas, penas e lapelas refeitas** com espessura e curva, como os óculos novos. Resolve C.
4. Fotos novas e comparação antes e depois das 160.

Ordem: 2 (melhora todas), 1 (as da lista A) e 3. Nada muda no save nem nos preços.

**Depois disso (13/12/2026):** o usuário achou que as skins ficaram piores. O cavaleiro foi refeito no Blender como amostra (`RECANTO-DO-ELO.md` §28.27). Se ele aprovar, as outras seguem esse caminho, em blocos.

## Ordem sugerida
1. ✅ **Loja por categorias, melhorias e sons dos animais.**
   - ✅ **Skins com cara de Paint** (seção 7).
2. ✅ **Casas por fora** (fachadas), cores de fora e partes da casa que mudam de lugar.
   - ✅ **Mapa no Blender:** fazenda, natureza, mapa maior, Akai Ville inteira, plantações e animais.
   - ✅ **Skins, 1º bloco:** os 15 bichinhos (§28.35).
   - ⏳ **Ainda no estilo antigo:** móveis e 64 skins (estilo do cavaleiro aprovado em 13/12/2026).
3. **Pesca de verdade**, no lago e no píer, com peixes para vender.
4. **Akai Ville viva** (`AKAI-VILLE-PROPOSTA.md`).
5. **Casa dos Sonhos:** coleções, estrelas e mercador.
6. **Os dois ao vivo**, com o banco do lago e as mãos dadas.
7. **Palco.**

Melhorias, pesca, amizade por pontos e coleções guardam campos novos no save e precisam publicar Rules, uma vez por bloco, sempre com o ok do usuário.
