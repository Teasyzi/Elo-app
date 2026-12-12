// Todas as skins do Recanto: tema → { make(k), both }. O nome, o emoji e o preço ficam em shared/recanto-skins.js.

import { ANIMALS } from './skins-animals.mjs';
import { CLASSIC } from './skins-classic.mjs';
import { FANTASY } from './skins-fantasy.mjs';
import { LEGENDS } from './skins-legends.mjs';
import { MODERN } from './skins-modern.mjs';

export const SKINS = { ...CLASSIC, ...ANIMALS, ...LEGENDS, ...FANTASY, ...MODERN };
