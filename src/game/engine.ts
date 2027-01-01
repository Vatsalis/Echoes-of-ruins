import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GameAudio } from './audio';
import {
  buildBackgroundCavern,
  buildChronoShardViewModel,
  buildColliderMesh,
  buildGhostOutline,
  buildMuralMesh,
  buildPortalMesh,
  buildPropCluster,
  buildTimeAnchor,
  createDustField,
  createGodRays,
  createMaterials,
  createSkyDome,
  type MaterialPalette,
} from './geometry';
import { CHAMBERS, TOTAL_ECHOES } from './levels';
import {
  createInitialPlayerState,
  findActiveMural,
  getOppositeTimeline,
  isInsidePortal,
  isNearAnchor,
  PLAYER_EYE_HEIGHT,
  stepPlayerPhysics,
  canSwitchTimeline,
} from './physics';
import type { EndingType, GamePhase, HudSnapshot, PlayerState, Timeline } from './types';

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

// Pre-allocated scratch helpers (zero GC inside animation loop)
const _vec3A = new THREE.Vector3();

export class RuinsEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private palette: MaterialPalette;
  private textures: THREE.Texture[];
  private audio = new GameAudio();

  // Lighting rig
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private shardLight: THREE.PointLight;
  private portalLight: THREE.PointLight;

  // Dynamic chamber groups
  private chamberRoot = new THREE.Group();
  private sharedGroup = new THREE.Group();
  private presentGroup = new THREE.Group();
  private pastGroup = new THREE.Group();
  private ghostPastGroup = new THREE.Group();
  private ghostPresentGroup = new THREE.Group();
  private portalMesh: THREE.Group | null = null;
  private anchorMesh: THREE.Group | null = null;
  private animatedFlames: THREE.Object3D[] = [];
  private animatedGlows: THREE.Object3D[] = [];
  private animatedCrystals: THREE.Object3D[] = [];
  private muralHalos: THREE.Object3D[] = [];

  // Viewmodel, sky dome, god rays & ambient dust
  private viewModel: THREE.Group;
  private skyDome: ReturnType<typeof createSkyDome>;
  private godRays: ReturnType<typeof createGodRays>;
  private dustField: ReturnType<typeof createDustField>;

  // Game state
  private phase: GamePhase = 'title';
  private timeline: Timeline = 'present';
  private chamberIndex = 0;
  private player: PlayerState = createInitialPlayerState(CHAMBERS[0]);
  private ending: EndingType | null = null;

  // Counters & UX feedback keys
  private chamberBannerKey = 1;
  private blockedWarningKey = 0;
  private shiftFlashKey = 0;
  private shiftTargetTimeline: Timeline = 'present';
  private elapsedSeconds = 0;
  private lastPublishedSec = -1;
  private shiftsCount = 0;
  private fallsCount = 0;
  private discoveredEchoes = new Set<string>();
  private activeEchoId: string | null = null;
  private anchorPromptDismissed = false;

  // Juice & animation timers
  private clockTime = 0;
  private lastFrameTime = 0;
  private fovKick = 0;
  private screenShake = 0;
  private footstepAccum = 0;
  private baseFov = 68;
  private titleAngle = 0.55;

  // Input tracking
  private keys = new Set<string>();
  private jumpQueued = false;
  private shiftQueued = false;
  private jumpHeldKey = false;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchJumpHeld = false;
  private pointerLocked = false;
  private dragLooking = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private isTouchDevice = false;
  private showTouchControls = false;
  private userToggledTouch = false;

  // Loop management
  private frameId = 0;
  private isTimeoutFrame = false;
  private disposed = false;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    this.isSoftwareGl = detectSoftwareGl();
    const hasCoarsePointer =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;
    this.isTouchDevice =
      typeof window !== 'undefined' &&
      (hasCoarsePointer ||
        'ontouchstart' in window ||
        navigator.maxTouchPoints > 0 ||
        window.innerWidth <= 900);
    this.showTouchControls = this.isTouchDevice;

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    // Cap DPR to 1.5 on desktop/mobile — virtually identical sharpness with ~44% less GPU work!
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // Static temple shadows only need updating on chamber load or timeline switch!
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.setSize(width, height);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x162336);
    this.scene.fog = new THREE.FogExp2(0x162336, 0.022);

    // Zero-dependency procedural studio environment map for PBR reflections
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(this.baseFov, width / height, 0.1, 140);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    const { palette, textures } = createMaterials(
      this.renderer.capabilities.getMaxAnisotropy()
    );
    this.palette = palette;
    this.textures = textures;

    // 3-point warm/cool lighting rig calibrated for carved stone depth
    this.hemiLight = new THREE.HemisphereLight(0x7aa8e2, 0x18202c, 0.58);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xaac8f0, 1.38);
    this.keyLight.position.set(16, 26, 14);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 75;
    const d = 24;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x4f78a8, 0.65);
    this.rimLight.position.set(-14, 12, -22);
    this.scene.add(this.rimLight);

    this.shardLight = new THREE.PointLight(0x4adcf5, 1.1, 6.5, 2);
    this.shardLight.position.set(0.35, -0.2, -0.5);
    this.camera.add(this.shardLight);

    this.portalLight = new THREE.PointLight(0x3ad7f2, 2.4, 14, 2);
    this.scene.add(this.portalLight);

    // Chrono-Shard viewmodel attached to camera
    this.viewModel = buildChronoShardViewModel(this.palette);
    this.camera.add(this.viewModel);

    // Atmospheric sky dome & volumetric god-ray light shafts
    this.skyDome = createSkyDome();
    this.scene.add(this.skyDome.mesh);

    this.godRays = createGodRays(this.palette);
    this.scene.add(this.godRays.pastRays, this.godRays.presentRays);

    // Distant cavern surround + monumental colonnades + abyss
    this.scene.add(buildBackgroundCavern(this.palette));

    // GPU-friendly floating dust field
    this.dustField = createDustField(this.isSoftwareGl ? 85 : 160, 26, 16);
    this.scene.add(this.dustField.points);

    // Chamber layer groups
    this.chamberRoot.add(
      this.sharedGroup,
      this.presentGroup,
      this.pastGroup,
      this.ghostPastGroup,
      this.ghostPresentGroup
    );
    this.scene.add(this.chamberRoot);

    this.loadChamber(0, false);
    // Showcase the radiant Golden Past temple ruins on the Title screen!
    this.timeline = 'past';
    this.applyTimelineAtmosphere('past');
    this.syncBodyDataset();
    this.publishHud();

    // Check WebGL context loss safety
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);

    // Bind events
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastFrameTime = performance.now();
    this.scheduleNextFrame();
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.onMouseDown);
    dom.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('touchstart', this.onFirstTouch, { passive: true });
    window.addEventListener('pointerdown', this.onPointerDownDetectTouch);
  }

  private onFirstTouch = (): void => {
    this.isTouchDevice = true;
    if (!this.userToggledTouch && !this.showTouchControls) {
      this.showTouchControls = true;
      this.publishHud();
    }
  };

  private onPointerDownDetectTouch = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      this.onFirstTouch();
    }
  };

  private unbindEvents(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);

    const dom = this.renderer.domElement;
    dom.removeEventListener('mousedown', this.onMouseDown);
    dom.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('touchstart', this.onFirstTouch);
    window.removeEventListener('pointerdown', this.onPointerDownDetectTouch);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }

    this.audio.unlock();

    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        this.startGame();
      }
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing') {
        this.pauseGame();
      } else if (this.phase === 'paused') {
        this.resumeGame();
      } else if (this.phase === 'choice') {
        this.anchorPromptDismissed = true;
        this.phase = 'playing';
        this.syncBodyDataset();
        this.publishHud();
      }
      return;
    }

    if (this.phase !== 'playing') return;

    const isFresh = !this.keys.has(code);
    this.keys.add(code);

    if (code === 'Space') {
      if (isFresh) this.jumpQueued = true;
      this.jumpHeldKey = true;
    }

    if (code === 'KeyE' && isFresh) {
      this.shiftQueued = true;
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === 'Space') {
      this.jumpHeldKey = false;
    }
  };

  private onBlur = (): void => {
    this.clearHeldInputs();
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearHeldInputs();
    }
  };

  private clearHeldInputs(): void {
    this.keys.clear();
    this.jumpHeldKey = false;
    this.touchJumpHeld = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.dragLooking = false;
  }

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.publishHud();
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onMouseDown = (e: MouseEvent): void => {
    this.audio.unlock();
    if (this.phase !== 'playing') return;

    if (e.button === 2) {
      // Right-click triggers Time Shift
      this.shiftQueued = true;
      return;
    }

    if (e.button === 0 && !this.isTouchDevice) {
      if (!this.pointerLocked) {
        this.dragLooking = true;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
        try {
          this.renderer.domElement.requestPointerLock?.();
        } catch {
          // Fallback drag look stays active
        }
      }
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.phase !== 'playing') return;
    const sens = 0.0024;
    if (this.pointerLocked) {
      this.player.yaw -= e.movementX * sens;
      this.player.pitch = THREE.MathUtils.clamp(
        this.player.pitch - e.movementY * sens,
        -1.32,
        1.32
      );
    } else if (this.dragLooking) {
      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.player.yaw -= dx * sens * 1.6;
      this.player.pitch = THREE.MathUtils.clamp(
        this.player.pitch - dy * sens * 1.6,
        -1.32,
        1.32
      );
    }
  };

  private onMouseUp = (): void => {
    this.dragLooking = false;
  };

  // Public API for React shell & TouchControls
  public startGame(): void {
    this.audio.unlock();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.clearHeldInputs();
    this.ending = null;
    this.elapsedSeconds = 0;
    this.lastPublishedSec = -1;
    this.shiftsCount = 0;
    this.fallsCount = 0;
    this.discoveredEchoes.clear();
    this.activeEchoId = null;
    this.anchorPromptDismissed = false;
    this.loadChamber(0, true);
    this.phase = 'playing';
    this.syncBodyDataset();
    this.publishHud();
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.clearHeldInputs();
    document.exitPointerLock?.();
    this.syncBodyDataset();
    this.publishHud();
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.audio.unlock();
    this.clearHeldInputs();
    this.phase = 'playing';
    this.syncBodyDataset();
    this.publishHud();
  }

  public restartChamber(): void {
    this.audio.unlock();
    this.clearHeldInputs();
    this.anchorPromptDismissed = false;
    this.loadChamber(this.chamberIndex, true);
    this.phase = 'playing';
    this.syncBodyDataset();
    this.publishHud();
  }

  public returnToTitle(): void {
    this.clearHeldInputs();
    document.exitPointerLock?.();
    this.loadChamber(0, false);
    this.phase = 'title';
    this.ending = null;
    this.syncBodyDataset();
    this.publishHud();
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.toggleMute();
    this.publishHud();
  }

  public toggleTouchControls(): void {
    this.userToggledTouch = true;
    this.showTouchControls = !this.showTouchControls;
    this.publishHud();
  }

  public setTouchMove(x: number, y: number): void {
    this.touchMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMoveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public addLookDelta(dx: number, dy: number): void {
    if (this.phase !== 'playing') return;
    const sens = 0.0042;
    this.player.yaw -= dx * sens;
    this.player.pitch = THREE.MathUtils.clamp(
      this.player.pitch - dy * sens,
      -1.32,
      1.32
    );
  }

  public setTouchJump(down: boolean): void {
    this.audio.unlock();
    if (down && !this.touchJumpHeld) {
      this.jumpQueued = true;
    }
    this.touchJumpHeld = down;
  }

  public triggerShift(): void {
    this.audio.unlock();
    if (this.phase === 'playing') {
      this.shiftQueued = true;
    }
  }

  public chooseEnding(ending: EndingType): void {
    this.audio.unlock();
    this.ending = ending;
    this.phase = 'ending';
    this.clearHeldInputs();
    document.exitPointerLock?.();
    this.audio.playEnding(ending);
    this.applyTimelineAtmosphere(ending === 'stabilize' ? 'past' : 'present');
    this.syncBodyDataset();
    this.publishHud();
  }

  public reopenAnchorChoice(): void {
    if (this.phase !== 'playing') return;
    const chamber = CHAMBERS[this.chamberIndex];
    if (isNearAnchor(this.player, chamber)) {
      this.phase = 'choice';
      this.clearHeldInputs();
      document.exitPointerLock?.();
      this.syncBodyDataset();
      this.publishHud();
    }
  }

  private clearGroup(g: THREE.Group): void {
    for (let i = g.children.length - 1; i >= 0; i--) {
      const child = g.children[i];
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          // Mural plaque materials are per-mural CanvasTexture materials; dispose cleanly
          if (m.material && !Object.values(this.palette).includes(m.material as never)) {
            const mat = m.material as THREE.MeshStandardMaterial;
            mat.map?.dispose();
            mat.emissiveMap?.dispose();
            mat.dispose();
          }
        }
      });
      g.remove(child);
    }
  }

  private loadChamber(index: number, showBanner: boolean): void {
    this.chamberIndex = index;
    const chamber = CHAMBERS[index];

    this.clearGroup(this.sharedGroup);
    this.clearGroup(this.presentGroup);
    this.clearGroup(this.pastGroup);
    this.clearGroup(this.ghostPastGroup);
    this.clearGroup(this.ghostPresentGroup);
    this.portalMesh = null;
    this.anchorMesh = null;
    this.animatedFlames = [];
    this.animatedGlows = [];
    this.animatedCrystals = [];
    this.muralHalos = [];

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Build colliders & subtle ghost outlines for opposite timeline
    for (const c of chamber.colliders) {
      if (c.visible === false) continue;
      const mesh = buildColliderMesh(c, this.palette);
      if (c.layer === 'shared') {
        this.sharedGroup.add(mesh);
      } else if (c.layer === 'present') {
        this.presentGroup.add(mesh);
        if (!c.decorativeOnly && c.kind !== 'wall') {
          this.ghostPresentGroup.add(buildGhostOutline(c, this.palette));
        }
      } else {
        this.pastGroup.add(mesh);
        if (!c.decorativeOnly && c.kind !== 'wall') {
          this.ghostPastGroup.add(buildGhostOutline(c, this.palette));
        }
      }
    }

    // Build props
    for (const prop of chamber.props) {
      const mesh = buildPropCluster(prop, this.palette);
      mesh.traverse((o) => {
        if (o.name === 'flame') this.animatedFlames.push(o);
        if (o.name === 'flameGlow') this.animatedGlows.push(o);
        if (o.name === 'floatingCrystal') this.animatedCrystals.push(o);
      });
      if (prop.layer === 'shared') this.sharedGroup.add(mesh);
      else if (prop.layer === 'present') this.presentGroup.add(mesh);
      else this.pastGroup.add(mesh);
    }

    // Build glowing lore murals
    for (const mural of chamber.murals) {
      const mesh = buildMuralMesh(mural, this.palette, maxAniso);
      mesh.traverse((o) => {
        if (o.name === 'muralHalo') this.muralHalos.push(o);
      });
      if (mural.layer === 'shared') this.sharedGroup.add(mesh);
      else if (mural.layer === 'present') this.presentGroup.add(mesh);
      else this.pastGroup.add(mesh);
    }

    // Build exit portal if present
    if (chamber.exitPortal) {
      this.portalMesh = buildPortalMesh(chamber.exitPortal, this.palette);
      this.sharedGroup.add(this.portalMesh);
      this.portalLight.position.set(
        chamber.exitPortal.position.x,
        chamber.exitPortal.position.y + 2.0,
        chamber.exitPortal.position.z + 1.2
      );
      this.portalLight.visible = true;
    } else if (chamber.anchorPosition) {
      this.anchorMesh = buildTimeAnchor(
        new THREE.Vector3(
          chamber.anchorPosition.x,
          chamber.anchorPosition.y,
          chamber.anchorPosition.z
        ),
        this.palette
      );
      this.sharedGroup.add(this.anchorMesh);
      this.portalLight.position.set(
        chamber.anchorPosition.x,
        chamber.anchorPosition.y + 2.8,
        chamber.anchorPosition.z + 1.8
      );
      this.portalLight.visible = true;
    } else {
      this.portalLight.visible = false;
    }

    this.player = createInitialPlayerState(chamber);
    this.timeline = chamber.spawnTimeline;
    this.activeEchoId = null;
    this.anchorPromptDismissed = false;
    this.applyTimelineAtmosphere(this.timeline);
    this.audio.setTimelineAmbient(this.timeline);

    if (showBanner) {
      this.chamberBannerKey += 1;
    }
    this.syncBodyDataset();
    this.publishHud();
  }

  private applyTimelineAtmosphere(t: Timeline): void {
    const isPast = t === 'past';
    this.presentGroup.visible = !isPast;
    this.pastGroup.visible = isPast;
    this.ghostPastGroup.visible = !isPast;
    this.ghostPresentGroup.visible = isPast;
    this.godRays.pastRays.visible = isPast;
    this.godRays.presentRays.visible = !isPast;

    const halo = this.viewModel.getObjectByName('shardHalo') as THREE.Sprite | undefined;

    if (isPast) {
      // Golden sunlit past
      (this.scene.background as THREE.Color).setHex(0x3a2812);
      (this.scene.fog as THREE.FogExp2).color.setHex(0x3f2a12);
      (this.scene.fog as THREE.FogExp2).density = 0.014;
      this.skyDome.uniforms.topColor.value.setHex(0x281c0d);
      this.skyDome.uniforms.horizonColor.value.setHex(0x82551f);
      this.skyDome.uniforms.bottomColor.value.setHex(0x140e07);
      this.hemiLight.color.setHex(0xffd996);
      this.hemiLight.groundColor.setHex(0x4a3116);
      this.hemiLight.intensity = 0.78;
      this.keyLight.color.setHex(0xffcc6e);
      this.keyLight.intensity = 1.72;
      this.rimLight.color.setHex(0x3cd4ea);
      this.rimLight.intensity = 0.78;
      this.dustField.material.color.setHex(0xffdf80);
      this.dustField.material.opacity = 0.88;
      this.shardLight.color.setHex(0xffc95e);
      const crystal = this.viewModel.getObjectByName('shardCrystal') as THREE.Mesh | undefined;
      if (crystal) crystal.material = this.palette.runeGold;
      if (halo) halo.material = this.palette.shardGlowGold;
      this.portalLight.color.setHex(0xf7bf4a);
    } else {
      // Collapsed cool blue-slate present
      (this.scene.background as THREE.Color).setHex(0x132033);
      (this.scene.fog as THREE.FogExp2).color.setHex(0x16253b);
      (this.scene.fog as THREE.FogExp2).density = 0.019;
      this.skyDome.uniforms.topColor.value.setHex(0x0b1526);
      this.skyDome.uniforms.horizonColor.value.setHex(0x243f5e);
      this.skyDome.uniforms.bottomColor.value.setHex(0x080f18);
      this.hemiLight.color.setHex(0x7caae6);
      this.hemiLight.groundColor.setHex(0x161f2c);
      this.hemiLight.intensity = 0.62;
      this.keyLight.color.setHex(0xa8c8f0);
      this.keyLight.intensity = 1.45;
      this.rimLight.color.setHex(0x3a70a8);
      this.rimLight.intensity = 0.72;
      this.dustField.material.color.setHex(0x9bd7f2);
      this.dustField.material.opacity = 0.5;
      this.shardLight.color.setHex(0x3ee0f5);
      const crystal = this.viewModel.getObjectByName('shardCrystal') as THREE.Mesh | undefined;
      if (crystal) crystal.material = this.palette.runeCyan;
      if (halo) halo.material = this.palette.shardGlowCyan;
      this.portalLight.color.setHex(0x3ad7f2);
    }

    // Trigger a single cached shadow map bake on timeline change
    if (this.renderer.shadowMap.enabled) {
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  private tryTimeShift(): void {
    const chamber = CHAMBERS[this.chamberIndex];
    const target = getOppositeTimeline(this.timeline);
    const check = canSwitchTimeline(this.player, chamber.colliders, target);

    if (!check.allowed) {
      this.blockedWarningKey += 1;
      this.screenShake = Math.min(1, this.screenShake + 0.35);
      this.audio.playBlocked();
      this.publishHud();
      return;
    }

    this.timeline = target;
    this.shiftsCount += 1;
    this.shiftFlashKey += 1;
    this.shiftTargetTimeline = target;
    this.fovKick = 5.5;
    this.screenShake = Math.min(1, this.screenShake + 0.16);
    this.applyTimelineAtmosphere(target);
    this.audio.playShift(target);
    this.syncBodyDataset();
    this.publishHud();
  }

  private syncBodyDataset(): void {
    document.body.dataset.state =
      this.phase === 'ending'
        ? 'gameover'
        : this.phase === 'choice'
          ? 'playing'
          : this.phase;
    document.body.dataset.timeline = this.timeline;
    document.body.dataset.chamber = String(this.chamberIndex + 1);
  }

  private publishHud(): void {
    const chamber = CHAMBERS[this.chamberIndex];
    const echo = this.activeEchoId
      ? chamber.murals.find((m) => m.id === this.activeEchoId) ?? null
      : null;
    this.onHudUpdate({
      phase: this.phase,
      timeline: this.timeline,
      chamberIndex: this.chamberIndex,
      chamberNumeral: chamber.numeral,
      chamberName: chamber.name,
      chamberSubtitle: chamber.subtitle,
      chamberBannerKey: this.chamberBannerKey,
      activeEcho: echo ? { id: echo.id, title: echo.title, text: echo.text } : null,
      blockedWarningKey: this.blockedWarningKey,
      shiftFlashKey: this.shiftFlashKey,
      shiftTargetTimeline: this.shiftTargetTimeline,
      pointerLocked: this.pointerLocked,
      isTouchDevice: this.isTouchDevice,
      showTouchControls: this.showTouchControls,
      muted: this.audio.isMuted(),
      nearAnchor: isNearAnchor(this.player, chamber),
      ending: this.ending,
      stats: {
        elapsedSeconds: Math.round(this.elapsedSeconds),
        shiftsCount: this.shiftsCount,
        echoesFound: this.discoveredEchoes.size,
        totalEchoes: TOTAL_ECHOES,
        fallsCount: this.fallsCount,
      },
    });
  }

  private handleResize(): void {
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (w <= 900 && !this.userToggledTouch && !this.showTouchControls) {
      this.isTouchDevice = true;
      this.showTouchControls = true;
      this.publishHud();
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.isTimeoutFrame = true;
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.isTimeoutFrame = true;
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.isTimeoutFrame = true;
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.isTimeoutFrame = true;
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.isTimeoutFrame = false;
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.clockTime += dt;

    if (this.phase === 'title') {
      // Dramatic elevated hero view framing the golden bridge, columns, and sealed gate
      this.titleAngle += dt * 0.22;
      const swayX = Math.sin(this.titleAngle * 0.7) * 3.8 + 2.4;
      const camY = 4.2 + Math.sin(this.clockTime * 0.5) * 0.35;
      const camZ = 11.4 + Math.cos(this.titleAngle * 0.5) * 1.4;
      this.camera.position.set(swayX, camY, camZ);
      this.camera.lookAt(_vec3A.set(0, 1.3, -4.5));
      this.viewModel.visible = false;
    } else if (this.phase === 'playing') {
      this.viewModel.visible = true;
      this.elapsedSeconds += dt;
      this.updateGameplay(dt);
    } else if (this.phase === 'choice' || this.phase === 'ending') {
      this.viewModel.visible = this.phase === 'choice';
      if (this.phase === 'ending') {
        const angle = this.clockTime * 0.18;
        this.camera.position.set(Math.sin(angle) * 10, 6.2, -8 + Math.cos(angle) * 10);
        this.camera.lookAt(_vec3A.set(0, 2.6, -8));
      }
    }

    this.updateAmbientAnimations(dt);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  private updateGameplay(dt: number): void {
    const chamber = CHAMBERS[this.chamberIndex];

    // Handle one-shot time shift
    if (this.shiftQueued) {
      this.shiftQueued = false;
      this.tryTimeShift();
    }

    // Gather movement input (PC + Touch combined)
    let fwd = this.touchMoveY;
    let right = this.touchMoveX;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) fwd += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) fwd -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) right += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) right -= 1;
    fwd = THREE.MathUtils.clamp(fwd, -1, 1);
    right = THREE.MathUtils.clamp(right, -1, 1);

    const prevPhase = this.player.walkPhase;
    const step = stepPlayerPhysics(
      this.player,
      {
        forward: fwd,
        right,
        jumpPressed: this.jumpQueued,
        jumpHeld: this.jumpHeldKey || this.touchJumpHeld,
        shiftPressed: false,
      },
      chamber.colliders,
      this.timeline,
      chamber.fallLimitY,
      dt
    );
    this.jumpQueued = false;

    if (step.jumped) this.audio.playJump();
    if (step.landed) {
      this.audio.playLand();
      this.screenShake = Math.min(1, this.screenShake + 0.12);
    }

    // Footstep sound synced to distance walked
    if (this.player.grounded && step.speedRatio > 0.25) {
      this.footstepAccum += Math.abs(this.player.walkPhase - prevPhase);
      if (this.footstepAccum >= Math.PI) {
        this.footstepAccum = 0;
        this.audio.playFootstep(this.timeline);
      }
    }

    // Smooth respawn if fallen into chasm
    if (step.fellIntoChasm) {
      this.fallsCount += 1;
      this.player = createInitialPlayerState(chamber);
      this.timeline = chamber.spawnTimeline;
      this.applyTimelineAtmosphere(this.timeline);
      this.screenShake = 0.4;
      this.audio.playRespawn();
      this.publishHud();
    }

    // Lore Echo mural check
    const activeMural = findActiveMural(this.player, chamber.murals, this.timeline);
    const nextEchoId = activeMural ? activeMural.id : null;
    if (nextEchoId !== this.activeEchoId) {
      this.activeEchoId = nextEchoId;
      if (nextEchoId && !this.discoveredEchoes.has(nextEchoId)) {
        this.discoveredEchoes.add(nextEchoId);
        this.audio.playEchoReveal();
      }
      this.publishHud();
    }

    // Exit portal check
    if (isInsidePortal(this.player, chamber.exitPortal, this.timeline)) {
      if (this.chamberIndex < CHAMBERS.length - 1) {
        this.audio.playPortal();
        this.fovKick = 7.0;
        this.loadChamber(this.chamberIndex + 1, true);
        return;
      }
    }

    // Time Anchor finale choice check (Chamber 3)
    const nearAnchor = isNearAnchor(this.player, chamber);
    if (nearAnchor && !this.anchorPromptDismissed && chamber.anchorPosition) {
      this.phase = 'choice';
      this.clearHeldInputs();
      document.exitPointerLock?.();
      this.audio.playEchoReveal();
      this.syncBodyDataset();
      this.publishHud();
    } else if (!nearAnchor && this.anchorPromptDismissed) {
      this.anchorPromptDismissed = false;
      this.publishHud();
    }

    // Update camera with bob, FOV kick & trauma shake
    this.fovKick = THREE.MathUtils.damp(this.fovKick, 0, 8, dt);
    this.screenShake = Math.max(0, this.screenShake - dt * 2.4);
    const targetFov = this.baseFov + this.fovKick;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }

    const bobAmp = this.player.grounded ? 0.045 * step.speedRatio : 0;
    const bobY = Math.sin(this.player.walkPhase * 2) * bobAmp;
    const shakeMag = this.screenShake * this.screenShake * 0.09;
    const shakeX = (Math.random() - 0.5) * shakeMag;
    const shakeY = (Math.random() - 0.5) * shakeMag;

    this.camera.position.set(
      this.player.x + shakeX,
      this.player.y + PLAYER_EYE_HEIGHT + bobY + shakeY,
      this.player.z
    );
    this.camera.rotation.set(this.player.pitch, this.player.yaw, 0, 'YXZ');

    // Viewmodel subtle idle float & walk sway (responsive offset for portrait mobile)
    const vmX = Math.min(0.42, 0.24 * this.camera.aspect + 0.08);
    this.viewModel.position.set(
      vmX + Math.cos(this.player.walkPhase) * 0.012 * step.speedRatio,
      -0.31 + Math.sin(this.clockTime * 2.2) * 0.01 + Math.abs(bobY) * 0.35,
      -0.82
    );

    // Throttled timer update (1Hz)
    const roundedSec = Math.floor(this.elapsedSeconds);
    if (roundedSec !== this.lastPublishedSec) {
      this.lastPublishedSec = roundedSec;
      this.publishHud();
    }
  }

  private updateAmbientAnimations(dt: number): void {
    const t = this.clockTime;

    // Viewmodel Chrono-Shard rotation
    const crystal = this.viewModel.getObjectByName('shardCrystal');
    const cageA = this.viewModel.getObjectByName('shardCageA');
    const cageB = this.viewModel.getObjectByName('shardCageB');
    if (crystal) crystal.rotation.y += dt * 1.15;
    if (cageA) cageA.rotation.z += dt * 0.65;
    if (cageB) cageB.rotation.x -= dt * 0.85;

    // Portal rings & glow
    if (this.portalMesh) {
      const outer = this.portalMesh.getObjectByName('portalOuterRing');
      const inner = this.portalMesh.getObjectByName('portalInnerRing');
      const disc = this.portalMesh.getObjectByName('portalDisc');
      if (outer) outer.rotation.z += dt * 0.5;
      if (inner) inner.rotation.z -= dt * 0.9;
      if (disc) {
        const scale = 0.96 + Math.sin(t * 2.6) * 0.04;
        disc.scale.setScalar(scale);
      }
    }

    // Time Anchor spinning astrolabe (Chamber 3)
    if (this.anchorMesh) {
      const outer = this.anchorMesh.getObjectByName('anchorOuter');
      const mid = this.anchorMesh.getObjectByName('anchorMid');
      const inner = this.anchorMesh.getObjectByName('anchorInner');
      const core = this.anchorMesh.getObjectByName('anchorCore');
      if (outer) outer.rotation.y += dt * 0.4;
      if (mid) {
        mid.rotation.x += dt * 0.6;
        mid.rotation.z += dt * 0.25;
      }
      if (inner) {
        inner.rotation.y -= dt * 0.95;
        inner.rotation.x += dt * 0.35;
      }
      if (core) {
        core.rotation.y += dt * 1.4;
        core.position.y = 2.65 + Math.sin(t * 2.1) * 0.14;
      }
    }

    // Brazier flames, billboarded glow sprites & rune obelisk crystals
    for (let i = 0; i < this.animatedFlames.length; i++) {
      const f = this.animatedFlames[i];
      const pulse = 0.88 + Math.sin(t * 7.5 + i * 2.1) * 0.14;
      f.scale.set(0.85 * pulse, 1.35 * pulse, 0.85 * pulse);
      f.rotation.y += dt * 1.8;
    }
    for (let i = 0; i < this.animatedGlows.length; i++) {
      const gl = this.animatedGlows[i];
      gl.quaternion.copy(this.camera.quaternion);
      const p = 0.92 + Math.sin(t * 6.2 + i * 1.9) * 0.1;
      gl.scale.setScalar(p);
    }
    for (let i = 0; i < this.animatedCrystals.length; i++) {
      const c = this.animatedCrystals[i];
      c.rotation.y += dt * 1.1;
      c.position.y = 3.05 + Math.sin(t * 2.0 + i) * 0.12;
    }
    for (let i = 0; i < this.muralHalos.length; i++) {
      const h = this.muralHalos[i];
      h.rotation.z += dt * 0.25;
    }

    // Zero-upload GPU-friendly floating dust drift via group transform
    const driftSpeed = this.timeline === 'past' ? 0.045 : 0.022;
    this.dustField.points.rotation.y += dt * driftSpeed;
    this.dustField.points.position.y = Math.sin(t * 0.45) * 0.65;
  }

  public dispose(): void {
    this.disposed = true;
    if (this.isTimeoutFrame) {
      window.clearTimeout(this.frameId);
    } else {
      cancelAnimationFrame(this.frameId);
    }
    this.resizeObserver.disconnect();
    this.unbindEvents();
    this.clearGroup(this.sharedGroup);
    this.clearGroup(this.presentGroup);
    this.clearGroup(this.pastGroup);
    this.clearGroup(this.ghostPastGroup);
    this.clearGroup(this.ghostPresentGroup);
    this.clearGroup(this.godRays.pastRays);
    this.clearGroup(this.godRays.presentRays);
    this.skyDome.mesh.geometry.dispose();
    (this.skyDome.mesh.material as THREE.ShaderMaterial).dispose();
    this.dustField.points.geometry.dispose();
    this.dustField.material.dispose();
    Object.values(this.palette).forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
