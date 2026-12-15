import * as THREE from 'three';

const ATLAS_SIZE = 2048;
const COLS = 4;
const ROWS = 8;
const CELL_W = ATLAS_SIZE / COLS; // 512
const CELL_H = ATLAS_SIZE / ROWS; // 256 (double vertical resolution!)
const CELLS_PER_ATLAS = COLS * ROWS; // 32 per atlas -> 4 atlases = 128 slots

export const DATA_TEX_W = 256;
export const DATA_TEX_H = 96; // 256 * 96 = 24,576 >= 22,186

/**
 * Draws all 117 multilingual phrases into four ultra-HD 2048x2048 CanvasTextures
 * (512x256 per cell, up to 144px bold glyphs) so texts stay razor-sharp even on deep zoom.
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

    let fontSize = 142;
    ctx.font = `600 ${fontSize}px ${fontStack}`;
    let measured = ctx.measureText(entry.text).width;
    const maxTextWidth = CELL_W - 36;
    if (measured > maxTextWidth) {
      fontSize = Math.max(40, Math.floor((fontSize * maxTextWidth) / measured));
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

    const paddedW = Math.min(CELL_W - 6, Math.max(72, measured + 20));
    const paddedH = Math.min(CELL_H - 6, Math.max(76, fontSize * 1.24));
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

  const aniso = Math.min(8, Math.max(1, maxAnisotropy));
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

export function createParticleDataTextures(coords, uvMeta) {
  const texLen = DATA_TEX_W * DATA_TEX_H * 4;
  const scatterArr = new Float32Array(texLen);
  const budArr = new Float32Array(texLen);
  const bloomArr = new Float32Array(texLen);
  const colorArr = new Float32Array(texLen);
  const uvArr = new Float32Array(texLen);
  const metaArr = new Float32Array(texLen);

  for (let i = 0; i < coords.count; i++) {
    const i3 = i * 3;
    const i4 = i * 4;
    const m = uvMeta[coords.langIndices[i]];

    scatterArr[i4] = coords.scatterPos[i3];
    scatterArr[i4 + 1] = coords.scatterPos[i3 + 1];
    scatterArr[i4 + 2] = coords.scatterPos[i3 + 2];
    scatterArr[i4 + 3] = coords.props[i4 + 3];

    budArr[i4] = coords.budPos[i3];
    budArr[i4 + 1] = coords.budPos[i3 + 1];
    budArr[i4 + 2] = coords.budPos[i3 + 2];
    budArr[i4 + 3] = coords.props[i4 + 1];

    bloomArr[i4] = coords.bloomPos[i3];
    bloomArr[i4 + 1] = coords.bloomPos[i3 + 1];
    bloomArr[i4 + 2] = coords.bloomPos[i3 + 2];
    bloomArr[i4 + 3] = coords.props[i4 + 2];

    colorArr[i4] = coords.colors[i3];
    colorArr[i4 + 1] = coords.colors[i3 + 1];
    colorArr[i4 + 2] = coords.colors[i3 + 2];
    colorArr[i4 + 3] = coords.props[i4];

    uvArr[i4] = m.u0;
    uvArr[i4 + 1] = m.v0;
    uvArr[i4 + 2] = m.uWidth;
    uvArr[i4 + 3] = m.vHeight;

    metaArr[i4] = m.atlasIndex;
    metaArr[i4 + 1] = m.aspect;
    metaArr[i4 + 2] = 0;
    metaArr[i4 + 3] = 0;
  }

  return {
    tScatter: makeFloatDataTexture(scatterArr),
    tBud: makeFloatDataTexture(budArr),
    tBloom: makeFloatDataTexture(bloomArr),
    tColorScale: makeFloatDataTexture(colorArr),
    tUvRect: makeFloatDataTexture(uvArr),
    tMeta: makeFloatDataTexture(metaArr),
  };
}

export const wordVertexShader = /* glsl */ `
  attribute float aParticleId;

  uniform sampler2D tScatter;
  uniform sampler2D tBud;
  uniform sampler2D tBloom;
  uniform sampler2D tColorScale;
  uniform sampler2D tUvRect;
  uniform sampler2D tMeta;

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
    float id = floor(aParticleId + 0.5);
    float row = floor(id / 256.0);
    float col = id - row * 256.0;
    vec2 dataUv = vec2((col + 0.5) / 256.0, (row + 0.5) / 96.0);

    vec4 dScatter = texture2D(tScatter, dataUv);
    vec4 dBud = texture2D(tBud, dataUv);
    vec4 dBloom = texture2D(tBloom, dataUv);
    vec4 dColor = texture2D(tColorScale, dataUv);
    vec4 aUvRect = texture2D(tUvRect, dataUv);
    vec4 aMeta = texture2D(tMeta, dataUv);

    vec3 aScatterPos = dScatter.xyz;
    float aRandomPhase = dScatter.w;
    vec3 aBudPos = dBud.xyz;
    float aPetalOrder = dBud.w;
    vec3 aBloomPos = dBloom.xyz;
    float aPartType = dBloom.w;
    vec3 aColor = dColor.rgb;
    float aScale = dColor.w;

    float stagger = aPartType * 0.05 + aPetalOrder * 0.08;
    float localAssemble = clamp((uAssemble * 1.15 - stagger), 0.0, 1.0);
    float easeA = easeOutCubic(localAssemble);

    float bloomDelay = aPetalOrder * 0.36;
    float localBloom = clamp((uBloom * 1.36 - bloomDelay), 0.0, 1.0);
    float easeB = easeInOutCubic(localBloom);

    vec3 flowerPos = mix(aBudPos, aBloomPos, easeB);

    float breezeAmp = (0.008 + 0.008 * (1.0 - aPetalOrder)) * easeA;
    flowerPos.x += sin(uTime * 1.1 + aRandomPhase + flowerPos.y * 0.65) * breezeAmp;
    flowerPos.z += cos(uTime * 0.9 + aRandomPhase * 1.3 + flowerPos.x * 0.55) * breezeAmp;
    flowerPos.y += sin(uTime * 1.35 + aRandomPhase) * breezeAmp * 0.45;

    float swirlAngle = (1.0 - easeA) * (2.6 + (aRandomPhase - 3.14) * 0.35);
    vec3 swirledScatter = rotateY(aScatterPos, swirlAngle);
    vec3 worldPos = mix(swirledScatter, flowerPos, easeA);

    vec4 mvCenter = modelViewMatrix * vec4(worldPos, 1.0);
    float camDist = max(0.35, -mvCenter.z);

    // Clearer readable word height across both full view & close-up view
    float petalSize = mix(0.076, 0.058, smoothstep(2.2, 9.5, camDist));
    float stemSize = mix(0.056, 0.040, smoothstep(2.2, 9.5, camDist));
    float distScale = mix(petalSize, stemSize, aPartType);
    float scatterBoost = mix(2.15, 1.0, easeA);

    float wordH = distScale * aScale * scatterBoost;
    float clampedAspect = min(aMeta.y, mix(4.8, 3.0, aPartType * easeA));
    float wordW = wordH * clampedAspect;

    vec4 mvPos = mvCenter;
    mvPos.xy += position.xy * vec2(wordW, wordH);

    gl_Position = projectionMatrix * mvPos;

    vUv = aUvRect.xy + uv * aUvRect.zw;
    vAtlasIndex = aMeta.x;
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
  uniform sampler2D uAtlas2;
  uniform sampler2D uAtlas3;
  uniform float uCloseupMode;

  varying vec2 vUv;
  varying vec3 vColor;
  varying float vAtlasIndex;
  varying float vOpacity;
  varying float vCamDist;

  void main() {
    vec4 tex;
    if (vAtlasIndex < 0.5) {
      tex = texture2D(uAtlas0, vUv);
    } else if (vAtlasIndex < 1.5) {
      tex = texture2D(uAtlas1, vUv);
    } else if (vAtlasIndex < 2.5) {
      tex = texture2D(uAtlas2, vUv);
    } else {
      tex = texture2D(uAtlas3, vUv);
    }

    float mipGain = mix(1.0, 2.40, smoothstep(3.2, 11.5, vCamDist));
    float alpha = clamp(tex.a * mipGain, 0.0, 1.0) * vOpacity;

    // Gentle close-up depth separation when reading words inside the rose heart
    float closeupFade = mix(1.0, smoothstep(3.4, 1.35, vCamDist), uCloseupMode);
    alpha *= mix(1.0, 0.14 + 0.86 * closeupFade, uCloseupMode);

    if (alpha < 0.04) discard;

    gl_FragColor = vec4(vColor, alpha);
  }
`;
