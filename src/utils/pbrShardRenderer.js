/**
 * MAD STARS 20th Anniversary — Physically-Based Studio 3D Star Shard Renderer
 *
 * Renders a hyper-realistic, CNC-machined satin-brushed obsidian-titanium MAD STARS
 * trophy star shard directly at 1080px card resolution using per-pixel PBR shading:
 *
 *  - True 3D ray-plane geometry with machined chamfered edge bevels (interpolated normals)
 *  - Anisotropic satin-brushed titanium micro-grain aligned to each facet's machining axis
 *  - Virtual luxury studio HDRI environment map (overhead softbox, champagne-gold 20th kicker,
 *    amethyst/cyan fill strips, and high-contrast negative-fill flags)
 *  - Cook-Torrance / GGX specular highlights + anodized Fresnel thin-film iridescence
 *  - True perspective-correct homography + normal-mapped V-groove laser engraving
 *    (real recessed micro-shadow, lower-lip metallic catchlight, and frosted laser-etched silver floor)
 */

// ── Vector & Math Utilities ──────────────────────────────────────────────────
function sub3(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}
function dot3(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function norm3(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}
function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Signed distance from 2D point (px, py) to segment (ax, ay)-(bx, by).
 */
function distToSeg2D(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const c1 = vx * wx + vy * wy;
  if (c1 <= 0) return Math.hypot(px - ax, py - ay);
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return Math.hypot(px - bx, py - by);
  const t = c1 / c2;
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

/**
 * Compute barycentric coordinates (w0, w1, w2) of point (px, py) in triangle (p0, p1, p2).
 */
function barycentric2D(px, py, p0, p1, p2) {
  const v0x = p1[0] - p0[0];
  const v0y = p1[1] - p0[1];
  const v1x = p2[0] - p0[0];
  const v1y = p2[1] - p0[1];
  const v2x = px - p0[0];
  const v2y = py - p0[1];
  const denom = v0x * v1y - v1x * v0y;
  if (Math.abs(denom) < 1e-8) return null;
  const inv = 1 / denom;
  const v = (v2x * v1y - v1x * v2y) * inv;
  const w = (v0x * v2y - v2x * v0y) * inv;
  const u = 1 - v - w;
  return [u, v, w];
}

/**
 * Solve 3x3 projective homography H mapping 2D quad [q0, q1, q2, q3] -> unit square [0..1, 0..1].
 * Given screen (x, y), returns exact perspective-correct (u, v) in [0, 1] x [0, 1].
 */
function createQuadToUnitHomography(q0, q1, q2, q3) {
  // First compute unit square -> quad projective matrix M, then invert M.
  // Unit corners: (0,0)->q0, (1,0)->q1, (1,1)->q2, (0,1)->q3
  const x0 = q0[0], y0 = q0[1];
  const x1 = q1[0], y1 = q1[1];
  const x2 = q2[0], y2 = q2[1];
  const x3 = q3[0], y3 = q3[1];

  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const dy3 = y0 - y1 + y2 - y3;

  const det = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (dx3 * dy2 - dx2 * dy3) / det;
  const h = (dx1 * dy3 - dx3 * dy1) / det;

  const a = x1 - x0 + g * x1;
  const b = x3 - x0 + h * x3;
  const c = x0;
  const d = y1 - y0 + g * y1;
  const e = y3 - y0 + h * y3;
  const f = y0;

  // Invert 3x3 matrix [[a,b,c],[d,e,f],[g,h,1]]
  const A = e - f * h;
  const B = c * h - b;
  const C = b * f - c * e;
  const D = f * g - d;
  const E = a - c * g;
  const F = c * d - a * f;
  const G = d * h - e * g;
  const H = b * g - a * h;
  const I = a * e - b * d;

  return (x, y) => {
    const w = G * x + H * y + I;
    if (Math.abs(w) < 1e-9) return [-1, -1];
    return [(A * x + B * y + C) / w, (D * x + E * y + F) / w];
  };
}

/**
 * Rasterize text into a smooth anti-aliased heightmap (Float32Array in [0..1])
 * for physically-based bump/normal-mapped laser engraving!
 */
function createEngravingHeightmap(text, {
  width = 1200,
  height = 220,
  maxFontSize = 86,
  minFontSize = 30,
  fontWeight = 600,
  letterSpacing = 0.035,
} = {}) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');

  const fontFamily = '"Outfit", "Plus Jakarta Sans", -apple-system, sans-serif';
  const safeW = width * 0.90;
  let fontSize = maxFontSize;

  while (fontSize > minFontSize) {
    ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
    const m = ctx.measureText(text).width + text.length * fontSize * letterSpacing;
    if (m <= safeW) break;
    fontSize -= 2;
  }

  ctx.clearRect(0, 0, width, height);
  ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';

  // Render character-by-character with refined tracking for museum-grade engraving spacing
  let cursorX = width * 0.04;
  const centerY = height * 0.52;
  const extraTrack = fontSize * letterSpacing;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    ctx.fillText(ch, cursorX, centerY);
    cursorX += ctx.measureText(ch).width + extraTrack;
  }

  const raw = ctx.getImageData(0, 0, width, height).data;
  const alpha = new Float32Array(width * height);
  for (let i = 0; i < width * height; i++) {
    alpha[i] = raw[i * 4 + 3] / 255;
  }

  // Light 1px separable bevel blur creates a crisp, realistic V-groove chamfer slope on every letter edge
  const bevel = new Float32Array(width * height);
  const tmp = new Float32Array(width * height);

  // Horizontal pass
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      tmp[row + x] = alpha[row + x - 1] * 0.22 + alpha[row + x] * 0.56 + alpha[row + x + 1] * 0.22;
    }
  }
  // Vertical pass
  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      bevel[row + x] = tmp[row - width + x] * 0.22 + tmp[row + x] * 0.56 + tmp[row + width + x] * 0.22;
    }
  }

  return { width, height, alpha, bevel };
}

/**
 * Sample bilinear height & gradient (dh/du, dh/dv) from an engraving heightmap.
 */
function sampleHeightmap(hm, u, v) {
  if (u <= 0.002 || u >= 0.998 || v <= 0.002 || v >= 0.998) {
    return [0, 0, 0, 0];
  }
  const fx = u * (hm.width - 2);
  const fy = v * (hm.height - 2);
  const x0 = fx | 0;
  const y0 = fy | 0;
  const tx = fx - x0;
  const ty = fy - y0;
  const w = hm.width;
  const idx = y0 * w + x0;

  // Bilinear crisp alpha (mask)
  const a00 = hm.alpha[idx];
  const a10 = hm.alpha[idx + 1];
  const a01 = hm.alpha[idx + w];
  const a11 = hm.alpha[idx + w + 1];
  const mask = (a00 * (1 - tx) + a10 * tx) * (1 - ty) + (a01 * (1 - tx) + a11 * tx) * ty;

  // Bilinear beveled height + central-difference slope for V-groove normal tilt
  const b00 = hm.bevel[idx];
  const b10 = hm.bevel[idx + 1];
  const b01 = hm.bevel[idx + w];
  const b11 = hm.bevel[idx + w + 1];
  const h = (b00 * (1 - tx) + b10 * tx) * (1 - ty) + (b01 * (1 - tx) + b11 * tx) * ty;

  if (mask < 0.01 && h < 0.01) return [0, 0, 0, 0];

  const xm = Math.max(0, x0 - 1);
  const xp = Math.min(w - 1, x0 + 2);
  const ym = Math.max(0, y0 - 1);
  const yp = Math.min(hm.height - 1, y0 + 2);

  const gx = hm.bevel[y0 * w + xp] - hm.bevel[y0 * w + xm];
  const gy = hm.bevel[yp * w + x0] - hm.bevel[ym * w + x0];

  return [mask, h, gx, gy];
}

/**
 * Deterministic brushed-metal anisotropic micro-grain noise.
 */
function brushedNoise(along, across) {
  // Fine elongated brush strokes parallel to `along`, varying sharply across `across`
  const a = Math.sin(across * 1.45 + Math.sin(across * 0.37) * 3.1);
  const b = Math.sin(across * 3.8 + along * 0.018);
  const c = Math.sin(across * 7.2 - along * 0.012);
  return a * 0.45 + b * 0.35 + c * 0.20;
}

/**
 * Virtual Luxury Product Photography Studio HDRI Environment Map.
 * Given a unit reflection vector R = [rx, ry, rz] (canvas coords: +Y down, +Z toward camera),
 * returns studio incident radiance [r, g, b] in HDR range (0..3.5).
 */
function sampleStudioHDRI(rx, ry, rz, darkMode) {
  // Deep high-contrast darkroom studio tent (creates luxury obsidian metal depth!)
  let r = 0.032;
  let g = 0.028;
  let b = 0.056;

  // 1. Primary Overhead Architectural Softbox (crisp satin-titanium sheen across upper facet)
  const sb1Dot = rx * -0.22 + ry * -0.82 + rz * 0.52;
  if (sb1Dot > 0.42) {
    const soft = smoothstep(0.42, 0.90, sb1Dot);
    const hot = Math.pow(smoothstep(0.68, 0.97, sb1Dot), 2.8);
    const val = soft * 0.72 + hot * 1.95;
    r += val * 0.98;
    g += val * 0.95;
    b += val * 1.04;
  }

  // 2. Warm 20th-Anniversary Champagne-Silver Strip Kicker (makes machined chamfered ridges gleam!)
  const sb2Dot = rx * 0.58 + ry * -0.45 + rz * 0.68;
  if (sb2Dot > 0.55) {
    const strip = Math.pow(smoothstep(0.55, 0.98, sb2Dot), 3.0) * 2.15;
    r += strip * 1.12;
    g += strip * 1.00;
    b += strip * 0.94;
  }

  // 3. Subtle Deep-Amethyst Velvet Bounce Card on Lower Facet (rich obsidian-plum, never flat plastic purple)
  const sb3Dot = rx * 0.18 + ry * 0.68 + rz * 0.71;
  if (sb3Dot > 0.30) {
    const bounce = smoothstep(0.30, 0.94, sb3Dot) * (darkMode ? 0.52 : 0.42);
    r += bounce * 0.34;
    g += bounce * 0.24;
    b += bounce * 0.62;
  }

  // 4. Razor Studio Horizon Reflection Line (classic luxury dark metal reflection band)
  const horizon = Math.exp(-Math.pow((ry - 0.04) * 8.5, 2)) * clamp(rz * 0.7 + 0.45, 0, 1);
  r += horizon * 0.46;
  g += horizon * 0.42;
  b += horizon * 0.64;

  // 5. Left Obsidian Rim Fill
  const leftFill = smoothstep(0.28, 0.92, -rx * 0.80 + rz * 0.60) * 0.32;
  r += leftFill * 0.40;
  g += leftFill * 0.30;
  b += leftFill * 0.65;

  return [r, g, b];
}

function lerp2(p0, p1, t) {
  return [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t];
}

/**
 * Draw the hyper-realistic PBR 3D studio star shard + normal-mapped laser engravings onto target ctx.
 */
export function drawPbrStarShard(ctx, participantName, {
  yOffset = 0,
  darkMode = false,
  accentColor = '#8B5CF6',
} = {}) {
  // Exact 2D projected vertices matching the card layout
  const A = [104, 790 + yOffset];  // Upper-left corner
  const B = [234, 932 + yOffset];  // Front-center ridge base
  const C = [226, 1122 + yOffset]; // Lower-left corner
  const P = [982, 676 + yOffset];  // Razor-sharp right-up apex

  // Corresponding true 3D surface normals of the three precision-machined triangular facets
  // (Canvas coords: +X right, +Y down, +Z toward viewer)
  const N_UPPER = norm3([-0.14, -0.78, 0.61]); // Tilted up toward overhead studio softbox
  const N_LOWER = norm3([0.22, 0.62, 0.75]);   // Tilted slightly down-front catching violet bounce
  const N_BASE  = norm3([-0.82, 0.24, 0.52]);  // Angled left end-face

  // ── 1. Multi-Layer Physically-Weighted Studio Contact & Penumbra Shadow ──
  ctx.save();
  if (darkMode) {
    // Rich luminous spectral aura behind the obsidian shard on dark AI cards
    ctx.filter = 'blur(48px)';
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.moveTo(A[0] + 12, A[1] + 14);
    ctx.lineTo(P[0] - 4, P[1] + 8);
    ctx.lineTo(C[0] + 18, C[1] + 14);
    ctx.closePath();
    ctx.fill();

    // Secondary warm champagne halo near tip
    ctx.filter = 'blur(26px)';
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = '#E9D5FF';
    ctx.beginPath();
    ctx.moveTo(B[0] + 40, B[1] + 4);
    ctx.lineTo(P[0], P[1]);
    ctx.lineTo(C[0] + 60, C[1] - 10);
    ctx.closePath();
    ctx.fill();
  } else {
    // Wide soft ambient penumbra cast on gallery-white paper
    ctx.filter = 'blur(34px)';
    ctx.fillStyle = 'rgba(20, 12, 42, 0.22)';
    ctx.beginPath();
    ctx.moveTo(A[0] + 24, A[1] + 40);
    ctx.lineTo(P[0] - 14, P[1] + 42);
    ctx.lineTo(C[0] + 26, C[1] + 34);
    ctx.closePath();
    ctx.fill();

    // Tight crisp ambient-occlusion contact shadow directly under base & lower edge
    ctx.filter = 'blur(11px)';
    ctx.fillStyle = 'rgba(14, 8, 30, 0.28)';
    ctx.beginPath();
    ctx.moveTo(B[0] + 10, B[1] + 20);
    ctx.lineTo(P[0] - 10, P[1] + 16);
    ctx.lineTo(C[0] + 6, C[1] + 14);
    ctx.closePath();
    ctx.fill();

    // Subtle purple-tinted reflective metallic light bounce on the white studio floor
    ctx.filter = 'blur(22px)';
    ctx.fillStyle = 'rgba(124, 82, 232, 0.11)';
    ctx.beginPath();
    ctx.moveTo(C[0] + 40, C[1] + 22);
    ctx.lineTo(P[0] - 40, P[1] + 30);
    ctx.lineTo(C[0] + 140, C[1] + 38);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // ── 2. Prepare Perspective-Correct Homographies & High-Res Engraving Heightmaps ──
  // Upper Facet Name Engraving Quad (kept in the prime wide zone so even long names read crisply!)
  const uTop0 = lerp2(A, P, 0.055);
  const uTop1 = lerp2(A, P, 0.58);
  const uBot0 = lerp2(B, P, 0.055);
  const uBot1 = lerp2(B, P, 0.58);

  const nameQuad = [
    lerp2(uTop0, uBot0, 0.18), // tl
    lerp2(uTop1, uBot1, 0.18), // tr
    lerp2(uTop1, uBot1, 0.82), // br
    lerp2(uTop0, uBot0, 0.82), // bl
  ];

  // Lower Facet Fixed "MAD STARS 20th" Quad (strictly inside triangle B-P-C)
  const lTop0 = lerp2(B, P, 0.075);
  const lTop1 = lerp2(B, P, 0.56);
  const lBot0 = lerp2(C, P, 0.075);
  const lBot1 = lerp2(C, P, 0.56);

  const fixedQuad = [
    lerp2(lTop0, lBot0, 0.22),
    lerp2(lTop1, lBot1, 0.22),
    lerp2(lTop1, lBot1, 0.72),
    lerp2(lTop0, lBot0, 0.72),
  ];

  const nameToUV = createQuadToUnitHomography(nameQuad[0], nameQuad[1], nameQuad[2], nameQuad[3]);
  const fixedToUV = createQuadToUnitHomography(fixedQuad[0], fixedQuad[1], fixedQuad[2], fixedQuad[3]);

  const nameHM = createEngravingHeightmap(participantName, {
    width: 1280,
    height: 220,
    maxFontSize: 88,
    minFontSize: 30,
    fontWeight: 600,
    letterSpacing: 0.03,
  });

  const fixedHM = createEngravingHeightmap('MAD STARS 20th', {
    width: 960,
    height: 190,
    maxFontSize: 66,
    minFontSize: 38,
    fontWeight: 500,
    letterSpacing: 0.04,
  });

  // ── 3. Per-Pixel PBR Studio Shading into Offscreen ImageData ──
  const minX = Math.floor(Math.min(A[0], B[0], C[0], P[0])) - 4;
  const maxX = Math.ceil(Math.max(A[0], B[0], C[0], P[0])) + 4;
  const minY = Math.floor(Math.min(A[1], B[1], C[1], P[1])) - 4;
  const maxY = Math.ceil(Math.max(A[1], B[1], C[1], P[1])) + 4;
  const bw = maxX - minX;
  const bh = maxY - minY;

  const off = document.createElement('canvas');
  off.width = bw;
  off.height = bh;
  const octx = off.getContext('2d');
  const imgData = octx.createImageData(bw, bh);
  const data = imgData.data;

  // Spine unit vector for anisotropic brush grain alignment
  const spineVec = [P[0] - B[0], P[1] - B[1]];
  const spineLen = Math.hypot(spineVec[0], spineVec[1]) || 1;
  const sx = spineVec[0] / spineLen;
  const sy = spineVec[1] / spineLen;

  // Base face grain direction (vertical-diagonal)
  const baseVec = [C[0] - A[0], C[1] - A[1]];
  const baseLen = Math.hypot(baseVec[0], baseVec[1]) || 1;
  const bx = baseVec[0] / baseLen;
  const by = baseVec[1] / baseLen;

  // Primary directional studio key light (used for crisp V-groove laser engraving relief!)
  const keyLight = norm3([-0.24, -0.78, 0.58]);
  const rimLight = norm3([0.64, -0.34, 0.69]);

  // Machined chamfer bevel width in pixels
  const BEVEL_RIDGE = 5.5;
  const BEVEL_OUTER = 3.2;

  for (let py = 0; py < bh; py++) {
    const wy = minY + py;
    const rowOffset = py * bw * 4;

    for (let px = 0; px < bw; px++) {
      const wx = minX + px;

      // Test which of the 3 shard facets contains (wx, wy)
      let facet = 0; // 1 = upper (A-P-B), 2 = lower (B-P-C), 3 = base (A-B-C)
      let bary = barycentric2D(wx, wy, A, P, B);
      if (bary && bary[0] >= -0.002 && bary[1] >= -0.002 && bary[2] >= -0.002) {
        facet = 1;
      } else {
        bary = barycentric2D(wx, wy, B, P, C);
        if (bary && bary[0] >= -0.002 && bary[1] >= -0.002 && bary[2] >= -0.002) {
          facet = 2;
        } else {
          bary = barycentric2D(wx, wy, A, B, C);
          if (bary && bary[0] >= -0.002 && bary[1] >= -0.002 && bary[2] >= -0.002) {
            facet = 3;
          }
        }
      }

      if (facet === 0) continue;

      // Compute smooth sub-pixel anti-aliasing along outer silhouette edges
      let coverage = 1;
      let nx, ny, nz;
      let grain = 0;
      let engraveMask = 0;
      let engraveHeight = 0;
      let engraveGx = 0;
      let engraveGy = 0;

      // Distance along shard spine (0 at left base -> 1 at sharp apex P)
      const along = (wx - B[0]) * sx + (wy - B[1]) * sy;
      const across = -(wx - B[0]) * sy + (wy - B[1]) * sx;
      const tApex = clamp(along / spineLen, 0, 1);

      if (facet === 1) {
        // UPPER FACET (A - P - B)
        nx = N_UPPER[0];
        ny = N_UPPER[1];
        nz = N_UPPER[2];

        // Subtle curved sheen bias across the long plane (like micro-crowned luxury watch metal)
        nx += (tApex - 0.42) * 0.16;
        ny += (across / 160) * 0.08;

        // Smooth chamfered bevel interpolation along center spine B-P (blends toward N_LOWER!)
        const dSpine = distToSeg2D(wx, wy, B[0], B[1], P[0], P[1]);
        if (dSpine < BEVEL_RIDGE) {
          const blend = (1 - dSpine / BEVEL_RIDGE) * 0.52;
          nx = nx * (1 - blend) + N_LOWER[0] * blend;
          ny = ny * (1 - blend) + N_LOWER[1] * blend;
          nz = nz * (1 - blend) + N_LOWER[2] * blend;
        }

        // Subtle chamfer along inner corner edge A-B (blends toward N_BASE)
        const dInner = distToSeg2D(wx, wy, A[0], A[1], B[0], B[1]);
        if (dInner < BEVEL_RIDGE * 0.85) {
          const blend = (1 - dInner / (BEVEL_RIDGE * 0.85)) * 0.45;
          nx = nx * (1 - blend) + N_BASE[0] * blend;
          ny = ny * (1 - blend) + N_BASE[1] * blend;
          nz = nz * (1 - blend) + N_BASE[2] * blend;
        }

        // Crisp metallic chamfer highlight along outer top edge A-P
        const dTop = distToSeg2D(wx, wy, A[0], A[1], P[0], P[1]);
        if (dTop < BEVEL_OUTER) {
          const blend = (1 - dTop / BEVEL_OUTER) * 0.55;
          ny -= blend * 0.45;
          nz += blend * 0.35;
        }
        if (dTop < 1.35) coverage = Math.min(coverage, smoothstep(0, 1.35, dTop));

        // Anisotropic satin-brushed titanium micro-grain
        grain = brushedNoise(along, across * 0.85);
        nx += grain * 0.022 * sy;
        ny += grain * 0.028 * sx;

        // Sample perspective-correct participant name heightmap!
        const [u, v] = nameToUV(wx, wy);
        if (u > 0 && u < 1 && v > 0 && v < 1) {
          [engraveMask, engraveHeight, engraveGx, engraveGy] = sampleHeightmap(nameHM, u, v);
        }
      } else if (facet === 2) {
        // LOWER FACET (B - P - C)
        nx = N_LOWER[0];
        ny = N_LOWER[1];
        nz = N_LOWER[2];

        nx += (tApex - 0.38) * 0.14;
        ny += (across / 190) * 0.09;

        const dSpine = distToSeg2D(wx, wy, B[0], B[1], P[0], P[1]);
        if (dSpine < BEVEL_RIDGE) {
          const blend = (1 - dSpine / BEVEL_RIDGE) * 0.52;
          nx = nx * (1 - blend) + N_UPPER[0] * blend;
          ny = ny * (1 - blend) + N_UPPER[1] * blend;
          nz = nz * (1 - blend) + N_UPPER[2] * blend;
        }

        const dInner = distToSeg2D(wx, wy, B[0], B[1], C[0], C[1]);
        if (dInner < BEVEL_RIDGE * 0.85) {
          const blend = (1 - dInner / (BEVEL_RIDGE * 0.85)) * 0.45;
          nx = nx * (1 - blend) + N_BASE[0] * blend;
          ny = ny * (1 - blend) + N_BASE[1] * blend;
          nz = nz * (1 - blend) + N_BASE[2] * blend;
        }

        const dBot = distToSeg2D(wx, wy, C[0], C[1], P[0], P[1]);
        if (dBot < BEVEL_OUTER) {
          const blend = (1 - dBot / BEVEL_OUTER) * 0.48;
          ny += blend * 0.35;
          nz += blend * 0.32;
        }
        if (dBot < 1.35) coverage = Math.min(coverage, smoothstep(0, 1.35, dBot));

        grain = brushedNoise(along, across * 0.85);
        nx += grain * 0.022 * sy;
        ny += grain * 0.028 * sx;

        // Sample perspective-correct fixed "MAD STARS 20th" heightmap!
        const [u, v] = fixedToUV(wx, wy);
        if (u > 0 && u < 1 && v > 0 && v < 1) {
          [engraveMask, engraveHeight, engraveGx, engraveGy] = sampleHeightmap(fixedHM, u, v);
        }
      } else {
        // LEFT BASE END-FACE (A - B - C)
        nx = N_BASE[0];
        ny = N_BASE[1];
        nz = N_BASE[2];

        const dAC = distToSeg2D(wx, wy, A[0], A[1], C[0], C[1]);
        if (dAC < BEVEL_OUTER) {
          const blend = (1 - dAC / BEVEL_OUTER) * 0.45;
          nx -= blend * 0.25;
          nz += blend * 0.42;
        }
        if (dAC < 1.35) coverage = Math.min(coverage, smoothstep(0, 1.35, dAC));

        const dAB = distToSeg2D(wx, wy, A[0], A[1], B[0], B[1]);
        if (dAB < BEVEL_RIDGE * 0.85) {
          const blend = (1 - dAB / (BEVEL_RIDGE * 0.85)) * 0.45;
          nx = nx * (1 - blend) + N_UPPER[0] * blend;
          ny = ny * (1 - blend) + N_UPPER[1] * blend;
          nz = nz * (1 - blend) + N_UPPER[2] * blend;
        }
        const dBC = distToSeg2D(wx, wy, B[0], B[1], C[0], C[1]);
        if (dBC < BEVEL_RIDGE * 0.85) {
          const blend = (1 - dBC / (BEVEL_RIDGE * 0.85)) * 0.45;
          nx = nx * (1 - blend) + N_LOWER[0] * blend;
          ny = ny * (1 - blend) + N_LOWER[1] * blend;
          nz = nz * (1 - blend) + N_LOWER[2] * blend;
        }

        const bAlong = (wx - A[0]) * bx + (wy - A[1]) * by;
        const bAcross = -(wx - A[0]) * by + (wy - A[1]) * bx;
        grain = brushedNoise(bAlong, bAcross * 0.9);
        nx += grain * 0.025;
        ny += grain * 0.025;
      }

      // Apply V-Groove Laser Engraving Normal Perturbation (physical recessed bump relief!)
      if (engraveHeight > 0.005 || engraveMask > 0.005) {
        // Transform local (gx, gy) groove slope along shard plane axes
        const slopeStrength = 1.65;
        const dxW = engraveGx * sx - engraveGy * sy;
        const dyW = engraveGx * sy + engraveGy * sx;
        nx += dxW * slopeStrength;
        ny += dyW * slopeStrength;
      }

      // Normalize final perturbed 3D surface normal
      const nLen = Math.hypot(nx, ny, nz) || 1;
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;

      // View vector V = [0, 0, 1] (orthographic-like telephoto studio lens)
      const NdotV = clamp(nz, 0.02, 1);

      // Reflected ray R = 2*(N·V)*N - V
      const rx = 2 * nz * nx;
      const ry = 2 * nz * ny;
      const rz = 2 * nz * nz - 1;

      // Sample Virtual Studio HDRI Environment Reflection
      const [envR, envG, envB] = sampleStudioHDRI(rx, ry, rz, darkMode);

      // Fresnel term (Schlick) + subtle anodized dark-obsidian thin-film iridescence
      const fresnel = Math.pow(1 - NdotV, 3.8);
      const iridR = 0.14 + 0.14 * fresnel;
      const iridG = 0.10 + 0.10 * fresnel;
      const iridB = 0.24 + 0.22 * fresnel;

      // Deep luxury anodized obsidian-titanium metallic albedo (Apple Space Black / Grand Prix trophy!)
      const grainMod = 1 + grain * 0.08;
      const metalR = (darkMode ? 0.095 : 0.078) * grainMod;
      const metalG = (darkMode ? 0.075 : 0.062) * grainMod;
      const metalB = (darkMode ? 0.155 : 0.128) * grainMod;

      // Direct studio key & rim Blinn-Phong / GGX metallic specular lobes
      const h1x = keyLight[0], h1y = keyLight[1], h1z = keyLight[2] + 1;
      const h1Len = Math.hypot(h1x, h1y, h1z) || 1;
      const NdotH1 = clamp((nx * h1x + ny * h1y + nz * h1z) / h1Len, 0, 1);
      const spec1 = Math.pow(NdotH1, 40) * 1.25 + Math.pow(NdotH1, 9) * 0.18;

      const h2x = rimLight[0], h2y = rimLight[1], h2z = rimLight[2] + 1;
      const h2Len = Math.hypot(h2x, h2y, h2z) || 1;
      const NdotH2 = clamp((nx * h2x + ny * h2y + nz * h2z) / h2Len, 0, 1);
      const spec2 = Math.pow(NdotH2, 48) * 1.20;

      // Combine metallic HDR radiance
      let outR = metalR * 0.42 + envR * (metalR * 1.15 + iridR * 0.55) + spec1 * 0.96 + spec2 * 1.08;
      let outG = metalG * 0.42 + envG * (metalG * 1.15 + iridG * 0.55) + spec1 * 0.92 + spec2 * 0.98;
      let outB = metalB * 0.42 + envB * (metalB * 1.15 + iridB * 0.60) + spec1 * 1.02 + spec2 * 0.94;

      // ── Physically-Based Laser-Etched Silver/Champagne Engraving Material Blend ──
      if (engraveMask > 0.005 || engraveHeight > 0.005) {
        const NdotL = clamp(nx * keyLight[0] + ny * keyLight[1] + nz * keyLight[2], -0.4, 1);
        const grooveLit = clamp(0.76 + NdotL * 0.58 + envR * 0.22, 0.32, 1.55);
        const bevelHighlight = clamp((engraveGy * 0.95 - engraveGx * 0.4) * 1.05, -0.62, 0.72);

        const baseSilver = facet === 1 ? 0.96 : 0.84;
        const etchR = baseSilver * grooveLit * (1 + grain * 0.05) + bevelHighlight * 0.46;
        const etchG = (baseSilver * 0.95) * grooveLit * (1 + grain * 0.05) + bevelHighlight * 0.44;
        const etchB = (baseSilver * 1.00) * grooveLit * (1 + grain * 0.05) + bevelHighlight * 0.50;

        const aoHalo = Math.max(0, engraveHeight - engraveMask) * 0.78;
        outR *= 1 - aoHalo;
        outG *= 1 - aoHalo;
        outB *= 1 - aoHalo;

        const blend = clamp(engraveMask, 0, 1);
        outR = outR * (1 - blend) + etchR * blend;
        outG = outG * (1 - blend) + etchG * blend;
        outB = outB * (1 - blend) + etchB * blend;
      }

      // Subtle ACES-inspired filmic tone mapping (keeps highlights creamy & metallic, never clipped harsh)
      const tonemap = (v) => {
        const x = Math.max(0, v);
        return (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
      };

      const oIdx = rowOffset + px * 4;
      data[oIdx]     = Math.round(clamp(tonemap(outR), 0, 1) * 255);
      data[oIdx + 1] = Math.round(clamp(tonemap(outG), 0, 1) * 255);
      data[oIdx + 2] = Math.round(clamp(tonemap(outB), 0, 1) * 255);
      data[oIdx + 3] = Math.round(clamp(coverage, 0, 1) * 255);
    }
  }

  octx.putImageData(imgData, 0, 0);
  ctx.drawImage(off, minX, minY);

  // ── 4. Optical Studio Finishing: Crisp Micro-Specular Spine Glint & Apex Star-Flare ──
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Delicate luminous reflection gliding along the machined center spine B -> P
  const spineGlint = ctx.createLinearGradient(B[0], B[1], P[0], P[1]);
  spineGlint.addColorStop(0, 'rgba(210, 194, 255, 0.12)');
  spineGlint.addColorStop(0.32, 'rgba(255, 248, 232, 0.52)');
  spineGlint.addColorStop(0.55, 'rgba(255, 255, 255, 0.72)');
  spineGlint.addColorStop(0.82, 'rgba(218, 200, 255, 0.35)');
  spineGlint.addColorStop(1, 'rgba(255, 255, 255, 0.58)');
  ctx.strokeStyle = spineGlint;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(B[0] + 2, B[1] - 1);
  ctx.lineTo(P[0], P[1]);
  ctx.stroke();

  // Optical 4-point cinema star-glint right at the razor-sharp apex tip P
  const drawTipFlare = (fx, fy, r) => {
    ctx.save();
    ctx.translate(fx, fy);
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.9);
    halo.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    halo.addColorStop(0.28, darkMode ? 'rgba(216, 196, 255, 0.55)' : 'rgba(196, 174, 255, 0.35)');
    halo.addColorStop(1, 'rgba(196, 174, 255, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
    ctx.fill();

    const ray = (len, thick) => {
      const g = ctx.createLinearGradient(-len, 0, len, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.45, 'rgba(236,225,255,0.6)');
      g.addColorStop(0.5, '#FFFFFF');
      g.addColorStop(0.55, 'rgba(236,225,255,0.6)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, len, thick, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    ctx.rotate(-0.18);
    ray(r * 1.4, 1.3);
    ctx.rotate(Math.PI / 2);
    ray(r * 0.95, 1.1);
    ctx.restore();
  };

  drawTipFlare(P[0], P[1], darkMode ? 46 : 30);
  ctx.restore();
}
