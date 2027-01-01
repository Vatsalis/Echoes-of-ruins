import type {
  AabbCollider,
  ChamberDef,
  InputState,
  LoreMural,
  PlayerState,
  PortalSpec,
  Timeline,
} from './types';

export const PLAYER_RADIUS = 0.42;
export const PLAYER_HEIGHT = 1.78;
export const PLAYER_EYE_HEIGHT = 1.56;

export const GRAVITY = 22.0;
export const JUMP_VELOCITY = 9.0;
export const MOVE_SPEED = 6.2;
export const AIR_CONTROL = 0.65;
export const GROUND_ACCEL = 42.0;
export const GROUND_FRICTION = 26.0;
export const COYOTE_TIME = 0.12;
export const JUMP_BUFFER_TIME = 0.12;
export const STEP_HEIGHT = 0.32;

export function getActiveColliders(
  colliders: readonly AabbCollider[],
  timeline: Timeline
): AabbCollider[] {
  return colliders.filter(
    (c) => !c.decorativeOnly && (c.layer === 'shared' || c.layer === timeline)
  );
}

export function playerOverlapsAabb(
  px: number,
  py: number,
  pz: number,
  c: AabbCollider,
  radius: number = PLAYER_RADIUS,
  height: number = PLAYER_HEIGHT,
  xzMargin: number = 0.02,
  yMargin: number = 0.02
): boolean {
  const halfX = c.sx * 0.5;
  const halfY = c.sy * 0.5;
  const halfZ = c.sz * 0.5;

  const pMinX = px - radius + xzMargin;
  const pMaxX = px + radius - xzMargin;
  const pMinY = py + yMargin;
  const pMaxY = py + height - yMargin;
  const pMinZ = pz - radius + xzMargin;
  const pMaxZ = pz + radius - xzMargin;

  const cMinX = c.cx - halfX;
  const cMaxX = c.cx + halfX;
  const cMinY = c.cy - halfY;
  const cMaxY = c.cy + halfY;
  const cMinZ = c.cz - halfZ;
  const cMaxZ = c.cz + halfZ;

  return (
    pMinX < cMaxX &&
    pMaxX > cMinX &&
    pMinY < cMaxY &&
    pMaxY > cMinY &&
    pMinZ < cMaxZ &&
    pMaxZ > cMinZ
  );
}

export function canSwitchTimeline(
  player: Pick<PlayerState, 'x' | 'y' | 'z'>,
  colliders: readonly AabbCollider[],
  targetTimeline: Timeline
): { allowed: boolean; blockerId?: string } {
  const targetColliders = colliders.filter(
    (c) => !c.decorativeOnly && c.layer === targetTimeline
  );

  for (const c of targetColliders) {
    if (playerOverlapsAabb(player.x, player.y, player.z, c)) {
      return { allowed: false, blockerId: c.id };
    }
  }
  return { allowed: true };
}

export function getOppositeTimeline(t: Timeline): Timeline {
  return t === 'present' ? 'past' : 'present';
}

export function createInitialPlayerState(chamber: ChamberDef): PlayerState {
  return {
    x: chamber.spawn.x,
    y: chamber.spawn.y,
    z: chamber.spawn.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: chamber.spawnYaw,
    pitch: 0,
    grounded: false,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    walkPhase: 0,
  };
}

export interface StepResult {
  fellIntoChasm: boolean;
  jumped: boolean;
  landed: boolean;
  speedRatio: number;
}

/**
 * Pure AABB physics step for the first-person player.
 * Uses separated X -> Z -> Y axis resolution with automatic small step-up.
 */
export function stepPlayerPhysics(
  player: PlayerState,
  input: InputState,
  colliders: readonly AabbCollider[],
  timeline: Timeline,
  fallLimitY: number,
  rawDt: number
): StepResult {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  const solids = getActiveColliders(colliders, timeline);
  const wasGrounded = player.grounded;

  // Timers for forgiving platforming
  if (player.grounded) {
    player.coyoteTimer = COYOTE_TIME;
  } else {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  }

  if (input.jumpPressed) {
    player.jumpBufferTimer = JUMP_BUFFER_TIME;
  } else {
    player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
  }

  // Movement basis relative to yaw (yaw = 0 faces -Z)
  const forwardX = -Math.sin(player.yaw);
  const forwardZ = -Math.cos(player.yaw);
  const rightX = Math.cos(player.yaw);
  const rightZ = -Math.sin(player.yaw);

  let wishX = forwardX * input.forward + rightX * input.right;
  let wishZ = forwardZ * input.forward + rightZ * input.right;
  const wishLen = Math.hypot(wishX, wishZ);
  if (wishLen > 1) {
    wishX /= wishLen;
    wishZ /= wishLen;
  }

  const targetVx = wishX * MOVE_SPEED;
  const targetVz = wishZ * MOVE_SPEED;

  const accel = player.grounded
    ? wishLen > 0.01
      ? GROUND_ACCEL
      : GROUND_FRICTION
    : GROUND_ACCEL * AIR_CONTROL * 0.45;

  const lerpFactor = 1 - Math.exp(-accel * dt);
  if (player.grounded || wishLen > 0.01) {
    player.vx += (targetVx - player.vx) * lerpFactor;
    player.vz += (targetVz - player.vz) * lerpFactor;
  } else {
    // Gentle air drag
    const airDrag = 1 - Math.exp(-1.5 * dt);
    player.vx *= 1 - airDrag;
    player.vz *= 1 - airDrag;
  }

  // Execute buffered jump if within coyote window
  let jumped = false;
  if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
    player.vy = JUMP_VELOCITY;
    player.grounded = false;
    player.coyoteTimer = 0;
    player.jumpBufferTimer = 0;
    jumped = true;
  }

  // Variable jump height cut when releasing jump early
  if (!input.jumpHeld && player.vy > 3.5) {
    player.vy -= GRAVITY * 1.45 * dt;
  } else {
    player.vy -= GRAVITY * dt;
  }

  // Clamp terminal velocity
  if (player.vy < -28) player.vy = -28;

  // Resolve X axis
  player.x += player.vx * dt;
  for (const c of solids) {
    if (!playerOverlapsAabb(player.x, player.y, player.z, c, PLAYER_RADIUS, PLAYER_HEIGHT, 0.005, 0.06)) {
      continue;
    }
    const cTop = c.cy + c.sy * 0.5;
    // Allow smooth step up onto low slabs
    if (player.grounded && cTop - player.y <= STEP_HEIGHT && cTop - player.y > 0) {
      player.y = cTop;
      continue;
    }
    if (player.vx > 0) {
      player.x = c.cx - c.sx * 0.5 - PLAYER_RADIUS;
    } else if (player.vx < 0) {
      player.x = c.cx + c.sx * 0.5 + PLAYER_RADIUS;
    }
    player.vx = 0;
  }

  // Resolve Z axis
  player.z += player.vz * dt;
  for (const c of solids) {
    if (!playerOverlapsAabb(player.x, player.y, player.z, c, PLAYER_RADIUS, PLAYER_HEIGHT, 0.005, 0.06)) {
      continue;
    }
    const cTop = c.cy + c.sy * 0.5;
    if (player.grounded && cTop - player.y <= STEP_HEIGHT && cTop - player.y > 0) {
      player.y = cTop;
      continue;
    }
    if (player.vz > 0) {
      player.z = c.cz - c.sz * 0.5 - PLAYER_RADIUS;
    } else if (player.vz < 0) {
      player.z = c.cz + c.sz * 0.5 + PLAYER_RADIUS;
    }
    player.vz = 0;
  }

  // Resolve Y axis with zero Y margin so resting feet register grounded every frame
  const prevY = player.y;
  player.y += player.vy * dt;
  player.grounded = false;

  for (const c of solids) {
    if (!playerOverlapsAabb(player.x, player.y, player.z, c, PLAYER_RADIUS, PLAYER_HEIGHT, 0.02, -0.002)) {
      continue;
    }
    const cTop = c.cy + c.sy * 0.5;
    const cBottom = c.cy - c.sy * 0.5;
    const maxStepSnap = Math.max(0.24, Math.abs(player.vy * dt) + 0.08);

    if (player.vy <= 0 && prevY >= cTop - maxStepSnap) {
      player.y = cTop;
      player.vy = 0;
      player.grounded = true;
    } else if (player.vy > 0 && prevY + PLAYER_HEIGHT <= cBottom + maxStepSnap) {
      player.y = cBottom - PLAYER_HEIGHT;
      player.vy = 0;
    }
  }

  // Distance-synced walk bob phase
  const horizSpeed = Math.hypot(player.vx, player.vz);
  if (player.grounded && horizSpeed > 0.2) {
    player.walkPhase += horizSpeed * dt * 1.45;
  }

  const landed = !wasGrounded && player.grounded;
  const fellIntoChasm = player.y < fallLimitY;

  return {
    fellIntoChasm,
    jumped,
    landed,
    speedRatio: Math.min(1, horizSpeed / MOVE_SPEED),
  };
}

export function findActiveMural(
  player: Pick<PlayerState, 'x' | 'y' | 'z'>,
  murals: readonly LoreMural[],
  timeline: Timeline
): LoreMural | null {
  let closest: LoreMural | null = null;
  let closestDistSq = Infinity;

  for (const m of murals) {
    if (m.layer !== 'shared' && m.layer !== timeline) continue;
    const dx = player.x - m.position.x;
    const dy = player.y - m.position.y;
    const dz = player.z - m.position.z;
    const distSq = dx * dx + dy * dy + dz * dz;
    if (distSq <= m.triggerRadius * m.triggerRadius && distSq < closestDistSq) {
      closestDistSq = distSq;
      closest = m;
    }
  }
  return closest;
}

export function isInsidePortal(
  player: Pick<PlayerState, 'x' | 'y' | 'z'>,
  portal: PortalSpec | undefined,
  timeline: Timeline
): boolean {
  if (!portal) return false;
  if (portal.requiredTimeline && portal.requiredTimeline !== timeline) return false;
  const dx = player.x - portal.position.x;
  const dz = player.z - portal.position.z;
  const horizDistSq = dx * dx + dz * dz;
  const withinY =
    player.y >= portal.position.y - 0.6 &&
    player.y <= portal.position.y + portal.height;
  return withinY && horizDistSq <= portal.radius * portal.radius;
}

export function isNearAnchor(
  player: Pick<PlayerState, 'x' | 'y' | 'z'>,
  chamber: ChamberDef
): boolean {
  if (!chamber.anchorPosition || !chamber.anchorRadius) return false;
  const dx = player.x - chamber.anchorPosition.x;
  const dy = player.y - chamber.anchorPosition.y;
  const dz = player.z - chamber.anchorPosition.z;
  return dx * dx + dy * dy + dz * dz <= chamber.anchorRadius * chamber.anchorRadius;
}

export function maxHorizontalJumpDistance(): number {
  const airTime = (2 * JUMP_VELOCITY) / GRAVITY;
  return MOVE_SPEED * airTime;
}

export function maxJumpHeight(): number {
  return (JUMP_VELOCITY * JUMP_VELOCITY) / (2 * GRAVITY);
}
