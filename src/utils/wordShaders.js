import * as THREE from 'three';

const ATLAS_SIZE = 2048;
const COLS = 4;
const ROWS = 16;
const CELL_W = ATLAS_SIZE / COLS; // 512
const CELL_H = ATLAS_SIZE / ROWS; // 128
const CELLS_PER_ATLAS = COLS * ROWS; // 64

/**
 * Draws all 117 multilingual phrases into two high-DPI 2048x2048 CanvasTextures
 * and returns exact UV rects + natural aspect ratios for each phrase.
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

    // Auto-fit font size so even long phrases never clip inside 512x128
    let fontSize = 54;
    ctx.font = `500 ${fontSize}px ${fontStack}`;
    let measured = ctx.measureText(entry.text).width;
    const maxTextWidth = CELL_W - 36;
    if (measured > maxTextWidth) {
      fontSize = Math.max(20, Math.floor((fontSize * maxTextWidth) / measured));
      ctx.font = `500 ${fontSize}px ${fontStack}`;
      measured = ctx.measureText(entry.text).width;
    }

    const cx = cellX + CELL_W * 0.5;
    const cy = cellY + CELL_H * 0.52;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Subtle soft glow + crisp pure white text (tinted in shader)
    ctx.shadowColor = 'rgba(255, 255, 255, 0.48)';
    ctx.shadowBlur = 5;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(entry.text, cx, cy);
    ctx.restore();

    // Tight horizontal crop around actual glyph width + small glow padding
    const paddedW = Math.min(CELL_W - 4, Math.max(48, measured + 28));
    const u0 = (cx - paddedW * 0.5) / ATLAS_SIZE;
    const uWidth = paddedW / ATLAS_SIZE;

    // CanvasTexture uses flipY = true by default -> invert row for WebGL V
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
  attribute float aScale;
  attribute float aPetalOrder;
  attribute float aPartType;
  attribute float aRandomPhase;
  attribute vec4 aUvRect;
  attribute vec2 aMeta;

  uniform float uTime;
  uniform float uAssemble;
  uniform float uStemFocus;
  uniform float uBloom;
  uniform float uWordSize;

  varying vec2 vUv;
  varying vec3 vColor;
  varying float vAtlasIndex;
  varying float vOpacity;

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
    // Stagger assembly slightly per particle for fluid swirl convergence
    float stagger = aPartType * 0.06 + (1.0 - aPetalOrder) * 0.08;
    float localAssemble = clamp((uAssemble * 1.18 - stagger), 0.0, 1.0);
    float easeA = easeOutCubic(localAssemble);

    // Staggered outer-to-inner petal bloom
    float bloomDelay = aPetalOrder * 0.34;
    float localBloom = clamp((uBloom * 1.34 - bloomDelay), 0.0, 1.0);
    float easeB = easeInOutCubic(localBloom);

    // Interpolate bud -> bloom, then scatter -> flower
    vec3 flowerPos = mix(aBudPos, aBloomPos, easeB);

    // Organic gentle breathing & breeze once formed
    float breezeAmp = (0.015 + 0.014 * (1.0 - aPetalOrder)) * easeA;
    flowerPos.x += sin(uTime * 1.15 + aRandomPhase + flowerPos.y * 0.65) * breezeAmp;
    flowerPos.z += cos(uTime * 0.95 + aRandomPhase * 1.3 + flowerPos.x * 0.55) * breezeAmp;
    flowerPos.y += sin(uTime * 1.4 + aRandomPhase) * breezeAmp * 0.5;

    // Swirl scatter position into assembled bud/stem
    float swirlAngle = (1.0 - easeA) * (2.6 + (aRandomPhase - 3.14) * 0.35);
    vec3 swirledScatter = rotateY(aScatterPos, swirlAngle);
    vec3 worldPos = mix(swirledScatter, flowerPos, easeA);

    // View-space billboarding so every phrase faces camera horizontally
    vec4 mvCenter = modelViewMatrix * vec4(worldPos, 1.0);
    float camDist = max(0.35, -mvCenter.z);

    // Subtle scatter scale -> crisp floral scale
    float scatterBoost = mix(1.45, 1.0, easeA);
    float wordH = uWordSize * aScale * scatterBoost;
    float wordW = wordH * aMeta.y;

    vec4 mvPos = mvCenter;
    mvPos.xy += position.xy * vec2(wordW, wordH);

    gl_Position = projectionMatrix * mvPos;

    // Map unit quad UV [0..1] into the phrase's tight atlas cell rect
    vUv = aUvRect.xy + uv * aUvRect.zw;
    vAtlasIndex = aMeta.x;

    // Depth & focus shading: keep inner rose luminous without blowing out to pure white
    float distFade = smoothstep(0.18, 0.75, camDist);
    float farFade = 1.0 - smoothstep(18.0, 30.0, camDist) * 0.55;
    float stemBoost = mix(1.0, 1.18, uStemFocus * aPartType);
    float scatterFade = mix(0.62, 0.88, easeA);

    vColor = aColor * stemBoost;
    vOpacity = scatterFade * distFade * farFade;
  }
`;

export const wordFragmentShader = /* glsl */ `
  uniform sampler2D uAtlas0;
  uniform sampler2D uAtlas1;

  varying vec2 vUv;
  varying vec3 vColor;
  varying float vAtlasIndex;
  varying float vOpacity;

  void main() {
    vec4 tex = vAtlasIndex < 0.5
      ? texture2D(uAtlas0, vUv)
      : texture2D(uAtlas1, vUv);

    float alpha = tex.a * vOpacity;
    if (alpha < 0.02) discard;

    gl_FragColor = vec4(tex.rgb * vColor, alpha);
  }
`;
