// As skins do Recanto que ainda não passaram pelo Blender (as outras estão em painted.mjs): tema → { make(k), both }. O nome, o emoji e o preço ficam em shared/recanto-skins.js.

import { CLASSIC } from './skins-classic.mjs';
import { FANTASY } from './skins-fantasy.mjs';
import { LEGENDS } from './skins-legends.mjs';
import { MODERN } from './skins-modern.mjs';

export const SKINS = { ...CLASSIC, ...LEGENDS, ...FANTASY, ...MODERN };
