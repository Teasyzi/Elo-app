// Recanto do Elo · Akai Ville: o que os moradores dizem entre eles e sozinhos, em balões curtos sobre a cabeça (dado puro).
// A conversa com quem joga está em recanto-vila-falas.js. Balão: até 46 letras, que cabem em duas linhas.

// Encontros da rotina: acontecem quando os dois estão nos lugares de "at". talks: uma conversa por dia do jogo, em ordem.
// gives: a segunda fala entrega o que a primeira pessoa trouxe.
export const VILLAGER_MEETINGS = [
    { id: 'pao', who: ['teo', 'cora'], at: ['innBread', 'innDoor'], gives: true, talks: [
        [['teo', 'Pão quentinho! Só deixei cair um.'], ['cora', 'Qual deles, querido?'], ['teo', 'O de cima. O do meio. Os dois.'], ['cora', 'Vão virar rabanada.']],
        [['teo', 'Cheguei! Estou atrasado?'], ['cora', 'Está vinte minutos adiantado.'], ['teo', 'Então dá tempo de me atrasar!']],
        [['teo', 'Hoje tem broa de milho.'], ['cora', 'Quem te deu o milho?'], ['teo', 'O Ivo. Mas eu não te contei.'], ['cora', 'Contado está.']]
    ] },
    { id: 'cha', who: ['cora', 'ivo'], at: ['forgeTea', 'anvil'], talks: [
        [['cora', 'Trouxe chá. Solta esse martelo.'], ['ivo', 'Estou trabalhando.'], ['cora', 'E eu estou esperando.'], ['ivo', '…Com açúcar.']],
        [['cora', 'Que flor é essa no seu bolso?'], ['ivo', 'Que flor?'], ['cora', 'Essa, no seu bolso.'], ['ivo', 'Caiu aí.']],
        [['cora', 'Você dormiu esta noite, Ivo?'], ['ivo', 'Descansei os olhos.'], ['cora', 'Os dois ao mesmo tempo?'], ['ivo', 'Um de cada vez.']]
    ] },
    { id: 'banca', who: ['cora', 'lina'], at: ['stallTea', 'stallLina'], talks: [
        [['cora', 'Vendeu bem hoje?'], ['lina', 'Dei tudo de presente!'], ['cora', 'Isso não é vender, Lina.'], ['lina', 'Mas todo mundo saiu sorrindo.']],
        [['lina', 'Cora! Margarida ou girassol?'], ['cora', 'Para quem é?'], ['lina', 'Para mim. Eu mereço.'], ['cora', 'Girassol, então.']],
        [['cora', 'Adivinha quem perguntou de você.'], ['lina', 'A roseira?'], ['cora', 'Quase. O Ivo.'], ['lina', 'É a mesma coisa: tem espinho!']]
    ] },
    { id: 'mesa', who: ['cora', 'lina'], at: ['teaCora', 'teaLina'], talks: [
        [['lina', 'Duas colheres de açúcar, por favor.'], ['cora', 'Você já pôs cinco.'], ['lina', 'Então só mais duas.']],
        [['cora', 'Dizem que o fio vermelho deu nó.'], ['lina', 'Onde?'], ['cora', 'Aqui na vila. Com um casal novo.'], ['lina', 'Ai, que lindo. Conta tudo!']],
        [['lina', 'A Nami falou comigo hoje.'], ['cora', 'O que ela disse?'], ['lina', '"Oi."'], ['cora', 'Nossa. Ela estava animada.']]
    ] },
    { id: 'peixe', who: ['nami', 'teo'], at: ['bakeryFish', 'bakery'], gives: true, talks: [
        [['nami', 'Peixe.'], ['teo', 'Que lindão! Vai dar uma torta!'], ['nami', 'Ele se chamava Osvaldo.'], ['teo', '…Vai dar um enterro.']],
        [['nami', 'Trouxe três.'], ['teo', 'Aqui tem dois.'], ['nami', 'Um me convenceu a soltar.']],
        [['nami', 'Para o jantar.'], ['teo', 'Nami, você é um anjo!'], ['nami', 'Sou pescadora.'], ['teo', 'Também serve!']]
    ] },
    { id: 'flor', who: ['lina', 'ivo'], at: ['forgeGift', 'anvil'], talks: [
        [['lina', 'Flor para a oficina!'], ['ivo', 'De novo?'], ['lina', 'A de ontem murchou.'], ['ivo', '…Põe na janela.']],
        [['lina', 'Alguém regou o canteiro daqui.'], ['ivo', 'Choveu.'], ['lina', 'Não choveu, Ivo.'], ['ivo', 'Choveu só ali.']],
        [['lina', 'O que você está fazendo?'], ['ivo', 'Um portão.'], ['lina', 'Com uma florzinha em cima?'], ['ivo', 'É um parafuso.']]
    ] }
];

// Conversas da fogueira, uma atrás da outra enquanto a noite dura.
export const VILLAGER_FIRE_TALKS = [
    [['teo', 'Quem quer ouvir uma piada de pão?'], ['ivo', 'Não.'], ['teo', 'É sobre massa…'], ['nami', 'Vai crescer e não acaba mais.']],
    [['lina', 'Olha quantas estrelas!'], ['nami', 'Duas mil e quatro.'], ['lina', 'Você contou?'], ['nami', 'Ontem tinha uma a mais.']],
    [['cora', 'Sabem quem eu vi de mãos dadas hoje?'], ['teo', 'Quem?'], ['cora', 'Não posso contar.'], ['lina', 'Cora!']],
    [['ivo', 'O fogo está baixo.'], ['teo', 'Está ótimo, Ivo.'], ['ivo', 'Está baixo.'], ['cora', 'Deixa ele cuidar da gente.']],
    [['lina', 'Cada um conta uma coisa boa do dia.'], ['teo', 'Só queimei um pão!'], ['nami', 'Silêncio.'], ['ivo', '…Isto aqui.']],
    [['nami', 'Vai ventar amanhã.'], ['teo', 'Como você sabe?'], ['nami', 'O lago me disse.'], ['ivo', 'Ele fala demais.']],
    [['teo', 'Trouxe pão para torrar no fogo.'], ['cora', 'E a manteiga?'], ['teo', 'Eu sabia que estava esquecendo algo!']],
    [['cora', 'Ivo, canta aquela música.'], ['ivo', 'Não canto.'], ['lina', 'Canta na oficina, que eu ouço!'], ['ivo', 'Aquilo era o fole.']],
    [['lina', 'Se a vila fosse uma flor, qual seria?'], ['nami', 'Vitória-régia.'], ['teo', 'Couve-flor!'], ['ivo', 'Cacto.']],
    [['cora', 'Falta gente nesta roda.'], ['teo', 'Os dois da fazenda?'], ['cora', 'Cabe todo mundo.'], ['lina', 'Cabe sempre!']],
    [['nami', 'Hoje o peixe grande me olhou.'], ['teo', 'E você?'], ['nami', 'Olhei de volta.'], ['ivo', 'Respeito.']],
    [['teo', 'Amanhã eu acordo cedo.'], ['cora', 'Você diz isso toda noite.'], ['teo', 'E toda manhã eu me arrependo.']]
];

// Sozinhos, para quem passa perto. Pela tarefa da hora.
export const VILLAGER_THOUGHTS = {
    lina: {
        water: ['Bebe tudo, vai!', 'Você está linda hoje. Você também.', 'Cresce, cresce, cresce…', 'Opa. Essa era a minha bota.'],
        pick: ['Com licença, dona margarida.', 'Só três. Tá, quatro. Cinco.', 'Essa aqui já tem dono.'],
        sell: ['Olha a flor! Cheirar é de graça!', 'Leva uma para o seu amor!', 'Amarelo ou amarelo-claro?'],
        sit: ['Que chá cheiroso!']
    },
    teo: {
        bake: ['Não queima, não queima, não queima…', 'Cinco minutinhos. Ou eram dez?', 'Esse aqui ficou com cara de gato.', 'Cadê a outra luva?'],
        sell: ['Pão fresquinho! O de ontem eu já comi!', 'Está quente! Está quente mesmo, ai!', 'Dois por um! Não, espera, um por dois!'],
        wait: ['A Nami já deve estar vindo.', 'O que eu estava esquecendo?']
    },
    nami: {
        fish: ['…', 'Quase.', 'Shh.', 'Ele vai voltar.', 'A água está mansa.'],
        watch: ['A lua sobe daqui a pouco.', 'Bom lago.']
    },
    ivo: {
        hammer: ['Torto.', 'Agora sim.', 'Hm.', 'Mais uma vez.', 'Isso não é enfeite. É reforço.'],
        fold: ['Preço alto.', 'Muito barulho.', 'Só estou olhando.'],
        stoke: ['Lenha seca. Boa.'],
        water: ['Ninguém viu nada.', 'Bebe logo.', '…Bonita.']
    },
    cora: {
        sweep: ['De onde vem tanta folha?', 'Essa varanda brilha ou eu não me chamo Cora.', 'Farinha de novo. Téo…'],
        wait: ['Que dia bonito para uma novidade!', 'Alguém viu minhas chaves? Ah. Aqui.'],
        sit: ['Nada como um chá na hora certa.']
    }
};
