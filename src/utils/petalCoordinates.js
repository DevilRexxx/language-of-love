export const TOTAL_SENTENCES = 22186;

const PETAL_POINTS = 18500;
const CALYX_POINTS = 750;
const STEM_POINTS = 1400;
const LEAF_POINTS = 1536; // 18500 + 750 + 1400 + 1536 = 22186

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
  const dy = y + 0.55;
  return {
    x: 0.17 * Math.sin(dy * 0.65),
    z: 0.11 * Math.cos(dy * 0.52) - 0.11,
  };
}

/**
 * Generates exact 22,186 3D coordinates + attributes for:
 * - Wide cosmic scatter start cloud
 * - Tight closed rosebud + stem
 * - Sculpted 28-petal 3D blooming rose with high-contrast petal rims & valleys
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

  // Strong contrast between deep core shadows and glowing petal rims
  const coreShadow = [0.28, 0.02, 0.12];
  const deepCrimson = [0.62, 0.06, 0.27];
  const richRose = [0.92, 0.18, 0.50];
  const vibrantPink = [0.99, 0.44, 0.72];
  const softBlush = [1.0, 0.74, 0.87];
  const luminousRim = [1.0, 0.93, 0.97];

  const stemDarkGreen = [0.07, 0.45, 0.22];
  const stemEmerald = [0.18, 0.85, 0.46];
  const stemMint = [0.48, 0.98, 0.68];
  const stemHighlight = [0.78, 1.0, 0.86];

  // --------------------------------------------------------------------------
  // 1. ROSE PETALS (28 distinct well-separated petals = 18,500 points)
  // --------------------------------------------------------------------------
  const numPetals = 28;
  const goldenAngle = 2.39996323; // ~137.508 deg

  const petalWeights = [];
  let weightSum = 0;
  for (let p = 0; p < numPetals; p++) {
    const t = p / (numPetals - 1);
    const w = 0.55 + 0.95 * Math.pow(t, 0.85);
    petalWeights.push(w);
    weightSum += w;
  }

  const petalCounts = [];
  let allocatedPetalPts = 0;
  for (let p = 0; p < numPetals; p++) {
    const count =
      p === numPetals - 1
        ? PETAL_POINTS - allocatedPetalPts
        : Math.round((petalWeights[p] / weightSum) * PETAL_POINTS);
    petalCounts.push(count);
    allocatedPetalPts += count;
  }

  for (let p = 0; p < numPetals; p++) {
    const t = p / (numPetals - 1); // 0 = innermost heart, 1 = outer skirt
    const azimuth = p * goldenAngle + (rng() - 0.5) * 0.05;

    // Tight closed rosebud
    const rBaseBud = 0.05 + 0.34 * Math.pow(t, 0.85);
    const tiltBud = 0.02 + 0.22 * Math.pow(t, 1.05);
    const heightBud = 1.68 + 0.72 * Math.pow(t, 0.65);
    const widthScaleBud = 0.40 + 0.48 * Math.pow(t, 0.72);
    const yBaseBud = -0.22 + 0.16 * (1 - t);

    // Distinct layered open rose with breathing space between whorls
    const rBaseBloom = 0.09 + 0.72 * Math.pow(t, 0.92);
    const tiltBloom = 0.09 + 1.15 * Math.pow(t, 0.80);
    const heightBloom = 1.52 + 1.15 * Math.pow(t, 0.68);
    const widthScaleBloom = 0.56 + 1.02 * Math.pow(t, 0.74);
    const yBaseBloom = -0.34 + 0.48 * (1 - Math.pow(t, 0.9));

    const count = petalCounts[p];
    for (let j = 0; j < count; j++) {
      // 46% of points define crisp glowing petal rims & edges; 54% fill curved body
      const edgeRoll = rng();
      let v, u;
      if (edgeRoll < 0.32) {
        v = 0.79 + 0.21 * Math.pow(rng(), 0.6);
        u = rng() * 2 - 1;
      } else if (edgeRoll < 0.46) {
        v = 0.18 + 0.82 * rng();
        const side = rng() < 0.5 ? -1 : 1;
        u = side * (0.80 + 0.20 * rng());
      } else {
        v = 0.08 + 0.92 * Math.pow(rng(), 0.85);
        u = rng() * 2 - 1;
      }

      const profileW =
        Math.pow(Math.sin(v * Math.PI * 0.88), 0.58) *
        (0.32 + 0.68 * Math.sin(v * Math.PI * 0.54));

      const rimWave =
        Math.sin(u * Math.PI * 2.5 + p * 1.41) * 0.045 * Math.pow(v, 2.0);
      const radialMicroNoise = (rng() - 0.5) * 0.02;

      const computeLocal = (rBase, tilt, petalH, wScale, yBase, isBud) => {
        const localX = u * profileW * wScale;
        const localY = v * petalH + rimWave * petalH * 0.35;

        const cupStrength = isBud ? 0.28 : 0.28 + 0.22 * t;
        let localZ = -(1 - u * u) * cupStrength * Math.sin(v * Math.PI * 0.9);

        if (isBud) {
          if (v > 0.52) {
            const closeFactor = Math.pow((v - 0.52) / 0.48, 1.8);
            localZ -= closeFactor * (0.24 + 0.18 * (1 - t));
          }
        } else {
          // Graceful outward curl on the upper 32% rim of each petal
          if (v > 0.68) {
            const recurve = Math.pow((v - 0.68) / 0.32, 1.85);
            localZ += recurve * (0.25 + 0.44 * t) * (1 - 0.24 * u * u);
          }
        }

        const cosT = Math.cos(tilt);
        const sinT = Math.sin(tilt);
        const tiltedY = localY * cosT - localZ * sinT;
        const tiltedZ = localY * sinT + localZ * cosT;

        const radialDist = rBase + tiltedZ + radialMicroNoise;

        const spiralTwist = (1 - t) * 0.40 * (1 - v) + u * 0.12;
        const angle = azimuth + spiralTwist * 0.18;
        const cA = Math.cos(angle);
        const sA = Math.sin(angle);

        const px = radialDist * cA + localX * -sA;
        const pz = radialDist * sA + localX * cA;
        const py = yBase + tiltedY;

        return [px, py, pz];
      };

      const [bx, by, bz] = computeLocal(
        rBaseBud,
        tiltBud,
        heightBud,
        widthScaleBud,
        yBaseBud,
        true
      );
      const [fx, fy, fz] = computeLocal(
        rBaseBloom,
        tiltBloom,
        heightBloom,
        widthScaleBloom,
        yBaseBloom,
        false
      );

      // Wide cosmic scatter across viewport at t = 0
      const sAngle = rng() * Math.PI * 2;
      const sRadius = 1.4 + Math.pow(rng(), 0.58) * 11.5;
      const sx = Math.cos(sAngle) * sRadius + (rng() - 0.5) * 2.2;
      const sz = Math.sin(sAngle) * sRadius * 0.65 + (rng() - 0.5) * 2.2;
      const sy = -1.6 + rng() * 7.8 + Math.sin(sRadius * 0.42) * 0.85;

      const edgeProx = Math.max(
        clamp((v - 0.74) / 0.26, 0, 1),
        clamp((Math.abs(u) - 0.78) / 0.22, 0, 1) * 0.74
      );

      let baseCol;
      if (t < 0.24) {
        baseCol = mixRgb(softBlush, vibrantPink, t / 0.24);
      } else if (t < 0.65) {
        baseCol = mixRgb(vibrantPink, richRose, (t - 0.24) / 0.41);
      } else {
        baseCol = mixRgb(richRose, deepCrimson, (t - 0.65) / 0.35);
      }

      // Deep valley shadows so individual petals separate vividly
      const valleyShadow = clamp((0.56 - v) / 0.56, 0, 1) * 0.74;
      baseCol = mixRgb(baseCol, coreShadow, valleyShadow);

      let finalCol = mixRgb(baseCol, luminousRim, edgeProx * 0.85);
      if (t < 0.16 && v > 0.78) {
        finalCol = mixRgb(finalCol, [1.0, 0.97, 0.99], 0.6);
      }

      const lumJitter = 0.88 + rng() * 0.24;

      pushPoint({
        sx, sy, sz,
        bx, by, bz,
        fx, fy, fz,
        r: clamp(finalCol[0] * lumJitter, 0, 1),
        g: clamp(finalCol[1] * lumJitter, 0, 1),
        b: clamp(finalCol[2] * lumJitter, 0, 1),
        scale: 0.76 + rng() * 0.44 + edgeProx * 0.18,
        order: 1 - t,
        part: 0,
        langIdx: idx % languageCount,
      });
    }
  }

  // --------------------------------------------------------------------------
  // 2. CALYX & RECEPTACLE (750 points)
  // --------------------------------------------------------------------------
  const receptacleCount = 220;
  for (let i = 0; i < receptacleCount; i++) {
    const v = rng();
    const theta = rng() * Math.PI * 2;
    const bulbProfile = 0.12 + 0.26 * Math.sin(v * Math.PI * 0.84);
    const r = bulbProfile * (0.85 + 0.15 * rng());
    const y = -0.60 + v * 0.44;
    const c = stemCenter(-0.56);
    const x = c.x + Math.cos(theta) * r;
    const z = c.z + Math.sin(theta) * r;

    const col = mixRgb(stemDarkGreen, stemEmerald, 0.45 + 0.55 * v);
    pushPoint({
      sx: (rng() - 0.5) * 11,
      sy: -4.5 + rng() * 3.8,
      sz: (rng() - 0.5) * 8,
      bx: x, by: y, bz: z,
      fx: x, fy: y, fz: z,
      r: col[0], g: col[1], b: col[2],
      scale: 0.80 + rng() * 0.34,
      order: 0.15,
      part: 1,
      langIdx: idx % languageCount,
    });
  }

  const sepalCount = CALYX_POINTS - receptacleCount; // 530
  for (let i = 0; i < sepalCount; i++) {
    const sepalIdx = i % 5;
    const baseAngle = (sepalIdx * Math.PI * 2) / 5 + 0.3;
    const v = Math.pow(rng(), 0.75);
    const u = rng() * 2 - 1;
    const sepalW =
      (1 - Math.pow(v, 0.8)) * 0.24 * Math.sin(v * Math.PI * 0.85 + 0.25);

    const c = stemCenter(-0.54);
    const rBud = 0.34 + v * 0.18;
    const yBud = -0.44 + v * 1.16;

    const bloomAngle = 1.18 + v * 0.82;
    const rBloom = 0.36 + Math.sin(bloomAngle) * (v * 1.24);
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
      sx: (rng() - 0.5) * 13,
      sy: -5.2 + rng() * 4.0,
      sz: (rng() - 0.5) * 9,
      bx, by, bz,
      fx, fy, fz,
      r: col[0], g: col[1], b: col[2],
      scale: 0.80 + rng() * 0.36,
      order: 0.2,
      part: 1,
      langIdx: idx % languageCount,
    });
  }

  // --------------------------------------------------------------------------
  // 3. STEM & THORNS (1,400 points)
  // --------------------------------------------------------------------------
  const thornPoints = 160;
  const mainStemPoints = STEM_POINTS - thornPoints; // 1240

  for (let i = 0; i < mainStemPoints; i++) {
    const t = i / (mainStemPoints - 1);
    const y = -0.56 - t * 5.20;
    const c = stemCenter(y);
    const theta = rng() * Math.PI * 2;
    const radius = (0.105 - t * 0.022) * (0.72 + 0.28 * rng());
    const x = c.x + Math.cos(theta) * radius;
    const z = c.z + Math.sin(theta) * radius;

    const shade = 0.5 + 0.5 * Math.cos(theta - 0.6);
    const col = mixRgb(stemDarkGreen, stemMint, shade * 0.92);

    pushPoint({
      sx: (rng() - 0.5) * 13,
      sy: -7.8 + rng() * 5.6,
      sz: (rng() - 0.5) * 9,
      bx: x, by: y, bz: z,
      fx: x, fy: y, fz: z,
      r: col[0], g: col[1], b: col[2],
      scale: 0.80 + rng() * 0.34,
      order: 0.05,
      part: 1,
      langIdx: idx % languageCount,
    });
  }

  const thornHeights = [-1.35, -2.15, -2.95, -3.75, -4.55, -5.25];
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
      sx: (rng() - 0.5) * 11,
      sy: -7.4 + rng() * 4.8,
      sz: (rng() - 0.5) * 8,
      bx: x, by: y, bz: z,
      fx: x, fy: y, fz: z,
      r: col[0], g: col[1], b: col[2],
      scale: 0.72 + rng() * 0.28,
      order: 0.08,
      part: 1,
      langIdx: idx % languageCount,
    });
  }

  // --------------------------------------------------------------------------
  // 4. LEAVES (1,536 points across 3 lush serrated rose leaves)
  // --------------------------------------------------------------------------
  const leaves = [
    { y: -1.95, yaw: 0.28, pitch: -0.32, len: 1.85, width: 0.82, roll: 0.24 },
    { y: -3.10, yaw: Math.PI - 0.26, pitch: -0.36, len: 2.0, width: 0.88, roll: -0.22 },
    { y: -4.30, yaw: -0.52, pitch: -0.42, len: 1.72, width: 0.75, roll: 0.18 },
  ];

  for (let i = 0; i < LEAF_POINTS; i++) {
    const leaf = leaves[i % leaves.length];
    const c = stemCenter(leaf.y);

    const isStalk = rng() < 0.14;
    let lx, ly, lz, veinGlow;

    if (isStalk) {
      const t = rng();
      lx = t * 0.36;
      ly = Math.sin(t * 1.2) * 0.05 + (rng() - 0.5) * 0.03;
      lz = (rng() - 0.5) * 0.03;
      veinGlow = 0.68;
    } else {
      const v = Math.pow(rng(), 0.78);
      const edgeBias = rng() < 0.36;
      const side = rng() < 0.5 ? -1 : 1;
      const u = edgeBias ? side * (0.78 + 0.22 * rng()) : rng() * 2 - 1;

      const serration = 1 + 0.055 * Math.sin(v * Math.PI * 10);
      const bladeW =
        Math.sin(v * Math.PI) *
        Math.pow(1 - v * 0.35, 0.5) *
        leaf.width *
        serration;

      lx = 0.32 + v * leaf.len;
      lz = u * bladeW;
      ly =
        Math.sin(v * Math.PI * 0.85) * 0.15 -
        v * v * 0.30 +
        Math.abs(u) * 0.10;

      veinGlow = Math.max(
        clamp(1 - Math.abs(u) * 6, 0, 1) * 0.78,
        clamp((Math.abs(u) - 0.76) / 0.24, 0, 1)
      );
    }

    const cr = Math.cos(leaf.roll);
    const sr = Math.sin(leaf.roll);
    const rx = lx;
    const ry = ly * cr - lz * sr;
    const rz = ly * sr + lz * cr;

    const cp = Math.cos(leaf.pitch);
    const sp = Math.sin(leaf.pitch);
    const px0 = rx * cp - ry * sp;
    const py0 = rx * sp + ry * cp;
    const pz0 = rz;

    const cy = Math.cos(leaf.yaw);
    const sy = Math.sin(leaf.yaw);
    const wx = c.x + px0 * cy - pz0 * sy;
    const wy = leaf.y + py0;
    const wz = c.z + px0 * sy + pz0 * cy;

    const col = mixRgb(stemEmerald, stemHighlight, veinGlow * 0.92);
    const jitter = 0.9 + rng() * 0.22;

    pushPoint({
      sx: (rng() - 0.5) * 14,
      sy: -7.8 + rng() * 5.0,
      sz: (rng() - 0.5) * 9,
      bx: wx, by: wy, bz: wz,
      fx: wx, fy: wy, fz: wz,
      r: clamp(col[0] * jitter, 0, 1),
      g: clamp(col[1] * jitter, 0, 1),
      b: clamp(col[2] * jitter, 0, 1),
      scale: 0.80 + rng() * 0.38,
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
