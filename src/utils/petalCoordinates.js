export const TOTAL_SENTENCES = 22186;

const PETAL_POINTS = 18380;
const PISTIL_POINTS = 120;
const CALYX_POINTS = 750;
const STEM_POINTS = 1350;
const LEAF_POINTS = 1586; // 18380 + 120 + 750 + 1350 + 1586 = 22186

function createRng(seed = 22186) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function mixRgb(c1, c2, t) {
  return [
    lerp(c1[0], c2[0], t),
    lerp(c1[1], c2[1], t),
    lerp(c1[2], c2[2], t),
  ];
}

function stemCenter(y) {
  const dy = y + 0.45;
  return {
    x: 0.16 * Math.sin(dy * 0.65),
    z: 0.10 * Math.cos(dy * 0.52) - 0.10,
  };
}

/**
 * Paul Nylander continuous spiral parametric 3D rose surface.
 * theta sweeps 0 (outermost petals) -> 15*PI (innermost tight spiral heart).
 */
function evalRoseSurface(theta, x1, isBud) {
  const A = 1.995653;
  const B = 1.27689;
  const C = 8.2;
  const petalsPerTurn = 3.6;

  const twoPi = Math.PI * 2;
  const rawMod = (petalsPerTurn * theta) % twoPi;
  const thetaMod = rawMod < 0 ? rawMod + twoPi : rawMod;

  const ridge = 1.25 * Math.pow(1 - thetaMod / Math.PI, 2) - 0.25;
  const petalLobe = 1 - 0.5 * ridge * ridge;

  const tSpiral = clamp(theta / (15 * Math.PI), 0, 1); // 0 outer -> 1 inner
  const phi = isBud
    ? 0.13 + 0.22 * (1 - tSpiral) // tightly closed upright bud
    : (Math.PI / 2) * Math.exp(-theta / (C * Math.PI)); // lush open spiral

  const y1 = A * x1 * x1 * Math.pow(B * x1 - 1, 2) * Math.sin(phi);
  const r2 = petalLobe * (x1 * Math.sin(phi) + y1 * Math.cos(phi));
  const h2 = petalLobe * (x1 * Math.cos(phi) - y1 * Math.sin(phi));

  const scale = isBud ? 2.15 : 2.38;
  const yOffset = isBud ? -0.32 : -0.42;

  return [
    scale * r2 * Math.sin(theta),
    yOffset + scale * h2,
    scale * r2 * Math.cos(theta),
  ];
}

function computeRoseNormal(theta, x1) {
  const dT = 0.015;
  const dX = 0.015;
  const pT1 = evalRoseSurface(theta + dT, x1, false);
  const pT0 = evalRoseSurface(theta - dT, x1, false);
  const pX1 = evalRoseSurface(theta, Math.min(1, x1 + dX), false);
  const pX0 = evalRoseSurface(theta, Math.max(0.01, x1 - dX), false);

  const tTx = pT1[0] - pT0[0];
  const tTy = pT1[1] - pT0[1];
  const tTz = pT1[2] - pT0[2];

  const xTx = pX1[0] - pX0[0];
  const xTy = pX1[1] - pX0[1];
  const xTz = pX1[2] - pX0[2];

  // Cross product (T_x cross T_theta)
  let nx = xTy * tTz - xTz * tTy;
  let ny = xTz * tTx - xTx * tTz;
  let nz = xTx * tTy - xTy * tTx;

  const len = Math.hypot(nx, ny, nz) || 1;
  nx /= len;
  ny /= len;
  nz /= len;

  // Ensure normal faces generally upward/outward on upper surface
  if (ny < -0.25) {
    nx = -nx;
    ny = -ny;
    nz = -nz;
  }
  return [nx, ny, nz];
}

/**
 * Generates exact 22,186 3D coordinates + attributes using continuous spiral
 * rose surface math, real 3D normal lighting, compound serrated leaves, and
 * layered scatter ribbons matching the video.
 */
export function generateRoseCoordinates(languageCount = 117) {
  const rng = createRng(11722186);

  const scatterPos = new Float32Array(TOTAL_SENTENCES * 3);
  const budPos = new Float32Array(TOTAL_SENTENCES * 3);
  const bloomPos = new Float32Array(TOTAL_SENTENCES * 3);
  const colors = new Float32Array(TOTAL_SENTENCES * 3);
  const props = new Float32Array(TOTAL_SENTENCES * 4); // [scale, petalOrder, partType, randomPhase]
  const langIndices = new Uint16Array(TOTAL_SENTENCES);

  let idx = 0;

  function pushPoint({
    sx, sy, sz,
    bx, by, bz,
    fx, fy, fz,
    r, g, b,
    scale,
    order,
    part,
    langIdx,
  }) {
    const i3 = idx * 3;
    scatterPos[i3] = sx;
    scatterPos[i3 + 1] = sy;
    scatterPos[i3 + 2] = sz;

    budPos[i3] = bx;
    budPos[i3 + 1] = by;
    budPos[i3 + 2] = bz;

    bloomPos[i3] = fx;
    bloomPos[i3 + 1] = fy;
    bloomPos[i3 + 2] = fz;

    colors[i3] = r;
    colors[i3 + 1] = g;
    colors[i3 + 2] = b;

    const i4 = idx * 4;
    props[i4] = scale;
    props[i4 + 1] = order;
    props[i4 + 2] = part;
    props[i4 + 3] = rng() * Math.PI * 2;

    langIndices[idx] = langIdx;
    idx++;
  }

  // Photorealistic botanical rose palette
  const deepWine = [0.30, 0.02, 0.13];
  const crimsonRose = [0.68, 0.08, 0.30];
  const velvetPink = [0.93, 0.24, 0.54];
  const softPetalPink = [0.99, 0.52, 0.74];
  const blushHighlight = [1.0, 0.78, 0.89];
  const silkRim = [1.0, 0.94, 0.97];

  const stemDarkGreen = [0.06, 0.42, 0.20];
  const stemEmerald = [0.18, 0.84, 0.45];
  const stemMint = [0.48, 0.98, 0.68];
  const stemHighlight = [0.78, 1.0, 0.86];

  // Key light vector from upper-front-right for realistic 3D petal shading
  const lLen = Math.hypot(0.35, 0.85, 0.4);
  const lx = 0.35 / lLen;
  const ly = 0.85 / lLen;
  const lz = 0.4 / lLen;

  // --------------------------------------------------------------------------
  // 1. PARAMETRIC NYLANDER 3D ROSE PETALS (18,380 points)
  // --------------------------------------------------------------------------
  const maxTheta = 15 * Math.PI;
  for (let i = 0; i < PETAL_POINTS; i++) {
    // Slightly denser outer & mid spiral so broad outer petals look lush & full
    const tSpiral = Math.pow(rng(), 1.12); // 0 = outermost, 1 = innermost heart
    const theta = tSpiral * maxTheta;

    // Bias x1 toward the upper curved cup & curled lip (0.42..1.0),
    // with 22% extra concentration along the luminous outer rim (0.86..1.0)
    let x1;
    const roll = rng();
    if (roll < 0.22) {
      x1 = 0.86 + 0.14 * Math.pow(rng(), 0.7);
    } else if (roll < 0.80) {
      x1 = 0.35 + 0.65 * Math.pow(rng(), 0.75);
    } else {
      x1 = 0.10 + 0.90 * rng();
    }

    const [bx, by, bz] = evalRoseSurface(theta, x1, true);
    const [fx, fy, fz] = evalRoseSurface(theta, x1, false);
    const [nx, ny, nz] = computeRoseNormal(theta, x1);

    // Subtle organic surface jitter so text clouds feel airy rather than grid-like
    const jitterAmt = 0.018;
    const jx = (rng() - 0.5) * jitterAmt;
    const jy = (rng() - 0.5) * jitterAmt;
    const jz = (rng() - 0.5) * jitterAmt;

    // Horizontal swirling scatter bands matching frame 00:00-00:01 of video
    const bandRadius = 1.6 + Math.pow(rng(), 0.55) * 11.0;
    const bandAngle = rng() * Math.PI * 2;
    const sx = Math.cos(bandAngle) * bandRadius + (rng() - 0.5) * 2.4;
    const sz = Math.sin(bandAngle) * bandRadius * 0.55 + (rng() - 0.5) * 2.0;
    const sy = -1.2 + rng() * 6.2 + Math.sin(bandRadius * 0.5) * 0.6;

    // 3D Directional lighting + Ambient Occlusion + Petal Lip Rim Glow
    const nDotL = clamp(nx * lx + ny * ly + nz * lz, 0, 1);
    const rimGlow = clamp((x1 - 0.76) / 0.24, 0, 1);
    const petalCreaseAO = clamp((x1 - 0.12) / 0.52, 0.18, 1.0);

    // Base color transitions from luminous blush center -> velvet rose outer petals
    let baseCol;
    if (tSpiral > 0.72) {
      baseCol = mixRgb(softPetalPink, blushHighlight, (tSpiral - 0.72) / 0.28);
    } else if (tSpiral > 0.35) {
      baseCol = mixRgb(velvetPink, softPetalPink, (tSpiral - 0.35) / 0.37);
    } else {
      baseCol = mixRgb(crimsonRose, velvetPink, tSpiral / 0.35);
    }

    // Apply crease shadow & 3D directional specular/diffuse highlight
    let shaded = mixRgb(deepWine, baseCol, petalCreaseAO);
    shaded = mixRgb(shaded, blushHighlight, nDotL * 0.38);
    shaded = mixRgb(shaded, silkRim, Math.pow(rimGlow, 1.4) * 0.72);

    const lumJitter = 0.88 + rng() * 0.24;

    pushPoint({
      sx, sy, sz,
      bx: bx + jx, by: by + jy, bz: bz + jz,
      fx: fx + jx, fy: fy + jy, fz: fz + jz,
      r: clamp(shaded[0] * lumJitter, 0, 1),
      g: clamp(shaded[1] * lumJitter, 0, 1),
      b: clamp(shaded[2] * lumJitter, 0, 1),
      scale: 0.74 + rng() * 0.44 + rimGlow * 0.16,
      order: tSpiral, // 0 outer -> 1 inner (outer petals bloom first!)
      part: 0,
      langIdx: idx % languageCount,
    });
  }

  // --------------------------------------------------------------------------
  // 1B. LUMINOUS CENTER EYE / PISTIL (120 points, visible in overhead bloom)
  // --------------------------------------------------------------------------
  for (let i = 0; i < PISTIL_POINTS; i++) {
    const r = Math.pow(rng(), 0.7) * 0.14;
    const a = rng() * Math.PI * 2;
    const px = Math.cos(a) * r;
    const pz = Math.sin(a) * r;
    const pyBud = 1.15 + rng() * 0.22;
    const pyBloom = 1.42 + rng() * 0.18;

    const col = mixRgb(stemEmerald, stemHighlight, 0.55 + rng() * 0.45);
    pushPoint({
      sx: (rng() - 0.5) * 6,
      sy: 1.0 + rng() * 2.5,
      sz: (rng() - 0.5) * 6,
      bx: px, by: pyBud, bz: pz,
      fx: px, fy: pyBloom, fz: pz,
      r: col[0], g: col[1], b: col[2],
      scale: 0.65 + rng() * 0.25,
      order: 0.95,
      part: 1,
      langIdx: idx % languageCount,
    });
  }

  // --------------------------------------------------------------------------
  // 2. CALYX & RECEPTACLE (750 points)
  // --------------------------------------------------------------------------
  const receptacleCount = 220;
  for (let i = 0; i < receptacleCount; i++) {
    const v = rng();
    const theta = rng() * Math.PI * 2;
    const bulbProfile = 0.11 + 0.26 * Math.sin(v * Math.PI * 0.84);
    const r = bulbProfile * (0.85 + 0.15 * rng());
    const y = -0.58 + v * 0.44;
    const c = stemCenter(-0.54);
    const x = c.x + Math.cos(theta) * r;
    const z = c.z + Math.sin(theta) * r;

    const col = mixRgb(stemDarkGreen, stemEmerald, 0.45 + 0.55 * v);
    pushPoint({
      sx: (rng() - 0.5) * 11,
      sy: -4.2 + rng() * 3.6,
      sz: (rng() - 0.5) * 8,
      bx: x, by: y, bz: z,
      fx: x, fy: y, fz: z,
      r: col[0], g: col[1], b: col[2],
      scale: 0.78 + rng() * 0.34,
      order: 0.15,
      part: 1,
      langIdx: idx % languageCount,
    });
  }

  const sepalCount = CALYX_POINTS - receptacleCount; // 530
  for (let i = 0; i < sepalCount; i++) {
    const sepalIdx = i % 5;
    const baseAngle = (sepalIdx * Math.PI * 2) / 5 + 0.28;
    const v = Math.pow(rng(), 0.75);
    const u = rng() * 2 - 1;
    const sepalW =
      (1 - Math.pow(v, 0.8)) * 0.23 * Math.sin(v * Math.PI * 0.85 + 0.25);

    const c = stemCenter(-0.52);
    const rBud = 0.34 + v * 0.24;
    const yBud = -0.44 + v * 1.15;

    const bloomAngle = 1.15 + v * 0.85;
    const rBloom = 0.36 + Math.sin(bloomAngle) * (v * 1.28);
    const yBloom = -0.44 + Math.cos(bloomAngle) * (v * 1.12);

    const cosA = Math.cos(baseAngle);
    const sinA = Math.sin(baseAngle);

    const bx = c.x + rBud * cosA + u * sepalW * -sinA;
    const bz = c.z + rBud * sinA + u * sepalW * cosA;
    const by = yBud;

    const fx = c.x + rBloom * cosA + u * sepalW * -sinA;
    const fz = c.z + rBloom * sinA + u * sepalW * cosA;
    const fy = yBloom;

    const col = mixRgb(stemEmerald, stemMint, v * 0.9);
    pushPoint({
      sx: (rng() - 0.5) * 12,
      sy: -5.0 + rng() * 4.0,
      sz: (rng() - 0.5) * 9,
      bx, by, bz,
      fx, fy, fz,
      r: col[0], g: col[1], b: col[2],
      scale: 0.78 + rng() * 0.36,
      order: 0.18,
      part: 1,
      langIdx: idx % languageCount,
    });
  }

  // --------------------------------------------------------------------------
  // 3. STEM & THORNS (1,350 points)
  // --------------------------------------------------------------------------
  const thornPoints = 150;
  const mainStemPoints = STEM_POINTS - thornPoints; // 1200

  for (let i = 0; i < mainStemPoints; i++) {
    const t = i / (mainStemPoints - 1);
    const y = -0.54 - t * 5.05;
    const c = stemCenter(y);
    const theta = rng() * Math.PI * 2;
    const radius = (0.105 - t * 0.022) * (0.72 + 0.28 * rng());
    const x = c.x + Math.cos(theta) * radius;
    const z = c.z + Math.sin(theta) * radius;

    const shade = 0.5 + 0.5 * Math.cos(theta - 0.6);
    const col = mixRgb(stemDarkGreen, stemMint, shade * 0.92);

    pushPoint({
      sx: (rng() - 0.5) * 10,
      sy: -7.5 + rng() * 5.5,
      sz: (rng() - 0.5) * 8,
      bx: x, by: y, bz: z,
      fx: x, fy: y, fz: z,
      r: col[0], g: col[1], b: col[2],
      scale: 0.78 + rng() * 0.34,
      order: 0.05,
      part: 1,
      langIdx: idx % languageCount,
    });
  }

  const thornHeights = [-1.3, -2.1, -2.9, -3.7, -4.5, -5.15];
  for (let i = 0; i < thornPoints; i++) {
    const ti = i % thornHeights.length;
    const yBase = thornHeights[ti];
    const angle = ti * 2.2 + 0.5;
    const c = stemCenter(yBase);
    const v = rng();
    const rSpread = (1 - v) * 0.045;
    const dist = 0.09 + v * 0.24;
    const droop = -v * v * 0.12;

    const x = c.x + Math.cos(angle) * dist + (rng() - 0.5) * rSpread;
    const z = c.z + Math.sin(angle) * dist + (rng() - 0.5) * rSpread;
    const y = yBase + droop + (rng() - 0.5) * rSpread;

    const col = mixRgb(stemEmerald, stemHighlight, v * 0.88);
    pushPoint({
      sx: (rng() - 0.5) * 10,
      sy: -7.2 + rng() * 4.8,
      sz: (rng() - 0.5) * 8,
      bx: x, by: y, bz: z,
      fx: x, fy: y, fz: z,
      r: col[0], g: col[1], b: col[2],
      scale: 0.70 + rng() * 0.28,
      order: 0.08,
      part: 1,
      langIdx: idx % languageCount,
    });
  }

  // --------------------------------------------------------------------------
  // 4. COMPOUND ROSE LEAVES (1,586 points: 2 trifoliate branches + 1 lower leaf)
  // --------------------------------------------------------------------------
  const leaflets = [
    // Right compound branch at y = -1.95 (terminal + 2 lateral leaflets)
    { y: -1.95, yaw: 0.22, pitch: -0.26, len: 1.45, width: 0.56, roll: 0.22, offset: [0.55, -0.1, 0] },
    { y: -1.95, yaw: 0.78, pitch: -0.32, len: 1.05, width: 0.44, roll: 0.30, offset: [0.30, -0.04, 0.18] },
    { y: -1.95, yaw: -0.34, pitch: -0.30, len: 1.05, width: 0.44, roll: 0.12, offset: [0.30, -0.04, -0.18] },
    // Left compound branch at y = -3.05
    { y: -3.05, yaw: Math.PI - 0.20, pitch: -0.30, len: 1.55, width: 0.60, roll: -0.20, offset: [-0.55, -0.1, 0] },
    { y: -3.05, yaw: Math.PI - 0.75, pitch: -0.34, len: 1.10, width: 0.46, roll: -0.28, offset: [-0.30, -0.04, 0.18] },
    { y: -3.05, yaw: Math.PI + 0.36, pitch: -0.32, len: 1.10, width: 0.46, roll: -0.10, offset: [-0.30, -0.04, -0.18] },
    // Lower accent leaflet at y = -4.20
    { y: -4.20, yaw: -0.45, pitch: -0.38, len: 1.35, width: 0.52, roll: 0.18, offset: [0.25, -0.05, -0.12] },
  ];

  for (let i = 0; i < LEAF_POINTS; i++) {
    const leaf = leaflets[i % leaflets.length];
    const c = stemCenter(leaf.y);

    const isStalk = rng() < 0.14;
    let lxLeaf, lyLeaf, lzLeaf, veinGlow;

    if (isStalk) {
      const t = rng();
      lxLeaf = t * 0.48;
      lyLeaf = Math.sin(t * 1.2) * 0.04 + (rng() - 0.5) * 0.025;
      lzLeaf = (rng() - 0.5) * 0.025;
      veinGlow = 0.7;
    } else {
      const v = Math.pow(rng(), 0.78);
      const edgeBias = rng() < 0.38;
      const side = rng() < 0.5 ? -1 : 1;
      const u = edgeBias ? side * (0.78 + 0.22 * rng()) : rng() * 2 - 1;

      const serration = 1 + 0.065 * Math.sin(v * Math.PI * 11);
      const bladeW =
        Math.sin(v * Math.PI) *
        Math.pow(1 - v * 0.32, 0.5) *
        leaf.width *
        serration;

      lxLeaf = 0.12 + v * leaf.len;
      lzLeaf = u * bladeW;
      lyLeaf =
        Math.sin(v * Math.PI * 0.85) * 0.13 -
        v * v * 0.26 +
        Math.abs(u) * 0.09;

      veinGlow = Math.max(
        clamp(1 - Math.abs(u) * 6, 0, 1) * 0.8,
        clamp((Math.abs(u) - 0.76) / 0.24, 0, 1)
      );
    }

    const cr = Math.cos(leaf.roll);
    const sr = Math.sin(leaf.roll);
    const rx = lxLeaf;
    const ry = lyLeaf * cr - lzLeaf * sr;
    const rz = lyLeaf * sr + lzLeaf * cr;

    const cp = Math.cos(leaf.pitch);
    const sp = Math.sin(leaf.pitch);
    const px0 = rx * cp - ry * sp;
    const py0 = rx * sp + ry * cp;
    const pz0 = rz;

    const cy = Math.cos(leaf.yaw);
    const sy = Math.sin(leaf.yaw);
    const wx = c.x + leaf.offset[0] * 0.5 + px0 * cy - pz0 * sy;
    const wy = leaf.y + leaf.offset[1] + py0;
    const wz = c.z + leaf.offset[2] * 0.5 + px0 * sy + pz0 * cy;

    const col = mixRgb(stemEmerald, stemHighlight, veinGlow * 0.92);
    const jitter = 0.88 + rng() * 0.22;

    pushPoint({
      sx: (rng() - 0.5) * 12,
      sy: -7.5 + rng() * 4.8,
      sz: (rng() - 0.5) * 8,
      bx: wx, by: wy, bz: wz,
      fx: wx, fy: wy, fz: wz,
      r: clamp(col[0] * jitter, 0, 1),
      g: clamp(col[1] * jitter, 0, 1),
      b: clamp(col[2] * jitter, 0, 1),
      scale: 0.76 + rng() * 0.36,
      order: 0.12,
      part: 1,
      langIdx: idx % languageCount,
    });
  }

  return {
    count: idx,
    scatterPos,
    budPos,
    bloomPos,
    colors,
    props,
    langIndices,
  };
}
