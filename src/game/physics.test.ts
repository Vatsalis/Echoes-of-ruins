import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canSwitchTimeline,
  createInitialPlayerState,
  findActiveMural,
  getOppositeTimeline,
  isInsidePortal,
  isNearAnchor,
  maxHorizontalJumpDistance,
  maxJumpHeight,
  stepPlayerPhysics,
} from './physics';
import { CHAMBERS } from './levels';
import type { InputState } from './types';

const NO_INPUT: InputState = {
  forward: 0,
  right: 0,
  jumpPressed: false,
  jumpHeld: false,
  shiftPressed: false,
};

test('jump reach math comfortably clears all chamber gaps', () => {
  assert.ok(maxJumpHeight() > 1.7, `expected jump height > 1.7m, got ${maxJumpHeight()}`);
  assert.ok(maxHorizontalJumpDistance() > 4.8, `expected jump distance > 4.8m, got ${maxHorizontalJumpDistance()}`);
});

test('timeline switch is blocked when player stands inside sealed Past gate in Chamber 1', () => {
  const c1 = CHAMBERS[0];
  // Center of crumbled doorway in Present (Z = -10.5)
  const doorwayPlayer = { x: 0, y: 0, z: -10.5 };
  const result = canSwitchTimeline(doorwayPlayer, c1.colliders, 'past');
  assert.equal(result.allowed, false);
  assert.equal(result.blockerId, 'c1_past_gate');

  // Same position switching to Present is allowed (no Present gate solid)
  assert.equal(canSwitchTimeline(doorwayPlayer, c1.colliders, 'present').allowed, true);
});

test('timeline switch is allowed on Chamber 1 spawn and across intact bridge', () => {
  const c1 = CHAMBERS[0];
  const spawnPlayer = { x: c1.spawn.x, y: c1.spawn.y, z: c1.spawn.z };
  assert.equal(canSwitchTimeline(spawnPlayer, c1.colliders, getOppositeTimeline(c1.spawnTimeline)).allowed, true);

  // Standing on top of the intact Past bridge (feet Y = 0, bridge top Y = 0)
  const bridgePlayer = { x: 0, y: 0, z: 1.0 };
  assert.equal(canSwitchTimeline(bridgePlayer, c1.colliders, 'present').allowed, true);
});

test('player lands solidly on Chamber 1 start terrace and falls in Present chasm', () => {
  const c1 = CHAMBERS[0];
  const player = createInitialPlayerState(c1);
  player.y = 0.25;
  for (let i = 0; i < 40; i++) {
    stepPlayerPhysics(player, NO_INPUT, c1.colliders, 'present', c1.fallLimitY, 0.016);
  }
  assert.equal(player.grounded, true);
  assert.ok(Math.abs(player.y - 0) < 0.01);

  // Put player in middle of Present chasm (Z = 1.0)
  player.x = 0;
  player.y = 0;
  player.z = 1.0;
  player.grounded = false;
  let fell = false;
  for (let i = 0; i < 120; i++) {
    const res = stepPlayerPhysics(player, NO_INPUT, c1.colliders, 'present', c1.fallLimitY, 0.03);
    if (res.fellIntoChasm) {
      fell = true;
      break;
    }
  }
  assert.equal(fell, true);

  // Same position in Past holds player safely on the golden bridge
  player.x = 0;
  player.y = 0.1;
  player.z = 1.0;
  player.vy = 0;
  player.grounded = false;
  let fellInPast = false;
  for (let i = 0; i < 60; i++) {
    const res = stepPlayerPhysics(player, NO_INPUT, c1.colliders, 'past', c1.fallLimitY, 0.02);
    if (res.fellIntoChasm) fellInPast = true;
  }
  assert.equal(fellInPast, false);
  assert.equal(player.grounded, true);
});

test('jump buffering and coyote time trigger responsive jump', () => {
  const c1 = CHAMBERS[0];
  const player = createInitialPlayerState(c1);
  player.grounded = true;
  // Walk off slightly: simulate coyote window active while airborne
  player.grounded = false;
  player.coyoteTimer = 0.08;
  const res = stepPlayerPhysics(
    player,
    { ...NO_INPUT, jumpPressed: true, jumpHeld: true },
    c1.colliders,
    'present',
    c1.fallLimitY,
    0.016
  );
  assert.equal(res.jumped, true);
  assert.ok(player.vy > 7.5);
});

test('Chamber 2 alternating pillar gaps are strictly within horizontal jump reach', () => {
  const c2 = CHAMBERS[1];
  const pillars = [
    c2.colliders.find((c) => c.id === 'c2_p1_past')!,
    c2.colliders.find((c) => c.id === 'c2_p2_present')!,
    c2.colliders.find((c) => c.id === 'c2_p3_past')!,
    c2.colliders.find((c) => c.id === 'c2_p4_present')!,
    c2.colliders.find((c) => c.id === 'c2_p5_past')!,
    c2.colliders.find((c) => c.id === 'c2_p6_present')!,
  ];
  const reach = maxHorizontalJumpDistance();
  for (let i = 0; i < pillars.length - 1; i++) {
    const a = pillars[i];
    const b = pillars[i + 1];
    const zGap = Math.max(0, Math.abs(a.cz - b.cz) - (a.sz + b.sz) * 0.5);
    const xGap = Math.max(0, Math.abs(a.cx - b.cx) - (a.sx + b.sx) * 0.5);
    const edgeGap = Math.hypot(xGap, zGap);
    const heightStep = (b.cy + b.sy * 0.5) - (a.cy + a.sy * 0.5);
    assert.ok(edgeGap < reach * 0.65, `gap ${i + 1}->${i + 2} (${edgeGap.toFixed(2)}m) too wide`);
    assert.ok(heightStep < maxJumpHeight() * 0.5, `step ${i + 1}->${i + 2} (${heightStep.toFixed(2)}m) too high`);
  }
});

test('mural proximity respects timeline layer', () => {
  const c1 = CHAMBERS[0];
  const gateMuralPos = { x: 4.5, y: 0, z: -7.2 };
  assert.equal(findActiveMural(gateMuralPos, c1.murals, 'past')?.id, 'echo_gate');
  assert.equal(findActiveMural(gateMuralPos, c1.murals, 'present'), null);
});

test('portal entry and Time Anchor proximity trigger accurately', () => {
  const c1 = CHAMBERS[0];
  assert.equal(isInsidePortal({ x: 0, y: 0, z: -14.0 }, c1.exitPortal, 'present'), true);
  assert.equal(isInsidePortal({ x: 0, y: 0, z: 0 }, c1.exitPortal, 'present'), false);

  const c3 = CHAMBERS[2];
  assert.equal(isNearAnchor({ x: 0, y: 1.1, z: -5.5 }, c3), true);
  assert.equal(isNearAnchor({ x: 0, y: 0, z: 18 }, c3), false);

  // Chamber 3 veil seal blocks center in Present and opens in Past
  assert.equal(canSwitchTimeline({ x: 0, y: 0.85, z: -0.2 }, c3.colliders, 'present').allowed, false);
  assert.equal(canSwitchTimeline({ x: 0, y: 0.85, z: -0.2 }, c3.colliders, 'past').allowed, true);
});
