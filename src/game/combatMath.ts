export interface Vec2 {
  x: number;
  z: number;
}

export function clampToArena(pos: Vec2, arenaRadius: number, margin = 1.2): Vec2 {
  const maxR = Math.max(1, arenaRadius - margin);
  const distSq = pos.x * pos.x + pos.z * pos.z;
  if (distSq <= maxR * maxR) {
    return { x: pos.x, z: pos.z };
  }
  const dist = Math.sqrt(distSq);
  return {
    x: (pos.x / dist) * maxR,
    z: (pos.z / dist) * maxR,
  };
}

export function isPointInMeleeArc(
  origin: Vec2,
  forward: Vec2,
  target: Vec2,
  range: number,
  cosHalfAngle: number,
): boolean {
  const dx = target.x - origin.x;
  const dz = target.z - origin.z;
  const distSq = dx * dx + dz * dz;
  if (distSq > range * range) return false;
  if (distSq < 0.0001) return true;

  const fLen = Math.hypot(forward.x, forward.z) || 1;
  const invDist = 1 / Math.sqrt(distSq);
  const dot = (dx * invDist) * (forward.x / fLen) + (dz * invDist) * (forward.z / fLen);
  return dot >= cosHalfAngle;
}

export function computeDamage(
  baseDamage: number,
  blackFormActive: boolean,
  comboStep: number,
  isHeavy: boolean,
): number {
  const comboMult = comboStep === 2 ? 1.35 : comboStep === 1 ? 1.15 : 1.0;
  const heavyMult = isHeavy ? 1.75 : 1.0;
  const formMult = blackFormActive ? 1.9 : 1.0;
  return Math.round(baseDamage * comboMult * heavyMult * formMult);
}

export function evaluateParryWindow(
  activeParryTimer: number,
  projectileDistToPlayer: number,
  parryRadius = 3.4,
): boolean {
  return activeParryTimer > 0 && projectileDistToPlayer <= parryRadius;
}

export function computeDeflectDirection(
  playerPos: Vec2,
  sourcePos: Vec2 | null,
  playerForward: Vec2,
): Vec2 {
  if (sourcePos) {
    const dx = sourcePos.x - playerPos.x;
    const dz = sourcePos.z - playerPos.z;
    const len = Math.hypot(dx, dz);
    if (len > 0.01) {
      return { x: dx / len, z: dz / len };
    }
  }
  const fLen = Math.hypot(playerForward.x, playerForward.z) || 1;
  return { x: playerForward.x / fLen, z: playerForward.z / fLen };
}
