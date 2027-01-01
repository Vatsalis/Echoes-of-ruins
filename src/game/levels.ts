import type { ChamberDef } from './types';

/**
 * Three escalating temple chambers.
 * Jump reach math (physics.ts): max level distance = ~5.07m, max height = ~1.84m.
 * All gaps are deliberately <= 2.6m for crisp, enjoyable play on both PC and mobile touch.
 */
export const CHAMBERS: ChamberDef[] = [
  // ─────────────────────────────────────────────────────────────────────────────
  // CHAMBER 1 — THE BROKEN SPAN
  // Teaches: Present has broken bridge & crumbled gate; Past has intact bridge & sealed gate.
  // ─────────────────────────────────────────────────────────────────────────────
  {
    id: 0,
    numeral: 'I',
    name: 'The Broken Span',
    subtitle: 'Shift between ruin and memory to cross the chasm',
    spawn: { x: 0, y: 0, z: 12.2 },
    spawnYaw: 0,
    spawnTimeline: 'present',
    fallLimitY: -10,
    titleCamera: {
      center: { x: 0, y: 1.5, z: 0 },
      radius: 17.5,
      height: 7.2,
    },
    colliders: [
      // Start terrace (shared): Z 6 .. 16, X -6 .. 6, top Y = 0
      {
        id: 'c1_start_floor',
        layer: 'shared',
        cx: 0, cy: -0.6, cz: 11.0,
        sx: 12, sy: 1.2, sz: 10,
        kind: 'stoneFloor',
      },
      // Subtle low stone curbs along start terrace back/sides so player stays framed
      {
        id: 'c1_start_back_wall',
        layer: 'shared',
        cx: 0, cy: 1.2, cz: 16.4,
        sx: 12.8, sy: 3.6, sz: 0.9,
        kind: 'wall',
      },
      {
        id: 'c1_start_left_curb',
        layer: 'shared',
        cx: -6.2, cy: 0.55, cz: 11.0,
        sx: 0.6, sy: 1.1, sz: 10.4,
        kind: 'wall',
      },
      {
        id: 'c1_start_right_curb',
        layer: 'shared',
        cx: 6.2, cy: 0.55, cz: 11.0,
        sx: 0.6, sy: 1.1, sz: 10.4,
        kind: 'wall',
      },

      // PRESENT: Collapsed bridge stubs leaving an uncrossable ~4.8m gap
      {
        id: 'c1_present_stub_near',
        layer: 'present',
        cx: 0, cy: -0.55, cz: 4.8,
        sx: 4.8, sy: 1.1, sz: 2.6,
        kind: 'bridge',
      },
      {
        id: 'c1_present_stub_far',
        layer: 'present',
        cx: 0, cy: -0.55, cz: -2.9,
        sx: 4.8, sy: 1.1, sz: 2.4,
        kind: 'bridge',
      },
      // Crumbled chunks resting deep below in the chasm (visual story beat)
      {
        id: 'c1_present_fallen_1',
        layer: 'present',
        cx: -0.6, cy: -5.2, cz: 1.5,
        sx: 3.1, sy: 0.9, sz: 2.2,
        kind: 'rubble',
        decorativeOnly: true,
      },
      {
        id: 'c1_present_fallen_2',
        layer: 'present',
        cx: 0.9, cy: -6.4, cz: -0.6,
        sx: 2.6, sy: 0.8, sz: 2.0,
        kind: 'rubble',
        decorativeOnly: true,
      },

      // PAST: Intact golden stone bridge spanning Z -4.2 .. 6.2
      {
        id: 'c1_past_bridge',
        layer: 'past',
        cx: 0, cy: -0.55, cz: 1.0,
        sx: 5.2, sy: 1.1, sz: 10.6,
        kind: 'bridge',
        runeTrim: 0xf5b942,
      },
      {
        id: 'c1_past_bridge_rail_l',
        layer: 'past',
        cx: -2.4, cy: 0.25, cz: 1.0,
        sx: 0.35, sy: 0.5, sz: 10.4,
        kind: 'archPillar',
        decorativeOnly: true,
      },
      {
        id: 'c1_past_bridge_rail_r',
        layer: 'past',
        cx: 2.4, cy: 0.25, cz: 1.0,
        sx: 0.35, sy: 0.5, sz: 10.4,
        kind: 'archPillar',
        decorativeOnly: true,
      },

      // Far sanctuary terrace (shared): Z -16 .. -4, X -6 .. 6, top Y = 0
      {
        id: 'c1_far_floor',
        layer: 'shared',
        cx: 0, cy: -0.6, cz: -10.0,
        sx: 12, sy: 1.2, sz: 12,
        kind: 'stoneFloor',
      },
      {
        id: 'c1_far_left_curb',
        layer: 'shared',
        cx: -6.2, cy: 0.55, cz: -10.0,
        sx: 0.6, sy: 1.1, sz: 12.2,
        kind: 'wall',
      },
      {
        id: 'c1_far_right_curb',
        layer: 'shared',
        cx: 6.2, cy: 0.55, cz: -10.0,
        sx: 0.6, sy: 1.1, sz: 12.2,
        kind: 'wall',
      },
      {
        id: 'c1_far_back_wall',
        layer: 'shared',
        cx: 0, cy: 2.4, cz: -16.4,
        sx: 12.8, sy: 6.0, sz: 0.9,
        kind: 'wall',
      },

      // Dividing wall frame at Z = -10.5 with a 4.0m doorway in the middle
      {
        id: 'c1_gate_wall_l',
        layer: 'shared',
        cx: -4.1, cy: 2.6, cz: -10.5,
        sx: 4.2, sy: 5.2, sz: 1.5,
        kind: 'wall',
      },
      {
        id: 'c1_gate_wall_r',
        layer: 'shared',
        cx: 4.1, cy: 2.6, cz: -10.5,
        sx: 4.2, sy: 5.2, sz: 1.5,
        kind: 'wall',
      },
      {
        id: 'c1_gate_lintel',
        layer: 'shared',
        cx: 0, cy: 4.5, cz: -10.5,
        sx: 4.6, sy: 1.4, sz: 1.6,
        kind: 'archPillar',
      },

      // PAST ONLY: Sealed golden stone gate blocking the doorway at Z = -10.5
      // Standing in this doorway during Present and pressing E triggers "Blocked in other timeline"
      {
        id: 'c1_past_gate',
        layer: 'past',
        cx: 0, cy: 1.9, cz: -10.5,
        sx: 4.0, sy: 3.8, sz: 1.1,
        kind: 'gate',
        runeTrim: 0x38d9e8,
      },

      // PRESENT: Rubble resting beside the crumbled-open doorway
      {
        id: 'c1_present_gate_rubble_l',
        layer: 'present',
        cx: -2.05, cy: 0.35, cz: -10.5,
        sx: 0.8, sy: 0.7, sz: 0.9,
        kind: 'rubble',
        decorativeOnly: true,
      },
      {
        id: 'c1_present_gate_rubble_r',
        layer: 'present',
        cx: 2.05, cy: 0.4, cz: -10.5,
        sx: 0.8, sy: 0.8, sz: 0.9,
        kind: 'rubble',
        decorativeOnly: true,
      },
    ],
    murals: [
      {
        id: 'echo_shard',
        layer: 'shared',
        position: { x: -5.3, y: 0, z: 10.2 },
        rotationY: Math.PI / 2,
        triggerRadius: 3.6,
        title: 'Echo of the Landslide',
        text: 'When the mountain fell, the stone forgot how to stand. Press E to summon what endured.',
      },
      {
        id: 'echo_gate',
        layer: 'past',
        position: { x: 5.3, y: 0, z: -7.2 },
        rotationY: -Math.PI / 2,
        triggerRadius: 3.8,
        title: 'Echo of the Sealed Gate',
        text: 'Our golden doors yield to no mortal hand—only the centuries can break what we bound.',
      },
    ],
    props: [
      { id: 'c1_col_1', layer: 'past', type: 'columnIntact', position: { x: -4.8, y: 0, z: 14.2 } },
      { id: 'c1_col_2', layer: 'past', type: 'columnIntact', position: { x: 4.8, y: 0, z: 14.2 } },
      { id: 'c1_col_1b', layer: 'present', type: 'columnBroken', position: { x: -4.8, y: 0, z: 14.2 } },
      { id: 'c1_col_2b', layer: 'present', type: 'columnBroken', position: { x: 4.8, y: 0, z: 14.2 } },
      { id: 'c1_braz_1', layer: 'shared', type: 'brazier', position: { x: -3.1, y: 0, z: 6.8 } },
      { id: 'c1_braz_2', layer: 'shared', type: 'brazier', position: { x: 3.1, y: 0, z: 6.8 } },
      { id: 'c1_braz_3', layer: 'shared', type: 'brazier', position: { x: -3.1, y: 0, z: -4.8 } },
      { id: 'c1_braz_4', layer: 'shared', type: 'brazier', position: { x: 3.1, y: 0, z: -4.8 } },
      { id: 'c1_rub_1', layer: 'present', type: 'rubblePile', position: { x: -4.2, y: 0, z: 7.4 }, scale: 1.0 },
      { id: 'c1_rub_2', layer: 'present', type: 'rubblePile', position: { x: 3.9, y: 0, z: -8.6 }, scale: 0.9 },
      { id: 'c1_ob_1', layer: 'past', type: 'runeObelisk', position: { x: -4.2, y: 0, z: -6.8 } },
    ],
    exitPortal: {
      id: 'c1_exit',
      position: { x: 0, y: 0, z: -14.2 },
      radius: 1.7,
      height: 3.6,
      label: 'To The Shifting Pillars',
    },
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // CHAMBER 2 — THE SHIFTING PILLARS
  // Alternating odd (Past) & even (Present) stone platforms across a deep chasm.
  // Edge-to-edge Z gap between platforms is 2.0m (well inside ~5.0m jump reach).
  // ─────────────────────────────────────────────────────────────────────────────
  {
    id: 1,
    numeral: 'II',
    name: 'The Shifting Pillars',
    subtitle: 'Odd stones remember the sun; even stones endure the dark',
    spawn: { x: 0, y: 0, z: 18.2 },
    spawnYaw: 0,
    spawnTimeline: 'past',
    fallLimitY: -10,
    colliders: [
      // Start terrace (shared): Z 13.5 .. 21.5, top Y = 0
      {
        id: 'c2_start_floor',
        layer: 'shared',
        cx: 0, cy: -0.6, cz: 17.5,
        sx: 11, sy: 1.2, sz: 8,
        kind: 'stoneFloor',
      },
      {
        id: 'c2_start_back',
        layer: 'shared',
        cx: 0, cy: 1.2, cz: 21.8,
        sx: 11.6, sy: 3.6, sz: 0.9,
        kind: 'wall',
      },
      {
        id: 'c2_start_l',
        layer: 'shared',
        cx: -5.7, cy: 0.55, cz: 17.5,
        sx: 0.6, sy: 1.1, sz: 8.4,
        kind: 'wall',
      },
      {
        id: 'c2_start_r',
        layer: 'shared',
        cx: 5.7, cy: 0.55, cz: 17.5,
        sx: 0.6, sy: 1.1, sz: 8.4,
        kind: 'wall',
      },

      // Pillar 1 — PAST (Z 7.5 .. 11.3, gap from 13.5 is 2.2m, top Y = 0.35)
      {
        id: 'c2_p1_past',
        layer: 'past',
        cx: -1.3, cy: -6.15, cz: 9.4,
        sx: 4.0, sy: 13.0, sz: 3.8,
        kind: 'pillar',
        runeTrim: 0xf5b942,
      },
      // Pillar 2 — PRESENT (Z 1.7 .. 5.5, gap 2.0m, top Y = 0.70)
      {
        id: 'c2_p2_present',
        layer: 'present',
        cx: 1.3, cy: -5.8, cz: 3.6,
        sx: 4.0, sy: 13.0, sz: 3.8,
        kind: 'pillar',
        runeTrim: 0x38d9e8,
      },
      // Pillar 3 — PAST (Z -4.1 .. -0.3, gap 2.0m, top Y = 1.05)
      {
        id: 'c2_p3_past',
        layer: 'past',
        cx: -1.3, cy: -5.45, cz: -2.2,
        sx: 4.0, sy: 13.0, sz: 3.8,
        kind: 'pillar',
        runeTrim: 0xf5b942,
      },
      // Pillar 4 — PRESENT (Z -9.9 .. -6.1, gap 2.0m, top Y = 1.40)
      {
        id: 'c2_p4_present',
        layer: 'present',
        cx: 1.3, cy: -5.1, cz: -8.0,
        sx: 4.0, sy: 13.0, sz: 3.8,
        kind: 'pillar',
        runeTrim: 0x38d9e8,
      },
      // Pillar 5 — PAST (Z -15.7 .. -11.9, gap 2.0m, top Y = 1.75)
      {
        id: 'c2_p5_past',
        layer: 'past',
        cx: -1.3, cy: -4.75, cz: -13.8,
        sx: 4.0, sy: 13.0, sz: 3.8,
        kind: 'pillar',
        runeTrim: 0xf5b942,
      },
      // Pillar 6 — PRESENT (Z -21.5 .. -17.7, gap 2.0m, top Y = 2.10)
      {
        id: 'c2_p6_present',
        layer: 'present',
        cx: 0, cy: -4.4, cz: -19.6,
        sx: 4.2, sy: 13.0, sz: 3.8,
        kind: 'pillar',
        runeTrim: 0x38d9e8,
      },

      // Exit terrace (shared): Z -30.5 .. -23.5, top Y = 2.10 (gap from P6 is 2.0m)
      {
        id: 'c2_exit_floor',
        layer: 'shared',
        cx: 0, cy: 1.5, cz: -27.0,
        sx: 11, sy: 1.2, sz: 7,
        kind: 'stoneFloor',
      },
      {
        id: 'c2_exit_back',
        layer: 'shared',
        cx: 0, cy: 4.2, cz: -30.8,
        sx: 11.6, sy: 5.4, sz: 0.9,
        kind: 'wall',
      },
      {
        id: 'c2_exit_l',
        layer: 'shared',
        cx: -5.7, cy: 2.65, cz: -27.0,
        sx: 0.6, sy: 1.1, sz: 7.4,
        kind: 'wall',
      },
      {
        id: 'c2_exit_r',
        layer: 'shared',
        cx: 5.7, cy: 2.65, cz: -27.0,
        sx: 0.6, sy: 1.1, sz: 7.4,
        kind: 'wall',
      },
    ],
    murals: [
      {
        id: 'echo_mortality',
        layer: 'shared',
        position: { x: -4.9, y: 0, z: 16.5 },
        rotationY: Math.PI / 2,
        triggerRadius: 3.8,
        title: 'Echo of the Architects',
        text: 'We did not fall to fire or flood. We froze our temple between heartbeats to outrun mortality itself.',
      },
      {
        id: 'echo_frozen_hearts',
        layer: 'present',
        position: { x: 4.9, y: 2.1, z: -26.4 },
        rotationY: -Math.PI / 2,
        triggerRadius: 3.8,
        title: 'Echo of Silent Stone',
        text: 'Eternity is a quiet cage. The Sundial waits ahead for a hand brave enough to turn it.',
      },
    ],
    props: [
      { id: 'c2_braz_1', layer: 'shared', type: 'brazier', position: { x: -3.2, y: 0, z: 14.3 } },
      { id: 'c2_braz_2', layer: 'shared', type: 'brazier', position: { x: 3.2, y: 0, z: 14.3 } },
      { id: 'c2_braz_3', layer: 'shared', type: 'brazier', position: { x: -3.4, y: 2.1, z: -24.2 } },
      { id: 'c2_braz_4', layer: 'shared', type: 'brazier', position: { x: 3.4, y: 2.1, z: -24.2 } },
      { id: 'c2_col_l', layer: 'past', type: 'columnIntact', position: { x: -4.6, y: 0, z: 19.6 } },
      { id: 'c2_col_r', layer: 'past', type: 'columnIntact', position: { x: 4.6, y: 0, z: 19.6 } },
      { id: 'c2_col_lb', layer: 'present', type: 'columnBroken', position: { x: -4.6, y: 0, z: 19.6 } },
      { id: 'c2_col_rb', layer: 'present', type: 'columnBroken', position: { x: 4.6, y: 0, z: 19.6 } },
      { id: 'c2_ob_1', layer: 'past', type: 'runeObelisk', position: { x: -4.0, y: 2.1, z: -28.6 } },
      { id: 'c2_ob_2', layer: 'present', type: 'rubblePile', position: { x: 4.1, y: 2.1, z: -28.4 }, scale: 0.9 },
    ],
    exitPortal: {
      id: 'c2_exit',
      position: { x: 0, y: 2.1, z: -28.8 },
      radius: 1.7,
      height: 3.6,
      label: 'To The Sundial Core',
    },
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // CHAMBER 3 — THE SUNDIAL CORE (FINALE)
  // Two alternating threshold steps + temporal veil gate leading to the Time Anchor.
  // ─────────────────────────────────────────────────────────────────────────────
  {
    id: 2,
    numeral: 'III',
    name: 'The Sundial Core',
    subtitle: 'Decide the fate of two entangled centuries',
    spawn: { x: 0, y: 0, z: 18.0 },
    spawnYaw: 0,
    spawnTimeline: 'present',
    fallLimitY: -10,
    colliders: [
      // Start terrace (shared): Z 14 .. 22, top Y = 0
      {
        id: 'c3_start_floor',
        layer: 'shared',
        cx: 0, cy: -0.6, cz: 18.0,
        sx: 12, sy: 1.2, sz: 8,
        kind: 'stoneFloor',
      },
      {
        id: 'c3_start_back',
        layer: 'shared',
        cx: 0, cy: 1.2, cz: 22.3,
        sx: 12.6, sy: 3.6, sz: 0.9,
        kind: 'wall',
      },
      {
        id: 'c3_start_l',
        layer: 'shared',
        cx: -6.2, cy: 0.55, cz: 18.0,
        sx: 0.6, sy: 1.1, sz: 8.4,
        kind: 'wall',
      },
      {
        id: 'c3_start_r',
        layer: 'shared',
        cx: 6.2, cy: 0.55, cz: 18.0,
        sx: 0.6, sy: 1.1, sz: 8.4,
        kind: 'wall',
      },

      // Threshold Step 1 — PRESENT (Z 8.4 .. 12.8, gap 1.2m, top Y = 0.4)
      {
        id: 'c3_step1_present',
        layer: 'present',
        cx: 0, cy: -0.2, cz: 10.6,
        sx: 6.2, sy: 1.2, sz: 4.4,
        kind: 'bridge',
        runeTrim: 0x38d9e8,
      },
      // Threshold Step 2 — PAST (Z 2.8 .. 7.2, gap 1.2m, top Y = 0.85)
      {
        id: 'c3_step2_past',
        layer: 'past',
        cx: 0, cy: 0.25, cz: 5.0,
        sx: 6.2, sy: 1.2, sz: 4.4,
        kind: 'bridge',
        runeTrim: 0xf5b942,
      },

      // Grand Sundial Dais (shared): Z -16.4 .. 1.6, X -9 .. 9, top Y = 0.85
      {
        id: 'c3_dais_floor',
        layer: 'shared',
        cx: 0, cy: 0.25, cz: -7.4,
        sx: 18, sy: 1.2, sz: 18,
        kind: 'stoneFloor',
      },
      // Raised inner plinth (top Y = 1.10, step-up height = 0.25 <= STEP_HEIGHT 0.32!)
      {
        id: 'c3_inner_dais',
        layer: 'shared',
        cx: 0, cy: 0.9, cz: -8.0,
        sx: 8.6, sy: 0.4, sz: 8.6,
        kind: 'stoneFloor',
      },
      // Solid pedestal core right under the Time Anchor
      {
        id: 'c3_anchor_pedestal',
        layer: 'shared',
        cx: 0, cy: 1.7, cz: -8.0,
        sx: 1.6, sy: 1.2, sz: 1.6,
        kind: 'pedestal',
      },

      // Sanctum perimeter walls/balustrades
      {
        id: 'c3_dais_back_wall',
        layer: 'shared',
        cx: 0, cy: 3.4, cz: -16.7,
        sx: 18.8, sy: 6.0, sz: 0.9,
        kind: 'wall',
      },
      {
        id: 'c3_dais_l_curb',
        layer: 'shared',
        cx: -9.2, cy: 1.6, cz: -7.4,
        sx: 0.6, sy: 1.5, sz: 18.6,
        kind: 'wall',
      },
      {
        id: 'c3_dais_r_curb',
        layer: 'shared',
        cx: 9.2, cy: 1.6, cz: -7.4,
        sx: 0.6, sy: 1.5, sz: 18.6,
        kind: 'wall',
      },

      // Sanctum gate jambs at Z = -0.2
      {
        id: 'c3_veil_l',
        layer: 'shared',
        cx: -5.8, cy: 3.4, cz: -0.2,
        sx: 6.4, sy: 5.2, sz: 1.5,
        kind: 'wall',
      },
      {
        id: 'c3_veil_r',
        layer: 'shared',
        cx: 5.8, cy: 3.4, cz: -0.2,
        sx: 6.4, sy: 5.2, sz: 1.5,
        kind: 'wall',
      },
      {
        id: 'c3_veil_lintel',
        layer: 'shared',
        cx: 0, cy: 5.4, cz: -0.2,
        sx: 5.6, sy: 1.4, sz: 1.6,
        kind: 'archPillar',
      },
      // PRESENT ONLY: Collapsed masonry barricade sealing the sanctum gate.
      // Player must switch to PAST (or stand in Past after Step 2) to walk freely inside!
      {
        id: 'c3_present_veil_seal',
        layer: 'present',
        cx: 0, cy: 2.8, cz: -0.2,
        sx: 5.2, sy: 3.9, sz: 1.1,
        kind: 'gate',
        runeTrim: 0x38d9e8,
      },
    ],
    murals: [
      {
        id: 'echo_anchor_past',
        layer: 'past',
        position: { x: -8.2, y: 0.85, z: -8.0 },
        rotationY: Math.PI / 2,
        triggerRadius: 4.0,
        title: 'Echo of the Sundial',
        text: 'Stabilize the Core, and the golden light shall wake—opening a road back to the living sky.',
      },
      {
        id: 'echo_anchor_present',
        layer: 'present',
        position: { x: 8.2, y: 0.85, z: -8.0 },
        rotationY: -Math.PI / 2,
        triggerRadius: 4.0,
        title: 'Echo of the Fracture',
        text: 'Shatter the Anchor, and the Past ends cleanly—blasting open the stone so you walk free alone.',
      },
    ],
    props: [
      { id: 'c3_ring', layer: 'shared', type: 'sundialRing', position: { x: 0, y: 1.1, z: -8.0 } },
      { id: 'c3_col_1', layer: 'past', type: 'columnIntact', position: { x: -6.2, y: 0.85, z: -13.2 } },
      { id: 'c3_col_2', layer: 'past', type: 'columnIntact', position: { x: 6.2, y: 0.85, z: -13.2 } },
      { id: 'c3_col_3', layer: 'past', type: 'columnIntact', position: { x: -6.2, y: 0.85, z: -3.2 } },
      { id: 'c3_col_4', layer: 'past', type: 'columnIntact', position: { x: 6.2, y: 0.85, z: -3.2 } },
      { id: 'c3_col_1b', layer: 'present', type: 'columnBroken', position: { x: -6.2, y: 0.85, z: -13.2 } },
      { id: 'c3_col_2b', layer: 'present', type: 'columnBroken', position: { x: 6.2, y: 0.85, z: -13.2 } },
      { id: 'c3_braz_1', layer: 'shared', type: 'brazier', position: { x: -3.2, y: 0.85, z: -2.6 } },
      { id: 'c3_braz_2', layer: 'shared', type: 'brazier', position: { x: 3.2, y: 0.85, z: -2.6 } },
      { id: 'c3_braz_3', layer: 'shared', type: 'brazier', position: { x: -3.8, y: 1.1, z: -11.4 } },
      { id: 'c3_braz_4', layer: 'shared', type: 'brazier', position: { x: 3.8, y: 1.1, z: -11.4 } },
      { id: 'c3_ob_1', layer: 'shared', type: 'runeObelisk', position: { x: -4.2, y: 0, z: 15.2 } },
      { id: 'c3_ob_2', layer: 'shared', type: 'runeObelisk', position: { x: 4.2, y: 0, z: 15.2 } },
    ],
    anchorPosition: { x: 0, y: 1.1, z: -8.0 },
    anchorRadius: 3.8,
  },
];

export const TOTAL_ECHOES = CHAMBERS.reduce((sum, ch) => sum + ch.murals.length, 0);
