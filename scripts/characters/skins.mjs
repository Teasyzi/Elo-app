// Receitas antigas preservadas como referência. A loja usa os modelos de recanto-painted.mjs.

import { CLASSIC } from './skins-classic.mjs';
import { FANTASY } from './skins-fantasy.mjs';
import { LEGENDS } from './skins-legends.mjs';
import { MODERN } from './skins-modern.mjs';

export const SKINS = { ...CLASSIC, ...LEGENDS, ...FANTASY, ...MODERN };
