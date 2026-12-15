import * as THREE from 'three';

const ATLAS_SIZE = 2048;
const COLS = 4;
const ROWS = 16;
const CELL_W = ATLAS_SIZE / COLS; // 512
const CELL_H = ATLAS_SIZE / ROWS; // 128
const CELLS_PER_ATLAS = COLS * ROWS; // 64

/**
 * Draws all 117 multilingual phrases into two crisp 2048x2048 CanvasTextures
 * with clean pure-white anti-aliased typography and exact tight UV bounds.
 */
export function createWordAtlases(languages) {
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

    let fontSize = 76;
    ctx.font = `500 ${fontSize}px ${fontStack}`;
    let measured = ctx.measureText(entry.text).width;
    const maxTextWidth = CELL_W - 40;
    if (measured > maxTextWidth) {
      fontSize = Math.max(24, Math.floor((fontSize * maxTextWidth) / measured));
      ctx.font = `500 ${fontSize}px ${fontStack}`;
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

    const paddedW = Math.min(CELL_W - 6, Math.max(56, measured + 24));
    const u0 = (cx - paddedW * 0.5) / ATLAS_SIZE;
    const uWidth = paddedW / ATLAS_SIZE;

    const vBottom = 1.0 - ((row + 1) * CELL_H) / ATLAS_SIZE;
    const vHeight = CELL_H / ATLAS_SIZE;

    uvMeta.push({
      atlasIndex,
      u0,
      v0: vBottom,
      uWidth,
      vHeight,
      aspect: paddedW / CELL_H,
    });
  });

  for (let a = 0; a < atlasCount; a++) {
    const tex = new THREE.CanvasTexture(canvases[a]);
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    textures.push(tex);
  }

  return { textures, uvMeta };
}

export const wordVertexShader = /* glsl */ `
  attribute vec3 aScatterPos;
  attribute vec3 aBudPos;
  attribute vec3 aBloomPos;
  attribute vec3 aColor;
  attribute vec4 aProps; // x: scale, y: petalOrder, z: partType, w: randomPhase
  attribute vec4 aUvRect;
  attribute vec2 aMeta;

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
    return t < 0.5
      ? 4.0 * t * t * t
      : 1.0 - pow(-2.0 * t + 2.0, 3.0) * 0.5;
  }

  vec3 rotateY(vec3 p, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    return vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
  }

  void main() {
    float aScale = aProps.x;
    float aPetalOrder = aProps.y;
    float aPartType = aProps.z;
    float aRandomPhase = aProps.w;

    float stagger = aPartType * 0.06 + (1.0 - aPetalOrder) * 0.08;
    float localAssemble = clamp((uAssemble * 1.18 - stagger), 0.0, 1.0);
    float easeA = easeOutCubic(localAssemble);

    float bloomDelay = aPetalOrder * 0.34;
    float localBloom = clamp((uBloom * 1.34 - bloomDelay), 0.0, 1.0);
    float easeB = easeInOutCubic(localBloom);

    vec3 flowerPos = mix(aBudPos, aBloomPos, easeB);

    float breezeAmp = (0.011 + 0.011 * (1.0 - aPetalOrder)) * easeA;
    flowerPos.x += sin(uTime * 1.15 + aRandomPhase + flowerPos.y * 0.65) * breezeAmp;
    flowerPos.z += cos(uTime * 0.95 + aRandomPhase * 1.3 + flowerPos.x * 0.55) * breezeAmp;
    flowerPos.y += sin(uTime * 1.4 + aRandomPhase) * breezeAmp * 0.5;

    float swirlAngle = (1.0 - easeA) * (2.5 + (aRandomPhase - 3.14) * 0.35);
    vec3 swirledScatter = rotateY(aScatterPos, swirlAngle);
    vec3 worldPos = mix(swirledScatter, flowerPos, easeA);

    vec4 mvCenter = modelViewMatrix * vec4(worldPos, 1.0);
    float camDist = max(0.35, -mvCenter.z);

    // Delicate calligraphic lace at full portrait (~0.098), crisp readable phrases up close (~0.09)
    float distScale = mix(0.088, 0.106, smoothstep(2.4, 10.0, camDist));
    float scatterBoost = mix(1.65, 1.0, easeA);
    float wordH = distScale * aScale * scatterBoost;
    float wordW = wordH * aMeta.y;

    vec4 mvPos = mvCenter;
    mvPos.xy += position.xy * vec2(wordW, wordH);

    gl_Position = projectionMatrix * mvPos;

    vUv = aUvRect.xy + uv * aUvRect.zw;
    vAtlasIndex = aMeta.x;
    vCamDist = camDist;

    float nearFade = smoothstep(0.24, 0.72, camDist);
    float farFade = 1.0 - smoothstep(15.0, 26.0, camDist) * 0.45;
    float stemBoost = mix(1.0, 1.24, uStemFocus * aPartType);
    float scatterFade = mix(0.85, 0.95, easeA);

    vColor = aColor * stemBoost;
    vOpacity = scatterFade * nearFade * farFade;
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

    // Boost mipmap alpha slightly when zoomed out so delicate letters stay crisp
    float mipBoost = mix(1.0, 1.65, smoothstep(4.2, 10.5, vCamDist));
    float alpha = clamp(tex.a * mipBoost, 0.0, 1.0) * vOpacity;

    // During close-up dive inside the rose heart, dim distant background words
    // so foreground multilingual sentences read with crystal clarity
    float closeupDim = mix(1.0, mix(0.22, 1.0, smoothstep(3.8, 1.6, vCamDist)), uCloseupMode);

    if (alpha < 0.28) discard;

    gl_FragColor = vec4(tex.rgb * vColor * closeupDim, alpha * closeupDim);
  }
`;
