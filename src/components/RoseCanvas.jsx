import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import languageData from '../data/languageData.json';
import { generateRoseCoordinates, TOTAL_SENTENCES } from '../utils/petalCoordinates';
import {
  createWordAtlases,
  createParticleDataTextures,
  wordVertexShader,
  wordFragmentShader,
} from '../utils/wordShaders';

export const PHASE_TIMES = {
  bud: 0.0,
  stem: 2.8,
  bloom: 5.2,
  closeup: 11.2,
  quote: 15.2,
};

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t) {
  const inv = 1.0 - t;
  return 1.0 - inv * inv * inv;
}

function easeInOutCubic(t) {
  if (t < 0.5) return 4.0 * t * t * t;
  const f = -2.0 * t + 2.0;
  return 1.0 - 0.5 * f * f * f;
}

function lerpVec3(out, a, b, t) {
  out.set(
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t
  );
}

const SORT_BINS = 1024;

export default function RoseCanvas({
  seekRequest,
  autoOrbit,
  onStatsUpdate,
  onPhaseChange,
  onQuoteVisibility,
  onUserInteract,
}) {
  const containerRef = useRef(null);
  const initialT =
    typeof window !== 'undefined'
      ? Number(new URLSearchParams(window.location.search).get('t')) || 0
      : 0;

  const stateRef = useRef({
    timelineTime: initialT,
    userControlled: false,
    autoOrbit: true,
    lastPhase: 'bud',
    lastQuoteVisible: false,
  });

  useEffect(() => {
    stateRef.current.autoOrbit = autoOrbit;
    if (autoOrbit) {
      stateRef.current.userControlled = false;
    }
  }, [autoOrbit]);

  useEffect(() => {
    if (!seekRequest) return;
    stateRef.current.timelineTime = seekRequest.time;
    stateRef.current.userControlled = false;
  }, [seekRequest]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 120);
    camera.position.set(0, -0.35, 10.6);

    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.enablePan = true;
    controls.minDistance = 0.65;
    controls.maxDistance = 26;
    controls.target.set(0, -1.45, 0);

    const handleControlStart = () => {
      stateRef.current.userControlled = true;
      onUserInteract?.();
    };
    controls.addEventListener('start', handleControlStart);

    // Build 2x crisp atlases, 22,186 coordinates, and static RGBA32F GPU DataTextures
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const { textures, uvMeta } = createWordAtlases(languageData, maxAniso);
    const data = generateRoseCoordinates(languageData.length);
    const dataTextures = createParticleDataTextures(data, uvMeta);

    const baseQuad = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = baseQuad.index;
    geometry.attributes.position = baseQuad.attributes.position;
    geometry.attributes.uv = baseQuad.attributes.uv;
    geometry.instanceCount = data.count;

    const particleIds = new Float32Array(data.count);
    for (let i = 0; i < data.count; i++) particleIds[i] = i;
    const particleIdAttr = new THREE.InstancedBufferAttribute(particleIds, 1);
    particleIdAttr.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aParticleId', particleIdAttr);

    const uniforms = {
      tScatter: { value: dataTextures.tScatter },
      tBud: { value: dataTextures.tBud },
      tBloom: { value: dataTextures.tBloom },
      tColorScale: { value: dataTextures.tColorScale },
      tUvRect: { value: dataTextures.tUvRect },
      uTime: { value: 0 },
      uAssemble: { value: 0 },
      uStemFocus: { value: 0 },
      uBloom: { value: 0 },
      uCloseupMode: { value: 0 },
      uAtlas0: { value: textures[0] },
      uAtlas1: { value: textures[1] || textures[0] },
    };

    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: wordVertexShader,
      fragmentShader: wordFragmentShader,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    scene.add(mesh);

    // Reusable buffers for O(N) back-to-front 1024-bin bucket depth sort
    const depths = new Float32Array(data.count);
    const binCounts = new Int32Array(SORT_BINS);
    const binOffsets = new Int32Array(SORT_BINS);
    const lastSortDir = new THREE.Vector3(0, 0, -1);
    let lastSortAssemble = -1;
    let lastSortBloom = -1;
    let frameCounter = 0;

    function sortParticlesBackToFront(assembleP, bloomP, force = false) {
      camera.updateMatrixWorld();
      const m = camera.matrixWorldInverse.elements;
      const m2 = m[2];
      const m6 = m[6];
      const m10 = m[10];

      const isAnimatingMorph = assembleP < 0.999 || bloomP < 0.999;
      const dirDot = lastSortDir.x * m2 + lastSortDir.y * m6 + lastSortDir.z * m10;

      // Skip redundant sorts when camera barely rotated and morph isn't running
      if (
        !force &&
        !isAnimatingMorph &&
        lastSortAssemble >= 0.999 &&
        lastSortBloom >= 0.999 &&
        dirDot > 0.9985
      ) {
        return;
      }

      // During rapid morphing, sort every 2nd frame for smooth 60fps mobile perf
      if (!force && isAnimatingMorph && (frameCounter & 1) === 1 && lastSortAssemble >= 0) {
        return;
      }

      lastSortDir.set(m2, m6, m10);
      lastSortAssemble = assembleP;
      lastSortBloom = bloomP;

      const { scatterPos, budPos, bloomPos, props, count } = data;
      const isAssembled = assembleP >= 0.999;
      const isBloomed = bloomP >= 0.999;

      let minD = 1e9;
      let maxD = -1e9;

      if (isAssembled && isBloomed) {
        // Ultra-fast static bloom path (3 multiplies per particle)
        for (let i = 0; i < count; i++) {
          const i3 = i * 3;
          const d = m2 * bloomPos[i3] + m6 * bloomPos[i3 + 1] + m10 * bloomPos[i3 + 2];
          depths[i] = d;
          if (d < minD) minD = d;
          if (d > maxD) maxD = d;
        }
      } else {
        for (let i = 0; i < count; i++) {
          const i3 = i * 3;
          const i4 = i * 4;
          const order = props[i4 + 1];
          const part = props[i4 + 2];

          let fx, fy, fz;
          if (isBloomed) {
            fx = bloomPos[i3];
            fy = bloomPos[i3 + 1];
            fz = bloomPos[i3 + 2];
          } else {
            const localB = clamp01(bloomP * 1.36 - order * 0.36);
            const easeB = easeInOutCubic(localB);
            fx = budPos[i3] + (bloomPos[i3] - budPos[i3]) * easeB;
            fy = budPos[i3 + 1] + (bloomPos[i3 + 1] - budPos[i3 + 1]) * easeB;
            fz = budPos[i3 + 2] + (bloomPos[i3 + 2] - budPos[i3 + 2]) * easeB;
          }

          let px, py, pz;
          if (isAssembled) {
            px = fx;
            py = fy;
            pz = fz;
          } else {
            const localA = clamp01(assembleP * 1.15 - (part * 0.05 + order * 0.08));
            const easeA = easeOutCubic(localA);
            const swAngle = (1.0 - easeA) * 2.6;
            const c = Math.cos(swAngle);
            const s = Math.sin(swAngle);
            const sx = scatterPos[i3] * c - scatterPos[i3 + 2] * s;
            const sz = scatterPos[i3] * s + scatterPos[i3 + 2] * c;
            const sy = scatterPos[i3 + 1];
            px = sx + (fx - sx) * easeA;
            py = sy + (fy - sy) * easeA;
            pz = sz + (fz - sz) * easeA;
          }

          const d = m2 * px + m6 * py + m10 * pz;
          depths[i] = d;
          if (d < minD) minD = d;
          if (d > maxD) maxD = d;
        }
      }

      const span = Math.max(1e-4, maxD - minD);
      const scale = (SORT_BINS - 1) / span;

      binCounts.fill(0);
      for (let i = 0; i < count; i++) {
        const b = Math.min(SORT_BINS - 1, Math.max(0, ((depths[i] - minD) * scale) | 0));
        binCounts[b]++;
      }

      let acc = 0;
      for (let b = 0; b < SORT_BINS; b++) {
        binOffsets[b] = acc;
        acc += binCounts[b];
      }

      for (let i = 0; i < count; i++) {
        const b = Math.min(SORT_BINS - 1, Math.max(0, ((depths[i] - minD) * scale) | 0));
        particleIds[binOffsets[b]++] = i;
      }

      particleIdAttr.needsUpdate = true;
    }

    const camPosTmp = new THREE.Vector3();
    const camTargetTmp = new THREE.Vector3();

    const keyframes = [
      // [time, camPos, targetPos]
      [0.0, [0.0, -0.35, 10.6], [0.0, -1.45, 0.0]],
      [2.6, [0.4, -0.5, 9.0], [0.0, -1.45, 0.0]],
      [5.0, [2.7, 2.3, 7.2], [0.0, -0.45, 0.0]],
      [9.4, [-0.85, 4.9, 4.1], [0.0, 0.65, 0.0]],
      [12.2, [-0.45, 2.0, 1.85], [0.0, 0.9, 0.0]],
      [14.8, [0.75, 1.65, 1.55], [0.0, 0.85, 0.0]],
      [19.2, [0.35, 0.85, 10.6], [0.0, -1.85, 0.0]],
      [24.0, [-1.6, 1.05, 10.4], [0.0, -1.85, 0.0]],
    ];

    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const st = stateRef.current;

      st.timelineTime += dt;
      const t = st.timelineTime;
      uniforms.uTime.value = t;

      const assembleProgress = smoothstep(0.0, 2.5, t);
      const stemFocus =
        smoothstep(2.4, 3.4, t) * (1.0 - smoothstep(4.8, 6.0, t));
      const bloomProgress =
        smoothstep(2.8, 5.2, t) * 0.12 + smoothstep(5.2, 10.0, t) * 0.88;

      uniforms.uAssemble.value = assembleProgress;
      uniforms.uStemFocus.value = stemFocus;
      uniforms.uBloom.value = bloomProgress;

      const camTargetDist = camera.position.distanceTo(controls.target);
      uniforms.uCloseupMode.value = smoothstep(4.6, 2.2, camTargetDist);

      let currentPhase = 'bud';
      if (t >= PHASE_TIMES.quote) currentPhase = 'quote';
      else if (t >= PHASE_TIMES.bloom) currentPhase = 'bloom';
      else if (t >= PHASE_TIMES.stem) currentPhase = 'stem';

      if (currentPhase !== st.lastPhase) {
        st.lastPhase = currentPhase;
        onPhaseChange?.(currentPhase);
      }

      const quoteVisible = t >= 19.2;
      if (quoteVisible !== st.lastQuoteVisible) {
        st.lastQuoteVisible = quoteVisible;
        onQuoteVisibility?.(quoteVisible);
      }

      const sentences = Math.min(
        TOTAL_SENTENCES,
        Math.round(smoothstep(0.0, 4.9, t) * TOTAL_SENTENCES)
      );
      const langs = Math.min(
        languageData.length,
        Math.max(1, Math.round(smoothstep(0.0, 1.75, t) * languageData.length))
      );
      onStatsUpdate?.(sentences, langs);

      if (!st.userControlled) {
        const aspect = camera.aspect || 1;
        const portraitBoost =
          aspect < 0.85 ? Math.min(1.42, 0.92 / Math.max(aspect, 0.5)) : 1.0;

        if (t <= 24.0) {
          let segIdx = keyframes.length - 2;
          for (let i = 0; i < keyframes.length - 1; i++) {
            if (t >= keyframes[i][0] && t <= keyframes[i + 1][0]) {
              segIdx = i;
              break;
            }
          }
          const k0 = keyframes[segIdx];
          const k1 = keyframes[segIdx + 1];
          const localT = smoothstep(k0[0], k1[0], t);

          lerpVec3(camPosTmp, k0[1], k1[1], localT);
          lerpVec3(camTargetTmp, k0[2], k1[2], localT);

          if (t < 9.4 || t > 14.8) {
            const zoomOutWeight =
              t < 9.4 ? 1.0 - smoothstep(5.5, 9.4, t) : smoothstep(14.8, 18.5, t);
            const scale = 1.0 + (portraitBoost - 1.0) * zoomOutWeight;
            camPosTmp.sub(camTargetTmp).multiplyScalar(scale).add(camTargetTmp);
          }

          const camSmooth = 1.0 - Math.exp(-5.5 * dt);
          camera.position.lerp(camPosTmp, camSmooth);
          controls.target.lerp(camTargetTmp, camSmooth);
        } else if (st.autoOrbit) {
          const orbitAngle = (t - 24.0) * 0.14 - 0.16;
          const radius = 10.6 * portraitBoost;
          camPosTmp.set(
            Math.sin(orbitAngle) * radius,
            1.05 + Math.sin((t - 24.0) * 0.25) * 0.3,
            Math.cos(orbitAngle) * radius
          );
          camTargetTmp.set(0.0, -1.85, 0.0);
          const camSmooth = 1.0 - Math.exp(-3.5 * dt);
          camera.position.lerp(camPosTmp, camSmooth);
          controls.target.lerp(camTargetTmp, camSmooth);
        }
      }

      controls.update();
      frameCounter++;
      sortParticlesBackToFront(assembleProgress, bloomProgress, frameCounter === 1);
      renderer.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    };

    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', handleControlStart);
      controls.dispose();
      baseQuad.dispose();
      geometry.dispose();
      material.dispose();
      textures.forEach((tex) => tex.dispose());
      Object.values(dataTextures).forEach((tex) => tex.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="rose-canvas-container"
      aria-label="Interactive 3D rose sculpted from 22,186 multilingual I love you sentences"
    />
  );
}
