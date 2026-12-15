export const TOTAL_SENTENCES = 22186;

const PETAL_POINTS = 18230;
const PISTIL_POINTS = 120;
const CALYX_POINTS = 750;
const STEM_POINTS = 1200;
const LEAF_POINTS = 1886; // 18230 + 120 + 750 + 1200 + 1886 = 22186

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
 * Generates exact 22,186 3D coordinates + attributes:
 * - 34 sculpted, cylindrically-cupped, velvet-curled rose petals across 5 whorls
 * - 5 pointed calyx sepals + swollen green receptacle + center pistil
 * - Curved thorny stem + 2 detailed compound rose leaf branches with herringbone veins & serrated margins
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

  // Rich botanical rose palette with strong velvet shadow -> glowing rim contrast
  const deepWine = [0.24, 0.02, 0.11];
  const crimsonRose = [0.66, 0.07, 0.29];
  const velvetRose = [0.92, 0.22, 0.52];
  const softPetalPink = [0.99, 0.50, 0.74];
  const blushHighlight = [1.0, 0.78, 0.89];
  const silkRim = [1.0, 0.94, 0.98];

  const stemDarkGreen = [0.06, 0.40, 0.19];
  const stemEmerald = [0.16, 0.78, 0.41];
  const stemMint = [0.42, 0.95, 0.62];
  const leafVeinGlow = [0.76, 1.0, 0.84];

  const lLen = Math.hypot(0.35, 0.85, 0.40);
  const lx = 0.35 / lLen;
  const ly = 0.85 / lLen;
  const lz = 0.40 / lLen;

  // --------------------------------------------------------------------------
  // 1. 34 SCULPTED CUPPED ROSE PETALS IN 5 BOTANICAL WHORLS (18,230 points)
  // --------------------------------------------------------------------------
  const whorls = [
    // Inner tight spiral cone
    { count: 6, rBud: 0.10, rBloom: 0.16, tiltBud: 0.04, tiltBloom: 0.18, hBud: 1.55, hBloom: 1.50, arc: 1.15, wScale: 0.58, recurve: 0.10, t0: 0.00, t1: 0.18 },
    // Inner cupped ring
    { count: 7, rBud: 0.18, rBloom: 0.34, tiltBud: 0.10, tiltBloom: 0.42, hBud: 1.75, hBloom: 1.72, arc: 1.05, wScale: 0.84, recurve: 0.26, t0: 0.18, t1: 0.38 },
    // Middle full velvet petals
    { count: 8, rBud: 0.26, rBloom: 0.56, tiltBud: 0.16, tiltBloom: 0.68, hBud: 1.90, hBloom: 1.94, arc: 0.92, wScale: 1.12, recurve: 0.42, t0: 0.38, t1: 0.62 },
    // Outer plush petals
    { count: 7, rBud: 0.34, rBloom: 0.78, tiltBud: 0.22, tiltBloom: 0.94, hBud: 2.02, hBloom: 2.12, arc: 0.82, wScale: 1.36, recurve: 0.55, t0: 0.62, t1: 0.82 },
    // Guard skirt petals
    { count: 6, rBud: 0.42, rBloom: 0.98, tiltBud: 0.27, tiltBloom: 1.18, hBud: 2.08, hBloom: 2.18, arc: 0.74, wScale: 1.52, recurve: 0.62, t0: 0.82, t1: 1.00 },
  ];

  const petals = [];
  const goldenAngle = 2.39996323;
  let globalPetalIdx = 0;
  for (let wi = 0; wi < whorls.length; wi++) {
    const wh = whorls[wi];
    for (let k = 0; k < wh.count; k++) {
      const localFrac = k / wh.count;
      const t = lerp(wh.t0, wh.t1, localFrac);
      const azimuth =
        globalPetalIdx * goldenAngle +
        wi * 0.45 +
        (rng() - 0.5) * 0.08;
      petals.push({
        wh,
        t,
        azimuth,
        weight: 0.55 + 0.95 * Math.pow(t, 0.82),
        seedOffset: rng() * 10,
      });
      globalPetalIdx++;
    }
  }

  const totalPetalWeight = petals.reduce((s, p) => s + p.weight, 0);
  let allocatedPetalPts = 0;

  for (let pi = 0; pi < petals.length; pi++) {
    const petal = petals[pi];
    const count =
      pi === petals.length - 1
        ? PETAL_POINTS - allocatedPetalPts
        : Math.round((petal.weight / totalPetalWeight) * PETAL_POINTS);
    allocatedPetalPts += count;

    const { wh, t, azimuth, seedOffset } = petal;

    const evalPetalPoint = (u, v, isBud) => {
      // Classic obovate rose petal silhouette: pinched base -> wide rounded crown
      const widthEnv =
        Math.pow(Math.sin(v * Math.PI * 0.88), 0.55) *
        (0.28 + 0.72 * Math.sin(v * Math.PI * 0.55));
      // Subtle heart-shaped cleft at very top center of petal
      const topCleft =
        1.0 - 0.055 * Math.exp(-u * u * 18.0) * Math.pow(v, 3.0);

      const height = isBud ? wh.hBud : wh.hBloom;
      const tilt = isBud ? wh.tiltBud : wh.tiltBloom;
      const rBase = isBud ? wh.rBud : wh.rBloom;
      const wScale = (isBud ? 0.52 * wh.wScale : wh.wScale) * widthEnv;
      const yBase = isBud ? -0.22 + 0.14 * (1 - t) : -0.34 + 0.46 * (1 - t);

      // Cylindrical arc wrapping around the rose center so each petal genuinely cups inward
      const arcAngle = u * wh.arc * widthEnv * (isBud ? 0.85 : 1.0);
      const cupRadius = Math.max(0.32, (isBud ? 0.55 : 0.85) + rBase * 0.65);

      let localX = Math.sin(arcAngle) * cupRadius * (wScale / (wh.arc * cupRadius * 0.55 + 0.25));
      let localZ = -(1 - Math.cos(arcAngle)) * cupRadius * (isBud ? 0.95 : 0.78);

      // Longitudinal belly cup (bulges gently outward around v = 0.5)
      localZ += Math.sin(v * Math.PI) * (isBud ? 0.12 : 0.22);

      // Bud tip curls inward to seal the bud; bloom lip rolls gracefully outward
      if (isBud) {
        if (v > 0.52) {
          const closeAmt = Math.pow((v - 0.52) / 0.48, 1.85);
          localZ -= closeAmt * (0.24 + 0.16 * (1 - t));
        }
      } else {
        if (v > 0.66) {
          const lip = Math.pow((v - 0.66) / 0.34, 1.8);
          localZ += lip * wh.recurve * (1.0 - 0.28 * u * u);
        }
      }

      // Organic velvet ruffle wave along the top rim
      const ruffle =
        Math.sin(u * Math.PI * 2.5 + seedOffset) * 0.045 * Math.pow(v, 2.2);
      const localY = v * height * topCleft + ruffle;

      // Tilt petal outward around base hinge
      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);
      const tiltedY = localY * cosT - localZ * sinT;
      const tiltedZ = localY * sinT + localZ * cosT;

      const radial = rBase + tiltedZ;
      const cA = Math.cos(azimuth);
      const sA = Math.sin(azimuth);

      return [
        radial * cA + localX * -sA,
        yBase + tiltedY,
        radial * sA + localX * cA,
      ];
    };

    for (let j = 0; j < count; j++) {
      // Sample 38% along the glowing rounded rim & side edges so every petal border pops
      const roll = rng();
      let u, v;
      if (roll < 0.24) {
        v = 0.82 + 0.18 * Math.pow(rng(), 0.6);
        u = rng() * 2 - 1;
      } else if (roll < 0.38) {
        v = 0.18 + 0.82 * rng();
        const side = rng() < 0.5 ? -1 : 1;
        u = side * (0.82 + 0.18 * rng());
      } else {
        v = 0.08 + 0.92 * Math.pow(rng(), 0.78);
        u = rng() * 2 - 1;
      }

      const [bx, by, bz] = evalPetalPoint(u, v, true);
      const [fx, fy, fz] = evalPetalPoint(u, v, false);

      // Finite-difference 3D surface normal on bloomed petal
      const pU1 = evalPetalPoint(Math.min(1, u + 0.03), v, false);
      const pU0 = evalPetalPoint(Math.max(-1, u - 0.03), v, false);
      const pV1 = evalPetalPoint(u, Math.min(1, v + 0.03), false);
      const pV0 = evalPetalPoint(u, Math.max(0.02, v - 0.03), false);

      const ux = pU1[0] - pU0[0];
      const uy = pU1[1] - pU0[1];
      const uz = pU1[2] - pU0[2];
      const vx = pV1[0] - pV0[0];
      const vy = pV1[1] - pV0[1];
      const vz = pV1[2] - pV0[2];

      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;
      if (ny < -0.2) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }

      const nDotL = clamp(nx * lx + ny * ly + nz * lz, 0, 1);

      // Horizontal swirling scatter bands at t = 0
      const bandRadius = 1.5 + Math.pow(rng(), 0.55) * 11.2;
      const bandAngle = rng() * Math.PI * 2;
      const sx = Math.cos(bandAngle) * bandRadius + (rng() - 0.5) * 2.2;
      const sz = Math.sin(bandAngle) * bandRadius * 0.56 + (rng() - 0.5) * 2.0;
      const sy = -1.2 + rng() * 6.4 + Math.sin(bandRadius * 0.45) * 0.65;

      // Crisp rim & deep pocket contrast
      const edgeProx = Math.max(
        clamp((v - 0.76) / 0.24, 0, 1),
        clamp((Math.abs(u) - 0.78) / 0.22, 0, 1) * 0.75
      );
      const pocketShadow = clamp((0.55 - v) / 0.55, 0, 1) * 0.78;

      let baseCol;
      if (t < 0.25) {
        baseCol = mixRgb(blushHighlight, softPetalPink, t / 0.25);
      } else if (t < 0.65) {
        baseCol = mixRgb(softPetalPink, velvetRose, (t - 0.25) / 0.40);
      } else {
        baseCol = mixRgb(velvetRose, crimsonRose, (t - 0.65) / 0.35);
      }

      let shaded = mixRgb(baseCol, deepWine, pocketShadow);
      shaded = mixRgb(shaded, blushHighlight, nDotL * 0.34);
      shaded = mixRgb(shaded, silkRim, Math.pow(edgeProx, 1.25) * 0.82);

      const lumJitter = 0.88 + rng() * 0.24;

      pushPoint({
        sx, sy, sz,
        bx, by, bz,
        fx, fy, fz,
        r: clamp(shaded[0] * lumJitter, 0, 1),
        g: clamp(shaded[1] * lumJitter, 0, 1),
        b: clamp(shaded[2] * lumJitter, 0, 1),
        scale: 0.74 + rng() * 0.42 + edgeProx * 0.16,
        order: 1 - t, // outer petals (t~1 -> order~0) bloom first!
        part: 0,
        langIdx: idx % languageCount,
      });
    }
  }

  // --------------------------------------------------------------------------
  // 1B. LUMINOUS CENTER EYE / PISTIL (120 points)
  // --------------------------------------------------------------------------
  for (let i = 0; i < PISTIL_POINTS; i++) {
    const r = Math.pow(rng(), 0.7) * 0.13;
    const a = rng() * Math.PI * 2;
    const px = Math.cos(a) * r;
    const pz = Math.sin(a) * r;
    const pyBud = 1.05 + rng() * 0.20;
    const pyBloom = 1.15 + rng() * 0.18;

    const col = mixRgb(stemEmerald, leafVeinGlow, 0.55 + rng() * 0.45);
    pushPoint({
      sx: (rng() - 0.5) * 6,
      sy: 0.8 + rng() * 2.4,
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
  const receptacleCount = 210;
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

  const sepalCount = CALYX_POINTS - receptacleCount; // 540
  for (let i = 0; i < sepalCount; i++) {
    const sepalIdx = i % 5;
    const baseAngle = (sepalIdx * Math.PI * 2) / 5 + 0.28;
    const v = Math.pow(rng(), 0.75);
    const u = rng() * 2 - 1;
    const sepalW =
      (1 - Math.pow(v, 0.8)) * 0.24 * Math.sin(v * Math.PI * 0.85 + 0.25);

    const c = stemCenter(-0.52);
    const rBud = 0.32 + v * 0.25;
    const yBud = -0.44 + v * 1.18;

    const bloomAngle = 1.18 + v * 0.86;
    const rBloom = 0.34 + Math.sin(bloomAngle) * (v * 1.32);
    const yBloom = -0.44 + Math.cos(bloomAngle) * (v * 1.14);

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
  // 3. STEM & THORNS (1,200 points)
  // --------------------------------------------------------------------------
  const thornPoints = 140;
  const mainStemPoints = STEM_POINTS - thornPoints; // 1060

  for (let i = 0; i < mainStemPoints; i++) {
    const t = i / (mainStemPoints - 1);
    const y = -0.54 - t * 5.05;
    const c = stemCenter(y);
    const theta = rng() * Math.PI * 2;
    const radius = (0.102 - t * 0.022) * (0.72 + 0.28 * rng());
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

    const col = mixRgb(stemEmerald, leafVeinGlow, v * 0.88);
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
  // 4. BOTANICAL COMPOUND ROSE LEAVES WITH HERRINGBONE VEINS & SERRATED EDGES
  //    (1,886 points across 2 rich compound leaf branches + 1 lower leaf)
  // --------------------------------------------------------------------------
  // Each branch starts at stemCenter(y), extends a rachis stalk, and sprouts
  // 1 large terminal leaflet + 2 connected paired side leaflets!
  const branches = [
    {
      y: -1.95,
      yaw: 0.26, // right-front
      pitch: -0.26,
      rachisLen: 0.85,
      weight: 0.42,
      leaflets: [
        { attachT: 1.0, angle: 0.0, len: 1.48, width: 0.58, roll: 0.18 },
        { attachT: 0.55, angle: 0.88, len: 0.96, width: 0.40, roll: 0.24 },
        { attachT: 0.55, angle: -0.88, len: 0.96, width: 0.40, roll: -0.10 },
      ],
    },
    {
      y: -3.15,
      yaw: Math.PI - 0.24, // left-front
      pitch: -0.30,
      rachisLen: 0.90,
      weight: 0.42,
      leaflets: [
        { attachT: 1.0, angle: 0.0, len: 1.56, width: 0.62, roll: -0.18 },
        { attachT: 0.55, angle: 0.88, len: 1.02, width: 0.42, roll: -0.24 },
        { attachT: 0.55, angle: -0.88, len: 1.02, width: 0.42, roll: 0.10 },
      ],
    },
    {
      y: -4.25,
      yaw: -0.52, // lower back-right accent
      pitch: -0.36,
      rachisLen: 0.55,
      weight: 0.16,
      leaflets: [
        { attachT: 1.0, angle: 0.0, len: 1.28, width: 0.50, roll: 0.16 },
      ],
    },
  ];

  let allocatedLeafPts = 0;
  branches.forEach((br, bi) => {
    const branchPts =
      bi === branches.length - 1
        ? LEAF_POINTS - allocatedLeafPts
        : Math.round(br.weight * LEAF_POINTS);
    allocatedLeafPts += branchPts;

    const c = stemCenter(br.y);
    const cy = Math.cos(br.yaw);
    const sy = Math.sin(br.yaw);
    const cp = Math.cos(br.pitch);
    const sp = Math.sin(br.pitch);

    const toWorld = (bxLocal, byLocal, bzLocal) => {
      const px0 = bxLocal * cp - byLocal * sp;
      const py0 = bxLocal * sp + byLocal * cp;
      const pz0 = bzLocal;
      return [
        c.x + px0 * cy - pz0 * sy,
        br.y + py0,
        c.z + px0 * sy + pz0 * cy,
      ];
    };

    const stalkPts = Math.round(branchPts * 0.12);
    const bladePts = branchPts - stalkPts;

    // 4a. Connected Rachis / Petiole Stalk
    for (let i = 0; i < stalkPts; i++) {
      const t = rng();
      const sx0 = t * br.rachisLen;
      const sy0 = Math.sin(t * 1.3) * 0.05 + (rng() - 0.5) * 0.02;
      const sz0 = (rng() - 0.5) * 0.02;
      const [wx, wy, wz] = toWorld(sx0, sy0, sz0);
      const col = mixRgb(stemDarkGreen, stemMint, 0.4 + 0.5 * t);

      pushPoint({
        sx: (rng() - 0.5) * 12,
        sy: -7.5 + rng() * 4.8,
        sz: (rng() - 0.5) * 8,
        bx: wx, by: wy, bz: wz,
        fx: wx, fy: wy, fz: wz,
        r: col[0], g: col[1], b: col[2],
        scale: 0.72 + rng() * 0.30,
        order: 0.10,
        part: 1,
        langIdx: idx % languageCount,
      });
    }

    // 4b. Connected Leaflets with Serrated Margin & Herringbone Venation
    for (let i = 0; i < bladePts; i++) {
      // Terminal leaflet gets 52%, two side leaflets get 24% each
      let lf;
      if (br.leaflets.length === 1) {
        lf = br.leaflets[0];
      } else {
        const lr = rng();
        lf = lr < 0.52 ? br.leaflets[0] : lr < 0.76 ? br.leaflets[1] : br.leaflets[2];
      }

      const attachX = lf.attachT * br.rachisLen;
      const attachY = Math.sin(lf.attachT * 1.3) * 0.05;

      const sampleMode = rng();
      let u, v, veinStrength = 0, edgeStrength = 0;

      if (sampleMode < 0.14) {
        // Central midrib vein
        v = rng();
        u = (rng() - 0.5) * 0.05;
        veinStrength = 1.0;
      } else if (sampleMode < 0.32) {
        // 6 pairs of angled herringbone lateral veins
        const veinIdx = Math.floor(rng() * 6);
        const vBase = 0.12 + veinIdx * 0.13;
        const side = rng() < 0.5 ? -1 : 1;
        const s = rng(); // 0 = midrib -> 1 = leaf margin
        u = side * s * 0.94;
        v = clamp(vBase + s * 0.14 + (rng() - 0.5) * 0.015, 0.02, 0.98);
        veinStrength = 0.82 * (1 - s * 0.35);
      } else if (sampleMode < 0.56) {
        // Crisp serrated outer edge outline
        v = Math.pow(rng(), 0.78);
        const side = rng() < 0.5 ? -1 : 1;
        u = side * (0.86 + 0.14 * rng());
        edgeStrength = 1.0;
      } else {
        // Leaf blade body
        v = Math.pow(rng(), 0.80);
        u = rng() * 2 - 1;
      }

      // Serrated oval pointed rose leaflet profile
      const teeth = 1.0 + 0.075 * Math.pow(Math.abs(Math.sin(v * Math.PI * 11)), 0.7);
      const bladeW =
        Math.sin(v * Math.PI) *
        Math.pow(1 - v * 0.34, 0.55) *
        lf.width *
        (Math.abs(u) > 0.75 ? teeth : 1.0);

      const lx0 = v * lf.len;
      const lz0 = u * bladeW;
      // Natural botanical arch + V-fold trough along midrib
      const ly0 =
        Math.sin(v * Math.PI * 0.82) * 0.14 -
        v * v * 0.25 +
        Math.abs(u) * 0.13;

      // Apply leaflet roll and yaw around attachment point on rachis
      const cr = Math.cos(lf.roll);
      const sr = Math.sin(lf.roll);
      const rx = lx0;
      const ry = ly0 * cr - lz0 * sr;
      const rz = ly0 * sr + lz0 * cr;

      const ca = Math.cos(lf.angle);
      const sa = Math.sin(lf.angle);
      const bxLocal = attachX + rx * ca - rz * sa;
      const byLocal = attachY + ry;
      const bzLocal = rx * sa + rz * ca;

      const [wx, wy, wz] = toWorld(bxLocal, byLocal, bzLocal);

      // Two-tone green leaf shading: darker underside/inner trough, luminous veins & serrated margin
      let col = mixRgb(stemDarkGreen, stemEmerald, 0.35 + 0.55 * v);
      if (u > 0) col = mixRgb(col, stemMint, 0.25); // subtle sunlit half
      col = mixRgb(col, stemMint, edgeStrength * 0.75);
      col = mixRgb(col, leafVeinGlow, veinStrength * 0.85);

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
        scale: 0.72 + rng() * 0.34 + veinStrength * 0.08,
        order: 0.12,
        part: 1,
        langIdx: idx % languageCount,
      });
    }
  });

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
