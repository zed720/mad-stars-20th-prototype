/**
 * MAD STARS 20th Anniversary — Cinematic 3D Light-Particle Trophy Engine
 *
 * Modeled directly after the real official MAD STARS star trophy sculpture:
 *  - 4 vertical-plane X-spikes (narrow upper V + lower standing V legs)
 *  - 4 horizontal equatorial double-wing blades (front/back paired left & right)
 *  - 2 axial front/back 4-faceted star hubs with crisp '+' cross ridges
 *
 * 20th Anniversary Visual Effects:
 *  - Ceremonial galaxy-to-trophy particle assembly intro animation
 *  - Specular-shaded sculptural crystal-metal inner core with sweeping rim light
 *  - 5,000+ depth-sorted participant light particles with real-time facet illumination
 *  - Interactive cursor magnetic illumination & micro-ripple physics
 *  - Optical 4-point anamorphic diamond flares on front-facing spike tips
 *  - Subtle reflective light-plinth horizon ring beneath the trophy legs
 *  - 4 selectable 20th Anniversary Light Finishes (20th Aurora, Royal Gold, Platinum, Grand Prix)
 */

// ── Exact Real MAD STARS 10-Spike Star Sculpture Definition ──────────────────
// Each spike has a direction [dx, dy, dz], tip length, base radius, and 4-facet roll orientation.
const REAL_TROPHY_SPIKES = [
  // 1-2: Upper narrow V spikes (~±28° from vertical +Y; remember canvas Y+ is down, so -Y is UP)
  { dir: [-0.47, -0.883, 0.0], len: 1.08, baseR: 0.25, ref: [0, 0, 1] },
  { dir: [0.47, -0.883, 0.0], len: 1.08, baseR: 0.25, ref: [0, 0, 1] },

  // 3-4: Lower standing V legs (rest on mirror plinth)
  { dir: [-0.47, 0.883, 0.0], len: 1.08, baseR: 0.25, ref: [0, 0, 1] },
  { dir: [0.47, 0.883, 0.0], len: 1.08, baseR: 0.25, ref: [0, 0, 1] },

  // 5-6: Left equatorial double-wing blades (front-left & back-left)
  { dir: [-0.945, 0.0, 0.327], len: 1.04, baseR: 0.23, ref: [0, 1, 0] },
  { dir: [-0.945, 0.0, -0.327], len: 1.04, baseR: 0.23, ref: [0, 1, 0] },

  // 7-8: Right equatorial double-wing blades (front-right & back-right)
  { dir: [0.945, 0.0, 0.327], len: 1.04, baseR: 0.23, ref: [0, 1, 0] },
  { dir: [0.945, 0.0, -0.327], len: 1.04, baseR: 0.23, ref: [0, 1, 0] },

  // 9-10: Front & Back central '+' cross-ridged pyramidal star hubs
  { dir: [0.0, 0.0, 1.0], len: 0.84, baseR: 0.30, ref: [0, 1, 0] },
  { dir: [0.0, 0.0, -1.0], len: 0.84, baseR: 0.30, ref: [0, 1, 0] },
];

// ── 20th Anniversary Light-Finish Palettes ───────────────────────────────────
export const TROPHY_THEMES = {
  aurora: {
    label: '20th Aurora Prism',
    auraInner: 'rgba(220, 175, 255, 0.30)',
    auraMid: 'rgba(56, 189, 248, 0.16)',
    auraOuter: 'rgba(255, 198, 112, 0.06)',
    coreBase: [24, 18, 44],
    coreLit: [148, 114, 218],
    coreSpec: [255, 244, 214],
    edgeStroke: [252, 232, 208],
    flareColor: '#FFFBF0',
    flareAccent: '#FDE68A',
    ringColor: 'rgba(232, 212, 255, 0.30)',
    sprites: [
      ['rgba(255,255,255,1)', 'rgba(255,250,240,0.88)', 'rgba(255,220,170,0.22)', 'rgba(255,220,170,0)'], // 0: Diamond White-Gold
      ['rgba(255,244,214,1)', 'rgba(255,204,112,0.82)', 'rgba(245,158,11,0.22)', 'rgba(245,158,11,0)'],   // 1: Champagne Gold
      ['rgba(246,238,255,1)', 'rgba(192,158,255,0.82)', 'rgba(139,92,246,0.24)', 'rgba(139,92,246,0)'],   // 2: Aurora Violet
      ['rgba(232,253,255,1)', 'rgba(94,234,248,0.80)', 'rgba(56,189,248,0.20)', 'rgba(56,189,248,0)'],     // 3: Prism Cyan
      ['rgba(255,236,248,1)', 'rgba(255,148,205,0.80)', 'rgba(236,72,153,0.20)', 'rgba(236,72,153,0)'],   // 4: Festival Rose
    ],
  },
  gold: {
    label: '20th Royal Gold',
    auraInner: 'rgba(251, 191, 36, 0.28)',
    auraMid: 'rgba(217, 119, 6, 0.12)',
    auraOuter: 'rgba(120, 53, 15, 0.03)',
    coreBase: [38, 26, 12],
    coreLit: [188, 138, 46],
    coreSpec: [255, 248, 220],
    edgeStroke: [255, 228, 158],
    flareColor: '#FFFBEB',
    flareAccent: '#FCD34D',
    ringColor: 'rgba(253, 214, 122, 0.26)',
    sprites: [
      ['rgba(255,255,255,1)', 'rgba(255,251,235,0.9)', 'rgba(253,224,71,0.22)', 'rgba(253,224,71,0)'],
      ['rgba(255,246,205,1)', 'rgba(251,191,36,0.86)', 'rgba(217,119,6,0.24)', 'rgba(217,119,6,0)'],
      ['rgba(255,232,190,1)', 'rgba(245,158,11,0.80)', 'rgba(180,83,9,0.22)', 'rgba(180,83,9,0)'],
      ['rgba(255,236,220,1)', 'rgba(251,146,110,0.78)', 'rgba(234,88,12,0.18)', 'rgba(234,88,12,0)'],
      ['rgba(255,255,245,1)', 'rgba(254,240,138,0.82)', 'rgba(202,138,4,0.2)', 'rgba(202,138,4,0)'],
    ],
  },
  platinum: {
    label: 'Diamond Silver',
    auraInner: 'rgba(186, 230, 253, 0.26)',
    auraMid: 'rgba(125, 211, 252, 0.12)',
    auraOuter: 'rgba(148, 163, 184, 0.03)',
    coreBase: [20, 26, 40],
    coreLit: [130, 156, 198],
    coreSpec: [255, 255, 255],
    edgeStroke: [224, 242, 254],
    flareColor: '#FFFFFF',
    flareAccent: '#7DD3FC',
    ringColor: 'rgba(186, 230, 253, 0.26)',
    sprites: [
      ['rgba(255,255,255,1)', 'rgba(248,250,252,0.9)', 'rgba(186,230,253,0.24)', 'rgba(186,230,253,0)'],
      ['rgba(240,249,255,1)', 'rgba(186,230,253,0.84)', 'rgba(56,189,248,0.22)', 'rgba(56,189,248,0)'],
      ['rgba(241,245,249,1)', 'rgba(203,213,225,0.82)', 'rgba(148,163,184,0.2)', 'rgba(148,163,184,0)'],
      ['rgba(238,242,255,1)', 'rgba(165,180,252,0.8)', 'rgba(99,102,241,0.2)', 'rgba(99,102,241,0)'],
      ['rgba(255,255,255,1)', 'rgba(224,242,254,0.85)', 'rgba(14,165,233,0.2)', 'rgba(14,165,233,0)'],
    ],
  },
  grandprix: {
    label: 'Grand Prix Obsidian',
    auraInner: 'rgba(139, 92, 246, 0.30)',
    auraMid: 'rgba(76, 29, 149, 0.16)',
    auraOuter: 'rgba(30, 27, 75, 0.04)',
    coreBase: [12, 10, 22],
    coreLit: [66, 48, 128],
    coreSpec: [226, 214, 255],
    edgeStroke: [196, 181, 253],
    flareColor: '#F5F3FF',
    flareAccent: '#A78BFA',
    ringColor: 'rgba(167, 139, 250, 0.26)',
    sprites: [
      ['rgba(255,255,255,1)', 'rgba(244,240,255,0.86)', 'rgba(167,139,250,0.24)', 'rgba(167,139,250,0)'],
      ['rgba(237,233,254,1)', 'rgba(167,139,250,0.82)', 'rgba(109,40,217,0.24)', 'rgba(109,40,217,0)'],
      ['rgba(221,214,254,1)', 'rgba(124,58,237,0.78)', 'rgba(76,29,149,0.22)', 'rgba(76,29,149,0)'],
      ['rgba(224,242,254,1)', 'rgba(96,165,250,0.78)', 'rgba(37,99,235,0.2)', 'rgba(37,99,235,0)'],
      ['rgba(250,232,255,1)', 'rgba(232,121,249,0.78)', 'rgba(162,28,175,0.2)', 'rgba(162,28,175,0)'],
    ],
  },
};

function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function normalize(v) {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

function sub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function createRng(seed = 20270825) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Build the exact 10-spike 4-faceted MAD STARS trophy geometry + 5,200+ starlight particles.
 */
function buildRealTrophyGeometry() {
  const rng = createRng(20270825);
  const faces = [];
  const tips = [];
  const particles = [];

  const pickColor = (kind) => {
    const r = rng();
    if (kind === 'tip') return r < 0.72 ? 0 : 1;
    if (kind === 'ridge') {
      if (r < 0.46) return 0;
      if (r < 0.74) return 1;
      if (r < 0.88) return 2;
      if (r < 0.95) return 3;
      return 4;
    }
    if (r < 0.22) return 0;
    if (r < 0.50) return 1;
    if (r < 0.76) return 2;
    if (r < 0.90) return 3;
    return 4;
  };

  for (let s = 0; s < REAL_TROPHY_SPIKES.length; s++) {
    const spec = REAL_TROPHY_SPIKES[s];
    const dir = normalize(spec.dir);
    const tip = [dir[0] * spec.len, dir[1] * spec.len, dir[2] * spec.len];
    tips.push({ pos: tip, dir, idx: s });

    // Base ring sits right at the central hub so all 10 spikes interlock seamlessly
    const baseOffset = 0.16;
    const baseCenter = [dir[0] * baseOffset, dir[1] * baseOffset, dir[2] * baseOffset];

    // Align orthonormal basis so ridges form the iconic '+' / diamond bevel cross
    let u = normalize(cross(spec.ref, dir));
    let v = normalize(cross(dir, u));

    // 4-sided razor pyramid per spike (matching real machined MAD STARS sculpture)
    const ring = [];
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2; // 0, 90, 180, 270 -> exact '+' cross on front/back hubs!
      const ca = Math.cos(a) * spec.baseR;
      const sa = Math.sin(a) * spec.baseR;
      ring.push([
        baseCenter[0] + u[0] * ca + v[0] * sa,
        baseCenter[1] + u[1] * ca + v[1] * sa,
        baseCenter[2] + u[2] * ca + v[2] * sa,
      ]);
    }

    for (let k = 0; k < 4; k++) {
      const p0 = ring[k];
      const p1 = ring[(k + 1) % 4];
      const p2 = tip;

      let n = normalize(cross(sub(p1, p0), sub(p2, p0)));
      const mid = [
        (p0[0] + p1[0] + p2[0]) / 3,
        (p0[1] + p1[1] + p2[1]) / 3,
        (p0[2] + p1[2] + p2[2]) / 3,
      ];
      if (dot(n, mid) < 0) {
        n = [-n[0], -n[1], -n[2]];
        faces.push({ verts: [p0, p2, p1], normal: n });
      } else {
        faces.push({ verts: [p0, p1, p2], normal: n });
      }

      // Surface starlight particles (40 faces × 68 = 2,720 particles)
      const surfaceCount = 68;
      for (let i = 0; i < surfaceCount; i++) {
        let r1 = rng();
        let r2 = rng();
        if (r1 + r2 > 1) {
          r1 = 1 - r1;
          r2 = 1 - r2;
        }
        const r0 = 1 - r1 - r2;
        const j = (rng() - 0.5) * 0.01;
        const x = p0[0] * r0 + p1[0] * r1 + p2[0] * r2 + n[0] * j;
        const y = p0[1] * r0 + p1[1] * r1 + p2[1] * r2 + n[1] * j;
        const z = p0[2] * r0 + p1[2] * r1 + p2[2] * r2 + n[2] * j;

        // Swirl start position for ceremonial intro convergence
        const swirlAngle = rng() * Math.PI * 2;
        const swirlRad = 1.65 + rng() * 1.45;
        particles.push({
          x,
          y,
          z,
          sx: Math.cos(swirlAngle) * swirlRad,
          sy: (rng() - 0.5) * 1.6,
          sz: Math.sin(swirlAngle) * swirlRad,
          nx: n[0],
          ny: n[1],
          nz: n[2],
          size: 0.72 + rng() * 1.35,
          alpha: 0.38 + rng() * 0.48,
          phase: rng() * Math.PI * 2,
          speed: 1.0 + rng() * 2.4,
          colorIdx: pickColor('surface'),
          kind: 'surface',
          dist: Math.hypot(x, y, z) / 1.1,
          delay: rng() * 0.35,
        });
      }

      // Razor-sharp ridge diamond particles (40 ridges × 38 = 1,520 particles)
      const edgeCount = 38;
      for (let i = 0; i < edgeCount; i++) {
        const t = Math.pow(rng(), 0.78);
        const j = (rng() - 0.5) * 0.006;
        const x = p0[0] + (p2[0] - p0[0]) * t + j;
        const y = p0[1] + (p2[1] - p0[1]) * t + j;
        const z = p0[2] + (p2[2] - p0[2]) * t + j;
        const swirlAngle = rng() * Math.PI * 2;
        const swirlRad = 1.5 + rng() * 1.25;
        particles.push({
          x,
          y,
          z,
          sx: Math.cos(swirlAngle) * swirlRad,
          sy: (rng() - 0.5) * 1.4,
          sz: Math.sin(swirlAngle) * swirlRad,
          nx: dir[0],
          ny: dir[1],
          nz: dir[2],
          size: 1.0 + rng() * 1.55,
          alpha: 0.68 + rng() * 0.32,
          phase: rng() * Math.PI * 2,
          speed: 1.3 + rng() * 2.6,
          colorIdx: pickColor('ridge'),
          kind: 'ridge',
          dist: t,
          delay: rng() * 0.25,
        });
      }
    }

    // Diamond star cluster right at each razor spike apex
    for (let i = 0; i < 12; i++) {
      const sp = 0.015;
      const x = tip[0] + (rng() - 0.5) * sp;
      const y = tip[1] + (rng() - 0.5) * sp;
      const z = tip[2] + (rng() - 0.5) * sp;
      particles.push({
        x,
        y,
        z,
        sx: x * 2.2,
        sy: y * 2.2,
        sz: z * 2.2,
        nx: dir[0],
        ny: dir[1],
        nz: dir[2],
        size: 1.4 + rng() * 1.9,
        alpha: 0.88 + rng() * 0.12,
        phase: rng() * Math.PI * 2,
        speed: 1.8 + rng() * 2.5,
        colorIdx: pickColor('tip'),
        kind: 'tip',
        dist: 1,
        delay: 0.1 + rng() * 0.2,
      });
    }
  }

  // Luminous heart-of-the-star core cluster (200 particles)
  for (let i = 0; i < 200; i++) {
    const theta = rng() * Math.PI * 2;
    const phi = Math.acos(2 * rng() - 1);
    const rad = Math.pow(rng(), 0.55) * 0.26;
    const x = rad * Math.sin(phi) * Math.cos(theta);
    const y = rad * Math.sin(phi) * Math.sin(theta);
    const z = rad * Math.cos(phi);
    particles.push({
      x,
      y,
      z,
      sx: x * 4,
      sy: y * 4,
      sz: z * 4,
      nx: 0,
      ny: 0,
      nz: 1,
      size: 1.15 + rng() * 1.65,
      alpha: 0.55 + rng() * 0.45,
      phase: rng() * Math.PI * 2,
      speed: 1.1 + rng() * 1.8,
      colorIdx: rng() < 0.55 ? 0 : 1,
      kind: 'core',
      dist: 0,
      delay: 0,
    });
  }

  // Two delicate tilted 20th Anniversary orbital light ribbons (340 comet motes)
  for (let i = 0; i < 340; i++) {
    const ringIdx = i % 2;
    const angle = (i / 170) * Math.PI * 2 + rng() * 0.14;
    const rad = (ringIdx === 0 ? 1.24 : 1.38) + (rng() - 0.5) * 0.08;
    const tilt = ringIdx === 0 ? 0.36 : -0.44;
    const ox = Math.cos(angle) * rad;
    const oy = Math.sin(angle) * rad * Math.sin(tilt) + (rng() - 0.5) * 0.04;
    const oz = Math.sin(angle) * rad * Math.cos(tilt);

    particles.push({
      x: ox,
      y: oy,
      z: oz,
      sx: ox * 1.6,
      sy: oy * 1.6,
      sz: oz * 1.6,
      nx: 0,
      ny: 1,
      nz: 0,
      size: 0.62 + rng() * 1.15,
      alpha: 0.24 + rng() * 0.44,
      phase: angle,
      speed: ringIdx === 0 ? 0.22 : -0.17,
      colorIdx: i % 5,
      kind: 'orbit',
      orbitRad: rad,
      orbitTilt: tilt,
      dist: 1.2,
      delay: 0.25,
    });
  }

  // Soft cosmic dust field (120 distant twinkling stars)
  for (let i = 0; i < 120; i++) {
    const theta = rng() * Math.PI * 2;
    const phi = Math.acos(2 * rng() - 1);
    const rad = 1.2 + rng() * 0.65;
    const x = rad * Math.sin(phi) * Math.cos(theta);
    const y = rad * Math.sin(phi) * Math.sin(theta);
    const z = rad * Math.cos(phi);
    particles.push({
      x,
      y,
      z,
      sx: x,
      sy: y,
      sz: z,
      nx: 0,
      ny: 0,
      nz: 1,
      size: 0.55 + rng() * 1.1,
      alpha: 0.16 + rng() * 0.36,
      phase: rng() * Math.PI * 2,
      speed: 0.6 + rng() * 1.4,
      colorIdx: pickColor('surface'),
      kind: 'halo',
      dist: rad,
      delay: 0.3,
    });
  }

  return { faces, tips, particles };
}

/**
 * Pre-render crisp soft-glow starlight sprites for each theme.
 */
const spriteCache = new Map();
function getThemeSprites(themeKey) {
  if (spriteCache.has(themeKey)) return spriteCache.get(themeKey);
  const theme = TROPHY_THEMES[themeKey] || TROPHY_THEMES.aurora;

  const canvases = theme.sprites.map((stops) => {
    const size = 36;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const half = size / 2;
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, stops[0]);
    grad.addColorStop(0.22, stops[1]);
    grad.addColorStop(0.55, stops[2]);
    grad.addColorStop(1, stops[3]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    return c;
  });

  spriteCache.set(themeKey, canvases);
  return canvases;
}

/**
 * Draw an optical 4-point anamorphic cinema star-flare on a bright diamond spike tip.
 */
function drawOpticalFlare(ctx, x, y, radius, alpha, colorCore, colorAccent, angleOffset) {
  if (alpha <= 0.04 || radius <= 2) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angleOffset);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;

  // Soft outer prism halo
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 0.85);
  halo.addColorStop(0, colorCore);
  halo.addColorStop(0.32, colorAccent);
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.85, 0, Math.PI * 2);
  ctx.fill();

  // Horizontal & vertical razor light spikes
  const drawRay = (len, thick) => {
    const g = ctx.createLinearGradient(-len, 0, len, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.42, colorAccent);
    g.addColorStop(0.5, '#FFFFFF');
    g.addColorStop(0.58, colorAccent);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, len, thick, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  drawRay(radius * 1.65, Math.max(0.8, radius * 0.055));
  ctx.rotate(Math.PI / 2);
  drawRay(radius * 1.15, Math.max(0.7, radius * 0.048));

  ctx.restore();
}

let sharedGeometry = null;

export class ParticleTrophy {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.mode = options.mode || 'interactive'; // 'interactive' | 'loading'
    this.themeKey = options.theme || 'aurora';
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!sharedGeometry) sharedGeometry = buildRealTrophyGeometry();

    this.faces = sharedGeometry.faces;
    this.tips = sharedGeometry.tips;
    this.particles = sharedGeometry.particles;
    this.sprites = getThemeSprites(this.themeKey);

    // Iconic MAD STARS front-3/4 hero pose (showcasing upper V, standing legs, double-wing blades, & front '+' hub)
    this.rotX = 0.20;
    this.rotY = -0.22;
    this.userDragged = false;
    this.targetOffsetX = 0;
    this.targetOffsetY = 0;
    this.currentOffsetX = 0;
    this.currentOffsetY = 0;
    this.dragVelX = 0;
    this.dragVelY = 0;
    this.isDragging = false;
    this.lastPointer = null;

    // Local cursor coordinates inside canvas for magnetic starlight shimmer interaction
    this.hoverX = -9999;
    this.hoverY = -9999;
    this.hoverActive = false;

    this.rafId = null;
    this.startTime = performance.now();
    this.introStart = this.startTime;
    this.width = 440;
    this.height = 440;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this._onPointerMoveWindow = this._handleWindowPointerMove.bind(this);
    this._onPointerDown = this._handlePointerDown.bind(this);
    this._onPointerMoveDrag = this._handlePointerMoveDrag.bind(this);
    this._onPointerUp = this._handlePointerUp.bind(this);
    this._onPointerLeave = () => {
      this.hoverActive = false;
    };
    this._onResize = this._resize.bind(this);
    this._loop = this._renderFrame.bind(this);

    this._bindEvents();
    this._resize();
    this.start();
  }

  setTheme(themeKey) {
    if (!TROPHY_THEMES[themeKey]) return;
    this.themeKey = themeKey;
    this.sprites = getThemeSprites(themeKey);
    // Subtle celebratory shimmer burst when switching 20th finishes
    this.themeFlashTime = performance.now();
  }

  replayIntro() {
    this.introStart = performance.now();
  }

  setMode(mode) {
    this.mode = mode;
  }

  _bindEvents() {
    window.addEventListener('resize', this._onResize, { passive: true });
    if (this.mode === 'interactive') {
      window.addEventListener('pointermove', this._onPointerMoveWindow, { passive: true });
      this.canvas.addEventListener('pointerdown', this._onPointerDown);
      this.canvas.addEventListener('pointerleave', this._onPointerLeave);
      window.addEventListener('pointermove', this._onPointerMoveDrag, { passive: true });
      window.addEventListener('pointerup', this._onPointerUp, { passive: true });
    }
  }

  _resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.width = rect.width;
    this.height = rect.height;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
  }

  _handleWindowPointerMove(e) {
    if (this.mode !== 'interactive') return;
    const rect = this.canvas.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;
    if (lx >= 0 && lx <= rect.width && ly >= 0 && ly <= rect.height) {
      this.hoverX = lx;
      this.hoverY = ly;
      this.hoverActive = true;
    } else {
      this.hoverActive = false;
    }

    if (this.isDragging) return;
    const nx = (e.clientX / window.innerWidth) * 2 - 1;
    const ny = (e.clientY / window.innerHeight) * 2 - 1;
    this.targetOffsetY = nx * 0.68;
    this.targetOffsetX = ny * 0.42;
  }

  _handlePointerDown(e) {
    if (this.mode !== 'interactive') return;
    this.isDragging = true;
    this.userDragged = true;
    this.lastPointer = { x: e.clientX, y: e.clientY };
    this.canvas.style.cursor = 'grabbing';
  }

  _handlePointerMoveDrag(e) {
    if (!this.isDragging || !this.lastPointer) return;
    const dx = e.clientX - this.lastPointer.x;
    const dy = e.clientY - this.lastPointer.y;
    this.dragVelY = dx * 0.0085;
    this.dragVelX = dy * 0.0085;
    this.rotY += this.dragVelY;
    this.rotX += this.dragVelX;
    this.lastPointer = { x: e.clientX, y: e.clientY };
  }

  _handlePointerUp() {
    if (!this.isDragging) return;
    this.isDragging = false;
    this.lastPointer = null;
    this.canvas.style.cursor = 'grab';
  }

  start() {
    if (this.rafId !== null) return;
    this.rafId = requestAnimationFrame(this._loop);
  }

  stop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  destroy() {
    this.stop();
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('pointermove', this._onPointerMoveWindow);
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas.removeEventListener('pointerleave', this._onPointerLeave);
    window.removeEventListener('pointermove', this._onPointerMoveDrag);
    window.removeEventListener('pointerup', this._onPointerUp);
  }

  _renderFrame(now) {
    this.rafId = requestAnimationFrame(this._loop);

    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    if (Math.abs(rect.width - this.width) > 2 || Math.abs(rect.height - this.height) > 2) {
      this._resize();
    }

    const t = (now - this.startTime) * 0.001;
    const introElapsed = this.reducedMotion ? 5 : (now - this.introStart) * 0.001;
    const theme = TROPHY_THEMES[this.themeKey] || TROPHY_THEMES.aurora;
    const themeFlash = this.themeFlashTime ? Math.max(0, 1 - (now - this.themeFlashTime) / 650) : 0;

    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Rotation kinematics
    const motionFactor = this.reducedMotion ? 0.14 : 1;
    if (this.mode === 'loading') {
      this.rotY += 0.018 * motionFactor;
      this.rotX = 0.20 + Math.sin(t * 1.15) * 0.12 * motionFactor;
    } else {
      if (!this.isDragging) {
        if (this.userDragged) {
          this.rotY += (0.0028 + this.dragVelY) * motionFactor;
          this.rotX += this.dragVelX * motionFactor;
        } else {
          // Stately sculptural showcase sway around the iconic front-3/4 MAD STARS trophy angle
          this.rotY = Math.sin(t * 0.42 - 0.5) * 0.44 * motionFactor;
        }
        this.dragVelX *= 0.94;
        this.dragVelY *= 0.94;
        this.rotX += (0.19 - this.rotX) * 0.018;
      }
      this.currentOffsetX += (this.targetOffsetX - this.currentOffsetX) * 0.068;
      this.currentOffsetY += (this.targetOffsetY - this.currentOffsetY) * 0.068;
    }

    const rx = this.rotX + (this.mode === 'interactive' ? this.currentOffsetX : 0);
    const ry = this.rotY + (this.mode === 'interactive' ? this.currentOffsetY : 0);
    const rz = Math.sin(t * 0.42) * 0.032 * motionFactor;

    const cx = w * 0.5;
    const cy = h * 0.47; // Slight upward lift so the glowing light-plinth horizon frames cleanly below
    const minDim = Math.min(w, h);
    const scale = minDim * 0.365;
    const camDist = 3.35;

    const sx = Math.sin(rx), cxr = Math.cos(rx);
    const sy = Math.sin(ry), cyr = Math.cos(ry);
    const sz = Math.sin(rz), czr = Math.cos(rz);

    const rot = (x, y, z) => {
      const x1 = x * cyr + z * sy;
      const z1 = -x * sy + z * cyr;
      const y2 = y * cxr - z1 * sx;
      const z2 = y * sx + z1 * cxr;
      const x3 = x1 * czr - y2 * sz;
      const y3 = x1 * sz + y2 * czr;
      return [x3, y3, z2];
    };

    // 1. Volumetric Chromatic 20th Anniversary Aura + Subtle Rotating Prism Light Shafts
    const auraR = minDim * (0.46 + Math.sin(t * 1.6) * 0.018 + themeFlash * 0.05);
    const aura = ctx.createRadialGradient(cx, cy, minDim * 0.02, cx, cy, auraR);
    aura.addColorStop(0, theme.auraInner);
    aura.addColorStop(0.42, theme.auraMid);
    aura.addColorStop(0.76, theme.auraOuter);
    aura.addColorStop(1, 'rgba(7, 6, 13, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    // Subtle volumetric diagonal light rays radiating behind the trophy
    if (!this.reducedMotion) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.07);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        const rayLen = minDim * (0.46 + 0.04 * Math.sin(t * 1.1 + i));
        const rayGrad = ctx.createLinearGradient(0, 0, rayLen, 0);
        rayGrad.addColorStop(0, 'rgba(255, 255, 255, 0.048)');
        rayGrad.addColorStop(0.45, theme.auraMid);
        rayGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(rayLen, -minDim * 0.055);
        ctx.lineTo(rayLen, minDim * 0.055);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. Ethereal Glowing Light-Plinth Horizon Ring (homage to the official mirror black plinth!)
    const plinthY = cy + scale * 1.07;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const plinthGlow = ctx.createRadialGradient(cx, plinthY, 2, cx, plinthY, scale * 0.96);
    plinthGlow.addColorStop(0, theme.auraInner);
    plinthGlow.addColorStop(0.5, theme.auraMid);
    plinthGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.translate(cx, plinthY);
    ctx.scale(1, 0.22);
    ctx.fillStyle = plinthGlow;
    ctx.beginPath();
    ctx.arc(0, 0, scale * 0.96, 0, Math.PI * 2);
    ctx.fill();

    // Fine concentric architectural halo rings
    ctx.strokeStyle = theme.ringColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, scale * 0.62, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, scale * (0.86 + Math.sin(t * 1.2) * 0.02), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.restore();

    // 3. Sculpted Faceted Metallic-Crystal Inner Core (Blinn-Phong Specular Sweeping Light!)
    const introCoreAlpha = Math.min(1, Math.max(0, (introElapsed - 0.35) / 0.85));
    const keyLight = normalize([Math.cos(t * 0.65) * 0.65, -0.55, 0.78]);
    const rimLight = normalize([-0.65, 0.42, 0.62]);

    if (introCoreAlpha > 0.02) {
      const projectedFaces = [];
      for (let i = 0; i < this.faces.length; i++) {
        const f = this.faces[i];
        const n = rot(f.normal[0], f.normal[1], f.normal[2]);
        if (n[2] < -0.15) continue;
        const v0 = rot(f.verts[0][0], f.verts[0][1], f.verts[0][2]);
        const v1 = rot(f.verts[1][0], f.verts[1][1], f.verts[1][2]);
        const v2 = rot(f.verts[2][0], f.verts[2][1], f.verts[2][2]);
        const avgZ = (v0[2] + v1[2] + v2[2]) / 3;
        projectedFaces.push({ v0, v1, v2, n, avgZ });
      }
      projectedFaces.sort((a, b) => a.avgZ - b.avgZ);

      ctx.save();
      for (let i = 0; i < projectedFaces.length; i++) {
        const pf = projectedFaces[i];
        const p0 = camDist / (camDist - pf.v0[2]);
        const p1 = camDist / (camDist - pf.v1[2]);
        const p2 = camDist / (camDist - pf.v2[2]);

        const diff = Math.max(0, dot(pf.n, keyLight));
        const rim = Math.max(0, dot(pf.n, rimLight));
        const spec = Math.pow(diff, 7) * 0.72 + themeFlash * 0.45;

        const r = Math.min(255, Math.round(theme.coreBase[0] + diff * theme.coreLit[0] + spec * theme.coreSpec[0]));
        const g = Math.min(255, Math.round(theme.coreBase[1] + diff * theme.coreLit[1] + spec * theme.coreSpec[1]));
        const b = Math.min(255, Math.round(theme.coreBase[2] + diff * theme.coreLit[2] + spec * theme.coreSpec[2]));

        ctx.beginPath();
        ctx.moveTo(cx + pf.v0[0] * scale * p0, cy + pf.v0[1] * scale * p0);
        ctx.lineTo(cx + pf.v1[0] * scale * p1, cy + pf.v1[1] * scale * p1);
        ctx.lineTo(cx + pf.v2[0] * scale * p2, cy + pf.v2[1] * scale * p2);
        ctx.closePath();

        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(0.44 * introCoreAlpha).toFixed(3)})`;
        ctx.fill();

        const edgeAlpha = (0.09 + diff * 0.22 + rim * 0.14 + spec * 0.35) * introCoreAlpha;
        ctx.strokeStyle = `rgba(${theme.edgeStroke[0]}, ${theme.edgeStroke[1]}, ${theme.edgeStroke[2]}, ${Math.min(0.85, edgeAlpha).toFixed(3)})`;
        ctx.lineWidth = 0.85;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Project & Depth-Sort All 5,000+ Shimmering Participant Starlight Particles
    const projected = new Array(this.particles.length);
    const pulseWave = this.mode === 'loading' ? (t * 1.45) % 1.45 : -1;

    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      let px = pt.x;
      let py = pt.y;
      let pz = pt.z;

      if (pt.kind === 'orbit') {
        // Slowly orbit 20th Anniversary cosmic dust ribbons
        const a = pt.phase + t * pt.speed * motionFactor;
        px = Math.cos(a) * pt.orbitRad;
        py = Math.sin(a) * pt.orbitRad * Math.sin(pt.orbitTilt);
        pz = Math.sin(a) * pt.orbitRad * Math.cos(pt.orbitTilt);
      } else if (pt.kind === 'halo') {
        const drift = Math.sin(t * 0.55 + pt.phase) * 0.04;
        px *= 1 + drift;
        py *= 1 + drift;
        pz *= 1 + drift;
      }

      // Ceremonial galaxy-to-trophy assembly convergence on initial load
      if (introElapsed < 1.8 && pt.kind !== 'halo') {
        const raw = Math.max(0, Math.min(1, (introElapsed - pt.delay) / 1.15));
        const ease = 1 - Math.pow(1 - raw, 3.4);
        px = pt.sx + (px - pt.sx) * ease;
        py = pt.sy + (py - pt.sy) * ease;
        pz = pt.sz + (pz - pt.sz) * ease;
      }

      const [rxp, ryp, rzp] = rot(px, py, pz);
      const persp = camDist / (camDist - rzp);
      let sx2 = cx + rxp * scale * persp;
      let sy2 = cy + ryp * scale * persp;

      // Interactive cursor magnetic light-ripple (particles near pointer glow & breathe!)
      let cursorBoost = 1;
      if (this.hoverActive && this.mode === 'interactive') {
        const dx = sx2 - this.hoverX;
        const dy = sy2 - this.hoverY;
        const distSq = dx * dx + dy * dy;
        const interactR = minDim * 0.22;
        if (distSq < interactR * interactR && distSq > 1) {
          const d = Math.sqrt(distSq);
          const falloff = 1 - d / interactR;
          const push = falloff * falloff * 11;
          sx2 += (dx / d) * push;
          sy2 += (dy / d) * push;
          cursorBoost = 1 + falloff * 1.45;
        }
      }

      // Dynamic specular illumination on facet particles
      let specBoost = 1;
      if (pt.kind === 'surface' || pt.kind === 'ridge') {
        const [rnx, rny, rnz] = rot(pt.nx, pt.ny, pt.nz);
        const lit = Math.max(0, rnx * keyLight[0] + rny * keyLight[1] + rnz * keyLight[2]);
        specBoost = 0.72 + lit * 0.78;
      }

      const depthNorm = Math.max(0, Math.min(1, (rzp + 1.2) / 2.4));
      const twinkle = this.reducedMotion
        ? 0.92
        : 0.64 + 0.36 * Math.sin(t * pt.speed + pt.phase);

      let loadingBoost = 1;
      if (this.mode === 'loading' && pt.kind !== 'halo' && pt.kind !== 'orbit') {
        const waveDist = Math.abs((1 - pt.dist) - pulseWave);
        if (waveDist < 0.24) {
          loadingBoost = 1 + (0.24 - waveDist) * 2.5;
        }
      }

      const drawSize =
        pt.size *
        persp *
        (0.62 + depthNorm * 0.56) *
        (minDim / 410) *
        (cursorBoost > 1 ? 1 + (cursorBoost - 1) * 0.35 : 1) *
        (loadingBoost > 1 ? 1.15 : 1);

      const drawAlpha = Math.min(
        1,
        pt.alpha *
          (0.2 + depthNorm * 0.88) *
          twinkle *
          specBoost *
          cursorBoost *
          loadingBoost *
          (1 + themeFlash * 0.6)
      );

      projected[i] = {
        x: sx2,
        y: sy2,
        z: rzp,
        size: drawSize,
        alpha: drawAlpha,
        colorIdx: cursorBoost > 1.55 ? 0 : pt.colorIdx,
      };
    }

    projected.sort((a, b) => a.z - b.z);

    // 5. Additive Starlight Particle Pass
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < projected.length; i++) {
      const p = projected[i];
      if (p.alpha < 0.03) continue;
      const sprite = this.sprites[p.colorIdx];
      const s = p.size * 3.15;
      ctx.globalAlpha = p.alpha;
      ctx.drawImage(sprite, p.x - s * 0.5, p.y - s * 0.5, s, s);
    }
    ctx.restore();

    // 6. Optical 4-Point Anamorphic Diamond Star-Flares on Front-Facing Spike Tips!
    if (introElapsed > 0.9) {
      const flareFade = Math.min(1, (introElapsed - 0.9) / 0.6);
      for (let i = 0; i < this.tips.length; i++) {
        const tp = this.tips[i];
        const [tx, ty, tz] = rot(tp.pos[0], tp.pos[1], tp.pos[2]);
        if (tz < -0.15) continue; // Only glint on front/mid-facing tips
        const persp = camDist / (camDist - tz);
        const fx = cx + tx * scale * persp;
        const fy = cy + ty * scale * persp;
        const shimmer = 0.52 + 0.48 * Math.sin(t * 2.4 + i * 1.7);
        const depthPower = Math.max(0, (tz + 0.15) / 1.2);
        const radius = minDim * (0.042 + depthPower * 0.038) * (0.8 + shimmer * 0.35);
        const alpha = Math.min(0.95, (0.28 + depthPower * 0.62) * shimmer * flareFade);
        drawOpticalFlare(
          ctx,
          fx,
          fy,
          radius,
          alpha,
          theme.flareColor,
          theme.flareAccent,
          t * 0.18 + i * 0.5
        );
      }
    }
  }
}
