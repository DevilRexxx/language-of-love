import * as THREE from 'three';

const ATLAS_SIZE = 2048;
const COLS = 4;
const ROWS = 16;
const CELL_W = ATLAS_SIZE / COLS; // 512
const CELL_H = ATLAS_SIZE / ROWS; // 128
const CELLS_PER_ATLAS = COLS * ROWS; // 64

/**
 * Draws all 117 multilingual phrases into two high-DPI 2048x2048 CanvasTextures
 * with silky anti-aliased white glyphs and subtle luminous glow.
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
    const maxTextWidth = CELL_W - 44;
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
    ctx.shadowColor = 'rgba(255, 255, 255, 0.35)';
    ctx.shadowBlur = 4;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(entry.text, cx, cy);
    ctx.restore();

    const paddedW = Math.min(CELL_W - 6, Math.max(56, measured + 26));
    const paddedH = Math.min(CELL_H - 4, Math.max(48, fontSize * 1.28));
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

    float stagger = aPartType * 0.05 + aPetalOrder * 0.08;
    float localAssemble = clamp((uAssemble * 1.15 - stagger), 0.0, 1.0);
    float easeA = easeOutCubic(localAssemble);

    // Outer petals (order ~0) unfurl smoothly ahead of inner petals (order ~1)
    float bloomDelay = aPetalOrder * 0.36;
    float localBloom = clamp((uBloom * 1.36 - bloomDelay), 0.0, 1.0);
    float easeB = easeInOutCubic(localBloom);

    vec3 flowerPos = mix(aBudPos, aBloomPos, easeB);

    float breezeAmp = (0.010 + 0.010 * (1.0 - aPetalOrder)) * easeA;
    flowerPos.x += sin(uTime * 1.1 + aRandomPhase + flowerPos.y * 0.65) * breezeAmp;
    flowerPos.z += cos(uTime * 0.9 + aRandomPhase * 1.3 + flowerPos.x * 0.55) * breezeAmp;
    flowerPos.y += sin(uTime * 1.35 + aRandomPhase) * breezeAmp * 0.45;

    float swirlAngle = (1.0 - easeA) * (2.6 + (aRandomPhase - 3.14) * 0.35);
    vec3 swirledScatter = rotateY(aScatterPos, swirlAngle);
    vec3 worldPos = mix(swirledScatter, flowerPos, easeA);

    vec4 mvCenter = modelViewMatrix * vec4(worldPos, 1.0);
    vec4 mvRoseCenter = modelViewMatrix * vec4(0.0, 0.55, 0.0, 1.0);
    float camDist = max(0.35, -mvCenter.z);

    // Tight vertical crop around glyph height -> cleaner non-overlapping words
    float distScale = mix(0.068, 0.078, smoothstep(2.2, 10.0, camDist));
    float scatterBoost = mix(1.90, 1.0, easeA);
    float wordH = distScale * aScale * scatterBoost;
    float wordW = wordH * aMeta.y;

    vec4 mvPos = mvCenter;
    mvPos.xy += position.xy * vec2(wordW, wordH);

    gl_Position = projectionMatrix * mvPos;

    vUv = aUvRect.xy + uv * aUvRect.zw;
    vAtlasIndex = aMeta.x;
    vCamDist = camDist;

    // View-space front-to-back shading: back-side petals soften naturally so front
    // petals remain sculpted and clear from every 360-degree camera orbit angle!
    float relZ = mvCenter.z - mvRoseCenter.z; // + = closer to camera than center
    float frontShade = mix(0.42, 1.08, smoothstep(-1.6, 0.85, relZ));
    float frontAlpha = mix(0.42, 0.92, smoothstep(-1.6, 0.85, relZ));
    // Keep green stem/leaves evenly bright from all angles
    frontShade = mix(frontShade, 1.0, aPartType);
    frontAlpha = mix(frontAlpha, 0.92, aPartType);

    float nearFade = smoothstep(0.24, 0.70, camDist);
    float farFade = 1.0 - smoothstep(15.0, 26.0, camDist) * 0.45;
    float stemBoost = mix(1.0, 1.24, uStemFocus * aPartType);
    float scatterFade = mix(0.95, 1.0, easeA);

    vColor = aColor * stemBoost * frontShade;
    vOpacity = frontAlpha * scatterFade * nearFade * farFade;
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

    float mipBoost = mix(1.0, 1.35, smoothstep(4.5, 10.5, vCamDist));
    float alpha = clamp(tex.a * mipBoost, 0.0, 1.0) * vOpacity;

    // When zoomed inside the heart of the rose, smoothly fade deeper layers
    // so foreground words read sharply on pitch black
    float closeupFade = mix(1.0, smoothstep(3.9, 1.5, vCamDist), uCloseupMode);
    alpha *= mix(1.0, 0.16 + 0.84 * closeupFade, uCloseupMode);

    if (alpha < 0.03) discard;

    gl_FragColor = vec4(tex.rgb * vColor, alpha);
  }
`;
