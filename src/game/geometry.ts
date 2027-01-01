import * as THREE from 'three';
import type { AabbCollider, LoreMural, PortalSpec, PropCluster } from './types';

export interface MaterialPalette {
  sharedStone: THREE.MeshStandardMaterial;
  sharedDarkStone: THREE.MeshStandardMaterial;
  presentStone: THREE.MeshStandardMaterial;
  presentRubble: THREE.MeshStandardMaterial;
  pastStone: THREE.MeshStandardMaterial;
  pastGold: THREE.MeshStandardMaterial;
  pastTrim: THREE.MeshStandardMaterial;
  runeCyan: THREE.MeshStandardMaterial;
  runeGold: THREE.MeshStandardMaterial;
  emberFlame: THREE.MeshStandardMaterial;
  ghostPastLine: THREE.LineBasicMaterial;
  ghostPresentLine: THREE.LineBasicMaterial;
  bronzeMetal: THREE.MeshStandardMaterial;
  portalInner: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  flameGlow: THREE.MeshBasicMaterial;
  portalGlow: THREE.MeshBasicMaterial;
  shardGlowCyan: THREE.SpriteMaterial;
  shardGlowGold: THREE.SpriteMaterial;
  godRayPast: THREE.MeshBasicMaterial;
  godRayPresent: THREE.MeshBasicMaterial;
}

interface StoneTexSet {
  presentAlbedo: THREE.CanvasTexture;
  pastAlbedo: THREE.CanvasTexture;
  sharedAlbedo: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

/**
 * Generates paired procedural 256/512-equivalent carved masonry albedo + bump maps.
 * Zero external files / zero network stalls.
 */
function createStoneTextureSet(maxAnisotropy: number): StoneTexSet {
  const size = 256;

  const makeStoneCanvas = (
    base: string,
    blockPalette: string[],
    mortar: string,
    highlight: string,
    accentMode: 'moss' | 'gold' | 'neutral',
    seedInit: number
  ): THREE.CanvasTexture => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);

    let seed = seedInit;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const rows = 4;
    const cols = 2;
    const rh = size / rows;
    const cw = size / cols;

    for (let r = 0; r < rows; r++) {
      const offset = r % 2 === 0 ? 0 : cw * 0.5;
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + offset;
        const y = r * rh;
        ctx.fillStyle = blockPalette[Math.floor(rand() * blockPalette.length)];
        ctx.fillRect(x + 3, y + 3, cw - 6, rh - 6);

        // Chiseled top highlight & bottom bevel
        ctx.fillStyle = highlight;
        ctx.fillRect(x + 4, y + 4, cw - 8, 3);
        ctx.fillStyle = mortar;
        ctx.fillRect(x + 3, y + rh - 5, cw - 6, 3);

        // Subtle recessed inner panel on alternate blocks for rich carved craft
        if (accentMode === 'gold' && (r + c) % 2 === 0) {
          ctx.strokeStyle = 'rgba(245, 200, 96, 0.32)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 12, y + 12, cw - 24, rh - 24);
        }

        // Hairline fractures in Present stone
        if (accentMode === 'moss' && rand() > 0.35) {
          ctx.strokeStyle = 'rgba(12, 18, 28, 0.55)';
          ctx.lineWidth = 1.5;
          const sx = x + 16 + rand() * (cw - 32);
          const sy = y + 8 + rand() * (rh - 20);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + (rand() - 0.5) * 28, sy + 14 + rand() * 18);
          ctx.lineTo(sx + (rand() - 0.5) * 34, sy + 26 + rand() * 18);
          ctx.stroke();
        }
      }
    }

    // Fine stone grain
    for (let i = 0; i < 1600; i++) {
      const x = Math.floor(rand() * size);
      const y = Math.floor(rand() * size);
      const s = rand() > 0.72 ? 3 : 2;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.065)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(x, y, s, s);
    }

    // Subtle temple moss creeping along mortar seams in Collapsed Present
    if (accentMode === 'moss') {
      for (let i = 0; i < 55; i++) {
        const yRow = Math.floor(rand() * rows) * rh;
        const xPos = rand() * size;
        const r = 3 + rand() * 7;
        ctx.fillStyle = `rgba(48, ${96 + Math.floor(rand() * 30)}, 88, ${0.14 + rand() * 0.2})`;
        ctx.beginPath();
        ctx.arc(xPos, yRow + (rand() - 0.5) * 8, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Crisp mortar joints
    ctx.strokeStyle = mortar;
    ctx.lineWidth = 4;
    for (let r = 0; r <= rows; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * rh);
      ctx.lineTo(size, r * rh);
      ctx.stroke();
    }
    for (let r = 0; r < rows; r++) {
      const offset = r % 2 === 0 ? 0 : cw * 0.5;
      for (let x = offset; x < size + cw; x += cw) {
        ctx.beginPath();
        ctx.moveTo(x, r * rh);
        ctx.lineTo(x, (r + 1) * rh);
        ctx.stroke();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.anisotropy = maxAnisotropy;
    return tex;
  };

  // Bump map (linear space)
  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bctx = bCanvas.getContext('2d')!;
  bctx.fillStyle = '#9a9a9a';
  bctx.fillRect(0, 0, size, size);
  bctx.strokeStyle = '#242424';
  bctx.lineWidth = 6;
  const rows = 4;
  const rh = size / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(size, y);
    bctx.stroke();
    const off = r % 2 === 0 ? 0 : size / 4;
    for (let x = off; x < size; x += size / 2) {
      bctx.beginPath();
      bctx.moveTo(x, y);
      bctx.lineTo(x, y + rh);
      bctx.stroke();
    }
  }
  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  bumpMap.anisotropy = maxAnisotropy;

  return {
    sharedAlbedo: makeStoneCanvas(
      '#2a3240',
      ['#455061', '#3d4757', '#4d5869', '#394252'],
      '#1a212b',
      'rgba(185,205,235,0.14)',
      'neutral',
      101
    ),
    presentAlbedo: makeStoneCanvas(
      '#202e42',
      ['#364b66', '#2e415b', '#3d5472', '#293a50'],
      '#151e2c',
      'rgba(130,192,240,0.16)',
      'moss',
      202
    ),
    pastAlbedo: makeStoneCanvas(
      '#7a5928',
      ['#bc914d', '#ad8342', '#c79c58', '#a1773a'],
      '#5b401b',
      'rgba(255,232,168,0.26)',
      'gold',
      303
    ),
    bumpMap,
  };
}

function createRadialGlowTexture(innerRgba: string, midRgba: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.38, midRgba);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGodRayTexture(colorRgba: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const vGrad = ctx.createLinearGradient(0, 0, 0, 256);
  vGrad.addColorStop(0, colorRgba);
  vGrad.addColorStop(0.55, colorRgba.replace(/[\d.]+\)$/, '0.16)'));
  vGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMuralTexture(accent: '#38d9e8' | '#f5b942'): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#18202c';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, w - 60, h - 60);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 56, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(w / 2 + Math.cos(a) * 62, h / 2 + Math.sin(a) * 62);
    ctx.lineTo(w / 2 + Math.cos(a) * 82, h / 2 + Math.sin(a) * 82);
    ctx.stroke();
  }

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 26, h / 2 - 36);
  ctx.lineTo(w / 2 + 26, h / 2 - 36);
  ctx.lineTo(w / 2, h / 2);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(w / 2 - 26, h / 2 + 36);
  ctx.lineTo(w / 2 + 26, h / 2 + 36);
  ctx.lineTo(w / 2, h / 2);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMaterials(maxAnisotropy: number): {
  palette: MaterialPalette;
  textures: THREE.Texture[];
} {
  const stoneTex = createStoneTextureSet(maxAnisotropy);

  const contactTex = createRadialGlowTexture('rgba(4,8,14,0.68)', 'rgba(4,8,14,0.22)');
  const flameGlowTex = createRadialGlowTexture('rgba(255,214,130,0.65)', 'rgba(255,140,40,0.22)');
  const portalGlowTex = createRadialGlowTexture('rgba(105,240,255,0.72)', 'rgba(38,165,215,0.24)');
  const shardCyanTex = createRadialGlowTexture('rgba(110,242,255,0.78)', 'rgba(40,190,225,0.18)');
  const shardGoldTex = createRadialGlowTexture('rgba(255,222,120,0.78)', 'rgba(235,160,36,0.18)');
  const rayPastTex = createGodRayTexture('rgba(255,210,120,0.34)');
  const rayPresentTex = createGodRayTexture('rgba(120,198,255,0.24)');

  const palette: MaterialPalette = {
    sharedStone: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: stoneTex.sharedAlbedo,
      bumpMap: stoneTex.bumpMap,
      bumpScale: 0.16,
      roughness: 0.86,
      metalness: 0.08,
    }),
    sharedDarkStone: new THREE.MeshStandardMaterial({
      color: 0x2a3342,
      roughness: 0.92,
      metalness: 0.08,
      bumpMap: stoneTex.bumpMap,
      bumpScale: 0.14,
      flatShading: true,
    }),
    presentStone: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: stoneTex.presentAlbedo,
      bumpMap: stoneTex.bumpMap,
      bumpScale: 0.18,
      roughness: 0.84,
      metalness: 0.12,
    }),
    presentRubble: new THREE.MeshStandardMaterial({
      color: 0x3b4a5e,
      roughness: 0.92,
      metalness: 0.05,
      flatShading: true,
    }),
    pastStone: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: stoneTex.pastAlbedo,
      bumpMap: stoneTex.bumpMap,
      bumpScale: 0.12,
      roughness: 0.7,
      metalness: 0.16,
    }),
    pastGold: new THREE.MeshStandardMaterial({
      color: 0xdea840,
      roughness: 0.28,
      metalness: 0.84,
      flatShading: true,
    }),
    pastTrim: new THREE.MeshStandardMaterial({
      color: 0xa6792a,
      roughness: 0.4,
      metalness: 0.65,
      flatShading: true,
    }),
    runeCyan: new THREE.MeshStandardMaterial({
      color: 0x58ecff,
      emissive: 0x16b8cf,
      emissiveIntensity: 1.45,
      roughness: 0.25,
      metalness: 0.2,
      flatShading: true,
    }),
    runeGold: new THREE.MeshStandardMaterial({
      color: 0xffd770,
      emissive: 0xd98414,
      emissiveIntensity: 1.3,
      roughness: 0.26,
      metalness: 0.45,
      flatShading: true,
    }),
    emberFlame: new THREE.MeshStandardMaterial({
      color: 0xffdf99,
      emissive: 0xff7b1c,
      emissiveIntensity: 2.3,
      roughness: 0.25,
      metalness: 0,
      flatShading: true,
    }),
    ghostPastLine: new THREE.LineBasicMaterial({
      color: 0xf5c156,
      transparent: true,
      opacity: 0.5,
    }),
    ghostPresentLine: new THREE.LineBasicMaterial({
      color: 0x45d7ec,
      transparent: true,
      opacity: 0.5,
    }),
    bronzeMetal: new THREE.MeshStandardMaterial({
      color: 0x87612d,
      roughness: 0.34,
      metalness: 0.84,
      flatShading: true,
    }),
    portalInner: new THREE.MeshStandardMaterial({
      color: 0x62ebff,
      emissive: 0x1ba6cc,
      emissiveIntensity: 2.0,
      roughness: 0.14,
      metalness: 0.25,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    }),
    contactShadow: new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
    flameGlow: new THREE.MeshBasicMaterial({
      map: flameGlowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    portalGlow: new THREE.MeshBasicMaterial({
      map: portalGlowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    shardGlowCyan: new THREE.SpriteMaterial({
      map: shardCyanTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.65,
    }),
    shardGlowGold: new THREE.SpriteMaterial({
      map: shardGoldTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.68,
    }),
    godRayPast: new THREE.MeshBasicMaterial({
      map: rayPastTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    godRayPresent: new THREE.MeshBasicMaterial({
      map: rayPresentTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  };

  return {
    palette,
    textures: [
      stoneTex.sharedAlbedo,
      stoneTex.presentAlbedo,
      stoneTex.pastAlbedo,
      stoneTex.bumpMap,
      contactTex,
      flameGlowTex,
      portalGlowTex,
      shardCyanTex,
      shardGoldTex,
      rayPastTex,
      rayPresentTex,
    ],
  };
}

/**
 * Zero-overhead atmospheric cavern sky dome with smooth vertical gradient shader.
 * Replaces flat uniform background color with luminous temple horizon depth.
 */
export function createSkyDome(): {
  mesh: THREE.Mesh;
  uniforms: { topColor: { value: THREE.Color }; bottomColor: { value: THREE.Color }; horizonColor: { value: THREE.Color } };
} {
  const uniforms = {
    topColor: { value: new THREE.Color(0x0d192b) },
    horizonColor: { value: new THREE.Color(0x243b57) },
    bottomColor: { value: new THREE.Color(0x09101a) },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = h >= 0.0
          ? mix(horizonColor, topColor, pow(h, 0.7))
          : mix(horizonColor, bottomColor, pow(-h, 0.6));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const geo = new THREE.SphereGeometry(95, 16, 12);
  const mesh = new THREE.Mesh(geo, mat);
  return { mesh, uniforms };
}

/**
 * Angled volumetric god-ray light shafts pouring through cracks in the sunken cavern ceiling.
 * Pure additive gradient planes — ultra fast on Intel UHD & mobile!
 */
export function createGodRays(palette: MaterialPalette): {
  pastRays: THREE.Group;
  presentRays: THREE.Group;
} {
  const buildGroup = (mat: THREE.MeshBasicMaterial): THREE.Group => {
    const g = new THREE.Group();
    const specs = [
      { x: -6, y: 11, z: -2, rx: 0.14, rz: -0.34, w: 6.5, h: 28 },
      { x: 4, y: 12, z: -9, rx: 0.18, rz: -0.28, w: 7.5, h: 30 },
      { x: 0, y: 13, z: 4, rx: 0.1, rz: -0.24, w: 5.5, h: 26 },
      { x: -2, y: 12, z: -18, rx: 0.12, rz: -0.3, w: 8.5, h: 32 },
    ];
    for (const s of specs) {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), mat);
      plane.position.set(s.x, s.y, s.z);
      plane.rotation.set(s.rx, 0.25, s.rz);
      const cross = plane.clone();
      cross.rotation.y += Math.PI / 2;
      g.add(plane, cross);
    }
    return g;
  };

  return {
    pastRays: buildGroup(palette.godRayPast),
    presentRays: buildGroup(palette.godRayPresent),
  };
}

export function buildColliderMesh(c: AabbCollider, palette: MaterialPalette): THREE.Group {
  const group = new THREE.Group();
  group.position.set(c.cx, c.cy, c.cz);

  const primaryMat =
    c.layer === 'past'
      ? c.kind === 'gate'
        ? palette.pastTrim
        : palette.pastStone
      : c.layer === 'present'
        ? c.kind === 'rubble'
          ? palette.presentRubble
          : palette.presentStone
        : c.kind === 'wall' || c.kind === 'pedestal'
          ? palette.sharedDarkStone
          : palette.sharedStone;

  const core = new THREE.Mesh(new THREE.BoxGeometry(c.sx, c.sy, c.sz), primaryMat);
  core.castShadow = c.kind !== 'stoneFloor' && c.kind !== 'rubble';
  core.receiveShadow = true;
  group.add(core);

  if (c.kind === 'stoneFloor' || c.kind === 'bridge') {
    const skirtMat = c.layer === 'past' ? palette.pastTrim : palette.sharedDarkStone;
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(c.sx + 0.18, 0.22, c.sz + 0.18), skirtMat);
    skirt.position.y = c.sy * 0.5 - 0.15;
    skirt.receiveShadow = true;
    group.add(skirt);
  }

  if (c.kind === 'pillar') {
    const capital = new THREE.Mesh(
      new THREE.BoxGeometry(c.sx + 0.36, 0.44, c.sz + 0.36),
      c.layer === 'past' ? palette.pastGold : palette.sharedDarkStone
    );
    capital.position.y = c.sy * 0.5 - 0.24;
    capital.receiveShadow = true;
    group.add(capital);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(c.sx + 0.14, 0.14, c.sz + 0.14),
      c.layer === 'past' ? palette.runeGold : palette.runeCyan
    );
    trim.position.y = c.sy * 0.5 - 0.62;
    group.add(trim);

    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(c.sx * 0.72, c.sy * 0.84, c.sz * 0.72),
      palette.sharedDarkStone
    );
    rib.position.y = -0.5;
    group.add(rib);
  }

  if (c.kind === 'gate') {
    const frameMat = c.layer === 'past' ? palette.pastGold : palette.bronzeMetal;
    const runeMat = c.layer === 'past' ? palette.runeGold : palette.runeCyan;
    for (const offset of [-1, 0, 1]) {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, c.sy * 0.88, c.sz + 0.14),
        offset === 0 ? runeMat : frameMat
      );
      bar.position.x = offset * (c.sx * 0.28);
      group.add(bar);
    }
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(c.sx, 0.26, c.sz + 0.12), frameMat);
    topBar.position.y = c.sy * 0.5 - 0.13;
    group.add(topBar);

    const sealRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.1, 6, 14), frameMat);
    sealRing.position.set(0, 0.1, c.sz * 0.5 + 0.09);
    group.add(sealRing);
    const sealRingBack = sealRing.clone();
    sealRingBack.position.z = -c.sz * 0.5 - 0.09;
    group.add(sealRingBack);
  }

  if (c.kind === 'pedestal') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 0.28, 8), palette.pastTrim);
    base.position.y = -c.sy * 0.5 + 0.14;
    group.add(base);
    const topPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.2, 8), palette.pastGold);
    topPlate.position.y = c.sy * 0.5 - 0.08;
    group.add(topPlate);
  }

  if (c.runeTrim && (c.kind === 'bridge' || c.kind === 'archPillar')) {
    const trimMat = c.layer === 'past' ? palette.runeGold : palette.runeCyan;
    const railGeo = new THREE.BoxGeometry(c.sx * 0.92, 0.08, 0.16);
    const trimFront = new THREE.Mesh(railGeo, trimMat);
    trimFront.position.set(0, c.sy * 0.5 + 0.02, c.sz * 0.5 - 0.15);
    group.add(trimFront);
    const trimBack = trimFront.clone();
    trimBack.position.z = -c.sz * 0.5 + 0.15;
    group.add(trimBack);
  }

  if (c.kind === 'rubble') {
    group.rotation.set(0.18, 0.4, -0.14);
  }

  return group;
}

export function buildGhostOutline(c: AabbCollider, palette: MaterialPalette): THREE.LineSegments {
  const mat = c.layer === 'past' ? palette.ghostPastLine : palette.ghostPresentLine;
  const h = c.kind === 'pillar' ? 1.0 : c.sy;
  const boxGeo = new THREE.BoxGeometry(c.sx + 0.04, h + 0.02, c.sz + 0.04);
  const edges = new THREE.EdgesGeometry(boxGeo);
  boxGeo.dispose();
  const lines = new THREE.LineSegments(edges, mat);
  if (c.kind === 'pillar') {
    lines.position.set(c.cx, c.cy + c.sy * 0.5 - 0.5, c.cz);
  } else {
    lines.position.set(c.cx, c.cy, c.cz);
  }
  return lines;
}

export function buildPropCluster(prop: PropCluster, palette: MaterialPalette): THREE.Group {
  const g = new THREE.Group();
  g.position.set(prop.position.x, prop.position.y, prop.position.z);
  g.scale.setScalar(prop.scale ?? 1);
  if (prop.rotationY) g.rotation.y = prop.rotationY;

  switch (prop.type) {
    case 'columnIntact': {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.45, 1.18), palette.pastTrim);
      base.position.y = 0.225;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 4.6, 8), palette.pastStone);
      shaft.position.y = 2.75;
      shaft.castShadow = true;
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.08, 6, 10), palette.pastGold);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 4.9;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.48, 1.28), palette.pastGold);
      cap.position.y = 5.25;
      const runeBand = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.16, 8), palette.runeGold);
      runeBand.position.y = 1.6;
      const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.05, 14), palette.contactShadow);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.025;
      g.add(shadow, base, shaft, collar, cap, runeBand);
      break;
    }
    case 'columnBroken': {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.45, 1.18), palette.sharedDarkStone);
      base.position.y = 0.225;
      const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.5, 2.1, 7), palette.presentStone);
      stump.position.y = 1.5;
      stump.rotation.z = 0.06;
      stump.castShadow = true;
      const topShard = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), palette.presentRubble);
      topShard.position.set(0.08, 2.55, 0);
      topShard.scale.set(1, 0.65, 0.9);
      const fallen = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 1.4, 7), palette.presentStone);
      fallen.position.set(0.85, 0.34, 0.55);
      fallen.rotation.set(0.15, 0.5, Math.PI / 2);
      const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.1, 14), palette.contactShadow);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.025;
      g.add(shadow, base, stump, topShard, fallen);
      break;
    }
    case 'brazier': {
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.5, 0.4, 6), palette.sharedDarkStone);
      plinth.position.y = 0.2;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.78, 6), palette.bronzeMetal);
      stem.position.y = 0.78;
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.26, 0.32, 8), palette.bronzeMetal);
      bowl.position.y = 1.25;
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), palette.emberFlame);
      flame.position.y = 1.6;
      flame.scale.set(0.85, 1.35, 0.85);
      flame.name = 'flame';

      // Soft additive warm glow sprite (fake bloom at near-zero GPU cost)
      const glow = new THREE.Mesh(new THREE.CircleGeometry(1.3, 12), palette.flameGlow);
      glow.position.set(0, 1.62, 0);
      glow.name = 'flameGlow';

      // Warm floor light pool
      const pool = new THREE.Mesh(new THREE.CircleGeometry(2.1, 14), palette.flameGlow);
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = 0.03;

      const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.86, 12), palette.contactShadow);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.02;
      g.add(shadow, pool, plinth, stem, bowl, flame, glow);
      break;
    }
    case 'rubblePile': {
      const rockPositions = [
        [0, 0.25, 0, 0.42],
        [0.45, 0.18, 0.2, 0.28],
        [-0.38, 0.15, 0.3, 0.24],
        [0.12, 0.14, -0.4, 0.26],
      ];
      for (const [rx, ry, rz, rr] of rockPositions) {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rr, 0), palette.presentRubble);
        rock.position.set(rx, ry, rz);
        rock.rotation.set(rx * 2, rz * 3, ry * 4);
        rock.scale.set(1.2, 0.75, 1.0);
        g.add(rock);
      }
      break;
    }
    case 'runeObelisk': {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.35, 0.95), palette.sharedDarkStone);
      base.position.y = 0.175;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 2.3, 4), palette.sharedStone);
      body.position.y = 1.5;
      body.rotation.y = Math.PI / 4;
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), palette.runeCyan);
      crystal.position.y = 3.05;
      crystal.scale.set(0.75, 1.4, 0.75);
      crystal.name = 'floatingCrystal';
      const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.85, 12), palette.contactShadow);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.025;
      g.add(shadow, base, body, crystal);
      break;
    }
    case 'sundialRing': {
      const outer = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.14, 6, 30), palette.bronzeMetal);
      outer.rotation.x = Math.PI / 2;
      outer.position.y = 0.06;
      const mid = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.08, 6, 22), palette.runeGold);
      mid.rotation.x = Math.PI / 2;
      mid.position.y = 0.07;
      g.add(outer, mid);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 1.25), palette.pastGold);
        spoke.position.set(Math.sin(a) * 2.98, 0.06, Math.cos(a) * 2.98);
        spoke.rotation.y = a;
        g.add(spoke);
      }
      break;
    }
    default:
      break;
  }

  return g;
}

export function buildMuralMesh(
  mural: LoreMural,
  palette: MaterialPalette,
  maxAnisotropy: number
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(mural.position.x, mural.position.y, mural.position.z);
  g.rotation.y = mural.rotationY;

  const tex = createMuralTexture(mural.layer === 'past' ? '#f5b942' : '#38d9e8');
  tex.anisotropy = maxAnisotropy;

  const slab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.3, 0.24), palette.sharedDarkStone);
  slab.position.y = 1.25;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.35, 0.55), palette.sharedStone);
  plinth.position.y = 0.175;
  const faceMat = new THREE.MeshStandardMaterial({
    map: tex,
    color: 0xffffff,
    emissive: mural.layer === 'past' ? 0xc27b19 : 0x168ea3,
    emissiveMap: tex,
    emissiveIntensity: 0.9,
    roughness: 0.45,
    metalness: 0.15,
  });
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 1.56), faceMat);
  plaque.position.set(0, 1.38, 0.13);

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.035, 6, 18),
    mural.layer === 'past' ? palette.runeGold : palette.runeCyan
  );
  halo.position.set(0, 1.38, 0.14);
  halo.name = 'muralHalo';

  g.add(plinth, slab, plaque, halo);
  return g;
}

export function buildPortalMesh(portal: PortalSpec, palette: MaterialPalette): THREE.Group {
  const g = new THREE.Group();
  g.position.set(portal.position.x, portal.position.y, portal.position.z);

  const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 3.6, 0.8), palette.sharedDarkStone);
  leftPillar.position.set(-1.65, 1.8, 0);
  const rightPillar = leftPillar.clone();
  rightPillar.position.x = 1.65;
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.65, 0.9), palette.bronzeMetal);
  archTop.position.set(0, 3.65, 0);

  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.14, 8, 22), palette.pastGold);
  outerRing.position.set(0, 1.8, 0);
  outerRing.name = 'portalOuterRing';

  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.08, 6, 18), palette.runeCyan);
  innerRing.position.set(0, 1.8, 0);
  innerRing.name = 'portalInnerRing';

  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.18, 22), palette.portalInner);
  disc.position.set(0, 1.8, 0);
  disc.name = 'portalDisc';

  // Soft fake-bloom aura behind portal
  const aura = new THREE.Mesh(new THREE.CircleGeometry(2.65, 16), palette.portalGlow);
  aura.position.set(0, 1.8, -0.05);

  g.add(leftPillar, rightPillar, archTop, aura, outerRing, innerRing, disc);
  return g;
}

export function buildTimeAnchor(position: THREE.Vector3, palette: MaterialPalette): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(position);

  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.12, 8, 26), palette.pastGold);
  outerRing.position.y = 2.65;
  outerRing.name = 'anchorOuter';

  const midRing = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.09, 8, 20), palette.bronzeMetal);
  midRing.position.y = 2.65;
  midRing.rotation.y = Math.PI / 3;
  midRing.name = 'anchorMid';

  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.06, 6, 18), palette.runeCyan);
  innerRing.position.y = 2.65;
  innerRing.rotation.x = Math.PI / 4;
  innerRing.name = 'anchorInner';

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), palette.runeGold);
  core.position.y = 2.65;
  core.scale.set(0.85, 1.35, 0.85);
  core.name = 'anchorCore';

  const aura = new THREE.Sprite(palette.shardGlowGold);
  aura.scale.set(5.2, 5.2, 1);
  aura.position.y = 2.65;

  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.65, 6), palette.pastGold);
  crown.position.y = 4.65;
  crown.rotation.x = Math.PI;

  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.08, 6, 16), palette.runeCyan);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 1.28;

  g.add(outerRing, midRing, innerRing, core, aura, crown, baseRing);
  return g;
}

export function buildChronoShardViewModel(palette: MaterialPalette): THREE.Group {
  const g = new THREE.Group();
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), palette.runeCyan);
  crystal.scale.set(0.72, 1.55, 0.72);
  crystal.name = 'shardCrystal';

  const cageA = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.01, 6, 14), palette.pastGold);
  cageA.rotation.x = Math.PI / 3;
  cageA.name = 'shardCageA';

  const cageB = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.008, 6, 12), palette.bronzeMetal);
  cageB.rotation.y = Math.PI / 4;
  cageB.name = 'shardCageB';

  const halo = new THREE.Sprite(palette.shardGlowCyan);
  halo.scale.set(0.42, 0.42, 1);
  halo.name = 'shardHalo';

  g.add(halo, crystal, cageA, cageB);
  g.position.set(0.42, -0.31, -0.82);
  return g;
}

/**
 * GPU-friendly dust field animated via group transform (zero per-frame buffer uploads!).
 */
export function createDustField(count: number, radius: number, height: number): {
  points: THREE.Points;
  material: THREE.PointsMaterial;
} {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * radius * 2;
    positions[i * 3 + 1] = Math.random() * height - 2;
    positions[i * 3 + 2] = (Math.random() - 0.5) * radius * 2.2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: 0xf7d682,
    size: 0.16,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, material);
  return { points, material };
}

/**
 * Single-draw-call instanced cavern monoliths + distant ruined sanctuary pillars framing the chasm.
 */
export function buildBackgroundCavern(palette: MaterialPalette): THREE.Group {
  const g = new THREE.Group();

  // Cavern cliff rocks (1 draw call)
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockCount = 26;
  const inst = new THREE.InstancedMesh(rockGeo, palette.sharedDarkStone, rockCount);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (let i = 0; i < rockCount; i++) {
    const angle = (i / rockCount) * Math.PI * 2;
    const dist = 30 + (i % 5) * 6.0;
    dummy.position.set(Math.cos(angle) * dist, -11 + (i % 4) * 4.5, Math.sin(angle) * dist - 6);
    dummy.rotation.set(0.08 * i, angle, 0.05 * (i % 3));
    dummy.scale.set(4.5 + (i % 3) * 2.5, 16 + (i % 4) * 5.2, 4.5 + ((i + 1) % 3) * 2.2);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    color.setHex(i % 2 === 0 ? 0x2c3645 : 0x3b3835);
    inst.setColorAt(i, color);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.computeBoundingSphere();
  g.add(inst);

  // Monumental distant temple colonnade silhouettes (1 draw call)
  const colGeo = new THREE.BoxGeometry(1.6, 22, 1.6);
  const colCount = 14;
  const colInst = new THREE.InstancedMesh(colGeo, palette.sharedDarkStone, colCount);
  for (let i = 0; i < colCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const idx = Math.floor(i / 2);
    dummy.position.set(side * (16 + (idx % 2) * 3.5), -2 + (idx % 3) * 1.4, -26 + idx * 8.5);
    dummy.rotation.set(0, 0, side * 0.03 * (idx % 2));
    dummy.scale.set(1, 0.8 + (idx % 3) * 0.25, 1);
    dummy.updateMatrix();
    colInst.setMatrixAt(i, dummy.matrix);
    color.setHex(0x2a313f);
    colInst.setColorAt(i, color);
  }
  colInst.instanceMatrix.needsUpdate = true;
  if (colInst.instanceColor) colInst.instanceColor.needsUpdate = true;
  colInst.computeBoundingSphere();
  g.add(colInst);

  const abyss = new THREE.Mesh(
    new THREE.PlaneGeometry(160, 160),
    new THREE.MeshBasicMaterial({ color: 0x09101a })
  );
  abyss.rotation.x = -Math.PI / 2;
  abyss.position.y = -18;
  g.add(abyss);

  return g;
}
