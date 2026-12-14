export const HUG_DURATION = 3400;
export const HAND_SPACING = 0.72;

export function easeBetween(from, to, value) {
    const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
    return t * t * (3 - 2 * t);
}

export function hugSlot(start, other, elapsed, leader = true) {
    const dx = other.x - start.x, dz = other.z - start.z;
    const distance = Math.hypot(dx, dz);
    const yaw = distance > 0.05 ? Math.atan2(dx, dz) : leader ? start.yaw : other.yaw + Math.PI;
    const closed = easeBetween(120, 1020, elapsed);
    const release = easeBetween(2560, HUG_DURATION, elapsed);
    const gap = distance + (0.26 - distance) * closed + 0.61 * release;
    const offset = 0.10 * (closed - release);
    const forward = (distance - gap) / 2;
    return {
        x: start.x + Math.sin(yaw) * forward + Math.cos(yaw) * offset,
        z: start.z + Math.cos(yaw) * forward - Math.sin(yaw) * offset,
        yaw: yaw + 0.19 * (closed - release),
        walking: elapsed > 120 && elapsed < 1020 || elapsed > 2560
    };
}

export function handSlot(leader, side) {
    return {
        x: leader.x + Math.cos(leader.yaw) * side * HAND_SPACING,
        z: leader.z - Math.sin(leader.yaw) * side * HAND_SPACING,
        yaw: leader.yaw
    };
}
