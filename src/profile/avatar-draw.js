// Desenha o personagem dentro do app, sem rede. Antes cada avatar era uma imagem pedida à
// API da DiceBear (que recebia junto o id da conta). A biblioteca é a mesma da API na
// versão 10: com as mesmas opções e seed, o desenho sai igual.
// A versão 11 sorteia de outro jeito e mudaria avatares já salvos: não atualize sem conferir.

import { Avatar, Style } from '@dicebear/core';
import avataaars from '@dicebear/styles/avataaars.json' with { type: 'json' };
import { drawOptions, lookToCharacter, resolvedToLook } from './avatar-options.js';

let style = null;
const draw = (options, seed) => new Avatar(style ||= new Style(avataaars), { ...drawOptions(options), seed: String(seed || 'elo') });
const toUri = svg => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

export const drawAvatarSVG = (options, seed) => {
    try { return draw(options, seed).toString(); }
    catch (error) {
        // Uma opção que a biblioteca não aceita não pode derrubar a Home.
        console.warn('Avatar com opção inválida; desenhado só pela seed.', error);
        return draw({}, seed).toString();
    }
};

// A Home, o cabeçalho e o Social pedem os mesmos poucos avatares a cada atualização.
const cache = new Map();
export const avatarUri = (options, seed) => {
    const key = `${seed}|${JSON.stringify(options || {})}`;
    let uri = cache.get(key);
    if (!uri) {
        if (cache.size >= 80) cache.delete(cache.keys().next().value);
        cache.set(key, uri = toUri(drawAvatarSVG(options, seed)));
    }
    return uri;
};

export const lookUri = (look, crop) => {
    const { options, seed } = lookToCharacter(look);
    const svg = drawAvatarSVG(options, seed);
    return toUri(crop ? svg.replace(/viewBox="[^"]*"/, `viewBox="${crop}"`) : svg);
};

// O personagem como aparece hoje, com tudo que a seed escolheu por ele. Assim o criador
// abre igual ao que está na tela, mesmo para quem salvou poucas opções.
export const lookFromCharacter = (character, fallbackSeed) => {
    if (character?.provider !== 'dicebear' || (character.style || 'avataaars') !== 'avataaars') return null;
    const seed = character.seed || fallbackSeed;
    try { return resolvedToLook(draw(character.options, seed).toJSON().options); }
    catch (_) { return resolvedToLook(draw({}, seed).toJSON().options); }
};
