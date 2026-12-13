// Píer de farm_things.py. Tábuas ao longo de X, no sentido da margem direita.
// As coordenadas são locais para o modelo e para testar a passagem.
export const FARM_PIER = { x: -11.6, z: 13.7, scale: 1 };
export const VILLAGE_PIER = { x: -7.5, z: 14.6, scale: 1.35 };

export function pierHeight(pier, x, z) {
    const dx = (x - pier.x) / pier.scale, dz = Math.abs(z - pier.z) / pier.scale;
    if (dx < -1.04 || dx > 1.33 || dz > 0.38) return 0;
    return 0.155 * pier.scale * Math.min(1, (1.33 - dx) / 0.2);
}

// Mantém os pés entre as cordas até a saída pela margem.
// Sem esse limite, a colisão circular do lago jogava o jogador de volta para terra.
export function pierStep(pier, x, z, dx, dz) {
    const { scale } = pier;
    const nextX = Math.max(pier.x - scale, x + dx);
    const side = nextX < pier.x + 0.98 * scale ? 0.34 * scale : Infinity;
    return { x: nextX, z: Math.max(pier.z - side, Math.min(pier.z + side, z + dz)) };
}
