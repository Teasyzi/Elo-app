// Desenha o personagem dentro do app, sem rede. Antes cada avatar era uma imagem pedida à
// API da DiceBear (que recebia junto o id da conta). A biblioteca é a mesma da API na
// versão 10: com as mesmas opções e seed, o desenho sai igual.
// A versão 11 sorteia de outro jeito e mudaria avatares já salvos: não atualize sem conferir.

import { Avatar, Style } from '@dicebear/core';
import avataaars from '@dicebear/styles/avataaars.json' with { type: 'json' };
import { drawOptions, eloPieces, lookToDrawing, resolvedToLook } from './avatar-options.js';
import { HAIR_WITH_BACK, withEloPieces } from './avatar-pieces.js';

// Dois estilos. O original desenha quem não usa peça do Elo: com mais peças no estilo, a seed sortearia
// outras e mudaria quem salvou poucas opções. O completo só é montado quando alguém usa uma delas.
let original = null, complete = null;
const drawOriginal = (options, seed) => new Avatar(original ||= new Style(avataaars), { ...drawOptions(options), seed: String(seed || 'elo') });
const resolvedLook = (options, seed) => ({ ...resolvedToLook(drawOriginal(options, seed).toJSON().options, options), ...eloPieces(options) });
const drawLook = look => new Avatar(complete ||= new Style(withEloPieces(avataaars)), {
    ...lookToDrawing(look), seed: 'elo',
    ...(HAIR_WITH_BACK.has(look.topVariant) && { hairBackVariant: [look.topVariant], hairBackProbability: 100 })
});
const draw = (options, seed) => (Object.keys(eloPieces(options)).length ? drawLook(resolvedLook(options, seed)) : drawOriginal(options, seed));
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
    const svg = drawLook(look).toString();
    return toUri(crop ? svg.replace(/viewBox="[^"]*"/, `viewBox="${crop}"`) : svg);
};

// O personagem como aparece hoje, com tudo que a seed escolheu por ele. Assim o criador
// abre igual ao que está na tela, mesmo para quem salvou poucas opções.
export const lookFromCharacter = (character, fallbackSeed) => {
    if (character?.provider !== 'dicebear' || (character.style || 'avataaars') !== 'avataaars') return null;
    const seed = character.seed || fallbackSeed;
    try { return resolvedLook(character.options, seed); }
    catch (_) { return resolvedLook({}, seed); }
};
