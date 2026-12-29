// Recanto do Elo · Akai Ville: o que cada morador fala (dado puro). A caixa de diálogo está em src/recanto/conversa.js e o
// andamento das missões em recanto-vila-missoes.js.
//
// Fala: texto, ou [gesto, texto] (gesto: wave, yes, no, happy). Para quem joga, sempre texto sem gênero.
// Em missão: {n} = quantidade, {item} = "6 amoras", {quem} = quem recebe a encomenda.
//   meet     a primeira vez que vocês se falam: falas e respostas [resposta, falas]
//   hi       cumprimentos de manhã, à tarde, no começo da noite e na fogueira; friend: com 3 corações ou mais
//   chats    assuntos: falas, depois respostas [resposta, falas]
//   missions história em cinco capítulos. tipo: bring (trazer item), carry (levar algo a outro morador), do (fazer na fazenda ou na vila)
//   again    pedidos que se repetem depois da história

export const VILLAGER_LINES = {
    lina: {
        pitch: 1.35,
        more: ['E o que mais? Conta, conta!', 'Que mais? Eu tenho tempo. Não tenho, mas arranjo.'],
        meet: {
            say: [['wave', 'Ai, gente nova! Espera, não fala nada, deixa eu adivinhar: veio pelas flores!'], 'Eu sou a Lina. Cuido de tudo que é colorido nesta praça. O que é cinza é culpa do Ivo.'],
            pick: [
                ['Vim pelas flores, sim!', [['happy', 'Eu sabia! Nunca erro. Tá, erro bastante, mas hoje não!'], 'Passa aqui sempre que quiser. Flor gosta de visita e eu também.']],
                ['Cheguei agora na vila', ['Então já vai sabendo: o pão é com o Téo, a fofoca é com a Cora, e o silêncio é com a Nami.', ['happy', 'E comigo é todo o resto!']]]
            ]
        },
        hi: [
            ['Bom dia! Você viu a cor do céu hoje? Parece que alguém regou.', 'Bom dia, bom dia! As margaridas acordaram antes de mim de novo.'],
            ['Boa tarde! Cuidado onde pisa, tem muda nova por aí. Eu acho. Ou ali.', 'Oi, oi! Estou há dez minutos decidindo entre amarelo e amarelo-claro.'],
            ['Boa noite! As flores já fecharam, mas eu continuo aberta para conversa.', 'Sente esse cheiro? É dama-da-noite. Ela só trabalha no turno da noite.'],
            ['Chega mais perto do fogo! Aqui cabe sempre mais um.', 'De noite a vila inteira cabe em volta desta fogueira. Não é lindo?']
        ],
        friend: [['wave', 'Olha quem chegou! Eu estava agorinha contando para uma roseira sobre você.'], ['happy', 'Que bom te ver! Guardei um lugarzinho na sombra para você.']],
        chats: [
            { say: ['Pergunta séria. Séria mesmo. Qual é a melhor estação?'], pick: [
                ['Primavera', [['happy', 'Resposta certa! Não que tivesse errada. Mas essa era a certa.']]],
                ['Outono', ['Hm… as folhas caindo são bonitas. Dá um trabalhão varrer, mas são bonitas.']],
                ['Inverno', ['Inverno? Com tudo dormindo embaixo da neve? Bom… elas precisam descansar. Eu te perdoo.']]] },
            { say: ['Sabia que eu converso com as plantas?', 'Elas respondem, só que devagar. Demora uma estação inteira.'], pick: [
                ['E o que elas dizem?', ['A última disse "água". Acho que fazia tempo que ela queria falar isso.']],
                ['Eu também converso com as minhas', [['happy', 'Eu sabia que tinha alguma coisa boa em você! Conta piada para as cenouras, elas crescem mais.']]]] },
            { say: ['Ontem eu deixei uma flor na janela de cada casa da vila.', 'O Ivo veio me perguntar se eu tinha "esquecido" uma lá. Com a flor no bolso da camisa!'], pick: [
                ['Ele gostou!', [['yes', 'Gostou sim. Mas se você contar que eu contei, eu nego até murchar.']]],
                ['Deixa uma na minha também?', [['happy', 'Na sua eu deixo duas: uma para você e uma para o seu amor.']]]] },
            { say: ['Você acredita no fio vermelho?', 'Dizem que ele liga pessoas que vão se encontrar. Por isso o nome da vila: Akai Ville.'], pick: [
                ['Acredito', ['Eu também. Às vezes enrosca, dá nó, mas não arrebenta nunca.']],
                ['É só uma história', ['Pode ser! Mas repara: todo casal que passa por aquele portão volta. Coincidência teimosa, essa.']]] },
            { say: ['Estou pensando em plantar girassol do lado da oficina do Ivo.', 'Assim, pelo menos uma coisa daquele lado sorri.'], pick: [
                ['Ele vai reclamar', ['Vai. E vai regar escondido. Eu conheço a peça.']],
                ['Conta comigo', [['happy', 'Ahá! Cúmplice! Adoro.']]]] },
            { say: ['Posso te contar um segredo de jardineira?', 'A flor mais bonita do canteiro é sempre a que você quase desistiu de regar.'], pick: [
                ['Que bonito', [['happy', 'Né? Eu inventei agora. Vou anotar.']]],
                ['Isso vale para gente também', ['…Nossa. Vale mesmo. Agora quem vai ficar pensando sou eu.']]] }
        ],
        missions: [
            { type: 'bring', key: 'crop:berries', n: 5, title: 'Fitas cor de amora',
                say: ['Você tem cara de quem sabe guardar segredo. Quero preparar uma surpresa para a vila: a Festa do Fio!', 'Só que as fitas do ano passado desbotaram todinhas…'],
                ask: 'Preciso de {item} para fazer a tinta. Teria como trazer para mim?',
                why: ['Amora dá um roxo que não sai nem com reza. Pergunta para o meu avental!'],
                yes: [['happy', 'Eu sabia que podia contar com você! Vou deixar a panela no fogo.']], no: ['Tudo bem! Fita desbotada também é fita. Se mudar de ideia, eu estou por aqui.'],
                wait: ['E as amoras? Não come tudo no caminho, hein. Eu comi da última vez.'],
                done: [['happy', 'Olha essa cor! Agora sim, isso é roxo de festa!'], 'Isso ficou entre nós, tá? A vila só pode saber no dia.'] },
            { type: 'do', act: 'water', n: 10, title: 'Dez regadas para dar sorte', seeds: 4,
                say: ['Sabe aquela história de que planta sente o humor da terra?', 'Pois as minhas mudas estão tristes, e eu desconfio que é falta de vizinho feliz.'],
                ask: 'Rega {n} quadrados lá na sua fazenda? Faria isso por mim?',
                why: ['Quando a terra de perto está contente, a da praça fica também. É ciência. Ciência minha, mas é.'],
                yes: [['yes', 'Isso! E rega cantando, se der. Baixinho já serve.']], no: ['Sem problema! Eu canto para elas sozinha mais uns dias.'],
                wait: ['Já regou? Ainda não senti a brisa feliz vindo de lá.'],
                done: [['happy', 'Funcionou! Nasceram três brotos hoje de manhã! Pode ter sido a chuva, mas eu prefiro você.'], 'Toma, guarda umas sementes. É o pagamento das mudas.'] },
            { type: 'carry', to: 'ivo', thing: 'o buquê', icon: '💐', title: 'Um buquê para o Ivo', coins: 70,
                say: ['Fiz um buquê para o Ivo. Todo mundo ganha flor aqui, menos ele, porque ele rosna.'],
                ask: 'Você leva para ele? Se eu for, ele se esconde atrás da bigorna.',
                why: ['Hoje faz dez anos que ele abriu a oficina. Ele não contou para ninguém. Eu sei porque eu sei de tudo.'],
                yes: [['happy', 'Se ele disser que não quer, deixa na bancada e sai correndo!']], no: ['Ah… tá bom. Eu coloco na água para aguentar até você mudar de ideia.'],
                wait: ['E aí, entregou? Ele rosnou muito?'],
                there: ['…Flor. Na minha oficina.', 'Dez anos. Ela lembrou, é?', 'Deixa aí. Perto da janela. Longe do fogo.', 'E fala para ela que… que o arame do vaso está torto. Só isso.'],
                done: ['"O arame está torto"? Ele disse isso?', ['happy', 'Isso é "muito obrigado" na língua do Ivo! Eu sou fluente!']] },
            { type: 'bring', key: 'season', title: 'Arranjo de comer', seeds: 3,
                say: ['Tive uma ideia. Senta, porque ela é grande.', 'Arranjo de mesa, só que de comer! Bonito na chegada e gostoso na saída.'],
                ask: 'Para o centro da mesa eu preciso de {item}. Você me ajuda com isso?',
                why: ['É para a Festa do Fio. Uma mesa só, bem comprida, para a vila inteira. E vocês dois na ponta.'],
                yes: [['happy', 'Escolhe os mais bonitos! Se tiver um tortinho, traz também, dá charme.']], no: ['Tudo bem, a festa não é amanhã. Eu acho. Preciso olhar a data.'],
                wait: ['Estou com a mesa montada e o meio vazio. Parece sorriso sem dente.'],
                done: [['happy', 'Perfeito! Está tão bonito que eu vou ter que proibir o Téo de chegar perto.']] },
            { type: 'carry', to: 'cora', thing: 'a fita vermelha', icon: '🎀', title: 'A Festa do Fio', coins: 160, seeds: 6,
                say: ['É hoje! Quer dizer, está tudo pronto, então pode ser qualquer dia. Hoje serve!', 'A última fita é a vermelha. Ela vai da porta da estalagem até a fogueira.'],
                ask: 'Você leva a fita até a Cora? Tem que ser você. Faz parte.',
                why: ['Porque a festa é para quem chegou depois e ficou. E quem chegou por último foram vocês dois.'],
                yes: [['happy', 'Vai, vai! Eu já estou chorando e ainda nem começou.']], no: ['Eu espero. Essa fita já esperou um ano, espera mais um pouquinho.'],
                wait: ['A Cora já está com a fita? Estou com a outra ponta na mão e não posso soltar!'],
                there: [['happy', 'A fita! Ela conseguiu te convencer, foi?'], 'Sabe que todo mundo aqui já levou essa fita um dia? A Nami, o Téo, até o Ivo.', 'É assim que a vila diz que você é de casa. Pronto, amarrei. Pode avisar a Lina.'],
                done: ['Você está vendo? A fita passa na porta de todo mundo. Inclusive na de vocês.', ['happy', 'Agora não tem mais volta: vocês são da vila!']] }
        ],
        again: [
            { say: ['Minha banca está com um buraco bem no meio. E buraco não é cor que combine.'], ask: 'Me traz {item}? Eu ajeito o resto com folhagem.', yes: [['happy', 'Maravilha! Já vou separar o laço.']], no: ['Tudo bem, eu finjo que o buraco é de propósito.'], wait: ['Ainda tem um buraco na minha banca. Ele te manda lembranças.'], done: [['happy', 'Ficou lindo! Você tem mão boa, viu?']] },
            { say: ['Chegou uma encomenda enorme da cidade e eu disse que sim antes de ler.'], ask: 'Consegue {item} para mim? Prometo ler antes da próxima vez.', yes: [['yes', 'Você acabou de salvar uma florista!']], no: ['Faz sentido. Eu também diria não. Só que eu nunca digo.'], wait: ['A encomenda da cidade continua me olhando feio.'], done: [['happy', 'Deu certinho! Da próxima eu leio. Talvez.']] }
        ],
        gift: { love: [['happy', 'Para MIM? É o meu preferido! Como você sabia? Foi a Cora, né?']], like: [['happy', 'Que amor! Vou guardar perto da janela.']], enough: ['Outro? Não, hoje você já me mimou demais. Guarda para amanhã!'], full: ['Você já é de casa! Guarda isso para o seu amor.'] },
        rest: ['Por hoje eu já te dei trabalho que chega! Amanhã eu invento outra.'],
        bye: [['wave', 'Tchau, tchau! Cheira uma flor por mim!'], ['wave', 'Volta logo! E manda um beijo para o seu amor.']]
    },

    teo: {
        pitch: 1.05,
        more: ['Mais alguma coisa? O forno espera. Ele reclama, mas espera.', 'Diz aí! Já que eu me atrasei mesmo.'],
        meet: {
            say: [['wave', 'Opa! Cliente? Amigo? Fiscal? Se for fiscal, o forno sempre fez esse barulho.'], 'Téo, padeiro. Faço pão, bolo e atraso. O atraso sai mais caprichado.'],
            pick: [
                ['Sou da fazenda aqui do lado', [['happy', 'Da fazenda! Então o trigo bom é o seu! Eu já comi você. Quer dizer, o seu trigo.'], 'Passa aqui, a gente vai se dar bem. Crocante por fora, mole por dentro.']],
                ['O que tem de bom hoje?', ['Pão de ontem com desconto e pão de hoje sem pressa. O de amanhã é surpresa até para mim.']]
            ]
        },
        hi: [
            ['Bom dia! Estou atrasado desde ontem, mas pode falar.', 'Bom dia! O forno acordou antes de mim. De novo. Estamos brigados.'],
            ['Boa tarde! Segura aqui. Não, deixa. Ah, oi!', 'Opa! Saiu uma fornada agora. Saiu correndo, inclusive. Fui atrás.'],
            ['Boa noite! Se o sino tocar, eu não estou aqui.', 'Noite! Sobrou pão. Mentira, eu fiz a mais para sobrar.'],
            ['Trouxe pão para torrar no fogo. Fica melhor que no forno. Não conta para ele.', 'Aqui na fogueira ninguém me apressa. Só a lenha.']
        ],
        friend: [['happy', 'Olha aí a melhor pessoa do meu dia! E eu já vi dois pães hoje.'], ['wave', 'Chegou! Guardei a pontinha do pão para você. Isso é amizade, viu?']],
        chats: [
            { say: ['Me ajuda numa discussão. Pontinha do pão: é a melhor parte ou é a pior?'], pick: [
                ['A melhor', [['happy', 'Obrigado! Três anos tentando provar isso para a Cora.']]],
                ['A pior', [['no', 'Olha… eu ainda gosto de você. Mas vou precisar de uns dias.']]]] },
            { say: ['Você sabe por que o pão foi ao médico?', 'Porque estava se sentindo amassado.'], pick: [
                ['(rir)', [['happy', 'Ahá! Riu! Vou contar para a Nami, ela nunca ri. Nunca!']]],
                ['Essa foi horrível', [['yes', 'Horrível e quentinha. Saiu do forno agora.']]]] },
            { say: ['Uma vez eu cheguei na hora. Uma vez.', 'Todo mundo achou que era emergência. O Ivo trouxe balde de água.'], pick: [
                ['Por que você sempre se atrasa?', ['Porque pão não tem pressa. E eu aprendi tudo que sei com ele.']],
                ['Eu também me atraso', [['happy', 'Então combinamos: a gente se encontra às três. Ou às quatro. Por aí.']]]] },
            { say: ['Meu avô dizia que pão se divide antes de comer, nunca depois.', 'Quem divide depois já escolheu o pedaço maior.'], pick: [
                ['Seu avô sabia das coisas', ['Sabia. E sempre ficava com o menor. Demorei anos para entender.']],
                ['Eu divido com o meu amor', [['happy', 'Então vocês dois vão longe. Com migalha no sofá, mas vão longe.']]]] },
            { say: ['A Nami me trouxe um peixe e disse "faz alguma coisa com isso".', 'Fiz um pão em formato de peixe. Ela olhou três minutos sem piscar.'], pick: [
                ['E ela gostou?', ['Comeu o rabo e falou "bom". É o maior elogio que já saiu daquela pessoa.']],
                ['Quero um desses', [['yes', 'Anotado! Sai na próxima fornada. Ou na outra.']]]] },
            { say: ['Se você pudesse ser um pão, qual seria?', 'Eu pergunto isso em toda entrevista de emprego. Nunca contratei ninguém.'], pick: [
                ['Pão francês', ['Clássico. Confiável. Combina com tudo. Gostei da resposta.']],
                ['Sonho', [['happy', 'Doce e recheado! Olha só, que autoestima boa.']]],
                ['Pão sírio', ['Discreto, mas abraça tudo que colocam dentro. Profundo.']]] }
        ],
        missions: [
            { type: 'bring', key: 'crop:wheat', n: 8, title: 'Farinha de emergência',
                say: ['Aconteceu uma tragédia. Pequena. Média.', 'O saco de farinha furou e eu segui a trilha até a porta achando que era neve.'],
                ask: 'Preciso de {item} para a fornada de amanhã. Teria como trazer para mim?',
                why: ['Sem pão de manhã, a vila acorda torta. O Ivo já acorda torto, imagina a vila inteira.'],
                yes: [['happy', 'Salvou a padaria! Se eu não estiver aqui, estou logo ali, atrasado.']], no: ['Tranquilo! Amanhã é dia de… bolacha. É. Bolacha de vento.'],
                wait: ['Trigo, trigo, trigo… Estou sonhando com trigo. Já trouxe?'],
                done: [['happy', 'Olha o dourado disso! Dá até dó de moer. Pronto, passou a dó.']] },
            { type: 'carry', to: 'cora', thing: 'o pão quentinho', icon: '🥖', title: 'Entrega no prazo', coins: 60,
                say: ['Prometi o pão da Cora para as oito. São… não quero saber que horas são.'],
                ask: 'Você corre até a Cora com este pão? Ainda está quente!',
                why: ['É a primeira vez que eu ia entregar na hora. Com você correndo, ainda dá!'],
                yes: [['happy', 'Vai que dá tempo! Segura com a manga que queima!']], no: ['Tudo bem, eu digo que é pão frio de propósito. Especialidade da casa.'],
                wait: ['O pão ainda está com você? Sinto daqui ele esfriando.'],
                there: ['O pão do Téo… quente? Na hora certa?', ['happy', 'Meu bem, isso nunca aconteceu. Vou emoldurar a primeira fatia.'], 'Diz para ele que eu vou fingir que nem reparei, senão ele se acostuma.'],
                done: [['happy', 'Na hora?! Ela disse que cheguei na hora?!'], 'Preciso sentar. Não, preciso contar para o meu avô. Vou olhar para o céu e contar.'] },
            { type: 'do', act: 'eat', n: 2, title: 'Crítico de comida', coins: 70,
                say: ['Estou inventando uma receita nova e perdi a noção do que é gostoso. Provei demais.'],
                ask: 'Come {n} coisas da sua colheita e me diz qual é a melhor? Eu confio no seu paladar.',
                why: ['A receita é para a Festa do Fio. A Lina acha que eu não sei da festa. Todo mundo sabe da festa.'],
                yes: [['yes', 'Mastiga devagar! É trabalho sério.']], no: ['Justo. Comer por obrigação estraga o apetite.'],
                wait: ['Já provou? Estou aqui com o lápis na mão.'],
                done: ['Hmm. Hmm! Então é para lá que a receita tem que ir.', ['happy', 'Você acaba de mudar a história do recheio!']] },
            { type: 'bring', key: 'prod:egg', n: 3, other: 'crop:rice', otherN: 8, title: 'O bolo que não cresce', seeds: 3,
                say: ['Três tentativas, três bolos baixinhos. Estou começando a achar que eles são tímidos.'],
                ask: 'Desta vez vou mudar a massa. Me consegue {item}?',
                why: ['É um bolo para alguém. Não vou dizer quem. Ela pesca e não ri das minhas piadas.'],
                yes: [['happy', 'Agora vai! Este bolo vai ter autoestima!']], no: ['Beleza. Bolo baixinho também é bolo. É quase um biscoito alto.'],
                wait: ['O forno está ligado desde que você saiu. Está um calor aqui dentro…'],
                done: [['happy', 'Cresceu! CRESCEU! Olha a altura disso!'], 'Vou deixar no píer e sair correndo. Não conta para ela que fui eu.'] },
            { type: 'carry', to: 'nami', thing: 'o bolo', icon: '🍰', title: 'O bolo para quem não ri', coins: 160, seeds: 5,
                say: ['Não consegui. Cheguei no píer, ela virou, eu disse "bom dia" e fui embora com o bolo.', 'Eram sete da noite.'],
                ask: 'Entrega para a Nami por mim? Não precisa dizer nada. O bolo fala.',
                why: ['Quando meu avô se foi, todo mundo disse um monte de coisa. Ela só sentou do lado e ficou. Nunca agradeci.'],
                yes: ['Tá. Vai. Eu vou ficar aqui, normal, respirando normal.'], no: ['Melhor assim. Amanhã eu tento "boa noite" de manhã, para compensar.'],
                wait: ['E aí? Ela viu o bolo? Ela piscou?'],
                there: ['…Do Téo.', 'O avô dele fazia igual. Vinha aqui no píer e dividia comigo.', ['happy', 'Ha.'], 'Ele escreveu "bom dia" no bolo. Diz que… está bom. Está muito bom.'],
                done: ['Ela RIU?', ['happy', 'Três anos de piada e foi um bolo. Meu avô sabia, o danado!'], 'Obrigado, de verdade. Aqui você não paga pontinha nunca mais.'] }
        ],
        again: [
            { say: ['A fila dobrou a esquina e a farinha acabou no meio. Estou servindo água quente e simpatia.'], ask: 'Me salva com {item}? Pago na hora. A hora é hoje.', yes: [['happy', 'Você é fermento na minha vida!']], no: ['Tudo bem, a simpatia ainda rende mais uma hora.'], wait: ['A fila perguntou de você. Pelo nome!'], done: [['happy', 'Chegou! Pessoal, chegou! Ah, já foram. Amanhã eles voltam.']] },
            { say: ['Aceitei fazer o lanche da feira inteira. Em minha defesa, me pediram sorrindo.'], ask: 'Consegue {item} para a massa?', yes: [['yes', 'Fechado! Vou acordar o forno com jeitinho.']], no: ['Entendo. Eu também devia ter dito não.'], wait: ['O forno está me olhando. Ele quer saber da massa.'], done: [['happy', 'Perfeito! Saiu tudo no prazo. Quase. Foi quase.']] }
        ],
        gift: { love: [['happy', 'Isso aqui vira pão em vinte minutos! Trinta. Uma hora. Mas vira!']], like: [['happy', 'Para mim? Vou comer com os olhos fechados, que é como se come presente.']], enough: ['Mais um? Assim eu engordo de alegria. Deixa para amanhã!'], full: ['Entre nós já não precisa de presente. Mas pão você leva.'] },
        rest: ['Por hoje a cozinha está fechada. Amanhã eu me meto em outra, pode apostar.'],
        bye: [['wave', 'Vai lá! Eu também vou. Para onde, mesmo?'], ['wave', 'Até! Leva um pão na ida e outro na volta!']]
    },

    nami: {
        pitch: 1.18,
        more: ['Mais?', 'Hm?'],
        meet: {
            say: ['…Pisa leve. Eles escutam.', 'Nami. Pesco aqui.'],
            pick: [
                ['Desculpa! (sussurrar)', [['yes', 'Aprende rápido. Gostei.'], 'Pode sentar. O píer é comprido.']],
                ['Os peixes escutam?', ['Escutam. E comentam.', 'Pode voltar. Com passo leve.']]
            ]
        },
        hi: [
            ['Bom dia. A água está calma.', 'Cedo. Bom sinal.'],
            ['Boa tarde. Hoje só morde quem tem paciência.', 'Oi. Olha a sombra ali. Viu? Foi embora.'],
            ['Boa noite. Os grandes sobem agora.', 'Noite boa. Sem vento.'],
            ['O fogo também parece água, se você olhar bastante.', 'Aqui é bom. Ninguém precisa falar.']
        ],
        friend: ['Você. Que bom.', ['happy', 'Guardei seu lugar no píer.']],
        chats: [
            { say: ['Mar ou lago?'], pick: [
                ['Mar', ['Cresci nele. É lindo. E grande demais para uma pessoa só.']],
                ['Lago', ['Eu também. O lago devolve o que a gente perde.']]] },
            { say: ['O Téo me contou uma piada hoje. Do peixe.', '…Eu ri. Depois que ele saiu.'], pick: [
                ['Conta para ele!', [['no', 'Não. Se ele souber, vai contar mais.']]],
                ['Seu segredo está seguro', [['yes', 'Eu sei. Por isso contei para você.']]]] },
            { say: ['Sabe o segredo para pescar bem?'], pick: [
                ['A isca certa?', ['Não. É gostar da parte em que nada acontece.']],
                ['Silêncio?', [['yes', 'Quase. É gostar do silêncio. Tem diferença.']]]] },
            { say: ['Minha avó dizia que todo lago tem memória.', 'Se você conta uma coisa para ele, fica guardada lá embaixo.'], pick: [
                ['O que você contou?', ['Nomes. Para não esquecer.']],
                ['Vou contar uma coisa para ele', ['Conta. Eu viro para o outro lado.']]] },
            { say: ['Ontem vi dois patos dormindo. Um com a cabeça em cima do outro.', 'Lembrei de vocês.'], pick: [
                ['Que fofo', [['happy', 'É. Eles roncam.']]],
                ['Quem é a cabeça?', ['Vocês que sabem. Eu só vi.']]] },
            { say: ['Você já ficou sem falar um dia inteiro?'], pick: [
                ['Já, e foi bom', [['yes', 'Então você sabe. O mundo fica mais alto e mais bonito.']]],
                ['Impossível', ['A Lina também disse isso. Durou nove minutos. Eu contei.']]] }
        ],
        missions: [
            { type: 'do', act: 'fish', n: 3, title: 'Paciência', coins: 70,
                say: ['Você quer aprender o lago. Dá para ver.', 'Não ensino com palavra.'],
                ask: 'Puxa {n} vezes a linha com alguma coisa na ponta. Aqui ou no lago da sua fazenda. Faz isso?',
                why: ['Para o lago te conhecer. Depois disso, vocês se entendem.'],
                yes: [['yes', 'Espera a boia afundar. Só então.']], no: ['Tudo bem. O lago não tem pressa.'],
                wait: ['Ainda não. Respira. Espera a boia afundar.'],
                done: [['happy', 'Vi daqui. Na segunda vez você já não estava com pressa.'], 'É isso. É só isso.'] },
            { type: 'bring', key: 'crop:rice', n: 6, title: 'Bolinhos para dois',
                say: ['Minha avó fazia bolinho de arroz quando o tempo virava.', 'O tempo virou.'],
                ask: 'Você teria {item} para mim?',
                why: ['Um para comer. Um para deixar no píer. É costume.'],
                yes: ['Obrigada. Não precisa correr.'], no: ['Certo. Fica para a próxima chuva.'],
                wait: ['O arroz. Quando der.'],
                done: ['Cheira igual ao dela.', ['happy', 'Fiz três. Esse é seu.']] },
            { type: 'carry', to: 'ivo', thing: 'o anzol quebrado', icon: '🪝', title: 'O anzol da avó', coins: 80,
                say: ['Este anzol era da minha avó. Quebrou hoje.', 'Não pesco sem ele.'],
                ask: 'Leva para o Ivo ver se tem conserto?',
                why: ['Não gosto de pedir. Você pede melhor que eu.'],
                yes: ['Segura pela linha. Ainda fura.'], no: ['Entendo. Eu espero.'],
                wait: ['O Ivo já viu o anzol?'],
                there: ['Deixa eu ver isso.', '…Aço antigo. Batido à mão. Ninguém faz mais assim.', 'Tem conserto. E não vou cobrar.', 'Diz que foi… sobra de material. Se disser outra coisa, eu nego.'],
                done: ['"Sobra de material."', ['happy', 'Ele refez a ponta inteira. Está melhor que antes.'], 'Você pede bem mesmo.'] },
            { type: 'do', act: 'fish', n: 5, title: 'O que brilha no fundo', coins: 120,
                say: ['De madrugada alguma coisa brilhou lá no fundo.', 'Não era peixe. Minha avó perdeu um sino pequeno neste lago. Faz muito tempo.'],
                ask: 'Me ajuda a procurar? Puxa a linha mais {n} vezes, onde você quiser.',
                why: ['Ele tocava quando o peixe mordia. Era o som da minha infância.'],
                yes: [['yes', 'Obrigada. Dois olhando é melhor que um.']], no: ['Ele esperou até agora. Espera mais.'],
                wait: ['Ainda não apareceu. Continua. Estou ouvindo.'],
                done: ['…Escuta.', ['happy', 'É ele. Veio enroscado na sua última linha.'], 'Eu disse que o lago devolve.'] },
            { type: 'bring', key: 'season', title: 'Jantar no píer', seeds: 6,
                say: ['Quero fazer uma coisa que nunca fiz.', 'Chamar gente para jantar.'],
                ask: 'Me traz {item}? O peixe é comigo.',
                why: ['O píer é comprido. Sempre pesquei na ponta. Hoje quero a mesa cheia.'],
                yes: [['happy', 'Vocês dois sentam do lado da água. É o melhor lugar.']], no: ['Tudo bem. Eu treino mais um pouco o convite.'],
                wait: ['A mesa está posta. Falta só isso.'],
                done: ['Vieram todos. O Téo contou a do peixe.', ['happy', 'Eu ri na frente dele. Ele derrubou o pão na água.'], 'Pendurei o sino na ponta do píer. Quando tocar, é vocês chegando.'] }
        ],
        again: [
            { say: ['Hoje vou passar a noite no lago.'], ask: 'Me traz {item} para a marmita?', yes: [['yes', 'Obrigada. Guardo um pedaço.']], no: ['Tudo bem. Pesco o jantar.'], wait: ['A marmita. Quando der.'], done: [['happy', 'Vai durar até o sol nascer. Obrigada.']] },
            { say: ['Os patos estão magros. O inverno foi longo para eles.'], ask: 'Consegue {item}? Eu divido com eles.', yes: ['Eles agradecem. Do jeito deles.'], no: ['Certo. Eu pesco mais.'], wait: ['Os patos perguntaram.'], done: [['happy', 'Olha eles. Nem mastigam.']] }
        ],
        gift: { love: [['happy', 'Meu preferido. …Você presta atenção.']], like: ['Obrigada. Vou dividir com o lago.'], enough: ['Hoje já ganhei. Uma coisa boa por dia basta.'], full: ['Você já me deu o que importa. Guarda esse.'] },
        rest: ['Por hoje, só silêncio. Amanhã tem mais.'],
        bye: ['Vai com calma.', ['yes', 'Até. Pisa leve.']]
    },

    ivo: {
        pitch: 0.72,
        more: ['Que mais?', 'Fala logo. …Pode falar devagar também.'],
        meet: {
            say: [['no', 'Se for panela furada, é na terça. Se for conversa fiada, é nunca.'], '…Ivo. Ferreiro. Pronto, já conversamos.'],
            pick: [
                ['Prazer, Ivo!', ['Hm. Educação. Faz tempo que não passa por aqui.', 'Pode voltar. Se não fizer barulho. Barulho só o meu.']],
                ['Que cara é essa?', ['É a única que eu tenho. Veio assim de fábrica.', ['yes', '…Ha. Gostei de você. Não espalha.']]]
            ]
        },
        hi: [
            ['Bom dia. Se é que é bom.', 'Cedo demais para gente. Na hora certa para ferro.'],
            ['Boa tarde. Cuidado, está quente. A bigorna. E eu também.', 'Hm. Você. Pode falar, mas eu continuo olhando para cá.'],
            ['Noite. Finalmente silêncio. Até agora.', 'O dia acabou. Minhas costas acabaram antes.'],
            ['Trouxe a lenha. Alguém tem que trazer. Nunca agradecem. Tanto faz.', 'Senta desse lado. A fumaça vai para o outro. Reparei faz anos.']
        ],
        friend: ['Ah. É você. Bom. …Quer dizer, tanto faz. Mas bom.', ['yes', 'Puxa o banco. Esse, que eu consertei. Não precisa saber por quê.']],
        chats: [
            { say: ['Me perguntaram se eu sou sempre assim.'], pick: [
                ['Assim como?', ['Foi o que eu respondi. E eles foram embora. Ótimo método.']],
                ['Eu gosto do seu jeito', ['…', 'Vou fingir que o forno fez barulho e não ouvi.']]] },
            { say: ['Tem um gato atrás da oficina. Não é meu.', 'O nome dele é Prego. Mas não é meu.'], pick: [
                ['Você deu nome para ele', ['Precisava chamar de alguma coisa para mandar embora. Não foi embora. Fim.']],
                ['Posso fazer carinho?', ['Ele não deixa ninguém.', '…Só você e eu. Deve ser o cheiro da fazenda.']]] },
            { say: ['Sabe qual a diferença entre ferramenta boa e ferramenta cara?'], pick: [
                ['Qual?', ['A boa você passa para os filhos. A cara você passa para a frente.']],
                ['O preço?', [['no', 'Engraçadinho. Anda falando com o Téo, né?']]]] },
            { say: ['A florista plantou girassol virado para a minha janela.', 'Um absurdo. Agora entra… alegria. Logo de manhã.'], pick: [
                ['Que horror (rir)', [['yes', 'Horrível. Tive que fazer um regador só para eles. Pequeno. Com bico fino.']]],
                ['Quer que eu fale com ela?', ['Não mexe nisso. Deixa os girassóis. …Deixa.']]] },
            { say: ['Ferro é simples. Esquenta, bate, esfria. Faz o que tem que fazer.', 'Gente é o contrário.'], pick: [
                ['Gente também amolece com calor', ['…', 'Você devia escrever isso numa placa. Eu faço a placa.']],
                ['Ferro não dá abraço', ['É a melhor qualidade dele.', '…Na maior parte dos dias.']]] },
            { say: ['Vocês dois. Você e a pessoa que vem com você.'], pick: [
                ['O que tem?', ['Nada. Combinam. Como martelo e bigorna, só que sem o barulho.']],
                ['Vai dar conselho?', ['Um só: quando um esquentar, o outro esfria. Serve para ferro também.']]] }
        ],
        missions: [
            { type: 'bring', key: 'crop:wheat', n: 6, title: 'Não pergunte para quê',
                say: ['…Espera. Antes de ir.', 'Preciso de uma coisa. E não gosto de precisar.'],
                ask: 'Traz {item}. Teria como? Não pergunte para quê.',
                why: ['Eu disse para não perguntar.', '…Tem um gato atrás da oficina. Ele dorme no chão frio. Palha de trigo esquenta. E você não viu nada.'],
                yes: [['yes', 'Hm. Obrigado. Não faça essa cara.']], no: ['Não faz mal. Eu dobro um avental velho e pronto.'],
                wait: ['O trigo. Não é urgente. Está esfriando de noite, só isso.'],
                done: ['Bom trigo. Seco. Macio.', 'Ele já deitou. Olha lá. Parece que o dono da oficina é ele.', ['happy', '…É "Prego". O nome. Se for para você saber, sabe logo.']] },
            { type: 'do', act: 'till', n: 8, title: 'Teste de enxada', coins: 80,
                say: ['Estou testando uma têmpera nova nas enxadas. Papel não prova nada. Terra prova.'],
                ask: 'Ara {n} quadrados na sua fazenda e me diz se a lâmina aguenta. Pode ser?',
                why: ['A vila inteira usa o que eu faço. Se quebra na mão de alguém, a culpa é minha. Não durmo com isso.'],
                yes: [['yes', 'Com o joelho dobrado. Coluna é que nem ferro, entortou, já era.']], no: ['Tudo bem. Testo no chão da oficina. A Cora vai reclamar do barulho.'],
                wait: ['E a lâmina? Terra de verdade, não de vaso.'],
                done: ['Sem dente, sem trinca. Olha o fio.', ['yes', 'Serviço bem-feito. O meu. …E o seu.']] },
            { type: 'carry', to: 'lina', thing: 'o regador pequeno', icon: '🫗', title: 'Sobrou material', coins: 90,
                say: ['Isto aqui. É um regador. Pequeno. De bico fino.', 'Sobrou material.'],
                ask: 'Deixa com a florista. Diz que sobrou material.',
                why: ['Ela carrega aquele regador enorme e anda torta para um lado. Dá aflição de ver. É só isso.'],
                yes: ['Não fala que eu fiz. …Tem meu carimbo embaixo. Não mostra embaixo.'], no: ['Então fica na prateleira. Ela é grande. A prateleira.'],
                wait: ['Entregou? Ela olhou embaixo?'],
                there: [['happy', 'Um regadorzinho! Que coisa mais linda! De quem é?'], '"Sobrou material"? Sei. Vira aqui… olha o carimbo!', ['happy', 'E tem uma florzinha gravada no cabo! O Ivo gravou UMA FLORZINHA!'], 'Diz para ele que eu não vi nada. Ele vai preferir.'],
                done: ['Ela não viu nada? Hm. Ótimo.', '…Ela viu o cabo, não viu.', 'Tanto faz. Passou andando reta hoje de manhã. Era esse o ponto.'] },
            { type: 'bring', key: 'season', title: 'Jantar para o Prego', seeds: 3,
                say: ['O gato sumiu dois dias. Voltou com mais três. Pequenos.', 'É gata. Prega.'],
                ask: 'Vou precisar de {item} para trocar por leite com a Cora. Consegue?',
                why: ['Quatro bocas. Eu conto ferro por quilo, não gato por cabeça. Não estava preparado.'],
                yes: [['happy', 'Bom. Muito bom. …Um deles dormiu na minha bota.']], no: ['Eu dou um jeito. Sempre dou.'],
                wait: ['Estão miando em coro. Em CORO.'],
                done: ['Tomaram tudo. Agora estão escalando a bigorna.', ['happy', 'Se quiser pôr nome num deles, põe. Você tem direito.']] },
            { type: 'carry', to: 'cora', thing: 'a lanterna', icon: '🏮', title: 'Uma luz na porta', coins: 180, seeds: 5,
                say: ['Levei um ano nisto. É uma lanterna. Para a porta da estalagem.', 'Quando eu cheguei aqui, não conhecia ninguém. A Cora deixou uma luz acesa.'],
                ask: 'Leva para ela. Eu… não saberia o que dizer. Você saberia.',
                why: ['Ela nunca perguntou de onde eu vim, nem por quê. Só perguntou se eu já tinha jantado.'],
                yes: ['Obrigado. Cuidado com o vidro. E comigo.'], no: ['Faz sentido. Um ano, mais um dia. Não muda nada.'],
                wait: ['Ela já viu a lanterna? Não precisa contar tudo. Só… conta.'],
                there: ['Foi o Ivo quem fez?', 'Tem cinco figurinhas no vidro. Lina, Téo, Nami, ele, eu. E… olha aqui. Mais duas, de mãos dadas.', ['happy', 'São vocês dois.'], 'Diz para ele que a luz fica acesa. E que o jantar é às sete, como sempre.'],
                done: ['"O jantar é às sete."', '…', ['happy', 'Vou levar os gatos. Ela que aguente.'], 'E você. Você é dos bons. Pronto, falei. Não faz essa cara.'] }
        ],
        again: [
            { say: ['Os filhotes cresceram. O apetite cresceu o dobro.'], ask: 'Traz {item} e eu troco por ração. Pode ser?', yes: [['yes', 'Bom. Eles gostam de você. Não sei por quê. Sei, sim.']], no: ['Eles esperam. Miando, mas esperam.'], wait: ['Um deles está sentado na minha forja. Fria. Olhando para a porta.'], done: [['happy', 'Barriga cheia, oficina quieta. Obrigado.']] },
            { say: ['Trabalho atrasado, despensa vazia. Nessa ordem.'], ask: 'Consegue {item}? Pago o justo. E um pouco a mais.', yes: [['yes', 'Fechado. Palavra de ferreiro.']], no: ['Tudo bem. Café também enche.'], wait: ['A despensa continua com eco.'], done: ['Bom produto. Bom trato. Assim é que se faz.'] }
        ],
        gift: { love: ['…Isso é o meu preferido. Quem te contou?', ['happy', 'Obrigado. Sério.']], like: ['Para mim? Por quê?', 'Hm. Está bem. Eu aceito. Obrigado.'], enough: ['Outro? Assim eu fico mal-acostumado. Amanhã.'], full: ['Guarda isso. Já somos amigos. Não precisa me subornar.'] },
        rest: ['Por hoje chega de favor. Vai descansar. Eu também vou.'],
        bye: ['Vai. Cuidado na estrada.', ['yes', 'Até. …Volta quando quiser.']]
    },

    cora: {
        pitch: 1.1,
        more: ['E o que mais, meu bem?', 'Conta mais! Quer dizer, conta tudo!'],
        meet: {
            say: [['wave', 'Meu bem! Entra, entra! Quer dizer, já está do lado de fora, mas entra na conversa!'], 'Eu sou a Cora, da estalagem. Já me contaram tudo sobre você. Ninguém contou nada, mas já me contaram.'],
            pick: [
                ['Contaram o quê?', ['Que tem fazenda, que acorda cedo e que anda com o coração ocupado.', ['happy', 'Olha essa carinha! Acertei os três!']]],
                ['Prazer, Cora!', [['happy', 'O prazer é da casa! Tem chá, tem bolo e tem novidade. A novidade é de graça.']]]
            ]
        },
        hi: [
            ['Bom dia, meu bem! Já comeu? Responde com sinceridade.', 'Bom dia! A chaleira apitou no segundo em que você apareceu. Isso quer dizer visita boa.'],
            ['Boa tarde! Chegou bem na hora do chá. Sempre é hora do chá.', 'Boa tarde! Senta que eu tenho uma para contar. Ou fica em pé, ela é curta.'],
            ['Boa noite, meu bem! Acendi a luz da porta agora há pouco.', 'Boa noite! Hoje sobrou sopa. Eu fiz sobrar.'],
            ['Trouxe cobertor para quem quiser. E para quem não quiser também.', 'Olha todo mundo aqui. É a minha hora preferida do dia.']
        ],
        friend: [['happy', 'Chegou a minha visita preferida! Não conta para as outras.'], ['wave', 'Meu bem! Eu estava falando de você agora mesmo. Bem, claro!']],
        chats: [
            { say: ['Você não ouviu de mim, mas o Téo comprou uma gravata.', 'Uma GRAVATA. O homem tem farinha até na sobrancelha.'], pick: [
                ['Para quem será?', ['Eu não faço fofoca, meu bem. Eu só digo que tem gente olhando muito para o píer.']],
                ['Que bom para ele', [['happy', 'Né? Todo mundo merece uma gravata de vez em quando.']]]] },
            { say: ['Chá de amora ou de hortelã? Pensa bem. Isso diz tudo sobre uma pessoa.'], pick: [
                ['Amora', [['happy', 'Coração doce e um pouco teimoso. Eu sabia!']]],
                ['Hortelã', ['Cabeça fresca e passo rápido. Cuida para não passar correndo pelas coisas boas.']],
                ['Café', ['…', 'Vou fazer de conta que você não disse isso e te servir um café maravilhoso.']]] },
            { say: ['Há vinte anos eu anoto num caderno o nome de cada casal que se hospeda aqui.', 'Sabe quantos voltaram? Quase todos.'], pick: [
                ['A gente está no caderno?', [['happy', 'Na primeira página livre, com letra caprichada. E com um espaço embaixo, para quando vocês voltarem.']]],
                ['E os que não voltaram?', ['Esses mandaram carta. Guardo numa caixa de biscoito. Sem biscoito, o Téo comeu.']]] },
            { say: ['O Ivo veio jantar ontem. Comeu dois pratos e disse que estava "comível".'], pick: [
                ['Isso é um elogio?', [['happy', 'Meu bem, isso é uma declaração de amor à minha sopa.']]],
                ['Ele é sempre assim?', ['Por fora. Por dentro é pudim. Só que com crosta de ferro.']]] },
            { say: ['Qual é o segredo de vocês dois? Eu pergunto para todo casal.'], pick: [
                ['Conversar bastante', ['É o que eu mais escuto. E é o que os que deram certo mais fazem.']],
                ['Rir um do outro', [['happy', 'Ah, esse é o melhor de todos! Quem ri junto briga mais curto.']]],
                ['Dividir a comida', [['happy', 'Vou anotar com caneta vermelha!']]]] },
            { say: ['Quando a estalagem fica vazia, eu arrumo a mesa para mais um mesmo assim.', 'Nunca se sabe quem vem andando pela estrada.'], pick: [
                ['Já apareceu alguém?', [['yes', 'O Ivo. Numa noite de chuva, há muitos anos. Nunca mais tirei o prato dele.']]],
                ['Que bonito isso', ['É só um prato, meu bem. Mas prato vazio é convite.']]] }
        ],
        missions: [
            { type: 'bring', key: 'crop:berries', n: 6, title: 'Chá para um hóspede',
                say: ['Meu bem, chegou você na hora! Tenho hóspede novo e a lata de chá está vazia.', 'Vazia! Na MINHA estalagem!'],
                ask: 'Me traz {item}? Faria isso por mim?',
                why: ['É uma senhora que veio de longe e não disse o nome. Só pediu chá de amora. E olhou muito para o lago.'],
                yes: [['happy', 'Que pessoa boa! Vou pôr a água para esquentar.']], no: ['Não se preocupe! Eu sirvo hortelã e conto uma história comprida.'],
                wait: ['A chaleira já apitou duas vezes, meu bem. Ela está ansiosa.'],
                done: [['happy', 'Que perfume! Isso sim é chá de respeito.'], 'Ela tomou a primeira xícara e disse que era igualzinho ao de antigamente. Antigamente quando, será?'] },
            { type: 'do', act: 'play', n: 1, title: 'Mesa vazia', coins: 70,
                say: ['Esta casa anda quieta demais. Mesa de jogo parada junta poeira e tristeza.'],
                ask: 'Joga {n} partida na vila? Pode ser o Trio aqui dentro ou a Memória lá no gazebo.',
                why: ['Quando alguém joga, outro para para olhar. Aí outro senta. Quando vê, é festa.'],
                yes: [['happy', 'Isso! E pode rir alto, que a casa agradece.']], no: ['Tudo bem, meu bem. Eu jogo contra a chaleira.'],
                wait: ['E a partida? Já deixei as cartas embaralhadas. Três vezes.'],
                done: [['happy', 'Ouvi a risada daqui! Já tem dois sentados esperando a vez.']] },
            { type: 'carry', to: 'nami', thing: 'a carta', icon: '✉️', title: 'A carta sem nome', coins: 100,
                say: ['A hóspede foi embora cedinho. Deixou a cama feita e esta carta na mesa.', 'No envelope só está escrito: "Para a menina do píer".'],
                ask: 'Leva para a Nami? Eu não abri. Encostei na luz, mas não abri.',
                why: ['Meu bem, eu sou curiosa, não sou malvada. Essa carta esperou muito tempo para chegar.'],
                yes: ['Vai com calma. Carta assim a gente entrega com as duas mãos.'], no: ['Eu guardo na gaveta. Mas ela está pesando na gaveta, viu.'],
                wait: ['A carta, meu bem. Já está com a Nami?'],
                there: ['Para mim?', '…', 'É da irmã da minha avó. Ela fala de um sino que era das duas. Uma tocava de um lado do lago, a outra respondia do outro.', ['yes', 'Ela veio ouvir se ainda tocava. Obrigada por trazer.']],
                done: ['A irmã! Eu SABIA que aquele jeito de segurar a xícara era de família!', 'Ela volta no verão, sabia? Já separei o quarto que dá para o lago.'] },
            { type: 'bring', key: 'season', title: 'Sopa para todo mundo', seeds: 3,
                say: ['Vou fazer a sopa grande. A do panelão. Aquela que junta a vila inteira sem ninguém precisar convidar.'],
                ask: 'Para fechar a receita, preciso de {item}. Você consegue para mim?',
                why: ['Tem gente brigada. Não vou dizer quem. Mas sopa quente resolve o que a conversa fria não resolve.'],
                yes: [['happy', 'Você vai ganhar a primeira tigela!']], no: ['Então hoje vai sopa pequena. Pequena e com muito carinho.'],
                wait: ['O panelão está aqui, aberto, me olhando.'],
                done: [['happy', 'Ah, agora sim! Sente esse cheiro!'], 'Sentou todo mundo na mesma mesa. Ninguém lembrou por que tinha brigado. Funciona sempre.'] },
            { type: 'do', act: 'harvest', n: 12, title: 'O caderno dos casais', coins: 200, seeds: 6,
                say: ['Chegou a última página do caderno, meu bem. Vinte anos de nomes.', 'E eu quero que a última seja a mais bonita.'],
                ask: 'Colhe {n} coisas na fazenda de vocês, do que tiver. Eu vou desenhar a cesta na página. Pode ser?',
                why: ['Cada casal deixou uma coisa do seu jeito. Uma flor, um bilhete, uma mancha de molho. A de vocês tem que ser a colheita.'],
                yes: [['happy', 'Já vou apontar o lápis. E separar o lenço.']], no: ['Sem pressa. Página em branco também é bonita, porque ainda pode ser tudo.'],
                wait: ['O lápis está apontado. E o lenço, pronto.'],
                done: ['Pronto. Olha. São vocês dois, com a cesta no meio.', 'Embaixo eu escrevi: "Estes plantaram aqui e ficaram".', ['happy', 'Amanhã eu começo um caderno novo. E adivinha quem está na primeira página também.']] }
        ],
        again: [
            { say: ['Três hóspedes de uma vez e a despensa me olhando com pena.'], ask: 'Me ajuda com {item}, meu bem?', yes: [['happy', 'Que alívio! Já vou descascar o resto.']], no: ['Tudo bem! Eu coloco mais água na sopa e mais conversa na mesa.'], wait: ['Os hóspedes já elogiaram o guardanapo. Estão com fome.'], done: [['happy', 'Comeram tudo e pediram a receita. Eu disse que é segredo. É você.']] },
            { say: ['Quero testar uma torta nova. A última o Téo chamou de "corajosa".'], ask: 'Consegue {item} para o recheio?', yes: [['happy', 'Você prova a primeira fatia! A corajosa é por minha conta.']], no: ['Sem problema, a torta espera. Ela está criando coragem.'], wait: ['A massa já está aberta, meu bem. Só falta o recheio.'], done: [['happy', 'Agora ficou boa de verdade! O Téo vai ter que inventar outro adjetivo.']] }
        ],
        gift: { love: [['happy', 'Meu preferido! Ah, meu bem, você me lê como cardápio!']], like: [['happy', 'Que gentileza! Vou pôr na mesa, para todo mundo ver e perguntar quem deu.']], enough: ['Mais um? Não, não. Hoje quem dá sou eu. Leva um biscoito.'], full: ['Entre nós, presente é visita. Volta amanhã que já está pago.'] },
        rest: ['Por hoje a casa está em ordem, meu bem. Amanhã eu bagunço de novo.'],
        bye: [['wave', 'Vai com cuidado! E se esfriar, volta!'], ['wave', 'Tchau, meu bem! A luz da porta fica acesa.']]
    }
};

// ---------- Peixes ----------
// Quem ganha um peixe. love: o preferido; like: outro peixe; shell: a concha dourada; no: a bota velha, que só o Ivo aceita.
export const FISH_GIFT_LINES = {
    lina: {
        love: { acara: ['happy', 'Um acará! Olha essa cor, parece que alguém pintou! Vai morar no vaso grande, com as plantas da água.'], concha: ['happy', 'Ela brilha! Vou pôr na coroa. Não, na janela. Não, na coroa!'] },
        like: ['happy', 'Um peixe só meu! Será que ele gosta de flor? De ver, não de comer!'], no: ['no', 'Isso estava no lago? Que horror! Fica com você, eu insisto!']
    },
    teo: {
        love: { tilapia: ['happy', 'Tilápia! Sabe o que eu estou vendo? Torta. Com casquinha. Volta em uma hora. Duas!'] },
        like: ['happy', 'Peixe na padaria! Hoje sai pão recheado, e a culpa é sua!'], shell: ['happy', 'Uma concha! Vai para a vitrine. Parece um pão doce que deu certo!'],
        no: ['no', 'Já pus muita coisa estranha no forno. Bota, não.']
    },
    nami: {
        love: { carpa: ['happy', 'Uma carpa. …Vou soltar. Ela tem coisa para contar para o lago.'] },
        like: ['yes', 'Bonito. Pescou com calma. Dá para ver.'], shell: ['yes', 'O lago só devolve essas para quem espera.'], no: ['no', 'O lago devolveu. Eu também devolvo.']
    },
    ivo: {
        love: { lambari: ['happy', 'Lambari. Pequeno. Do tamanho que o gato gosta. …O gato que não é meu.'], bota: ['happy', 'Couro bom. A sola ainda presta. …Achou a outra?'] },
        like: ['yes', 'Peixe. Hm. Asso na forja. Fica bom. Não conta para a Cora.'], shell: ['yes', 'Concha. Brilha. Vou pôr do lado da bigorna. …Ficou bom.']
    },
    cora: {
        love: { traira: ['happy', 'Traíra! Meu bem, hoje tem caldo para a vila inteira!'], concha: ['happy', 'Que coisa mais linda! Vai para a mesa principal, cheinha de sal.'] },
        like: ['happy', 'Que beleza de peixe! Já sei até o tempero.'], no: ['no', 'Isso eu não sirvo nem para o Ivo. Espera. Para o Ivo, sim!']
    }
};
// O peixe que a Nami quer ver: {cm} o tamanho pedido, {n} o que a pessoa pescou, {peixe} o peixe do dia de amanhã.
export const NAMI_FISH_LINES = {
    lambari: { say: ['Os lambaris estão pulando na beirada. Todos miúdos.'], ask: 'Quero ver um de {cm} cm ou mais. Pesca e me mostra?', why: ['Se os miúdos crescem, os grandes comem. O lago é uma fila.'], yes: ['yes', 'Vem até sem isca. Lambari é curioso.'], done: ['happy', '{n} centímetros. Para um lambari, é um gigante.'] },
    acara: { say: ['Os acarás mudaram de cor esta semana.'], ask: 'Quero ver um de {cm} cm ou mais. Pesca e me mostra?', why: ['A cor diz como está a água. Minha avó olhava isso todo dia.'], yes: ['yes', 'Eles ficam no raso. Joga perto.'], done: ['happy', '{n} centímetros. Azul bem forte. A água está boa.'] },
    tilapia: { say: ['As tilápias estão em roda. Lá no meio.'], ask: 'Quero ver uma de {cm} cm ou mais. Pesca e me mostra?', why: ['Quando elas crescem, o lago está cheio. É bom saber.'], yes: ['yes', 'Milho na ponta. E paciência.'], done: ['happy', '{n} centímetros. Cresceram. Obrigada.'] },
    traira: { say: ['Tem uma traíra rondando o píer. Ela acha que eu não vi.'], ask: 'Quero ver uma de {cm} cm ou mais. Pesca e me mostra?', why: ['Quero saber se é a mesma do ano passado. Ela me deve uma linha.'], yes: ['yes', 'Minhoca. E mais de noite do que de dia.'], done: ['happy', '{n} centímetros. É ela. Olha a cara de quem sabe.'] },
    carpa: { say: ['Tem uma carpa velha ali embaixo. Faz dias que não sobe.'], ask: 'Quero ver uma de {cm} cm ou mais. Pesca e me mostra?', why: ['Para saber se elas estão comendo bem. O tamanho conta.'], yes: ['yes', 'Vai com milho. Carpa gosta de milho.'], done: ['happy', '{n} centímetros. Ela está bem. Obrigada.'] },
    piau: { say: ['Os piaus chegaram. Eles só vêm no outono.'], ask: 'Quero ver um de {cm} cm ou mais. Pesca e me mostra?', why: ['Eles vêm de longe. Quero saber se a viagem foi boa.'], yes: ['yes', 'Milho. Eles chegam com fome.'], done: ['happy', '{n} centímetros. A viagem foi boa.'] },
    bagre: { say: ['De noite o fundo do lago se mexe. É bagre.'], ask: 'Quero ver um de {cm} cm ou mais. Pesca e me mostra?', why: ['Ninguém pergunta por eles. Eu pergunto.'], yes: ['yes', 'Só de noite. Com minhoca.'], done: ['happy', '{n} centímetros. E o bigode, inteiro. Está bem.'] },
    menu: 'Peixe? Fala.', wait: 'Um de {cm} ou mais. Sem pressa.', waitF: 'Uma de {cm} ou mais. Sem pressa.', no: 'Tudo bem. Ele também não tem pressa.',
    done: 'Hoje eu já vi. Amanhã eu quero ver outro.', tomorrow: 'Amanhã a feira vai querer {peixe}. Guarda.'
};

// O que aparece no pedido das missões feitas fora da conversa.
export const ACT_LABELS = {
    water: n => `Regar ${n} quadrados`, till: n => `Arar ${n} quadrados`, harvest: n => `Colher ${n} vezes na fazenda`, eat: n => `Comer ${n} coisas da colheita`,
    fish: n => `Pescar ${n} vezes`, play: n => `Jogar ${n} partida${n > 1 ? 's' : ''} na vila`
};
