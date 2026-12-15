export const TOTAL_SENTENCES = 22186;

const PETAL_POINTS = 18700;
const CALYX_POINTS = 750;
const STEM_POINTS = 1250;
const LEAF_POINTS = 1486; // 18700 + 750 + 1250 + 1486 = 22186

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
  const dy = y + 0.8;
  return {
    x: 0.22 * Math.sin(dy * 0.62),
    z: 0.14 * Math.cos(dy * 0.48) - 0.14,
  };
}

/**
 * Generates exact 22,186 3D coordinates + attributes for:
 * - Scatter start cloud
 * - Closed rosebud + stem
 * - Full blooming rose + flared calyx + stem + leaves
 */
export function generateRoseCoordinates(languageCount = 117) {
  const rng = createRng(11722186);

  const scatterPos = new Float32Array(TOTAL_SENTENCES * 3);
  const budPos = new Float32Array(TOTAL_SENTENCES * 3);
  const bloomPos = new Float32Array(TOTAL_SENTENCES * 3);
  const colors = new Float32Array(TOTAL_SENTENCES * 3);
  const scales = new Float32Array(TOTAL_SENTENCES);
  const petalOrder = new Float32Array(TOTAL_SENTENCES); // 0..1 (outer->inner stagger)
  const partType = new Float32Array(TOTAL_SENTENCES); // 0 = petal, 1 = stem/calyx/leaf
  const langIndices = new Uint16Array(TOTAL_SENTENCES);
  const randomPhase = new Float32Array(TOTAL_SENTENCES);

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

    scales[idx] = scale;
    petalOrder[idx] = order;
    partType[idx] = part;
    langIndices[idx] = langIdx;
    randomPhase[idx] = rng() * Math.PI * 2;
    idx++;
  }

  // Palette colors (linear-friendly vibrant rose & emerald shades)
  const deepCrimson = [0.58, 0.06, 0.25];
  const richRose = [0.86, 0.15, 0.46];
  const vibrantPink = [0.96, 0.42, 0.68];
  const softBlush = [0.99, 0.68, 0.82];
  const luminousRim = [1.0, 0.86, 0.93];

  const stemDarkGreen = [0.09, 0.48, 0.24];
  const stemEmerald = [0.16, 0.78, 0.42];
  const stemMint = [0.46, 0.94, 0.64];
  const stemHighlight = [0.72, 0.98, 0.80];

  // --------------------------------------------------------------------------
  // 1. ROSE PETALS (36 phyllotactic petals = 18,700 points)
  // --------------------------------------------------------------------------
  const numPetals = 36;
  const goldenAngle = 2.39996323; // ~137.508 deg

  const petalWeights = [];
  let weightSum = 0;
  for (let p = 0; p < numPetals; p++) {
    const t = p / (numPetals - 1);
    const w = 0.48 + 0.95 * Math.pow(t, 0.85);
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
    const t = p / (numPetals - 1); // 0 = inner center, 1 = outer skirt
    const azimuth = p * goldenAngle + (rng() - 0.5) * 0.08;
    const cosA = Math.cos(azimuth);
    const sinA = Math.sin(azimuth);

    // Bud configuration (tight vertical cup)
    const rBaseBud = 0.06 + 0.46 * Math.pow(t, 0.82);
    const tiltBud = 0.03 + 0.27 * Math.pow(t, 1.05);
    const heightBud = 2.05 + 0.95 * Math.pow(t, 0.65);
    const widthScaleBud = 0.46 + 0.56 * Math.pow(t, 0.72);
    const yBaseBud = -0.35 + 0.22 * (1 - t);

    // Bloom configuration (lush wide open layered rose)
    const rBaseBloom = 0.09 + 0.96 * Math.pow(t, 0.92);
    const tiltBloom = 0.14 + 1.46 * Math.pow(t, 0.82);
    const heightBloom = 1.95 + 2.05 * Math.pow(t, 0.68);
    const widthScaleBloom = 0.62 + 1.38 * Math.pow(t, 0.75);
    const yBaseBloom = -0.52 + 0.58 * (1 - Math.pow(t, 0.9));

    const count = petalCounts[p];
    for (let j = 0; j < count; j++) {
      // Bias slightly toward upper half & margins so petal outlines glow crisply
      const edgeRoll = rng();
      let v, u;
      if (edgeRoll < 0.22) {
        // Upper lip highlight band
        v = 0.76 + 0.24 * Math.pow(rng(), 0.7);
        u = (rng() * 2 - 1);
      } else if (edgeRoll < 0.34) {
        // Side margins
        v = 0.12 + 0.88 * rng();
        const side = rng() < 0.5 ? -1 : 1;
        u = side * (0.76 + 0.24 * rng());
      } else {
        // Interior petal surface
        v = Math.pow(rng(), 0.78);
        u = rng() * 2 - 1;
      }

      // Petal silhouette width profile
      const profileW =
        Math.pow(Math.sin(v * Math.PI * 0.88), 0.62) *
        (0.32 + 0.68 * Math.sin(v * Math.PI * 0.54));

      // Subtle heart-shaped notch / organic scallop at top
      const rimWave =
        Math.sin(u * Math.PI * 2.5 + p * 1.37) * 0.055 * Math.pow(v, 2.0);
      const radialMicroNoise = (rng() - 0.5) * 0.035;

      // Compute position helper for bud vs bloom state
      const computeLocal = (rBase, tilt, petalH, wScale, yBase, isBud) => {
        const localX = u * profileW * wScale;
        const localY = v * petalH + rimWave * petalH * 0.35;

        // Concave cupping along u
        const cupStrength = isBud ? 0.36 : 0.34 + 0.26 * t;
        let localZ = -(1 - u * u) * cupStrength * Math.sin(v * Math.PI * 0.9);

        // In bud: tip curves inward to close the rosebud
        // In bloom: upper 30% curls outward (recurve) like a real rose!
        if (isBud) {
          if (v > 0.55) {
            const closeFactor = Math.pow((v - 0.55) / 0.45, 1.8);
            localZ -= closeFactor * (0.28 + 0.24 * (1 - t));
          }
        } else {
          if (v > 0.64) {
            const recurve = Math.pow((v - 0.64) / 0.36, 2.0);
            localZ += recurve * (0.32 + 0.62 * t) * (1 - 0.25 * u * u);
          }
        }

        // Tilt petal outward around base hinge (rotating in Y-Z plane of petal)
        const cosT = Math.cos(tilt);
        const sinT = Math.sin(tilt);
        const tiltedY = localY * cosT - localZ * sinT;
        const tiltedZ = localY * sinT + localZ * cosT;

        const radialDist = rBase + tiltedZ + radialMicroNoise;

        // Swirl/wrap tangential angle slightly for authentic spiral overlap
        const spiralTwist = (1 - t) * 0.35 * (1 - v) + u * 0.14;
        const angle = azimuth + spiralTwist * 0.18;
        const cA = Math.cos(angle);
        const sA = Math.sin(angle);

        // Radial direction = (cA, sA), Tangent direction = (-sA, cA)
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

      // Scatter start position: wide sweeping galaxy cloud in upper 2/3
      const sAngle = rng() * Math.PI * 2;
      const sRadius = 2.0 + Math.pow(rng(), 0.58) * 14.5;
      const sx = Math.cos(sAngle) * sRadius + (rng() - 0.5) * 3.0;
      const sz = Math.sin(sAngle) * sRadius * 0.68 + (rng() - 0.5) * 3.0;
      const sy = -1.8 + rng() * 9.5 + Math.sin(sRadius * 0.4) * 1.1;

      // Color gradient: deep crimson inside lower folds -> vibrant rose -> luminous pink rim
      const edgeProx = Math.max(
        clamp((v - 0.68) / 0.32, 0, 1),
        clamp((Math.abs(u) - 0.74) / 0.26, 0, 1) * 0.78
      );
      let baseCol;
      if (t < 0.25) {
        baseCol = mixRgb(softBlush, vibrantPink, t / 0.25);
      } else if (t < 0.65) {
        baseCol = mixRgb(vibrantPink, richRose, (t - 0.25) / 0.4);
      } else {
        baseCol = mixRgb(richRose, deepCrimson, (t - 0.65) / 0.35);
      }

      // Darken base of each petal slightly for natural depth contrast
      const baseShadow = clamp((0.35 - v) / 0.35, 0, 1) * 0.45;
      baseCol = mixRgb(baseCol, deepCrimson, baseShadow);

      // Brighten petal rims & tips
      let finalCol = mixRgb(baseCol, luminousRim, edgeProx * 0.68);
      if (t < 0.16 && v > 0.72) {
        finalCol = mixRgb(finalCol, [1.0, 0.94, 0.97], 0.55);
      }

      // Slight per-word brightness sparkle
      const lumJitter = 0.88 + rng() * 0.24;

      pushPoint({
        sx, sy, sz,
        bx, by, bz,
        fx, fy, fz,
        r: clamp(finalCol[0] * lumJitter, 0, 1),
        g: clamp(finalCol[1] * lumJitter, 0, 1),
        b: clamp(finalCol[2] * lumJitter, 0, 1),
        scale: 0.78 + rng() * 0.48 + edgeProx * 0.14,
        order: 1 - t, // outer petals have order ~0, inner ~1 -> outer blooms first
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
    const v = rng(); // 0 = bottom of bulb (-0.85), 1 = top (-0.30)
    const theta = rng() * Math.PI * 2;
    const bulbProfile = 0.16 + 0.36 * Math.sin(v * Math.PI * 0.82);
    const r = bulbProfile * (0.85 + 0.15 * rng());
    const y = -0.88 + v * 0.58;
    const c = stemCenter(-0.82);
    const x = c.x + Math.cos(theta) * r;
    const z = c.z + Math.sin(theta) * r;

    const col = mixRgb(stemDarkGreen, stemEmerald, 0.45 + 0.55 * v);
    pushPoint({
      sx: (rng() - 0.5) * 14,
      sy: -4.5 + rng() * 4.5,
      sz: (rng() - 0.5) * 10,
      bx: x, by: y, bz: z,
      fx: x, fy: y, fz: z,
      r: col[0], g: col[1], b: col[2],
      scale: 0.76 + rng() * 0.35,
      order: 0.15,
      part: 1,
      langIdx: idx % languageCount,
    });
  }

  const sepalCount = CALYX_POINTS - receptacleCount; // 530 points across 5 sepals
  for (let i = 0; i < sepalCount; i++) {
    const sepalIdx = i % 5;
    const baseAngle = (sepalIdx * Math.PI * 2) / 5 + 0.3;
    const v = Math.pow(rng(), 0.75); // 0 = base, 1 = sharp tip
    const u = rng() * 2 - 1;
    const sepalW = (1 - Math.pow(v, 0.8)) * 0.28 * Math.sin(v * Math.PI * 0.85 + 0.25);

    const c = stemCenter(-0.78);
    // In bud: sepals hug tightly upward; in bloom: sepals flare outward and curl down
    const budAngle = 0.18 + v * 0.25;
    const bloomAngle = 1.25 + v * 0.85;

    const rBud = 0.42 + v * 0.22;
    const yBud = -0.68 + v * 1.48;

    const rBloom = 0.45 + Math.sin(bloomAngle) * (v * 1.55);
    const yBloom = -0.65 + Math.cos(bloomAngle) * (v * 1.45);

    const cosA = Math.cos(baseAngle);
    const sinA = Math.sin(baseAngle);

    const bx = c.x + rBud * cosA + u * sepalW * -sinA;
    const bz = c.z + rBud * sinA + u * sepalW * cosA;
    const by = yBud;

    const fx = c.x + rBloom * cosA + u * sepalW * -sinA;
    const fz = c.z + rBloom * sinA + u * sepalW * cosA;
    const fy = yBloom;

    const col = mixRgb(stemEmerald, stemMint, v * 0.85);
    pushPoint({
      sx: (rng() - 0.5) * 16,
      sy: -5.5 + rng() * 4.5,
      sz: (rng() - 0.5) * 11,
      bx, by, bz,
      fx, fy, fz,
      r: col[0], g: col[1], b: col[2],
      scale: 0.74 + rng() * 0.38,
      order: 0.2,
      part: 1,
      langIdx: idx % languageCount,
    });
  }

  // --------------------------------------------------------------------------
  // 3. STEM & THORNS (1,250 points)
  // --------------------------------------------------------------------------
  const thornPoints = 150;
  const mainStemPoints = STEM_POINTS - thornPoints; // 1100

  for (let i = 0; i < mainStemPoints; i++) {
    const t = i / (mainStemPoints - 1);
    const y = -0.82 - t * 5.75; // -0.82 down to -6.57
    const c = stemCenter(y);
    const theta = rng() * Math.PI * 2;
    const radius = (0.145 - t * 0.03) * (0.72 + 0.28 * rng());
    const x = c.x + Math.cos(theta) * radius;
    const z = c.z + Math.sin(theta) * radius;

    const shade = 0.5 + 0.5 * Math.cos(theta - 0.6);
    const col = mixRgb(stemDarkGreen, stemMint, shade * 0.85);

    pushPoint({
      sx: (rng() - 0.5) * 16,
      sy: -8.5 + rng() * 6.5,
      sz: (rng() - 0.5) * 12,
      bx: x, by: y, bz: z,
      fx: x, fy: y, fz: z,
      r: col[0], g: col[1], b: col[2],
      scale: 0.72 + rng() * 0.36,
      order: 0.05,
      part: 1,
      langIdx: idx % languageCount,
    });
  }

  // 6 Rose Thorns along the stem
  const thornHeights = [-1.6, -2.5, -3.3, -4.1, -5.0, -5.8];
  for (let i = 0; i < thornPoints; i++) {
    const ti = i % thornHeights.length;
    const yBase = thornHeights[ti];
    const angle = ti * 2.2 + 0.5;
    const c = stemCenter(yBase);
    const v = rng(); // 0 = stem surface, 1 = sharp thorn tip
    const rSpread = (1 - v) * 0.06;
    const dist = 0.12 + v * 0.28;
    const droop = -v * v * 0.14;

    const x = c.x + Math.cos(angle) * dist + (rng() - 0.5) * rSpread;
    const z = c.z + Math.sin(angle) * dist + (rng() - 0.5) * rSpread;
    const y = yBase + droop + (rng() - 0.5) * rSpread;

    const col = mixRgb(stemEmerald, stemHighlight, v * 0.85);
    pushPoint({
      sx: (rng() - 0.5) * 14,
      sy: -8.0 + rng() * 5.0,
      sz: (rng() - 0.5) * 10,
      bx: x, by: y, bz: z,
      fx: x, fy: y, fz: z,
      r: col[0], g: col[1], b: col[2],
      scale: 0.65 + rng() * 0.28,
      order: 0.08,
      part: 1,
      langIdx: idx % languageCount,
    });
  }

  // --------------------------------------------------------------------------
  // 4. LEAVES (1,486 points across 3 lush rose leaves)
  // --------------------------------------------------------------------------
  const leaves = [
    { y: -2.25, yaw: 0.32, pitch: -0.32, len: 2.15, width: 0.92, roll: 0.25 },
    { y: -3.65, yaw: Math.PI - 0.28, pitch: -0.38, len: 2.35, width: 1.0, roll: -0.22 },
    { y: -4.95, yaw: -0.55, pitch: -0.44, len: 1.95, width: 0.84, roll: 0.18 },
  ];

  for (let i = 0; i < LEAF_POINTS; i++) {
    const leaf = leaves[i % leaves.length];
    const c = stemCenter(leaf.y);

    // 14% petiole stalk, 86% serrated leaf blade
    const isStalk = rng() < 0.14;
    let lx, ly, lz, veinGlow;

    if (isStalk) {
      const t = rng();
      lx = t * 0.42;
      ly = Math.sin(t * 1.2) * 0.06 + (rng() - 0.5) * 0.04;
      lz = (rng() - 0.5) * 0.04;
      veinGlow = 0.6;
    } else {
      const v = Math.pow(rng(), 0.78); // 0 = leaf base, 1 = pointed tip
      const edgeBias = rng() < 0.28;
      const side = rng() < 0.5 ? -1 : 1;
      const u = edgeBias ? side * (0.78 + 0.22 * rng()) : rng() * 2 - 1;

      // Rose leaflet oval pointed silhouette + gentle serration
      const serration = 1 + 0.05 * Math.sin(v * Math.PI * 10);
      const bladeW =
        Math.sin(v * Math.PI) *
        Math.pow(1 - v * 0.35, 0.5) *
        leaf.width *
        serration;

      lx = 0.38 + v * leaf.len;
      lz = u * bladeW;
      // Natural arch/droop + V-fold along midrib
      ly =
        Math.sin(v * Math.PI * 0.85) * 0.18 -
        v * v * 0.35 +
        Math.abs(u) * 0.12;

      veinGlow = Math.max(
        clamp(1 - Math.abs(u) * 6, 0, 1) * 0.7,
        clamp((Math.abs(u) - 0.78) / 0.22, 0, 1)
      );
    }

    // Apply leaf roll, pitch, yaw around stem attachment point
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

    const col = mixRgb(stemEmerald, stemHighlight, veinGlow * 0.85);
    const jitter = 0.88 + rng() * 0.22;

    pushPoint({
      sx: (rng() - 0.5) * 18,
      sy: -8.5 + rng() * 5.5,
      sz: (rng() - 0.5) * 12,
      bx: wx, by: wy, bz: wz,
      fx: wx, fy: wy, fz: wz,
      r: clamp(col[0] * jitter, 0, 1),
      g: clamp(col[1] * jitter, 0, 1),
      b: clamp(col[2] * jitter, 0, 1),
      scale: 0.74 + rng() * 0.42,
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
    scales,
    petalOrder,
    partType,
    langIndices,
    randomPhase,
  };
}
