/**
 * MAD STARS 20th Anniversary — High-Resolution Card Renderer
 *
 * Supports:
 *  - "classic"  (Default): 1080×1350px (4:5) faithful to the MAD STARS PDF specification
 *  - "ai-prism" (BiTree AI Proposal #1): 1080×1350px Nocturnal Collector's Edition with
 *               personalized spectral light-signature derived from roles/years + AI tribute line
 *  - "ai-story" (BiTree AI Proposal #2): 1080×1920px (9:16) Instagram Story / Reels ready layout
 *               with 20-year constellation arc + personalized light-signature + shard engraving
 */

import { formatGroupedRecords } from './records.js';
import { buildAiJourneySignature } from './aiSignature.js';
import { drawPbrStarShard } from './pbrShardRenderer.js';

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;
export const STORY_HEIGHT = 1920;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpPt(p0, p1, t) {
  return [lerp(p0[0], p1[0], t), lerp(p0[1], p1[1], t)];
}

/**
 * Draw the multicolored geometric MAD STARS star burst emblem.
 */
function drawMadStarsEmblem(ctx, cx, cy, outerR) {
  const rays = [
    { angle: -90, colors: ['#18C8FF', '#0090E7'] },
    { angle: -45, colors: ['#6AE02C', '#1DB954'] },
    { angle: 0, colors: ['#FFE02B', '#F59E0B'] },
    { angle: 45, colors: ['#FF6B35', '#E11D48'] },
    { angle: 90, colors: ['#EC4899', '#A855F7'] },
    { angle: 135, colors: ['#8B5CF6', '#4F46E5'] },
    { angle: 180, colors: ['#3B82F6', '#1D4ED8'] },
    { angle: 225, colors: ['#06B6D4', '#0EA5E9'] },
  ];

  const innerR = outerR * 0.28;

  ctx.save();
  ctx.translate(cx, cy);

  for (let i = 0; i < rays.length; i++) {
    const ray = rays[i];
    const rad = (ray.angle * Math.PI) / 180;
    const radL = ((ray.angle - 22.5) * Math.PI) / 180;
    const radR = ((ray.angle + 22.5) * Math.PI) / 180;

    const tipX = Math.cos(rad) * outerR;
    const tipY = Math.sin(rad) * outerR;
    const leftX = Math.cos(radL) * innerR;
    const leftY = Math.sin(radL) * innerR;
    const rightX = Math.cos(radR) * innerR;
    const rightY = Math.sin(radR) * innerR;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(leftX, leftY);
    ctx.lineTo(tipX, tipY);
    ctx.closePath();
    ctx.fillStyle = ray.colors[0];
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(rightX, rightY);
    ctx.closePath();
    ctx.fillStyle = ray.colors[1];
    ctx.fill();
  }

  const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, innerR * 0.72);
  coreGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  coreGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.35)');
  coreGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(0, 0, innerR * 0.72, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Render engraved text onto an offscreen canvas with automatic font-size fitting.
 */
function createEngravedTextCanvas(text, options) {
  const {
    width = 960,
    height = 170,
    maxFontSize = 66,
    minFontSize = 26,
    fontWeight = 500,
    fontFamily = '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif',
    fillColor = 'rgba(244, 240, 255, 0.92)',
    shadowColor = 'rgba(6, 3, 14, 0.72)',
    align = 'left',
    letterSpacing = 0.02,
  } = options;

  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const octx = off.getContext('2d');

  const safeWidth = width * 0.92;
  let fontSize = maxFontSize;

  while (fontSize > minFontSize) {
    octx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
    const measured = octx.measureText(text).width + text.length * fontSize * letterSpacing;
    if (measured <= safeWidth) break;
    fontSize -= 2;
  }

  octx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
  octx.textBaseline = 'middle';
  octx.textAlign = align;

  const drawX = align === 'center' ? width / 2 : width * 0.04;
  const drawY = height * 0.54;

  octx.save();
  octx.fillStyle = shadowColor;
  octx.fillText(text, drawX - 1.6, drawY - 1.6);

  octx.fillStyle = 'rgba(196, 178, 255, 0.35)';
  octx.fillText(text, drawX + 1.2, drawY + 1.2);

  const textGrad = octx.createLinearGradient(0, drawY - fontSize * 0.6, width * 0.85, drawY + fontSize * 0.6);
  textGrad.addColorStop(0, fillColor);
  textGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.96)');
  textGrad.addColorStop(1, 'rgba(218, 206, 248, 0.84)');
  octx.fillStyle = textGrad;
  octx.fillText(text, drawX, drawY);
  octx.restore();

  return off;
}

/**
 * Project a rectangular source canvas onto an arbitrary 4-point perspective quadrilateral
 * [tl, tr, br, bl] using high-resolution vertical strip affine warping.
 */
function drawCanvasInPerspectiveQuad(ctx, srcCanvas, quad, slices = 110) {
  const [tl, tr, br, bl] = quad;
  const sw = srcCanvas.width;
  const sh = srcCanvas.height;

  ctx.save();
  for (let i = 0; i < slices; i++) {
    const u0 = i / slices;
    const u1 = (i + 1) / slices;
    const u1Pad = Math.min(1, u1 + 0.0025);

    const sx0 = u0 * sw;
    const sliceW = (u1Pad - u0) * sw;
    if (sliceW <= 0) continue;

    const pTL = lerpPt(tl, tr, u0);
    const pTR = lerpPt(tl, tr, u1Pad);
    const pBL = lerpPt(bl, br, u0);

    const a = (pTR[0] - pTL[0]) / sliceW;
    const b = (pTR[1] - pTL[1]) / sliceW;
    const c = (pBL[0] - pTL[0]) / sh;
    const d = (pBL[1] - pTL[1]) / sh;
    const e = pTL[0];
    const f = pTL[1];

    ctx.save();
    ctx.setTransform(a, b, c, d, e, f);
    ctx.drawImage(srcCanvas, sx0, 0, sliceW, sh, 0, 0, sliceW, sh);
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Draw the sculpted 3D obsidian-amethyst MAD STARS star shard with perspective engravings.
 * Supports vertical offset `yOffset` for 4:5 vs 9:16 formats and optional dark-mode spectral aura.
 */
function drawStarShardWithEngravings(ctx, participantName, { yOffset = 0, darkMode = false, accentColor = '#8B5CF6' } = {}) {
  const A = [108, 792 + yOffset];
  const B = [234, 932 + yOffset];
  const C = [228, 1118 + yOffset];
  const P = [978, 678 + yOffset];

  // 1. Studio shadow (light card) or Luminous spectral back-glow (AI dark collector card)
  ctx.save();
  if (darkMode) {
    ctx.filter = 'blur(42px)';
    ctx.beginPath();
    ctx.moveTo(A[0] + 10, A[1] + 12);
    ctx.lineTo(P[0], P[1] + 10);
    ctx.lineTo(C[0] + 16, C[1] + 12);
    ctx.closePath();
    ctx.fillStyle = accentColor;
    ctx.globalAlpha = 0.36;
    ctx.fill();
  } else {
    ctx.filter = 'blur(26px)';
    ctx.beginPath();
    ctx.moveTo(A[0] + 18, A[1] + 28);
    ctx.lineTo(P[0] - 8, P[1] + 34);
    ctx.lineTo(C[0] + 22, C[1] + 26);
    ctx.closePath();
    ctx.fillStyle = 'rgba(26, 16, 48, 0.20)';
    ctx.fill();
  }
  ctx.restore();

  if (!darkMode) {
    ctx.save();
    ctx.filter = 'blur(9px)';
    ctx.beginPath();
    ctx.moveTo(B[0] + 8, B[1] + 18);
    ctx.lineTo(P[0] - 4, P[1] + 12);
    ctx.lineTo(C[0] + 10, C[1] + 16);
    ctx.closePath();
    ctx.fillStyle = 'rgba(18, 10, 36, 0.22)';
    ctx.fill();
    ctx.restore();
  }

  // 2. Left Base Facet (A - B - C)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(A[0], A[1]);
  ctx.lineTo(B[0], B[1]);
  ctx.lineTo(C[0], C[1]);
  ctx.closePath();
  const baseGrad = ctx.createLinearGradient(A[0], A[1], C[0], C[1]);
  baseGrad.addColorStop(0, darkMode ? '#3D2E59' : '#322645');
  baseGrad.addColorStop(0.42, darkMode ? '#211738' : '#1E152D');
  baseGrad.addColorStop(1, '#0D0818');
  ctx.fillStyle = baseGrad;
  ctx.fill();
  ctx.restore();

  // 3. Upper Facet (A - P - B)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(A[0], A[1]);
  ctx.lineTo(P[0], P[1]);
  ctx.lineTo(B[0], B[1]);
  ctx.closePath();
  const upperGrad = ctx.createLinearGradient(A[0], A[1] - 40, P[0], B[1] + 30);
  upperGrad.addColorStop(0, darkMode ? '#4A386A' : '#382B4D');
  upperGrad.addColorStop(0.28, darkMode ? '#634C8D' : '#4F3E6C');
  upperGrad.addColorStop(0.55, '#2A1E3E');
  upperGrad.addColorStop(0.82, '#3D2F59');
  upperGrad.addColorStop(1, '#1A112A');
  ctx.fillStyle = upperGrad;
  ctx.fill();

  ctx.clip();
  const upperSheen = ctx.createLinearGradient(160, 760 + yOffset, 680, 860 + yOffset);
  upperSheen.addColorStop(0, 'rgba(255, 255, 255, 0)');
  upperSheen.addColorStop(0.45, 'rgba(222, 206, 255, 0.18)');
  upperSheen.addColorStop(0.55, 'rgba(255, 255, 255, 0.24)');
  upperSheen.addColorStop(0.7, 'rgba(180, 152, 255, 0.06)');
  upperSheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = upperSheen;
  ctx.fillRect(80, 650 + yOffset, 920, 320);
  ctx.restore();

  // 4. Lower Facet (B - P - C)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(B[0], B[1]);
  ctx.lineTo(P[0], P[1]);
  ctx.lineTo(C[0], C[1]);
  ctx.closePath();
  const lowerGrad = ctx.createLinearGradient(B[0], B[1], P[0], C[1]);
  lowerGrad.addColorStop(0, darkMode ? '#24193B' : '#1B132B');
  lowerGrad.addColorStop(0.32, darkMode ? '#352654' : '#2B1F43');
  lowerGrad.addColorStop(0.62, '#160F24');
  lowerGrad.addColorStop(0.88, '#281C3E');
  lowerGrad.addColorStop(1, '#0E0917');
  ctx.fillStyle = lowerGrad;
  ctx.fill();

  ctx.clip();
  const lowerSheen = ctx.createLinearGradient(230, 960 + yOffset, 720, 810 + yOffset);
  lowerSheen.addColorStop(0, 'rgba(188, 166, 245, 0.1)');
  lowerSheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.1)');
  lowerSheen.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = lowerSheen;
  ctx.fillRect(200, 670 + yOffset, 800, 460);
  ctx.restore();

  // 5. Perspective-mapped engraved Participant Name on Upper Facet (A - P - B)
  const upperU0 = 0.075;
  const upperU1 = 0.64;
  const upperRailTop0 = lerpPt(A, P, upperU0);
  const upperRailTop1 = lerpPt(A, P, upperU1);
  const upperRailBot0 = lerpPt(B, P, upperU0);
  const upperRailBot1 = lerpPt(B, P, upperU1);

  const nameQuad = [
    lerpPt(upperRailTop0, upperRailBot0, 0.22),
    lerpPt(upperRailTop1, upperRailBot1, 0.22),
    lerpPt(upperRailTop1, upperRailBot1, 0.80),
    lerpPt(upperRailTop0, upperRailBot0, 0.80),
  ];

  const nameCanvas = createEngravedTextCanvas(participantName, {
    width: 980,
    height: 170,
    maxFontSize: 66,
    minFontSize: 24,
    fontWeight: 600,
    fillColor: 'rgba(250, 248, 255, 0.96)',
  });

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(A[0], A[1]);
  ctx.lineTo(P[0], P[1]);
  ctx.lineTo(B[0], B[1]);
  ctx.closePath();
  ctx.clip();
  drawCanvasInPerspectiveQuad(ctx, nameCanvas, nameQuad, 120);
  ctx.restore();

  // 6. Perspective-mapped fixed "MAD STARS 20th" on Lower Facet (B - P - C)
  const lowerU0 = 0.08;
  const lowerU1 = 0.56;
  const lowerRailTop0 = lerpPt(B, P, lowerU0);
  const lowerRailTop1 = lerpPt(B, P, lowerU1);
  const lowerRailBot0 = lerpPt(C, P, lowerU0);
  const lowerRailBot1 = lerpPt(C, P, lowerU1);

  const badgeQuad = [
    lerpPt(lowerRailTop0, lowerRailBot0, 0.24),
    lerpPt(lowerRailTop1, lowerRailBot1, 0.24),
    lerpPt(lowerRailTop1, lowerRailBot1, 0.72),
    lerpPt(lowerRailTop0, lowerRailBot0, 0.72),
  ];

  const fixedCanvas = createEngravedTextCanvas('MAD STARS 20th', {
    width: 760,
    height: 150,
    maxFontSize: 52,
    minFontSize: 32,
    fontWeight: 500,
    fillColor: 'rgba(228, 218, 250, 0.88)',
  });

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(B[0], B[1]);
  ctx.lineTo(P[0], P[1]);
  ctx.lineTo(C[0], C[1]);
  ctx.closePath();
  ctx.clip();
  drawCanvasInPerspectiveQuad(ctx, fixedCanvas, badgeQuad, 100);
  ctx.restore();

  // 7. Razor-sharp metallic ridge highlights
  ctx.save();
  const spineGrad = ctx.createLinearGradient(B[0], B[1], P[0], P[1]);
  spineGrad.addColorStop(0, 'rgba(225, 212, 255, 0.72)');
  spineGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.90)');
  spineGrad.addColorStop(1, 'rgba(215, 198, 255, 0.52)');
  ctx.strokeStyle = spineGrad;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(B[0], B[1]);
  ctx.lineTo(P[0], P[1]);
  ctx.stroke();

  const topEdgeGrad = ctx.createLinearGradient(A[0], A[1], P[0], P[1]);
  topEdgeGrad.addColorStop(0, 'rgba(215, 200, 250, 0.42)');
  topEdgeGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.65)');
  topEdgeGrad.addColorStop(1, 'rgba(180, 160, 230, 0.35)');
  ctx.strokeStyle = topEdgeGrad;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(A[0], A[1]);
  ctx.lineTo(P[0], P[1]);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(205, 190, 240, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(A[0], A[1]);
  ctx.lineTo(B[0], B[1]);
  ctx.lineTo(C[0], C[1]);
  ctx.stroke();

  const tipGlow = ctx.createRadialGradient(P[0], P[1], 0, P[0], P[1], darkMode ? 42 : 24);
  tipGlow.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  tipGlow.addColorStop(0.35, 'rgba(198, 175, 255, 0.45)');
  tipGlow.addColorStop(1, 'rgba(198, 175, 255, 0)');
  ctx.fillStyle = tipGlow;
  ctx.beginPath();
  ctx.arc(P[0], P[1], darkMode ? 42 : 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draw wrapped text cleanly centered for the AI 1-line tribute.
 */
function drawWrappedCenteredText(ctx, text, cx, startY, maxWidth, lineHeight) {
  const words = text.split(' ');
  const lines = [];
  let current = '';

  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  const offsetY = -((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, idx) => {
    ctx.fillText(line, cx, startY + offsetY + idx * lineHeight);
  });
}

/**
 * Draw the generative role-derived cosmic light-signature backdrop (BiTree AI Proposal).
 */
function drawAiSpectralBackdrop(ctx, width, height, sig) {
  // Deep Obsidian Cosmic Canvas
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#090714');
  bg.addColorStop(0.5, '#110C24');
  bg.addColorStop(1, '#080612');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Role-derived spectral nebula glows
  const c0 = sig.spectrum[0]?.color || '#8B5CF6';
  const c1 = sig.spectrum[1]?.color || '#38BDF8';
  const c2 = sig.spectrum[2]?.color || c0;

  const drawGlow = (x, y, r, color, alpha) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  };

  drawGlow(width * 0.22, height * 0.24, 520, c0, 0.24);
  drawGlow(width * 0.82, height * 0.56, 560, c1, 0.22);
  drawGlow(width * 0.42, height * 0.82, 480, c2, 0.16);

  // Subtle architectural orbital arcs + participant star points
  ctx.save();
  ctx.translate(width / 2, height * 0.52);
  ctx.strokeStyle = 'rgba(215, 204, 255, 0.08)';
  ctx.lineWidth = 1.4;
  [260, 390, 520].forEach((r) => {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Deterministic constellation stars along orbital rings keyed to years attended
  sig.years.forEach((yr, idx) => {
    const norm = (yr - 2008) / 19; // 2008–2027 20-year span
    const angle = -Math.PI * 0.82 + norm * Math.PI * 1.64;
    const radius = 320 + (idx % 3) * 65;
    const sx = Math.cos(angle) * radius;
    const sy = Math.sin(angle) * radius;

    const starGlow = ctx.createRadialGradient(sx, sy, 0, sx, sy, 22);
    starGlow.addColorStop(0, '#FFFFFF');
    starGlow.addColorStop(0.3, c1);
    starGlow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = starGlow;
    ctx.beginPath();
    ctx.arc(sx, sy, 22, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();

  // Delicate ambient starfield dust
  let seed = Number(sig.personId.replace(/\D/g, '')) || 2027;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  ctx.save();
  for (let i = 0; i < 85; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const r = 0.8 + rand() * 1.8;
    ctx.fillStyle = `rgba(240, 236, 255, ${(0.18 + rand() * 0.55).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draw the 20-Year Starlight Timeline Constellation (used on 9:16 Story Edition).
 */
function drawTwentyYearConstellation(ctx, sig, centerY) {
  const leftX = 112;
  const rightX = CARD_WIDTH - 112;
  const width = rightX - leftX;

  ctx.save();
  // Timeline baseline
  const lineGrad = ctx.createLinearGradient(leftX, centerY, rightX, centerY);
  lineGrad.addColorStop(0, 'rgba(186, 170, 255, 0.15)');
  lineGrad.addColorStop(0.5, 'rgba(186, 170, 255, 0.45)');
  lineGrad.addColorStop(1, 'rgba(255, 255, 255, 0.6)');
  ctx.strokeStyle = lineGrad;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(leftX, centerY);
  ctx.lineTo(rightX, centerY);
  ctx.stroke();

  // Endpoints: 2008 -> 2027
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = 'rgba(205, 196, 232, 0.65)';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText('2008', leftX, centerY + 22);
  ctx.textAlign = 'right';
  ctx.fillText('2027 · 20TH', rightX, centerY + 22);

  // Subtle tick marks for all 20 years
  for (let y = 2008; y <= 2027; y++) {
    const x = leftX + ((y - 2008) / 19) * width;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.beginPath();
    ctx.arc(x, centerY, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Highlighted luminous stars on participant's active years
  const accent = sig.spectrum[0]?.color || '#A78BFA';
  sig.years.forEach((yr, idx) => {
    const x = leftX + (Math.max(0, Math.min(19, yr - 2008)) / 19) * width;
    const glow = ctx.createRadialGradient(x, centerY, 0, x, centerY, 26);
    glow.addColorStop(0, '#FFFFFF');
    glow.addColorStop(0.35, accent);
    glow.addColorStop(1, 'rgba(167, 139, 250, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, centerY, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(x, centerY, 6, 0, Math.PI * 2);
    ctx.fill();

    // Label first and last active year above the line cleanly
    if (idx === 0 || idx === sig.years.length - 1) {
      ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(String(yr), x, centerY - 18);
    }
  });
  ctx.restore();
}

/**
 * Draw the grouped participation history block (works for both Classic Light & AI Dark editions).
 */
function drawHistoryBlock(ctx, grouped, { zoneTop, zoneBottom, darkMode = false }) {
  const count = grouped.length;
  const zoneCenterY = (zoneTop + zoneBottom) / 2;

  const yearColor = darkMode ? '#C4B5FD' : '#2B1F56';
  const sepColor = darkMode ? 'rgba(196, 181, 253, 0.45)' : '#9D93BA';
  const roleColor = darkMode ? '#F7F5FF' : '#1E1B2B';

  ctx.save();
  ctx.textBaseline = 'middle';

  if (count <= 6) {
    const fontSize = count <= 4 ? 33 : count === 5 ? 29 : 26;
    const lineHeight = count <= 4 ? 52 : count === 5 ? 44 : 38;
    const totalH = (count - 1) * lineHeight;
    const startY = zoneCenterY - totalH / 2;

    for (let i = 0; i < count; i++) {
      const g = grouped[i];
      const y = startY + i * lineHeight;

      const yearStr = g.yearText;
      const sepStr = '  ·  ';
      const roleStr = g.label;

      ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
      const wYear = ctx.measureText(yearStr).width;
      ctx.font = `400 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
      const wSep = ctx.measureText(sepStr).width;
      const wRole = ctx.measureText(roleStr).width;

      const totalW = wYear + wSep + wRole;
      let cursorX = CARD_WIDTH / 2 - totalW / 2;

      ctx.textAlign = 'left';
      ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = yearColor;
      ctx.fillText(yearStr, cursorX, y);
      cursorX += wYear;

      ctx.font = `400 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = sepColor;
      ctx.fillText(sepStr, cursorX, y);
      cursorX += wSep;

      ctx.fillStyle = roleColor;
      ctx.fillText(roleStr, cursorX, y);
    }
  } else {
    const visible = grouped.slice(0, 10);
    const leftCount = Math.ceil(visible.length / 2);
    const leftCol = visible.slice(0, leftCount);
    const rightCol = visible.slice(leftCount);

    const fontSize = 22;
    const lineHeight = 38;
    const totalH = (leftCount - 1) * lineHeight;
    const startY = zoneCenterY - totalH / 2;

    const drawColItem = (g, x, y) => {
      const text = `${g.yearText} · ${g.label}`;
      ctx.font = `500 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = roleColor;
      ctx.textAlign = 'left';
      ctx.fillText(text, x, y, 420);
    };

    leftCol.forEach((g, idx) => drawColItem(g, 110, startY + idx * lineHeight));
    rightCol.forEach((g, idx) => drawColItem(g, 565, startY + idx * lineHeight));

    ctx.strokeStyle = darkMode ? 'rgba(196, 181, 253, 0.22)' : 'rgba(75, 47, 168, 0.14)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(540, startY - 12);
    ctx.lineTo(540, startY + totalH + 12);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draw the complete personalized MAD STARS 20th Anniversary card onto a target canvas.
 */
export async function renderAnniversaryCard(
  canvas,
  { participantName, selectedRecords, edition = 'classic' }
) {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const isStory = edition === 'ai-story';
  const isAiDark = edition === 'ai-prism' || edition === 'ai-story';
  const width = CARD_WIDTH;
  const height = isStory ? STORY_HEIGHT : CARD_HEIGHT;

  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const grouped = formatGroupedRecords(selectedRecords);
  const sig = isAiDark ? buildAiJourneySignature(participantName, selectedRecords) : null;

  // 1. Surface Background
  if (isAiDark) {
    drawAiSpectralBackdrop(ctx, width, height, sig);
    ctx.strokeStyle = 'rgba(205, 190, 255, 0.20)';
    ctx.lineWidth = 2;
    ctx.strokeRect(32, 32, width - 64, height - 64);
  } else {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#FFFFFF');
    bgGrad.addColorStop(0.68, '#FCFBFF');
    bgGrad.addColorStop(1, '#F4F2FA');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    const softLight = ctx.createRadialGradient(540, 260, 40, 540, 260, 580);
    softLight.addColorStop(0, 'rgba(139, 92, 246, 0.045)');
    softLight.addColorStop(1, 'rgba(139, 92, 246, 0)');
    ctx.fillStyle = softLight;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(24, 18, 44, 0.08)';
    ctx.lineWidth = 2;
    ctx.strokeRect(32, 32, width - 64, height - 64);
  }

  // 2. Top Logo: MAD STARS 2027
  const logoY = isStory ? 185 : 136;
  drawMadStarsEmblem(ctx, 252, logoY, 62);

  ctx.save();
  ctx.fillStyle = isAiDark ? '#FFFFFF' : '#12101A';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = '800 54px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('MAD STARS', 330, logoY + 2);

  ctx.font = '600 54px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = isAiDark ? '#B79DFF' : '#4B2FA8';
  ctx.fillText('2027', 666, logoY + 2);
  ctx.restore();

  // 3. Theme: DISCOVER / Stars in their own light
  const themeY = isStory ? 330 : 258;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isAiDark ? '#FFFFFF' : '#12101A';
  ctx.font = '700 54px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('DISCOVER', width / 2, themeY);

  ctx.fillStyle = isAiDark ? '#CFC6E8' : '#3B364D';
  ctx.font = '400 33px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Stars in their own light', width / 2, themeY + 56);
  ctx.restore();

  // Optional AI Archetype Pill + Claude-style 1-Line Tribute (AI Editions)
  if (isAiDark && sig) {
    const pillY = isStory ? 464 : 374;
    const badgeText = `✦  ${sig.archetype}  ·  STAR ${sig.starNumber}`;
    ctx.save();
    ctx.font = '700 20px "Outfit", "Plus Jakarta Sans", sans-serif';
    const pillW = Math.min(820, ctx.measureText(badgeText).width + 54);
    const pillH = 44;
    const pillX = (width - pillW) / 2;

    ctx.fillStyle = 'rgba(139, 92, 246, 0.22)';
    ctx.strokeStyle = 'rgba(196, 181, 253, 0.48)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(pillX, pillY - pillH / 2, pillW, pillH, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#EFEAFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, width / 2, pillY + 1);

    // 1-line AI tribute caption
    ctx.font = '400 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#D5CCF0';
    drawWrappedCenteredText(ctx, `"${sig.tribute}"`, width / 2, pillY + 56, 860, 34);
    ctx.restore();
  } else {
    // Classic subtle divider rule
    ctx.save();
    const ruleGrad = ctx.createLinearGradient(360, 362, 720, 362);
    ruleGrad.addColorStop(0, 'rgba(75, 47, 168, 0)');
    ruleGrad.addColorStop(0.5, 'rgba(75, 47, 168, 0.25)');
    ruleGrad.addColorStop(1, 'rgba(75, 47, 168, 0)');
    ctx.strokeStyle = ruleGrad;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(360, 362);
    ctx.lineTo(720, 362);
    ctx.stroke();
    ctx.restore();
  }

  // 4. Participation History Block
  if (isStory) {
    drawHistoryBlock(ctx, grouped, { zoneTop: 585, zoneBottom: 880, darkMode: true });
    drawTwentyYearConstellation(ctx, sig, 965);
  } else if (isAiDark) {
    drawHistoryBlock(ctx, grouped, { zoneTop: 468, zoneBottom: 678, darkMode: true });
  } else {
    drawHistoryBlock(ctx, grouped, { zoneTop: 400, zoneBottom: 654, darkMode: false });
  }

  // 5. PBR Studio 3D Star Shard with Normal-Mapped Laser Engraving + "MAD STARS 20th"
  drawPbrStarShard(ctx, participantName, {
    yOffset: isStory ? 395 : isAiDark ? 12 : 0,
    darkMode: isAiDark,
    accentColor: sig?.spectrum[0]?.color || '#8B5CF6',
  });

  // 6. Bottom Fixed Anniversary Metadata
  const footerY = isStory ? 1715 : 1200;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = isAiDark ? '#FFFFFF' : '#12101A';
  ctx.font = '700 40px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('MAD STARS 20th Anniversary', width / 2, footerY);

  ctx.fillStyle = isAiDark ? '#B9B0D6' : '#4B4563';
  ctx.font = '500 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('25-27 AUG 2027  |  SIGNIEL BUSAN', width / 2, footerY + 52);
  ctx.restore();

  return canvas.toDataURL('image/jpeg', 0.95);
}

/**
 * Trigger a clean browser download of the rendered JPG card.
 */
export function downloadCardJpg(dataUrl, participantName, edition = 'classic') {
  const safeName = String(participantName || 'Participant')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  const suffix = edition === 'classic' ? '' : `_${edition}`;
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `MAD_STARS_20th_${safeName}${suffix}.jpg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
