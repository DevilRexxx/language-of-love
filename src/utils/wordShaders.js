import * as THREE from 'three';

const ATLAS_SIZE = 2048;
const COLS = 4;
const ROWS = 16;
const CELL_W = ATLAS_SIZE / COLS; // 512
const CELL_H = ATLAS_SIZE / ROWS; // 128
const CELLS_PER_ATLAS = COLS * ROWS; // 64 per atlas -> 2 atlases = 128 slots

export const DATA_TEX_W = 256;
export const DATA_TEX_H = 96; // 256 * 96 = 24,576 >= 22,186

/**
 * Draws all 117 multilingual phrases into two crisp 2048x2048 CanvasTextures
 * (512x128 per cell, up to 90px bold glyphs) for fast mobile GPU rendering.
 */
export function createWordAtlases(languages, maxAnisotropy = 4) {
  const atlasCount = Math.ceil(languages.length / CELLS_PER_ATLAS);
  const canvases = [];
  const textures = [];
  const uvMeta = [];

  for (let a = 0; a < atlasCount; a++) {
    const canvas = document.createElement('canvas');
    canvas.width = ATLAS_SIZE;
    canvas.height = ATLAS_SIZE;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);
    canvases.push(canvas);
  }

  const fontStack =
    '"Inter", "Noto Sans", "Noto Sans Bengali", "Noto Sans Devanagari", "Noto Sans Arabic", "Noto Sans SC", "Noto Sans TC", "Noto Sans JP", "Noto Sans KR", "Noto Sans Ethiopic", "Noto Sans Myanmar", "Noto Sans Khmer", system-ui, -apple-system, sans-serif';

  languages.forEach((entry, index) => {
    const atlasIndex = Math.floor(index / CELLS_PER_ATLAS);
    const localIdx = index % CELLS_PER_ATLAS;
    const col = localIdx % COLS;
    const row = Math.floor(localIdx / COLS);

    const ctx = canvases[atlasIndex].getContext('2d');
    const cellX = col * CELL_W;
    const cellY = row * CELL_H;

    let fontSize = 90;
    ctx.font = `600 ${fontSize}px ${fontStack}`;
    let measured = ctx.measureText(entry.text).width;
    const maxTextWidth = CELL_W - 36;
    if (measured > maxTextWidth) {
      fontSize = Math.max(26, Math.floor((fontSize * maxTextWidth) / measured));
      ctx.font = `600 ${fontSize}px ${fontStack}`;
      measured = ctx.measureText(entry.text).width;
    }

    const cx = cellX + CELL_W * 0.5;
    const cy = cellY + CELL_H * 0.52;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(entry.text, cx, cy);
    ctx.restore();

    const paddedW = Math.min(CELL_W - 6, Math.max(56, measured + 18));
    const paddedH = Math.min(CELL_H - 4, Math.max(52, fontSize * 1.24));
    const u0 = (cx - paddedW * 0.5) / ATLAS_SIZE;
    const uWidth = paddedW / ATLAS_SIZE;

    const vCenter = 1.0 - (cellY + CELL_H * 0.52) / ATLAS_SIZE;
    const vHeight = paddedH / ATLAS_SIZE;
    const vBottom = vCenter - vHeight * 0.5;

    uvMeta.push({
      atlasIndex,
      u0,
      v0: vBottom,
      uWidth,
      vHeight,
      aspect: paddedW / paddedH,
    });
  });

  const aniso = Math.min(4, Math.max(1, maxAnisotropy));
  for (let a = 0; a < atlasCount; a++) {
    const tex = new THREE.CanvasTexture(canvases[a]);
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = aniso;
    tex.needsUpdate = true;
    textures.push(tex);
  }

  return { textures, uvMeta };
}

function makeFloatDataTexture(data) {
  const tex = new THREE.DataTexture(
    data,
    DATA_TEX_W,
    DATA_TEX_H,
    THREE.RGBAFormat,
    THREE.FloatType
  );
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Packs all 22,186 particle attributes into 5 static RGBA32F DataTextures
 * (atlasIndex encoded in sign of uWidth, aspect in tScatter.w).
 */
export function createParticleDataTextures(coords, uvMeta) {
  const texLen = DATA_TEX_W * DATA_TEX_H * 4;
  const scatterArr = new Float32Array(texLen);
  const budArr = new Float32Array(texLen);
  const bloomArr = new Float32Array(texLen);
  const colorArr = new Float32Array(texLen);
  const uvArr = new Float32Array(texLen);

  for (let i = 0; i < coords.count; i++) {
    const i3 = i * 3;
    const i4 = i * 4;
    const m = uvMeta[coords.langIndices[i]];

    scatterArr[i4] = coords.scatterPos[i3];
    scatterArr[i4 + 1] = coords.scatterPos[i3 + 1];
    scatterArr[i4 + 2] = coords.scatterPos[i3 + 2];
    scatterArr[i4 + 3] = m.aspect;

    budArr[i4] = coords.budPos[i3];
    budArr[i4 + 1] = coords.budPos[i3 + 1];
    budArr[i4 + 2] = coords.budPos[i3 + 2];
    budArr[i4 + 3] = coords.props[i4 + 1]; // petalOrder

    bloomArr[i4] = coords.bloomPos[i3];
    bloomArr[i4 + 1] = coords.bloomPos[i3 + 1];
    bloomArr[i4 + 2] = coords.bloomPos[i3 + 2];
    bloomArr[i4 + 3] = coords.props[i4 + 2]; // partType

    colorArr[i4] = coords.colors[i3];
    colorArr[i4 + 1] = coords.colors[i3 + 1];
    colorArr[i4 + 2] = coords.colors[i3 + 2];
    colorArr[i4 + 3] = coords.props[i4]; // scale

    uvArr[i4] = m.u0;
    uvArr[i4 + 1] = m.v0;
    uvArr[i4 + 2] = m.atlasIndex > 0.5 ? -m.uWidth : m.uWidth;
    uvArr[i4 + 3] = m.vHeight;
  }

  return {
    tScatter: makeFloatDataTexture(scatterArr),
    tBud: makeFloatDataTexture(budArr),
    tBloom: makeFloatDataTexture(bloomArr),
    tColorScale: makeFloatDataTexture(colorArr),
    tUvRect: makeFloatDataTexture(uvArr),
  };
}

export const wordVertexShader = /* glsl */ `
  attribute float aParticleId;

  uniform sampler2D tScatter;
  uniform sampler2D tBud;
  uniform sampler2D tBloom;
  uniform sampler2D tColorScale;
  uniform sampler2D tUvRect;

  uniform float uTime;
  uniform float uAssemble;
  uniform float uStemFocus;
  uniform float uBloom;

  varying vec2 vUv;
  varying vec3 vColor;
  varying float vAtlasIndex;
  varying float vOpacity;
  varying float vCamDist;

  float easeOutCubic(float t) {
    float inv = 1.0 - t;
    return 1.0 - inv * inv * inv;
  }

  float easeInOutCubic(float t) {
    if (t < 0.5) return 4.0 * t * t * t;
    float f = -2.0 * t + 2.0;
    return 1.0 - 0.5 * f * f * f;
  }

  vec3 rotateY(vec3 p, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    return vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
  }

  void main() {
    float id = floor(aParticleId + 0.5);
    float row = floor(id / 256.0);
    float col = id - row * 256.0;
    vec2 dataUv = vec2((col + 0.5) / 256.0, (row + 0.5) / 96.0);

    vec4 dScatter = texture2D(tScatter, dataUv);
    vec4 dBloom = texture2D(tBloom, dataUv);
    vec4 dColor = texture2D(tColorScale, dataUv);
    vec4 aUvRect = texture2D(tUvRect, dataUv);

    float aspect = dScatter.w;
    vec3 aBloomPos = dBloom.xyz;
    float aPartType = dBloom.w;
    vec3 aColor = dColor.rgb;
    float aScale = dColor.w;
    float aRandomPhase = fract(id * 0.6180339887) * 6.2831853;

    vec3 flowerPos = aBloomPos;
    float aPetalOrder = 0.5;
    float easeA = 1.0;

    // Uniform-coherent branching skips tBud & tScatter math once bloomed/assembled
    if (uBloom < 0.999 || uAssemble < 0.999) {
      vec4 dBud = texture2D(tBud, dataUv);
      vec3 aBudPos = dBud.xyz;
      aPetalOrder = dBud.w;

      float bloomDelay = aPetalOrder * 0.36;
      float localBloom = clamp((uBloom * 1.36 - bloomDelay), 0.0, 1.0);
      float easeB = easeInOutCubic(localBloom);
      flowerPos = mix(aBudPos, aBloomPos, easeB);

      if (uAssemble < 0.999) {
        float stagger = aPartType * 0.05 + aPetalOrder * 0.08;
        float localAssemble = clamp((uAssemble * 1.15 - stagger), 0.0, 1.0);
        easeA = easeOutCubic(localAssemble);
      }
    }

    float breezeAmp = 0.008 * easeA;
    flowerPos.x += sin(uTime * 1.05 + aRandomPhase + flowerPos.y * 0.65) * breezeAmp;
    flowerPos.z += cos(uTime * 0.85 + aRandomPhase * 1.3 + flowerPos.x * 0.55) * breezeAmp;

    vec3 worldPos = flowerPos;
    if (easeA < 0.999) {
      float swirlAngle = (1.0 - easeA) * (2.6 + (aRandomPhase - 3.14) * 0.35);
      vec3 swirledScatter = rotateY(dScatter.xyz, swirlAngle);
      worldPos = mix(swirledScatter, flowerPos, easeA);
    }

    vec4 mvCenter = modelViewMatrix * vec4(worldPos, 1.0);
    float camDist = max(0.35, -mvCenter.z);

    // Balanced readable typography without excessive mobile overdraw
    float petalSize = mix(0.068, 0.054, smoothstep(2.2, 9.5, camDist));
    float stemSize = mix(0.048, 0.036, smoothstep(2.2, 9.5, camDist));
    float distScale = mix(petalSize, stemSize, aPartType);
    float scatterBoost = mix(2.05, 1.0, easeA);

    float wordH = distScale * aScale * scatterBoost;
    float clampedAspect = min(aspect, mix(4.6, 3.0, aPartType * easeA));
    float wordW = wordH * clampedAspect;

    vec4 mvPos = mvCenter;
    mvPos.xy += position.xy * vec2(wordW, wordH);

    gl_Position = projectionMatrix * mvPos;

    float absUWidth = abs(aUvRect.z);
    vAtlasIndex = aUvRect.z < 0.0 ? 1.0 : 0.0;
    vUv = vec2(aUvRect.x + uv.x * absUWidth, aUvRect.y + uv.y * aUvRect.w);
    vCamDist = camDist;

    float nearFade = smoothstep(0.20, 0.62, camDist);
    float farFade = 1.0 - smoothstep(15.0, 26.0, camDist) * 0.40;
    float stemBoost = mix(1.0, 1.18, uStemFocus * aPartType);
    float baseAlpha = mix(0.94, 0.88, aPartType);

    vColor = aColor * stemBoost;
    vOpacity = baseAlpha * nearFade * farFade;
  }
`;

export const wordFragmentShader = /* glsl */ `
  uniform sampler2D uAtlas0;
  uniform sampler2D uAtlas1;
  uniform float uCloseupMode;

  varying vec2 vUv;
  varying vec3 vColor;
  varying float vAtlasIndex;
  varying float vOpacity;
  varying float vCamDist;

  void main() {
    vec4 tex = vAtlasIndex < 0.5
      ? texture2D(uAtlas0, vUv)
      : texture2D(uAtlas1, vUv);

    float mipGain = mix(1.0, 2.35, smoothstep(3.2, 11.5, vCamDist));
    float alpha = clamp(tex.a * mipGain, 0.0, 1.0) * vOpacity;

    float closeupFade = mix(1.0, smoothstep(3.4, 1.35, vCamDist), uCloseupMode);
    alpha *= mix(1.0, 0.14 + 0.86 * closeupFade, uCloseupMode);

    if (alpha < 0.04) discard;

    gl_FragColor = vec4(vColor, alpha);
  }
`;
