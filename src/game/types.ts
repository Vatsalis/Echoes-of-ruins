export type Timeline = 'present' | 'past';

export type GamePhase = 'title' | 'playing' | 'paused' | 'choice' | 'ending';

export type EndingType = 'shatter' | 'stabilize';

export type LayerTag = 'shared' | 'present' | 'past';

export type SurfaceKind =
  | 'stoneFloor'
  | 'bridge'
  | 'pillar'
  | 'wall'
  | 'gate'
  | 'pedestal'
  | 'rubble'
  | 'archPillar';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface AabbCollider {
  id: string;
  layer: LayerTag;
  /** Center position in world space */
  cx: number;
  cy: number;
  cz: number;
  /** Full extents (width, height, depth) */
  sx: number;
  sy: number;
  sz: number;
  kind: SurfaceKind;
  /** If true, collider is rendered visually and blocks physics */
  visible?: boolean;
  /** Optional subtle emissive trim color hex */
  runeTrim?: number;
  /** Skip collision (for purely decorative arches/trim) */
  decorativeOnly?: boolean;
}

export interface LoreMural {
  id: string;
  layer: LayerTag;
  position: Vec3;
  /** Facing angle around Y axis (radians), 0 faces +Z */
  rotationY: number;
  triggerRadius: number;
  title: string;
  text: string;
}

export interface PortalSpec {
  id: string;
  position: Vec3;
  radius: number;
  height: number;
  label: string;
  /** Optional required timeline to enter; undefined = either timeline */
  requiredTimeline?: Timeline;
}

export interface PropCluster {
  id: string;
  layer: LayerTag;
  type: 'rubblePile' | 'columnBroken' | 'columnIntact' | 'brazier' | 'fallenArch' | 'sundialRing' | 'runeObelisk';
  position: Vec3;
  scale?: number;
  rotationY?: number;
}

export interface ChamberDef {
  id: number;
  numeral: string;
  name: string;
  subtitle: string;
  spawn: Vec3;
  spawnYaw: number;
  spawnTimeline: Timeline;
  fallLimitY: number;
  colliders: AabbCollider[];
  murals: LoreMural[];
  props: PropCluster[];
  exitPortal?: PortalSpec;
  anchorPosition?: Vec3;
  anchorRadius?: number;
  /** Camera keyframes for title screen showcase (Chamber 1) */
  titleCamera?: {
    center: Vec3;
    radius: number;
    height: number;
  };
}

export interface PlayerState {
  x: number;
  y: number; // feet Y
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;   // radians, 0 = looking along -Z
  pitch: number; // radians, clamped [-1.35, 1.35]
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  walkPhase: number;
}

export interface InputState {
  forward: number; // -1..1
  right: number;   // -1..1
  jumpPressed: boolean;
  jumpHeld: boolean;
  shiftPressed: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  timeline: Timeline;
  chamberIndex: number;
  chamberNumeral: string;
  chamberName: string;
  chamberSubtitle: string;
  chamberBannerKey: number;
  activeEcho: { id: string; title: string; text: string } | null;
  blockedWarningKey: number;
  shiftFlashKey: number;
  shiftTargetTimeline: Timeline;
  pointerLocked: boolean;
  isTouchDevice: boolean;
  showTouchControls: boolean;
  muted: boolean;
  nearAnchor: boolean;
  ending: EndingType | null;
  stats: {
    elapsedSeconds: number;
    shiftsCount: number;
    echoesFound: number;
    totalEchoes: number;
    fallsCount: number;
  };
}
