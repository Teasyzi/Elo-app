# Coleções da loja. Cada linha escolhe tecido, calça, acabamento, acessório, corte e estampa.
# Mesmo catálogo nos dois corpos. Nos arquivos com sufixo, a versão f tem modelagem própria.
from dataclasses import dataclass


@dataclass(frozen=True)
class Design:
    main: str
    lower: str
    trim: str
    head: str
    style: str
    motif: str = 'plain'


DESIGNS = {
    # Passeios e profissões
    'spacesuit': Design('e9f2fa','cad9f4','ff7735','orbit','space','panel'),
    'swat': Design('30415b','233150','79b5cb','guard','vest','carbon'),
    'farmer': Design('e25339','395e92','ffd15b','straw','overall','check'),
    'casual-hoodie': Design('7756ce','2f3659','70e9d4','phones','hoodie','chevron'),
    'suit': Design('203553','1a2947','de9562','silk','tailor','pin'),
    'worker': Design('ffc12b','375474','ff742c','hard','overall','stripe'),
    'beach': Design('23a5b7','de6655','fff3a9','sun','resort','hibiscus'),
    'adventurer': Design('67915d','645047','f7c577','safari','scout','map'),
    'punk': Design('342d44','702544','fa5671','mohawk','biker','check'),
    'formal': Design('962a58','67193d','ffd59d','rose','gala','brocade'),
    'witch': Design('502f78','281f46','f79948','witch','cloak','stars'),
    'scifi': Design('ecf6ff','462e76','38efef','antenna','space','hex'),
    'soldier': Design('708660','4a583d','d2ae67','beret','vest','camo'),
    # Encantados
    'wizard': Design('303a98','212658','ffd983','wizard','cloak','stars'),
    'vampire': Design('3b264a','282139','dc2451','bat','gala','brocade'),
    'angel': Design('fffbee','f4e6d2','ffc859','halo','wings','feather'),
    'devil': Design('ae223c','361e37','ff883e','horn','wings','scale'),
    'elf': Design('337965','364a38','ebc165','elf','scout','leaf'),
    'fairy': Design('50c4ae','4282a5','ffd6f6','garden','wings','hibiscus'),
    'ocean': Design('2b9ebc','285294','8ff5cd','coral','fins','scale'),
    'mushroom': Design('f5deb7','9c472a','cc272b','mushroom','sprite','dots'),
    'strawberry': Design('db3458','aa2449','98d558','berry','sprite','seed'),
    'sunflower': Design('f5b634','507844','ffe05a','sunflower','sprite','leaf'),
    # Festas, cidade e esportes
    'pumpkin': Design('f77829','443451','91c344','pumpkin','hoodie','pumpkin'),
    'skeleton': Design('27253e','201f38','faf4e5','skull','bones','rib'),
    'santa': Design('ce2242','941e33','fffbed','santa','fur','snow'),
    'winter': Design('559adb','293e67','faf6e9','snow','fur','snow'),
    'pajama': Design('8994df','5e6dc5','ffdf96','night','sleep','stars'),
    'street': Design('e69b22','403754','fff4ce','cap','hoodie','stripe'),
    'varsity': Design('af2844','242e54','fff6df','cap','jacket','college'),
    'artist': Design('fff6db','406984','da3d4e','beret','apron','ink'),
    'chef': Design('fff8ed','3c3b50','c22e40','chef','double','pin'),
    'doctor': Design('e6f3fa','57aaa8','15918b','medic','coat','plain'),
    'firefighter': Design('3d4557','292f41','f8e347','fire','rescue','reflect'),
    'police': Design('384872','202944','ffcd74','officer','badge','pin'),
    'aviator': Design('764232','443132','f8dfa7','pilot','biker','seam'),
    'racer': Design('dc2e30','262339','ffefcb','race','racing','finish'),
    'diver': Design('104267','17273a','ffd535','dive','space','scale'),
    'detective': Design('b88656','685143','562f29','hound','coat','check'),
    'soccer': Design('ffda29','2459ac','24855f','band','kit','ten'),
    'basket': Design('c7314f','872940','fff7d9','band','kit','eight'),
    'gaucho': Design('e4d7b9','604534','c02e34','gaucho','scout','pin'),
    'junina': Design('2f82ab','305281','ffaf29','festa','overall','patch'),
    'carnaval': Design('00a698','5936a0','ffcc44','plumes','parade','scale'),
    'wedding': Design('334466','232c44','fde2b1','bridal','gala','brocade'),
    'cupid': Design('f78491','d54564','ffea9f','love','wings','heart'),
    'circus': Design('c6303a','3a244d','f8bd4c','top','tailor','diamond'),
    'hero': Design('335cc4','2342a0','ff494c','hero','cloak','bolt'),
    'gamer': Design('452778','1d2246','48e9df','phones','hoodie','pixel'),
    'cyber': Design('322450','231d3f','ff4eae','visor','biker','hex'),
    'robot': Design('a3bad2','496578','59ffef','bot','space','panel'),
    'galaxy': Design('533f9e','2e2c5a','ffcae6','planet','cloak','cosmos'),
}
