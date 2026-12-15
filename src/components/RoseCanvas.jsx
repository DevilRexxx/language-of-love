import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import languageData from '../data/languageData.json';
import { generateRoseCoordinates, TOTAL_SENTENCES } from '../utils/petalCoordinates';
import {
  createWordAtlases,
  wordVertexShader,
  wordFragmentShader,
} from '../utils/wordShaders';

// Timeline timestamps (seconds) matching the 24s cinematic sequence
export const PHASE_TIMES = {
  bud: 0.0,
  stem: 2.8,
  bloom: 5.2,
  quote: 15.2,
};

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerpVec3(out, a, b, t) {
  out.set(
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t
  );
}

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

  // Sync autoOrbit prop
  useEffect(() => {
    stateRef.current.autoOrbit = autoOrbit;
    if (autoOrbit) {
      stateRef.current.userControlled = false;
    }
  }, [autoOrbit]);

  // Handle phase jump or replay requests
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
    camera.position.set(0, -0.3, 13.8);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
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
    controls.minDistance = 1.2;
    controls.maxDistance = 26;
    controls.target.set(0, -1.2, 0);

    const handleControlStart = () => {
      stateRef.current.userControlled = true;
      onUserInteract?.();
    };
    controls.addEventListener('start', handleControlStart);

    // Generate 117 multilingual atlases & 22,186 3D rose coordinates
    const { textures, uvMeta } = createWordAtlases(languageData);
    const data = generateRoseCoordinates(languageData.length);

    // Build InstancedBufferGeometry with 1 unit quad + 22,186 instances
    const baseQuad = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = baseQuad.index;
    geometry.attributes.position = baseQuad.attributes.position;
    geometry.attributes.uv = baseQuad.attributes.uv;
    geometry.instanceCount = data.count;

    const uvRects = new Float32Array(data.count * 4);
    const metaArr = new Float32Array(data.count * 2);
    for (let i = 0; i < data.count; i++) {
      const m = uvMeta[data.langIndices[i]];
      const i4 = i * 4;
      uvRects[i4] = m.u0;
      uvRects[i4 + 1] = m.v0;
      uvRects[i4 + 2] = m.uWidth;
      uvRects[i4 + 3] = m.vHeight;

      const i2 = i * 2;
      metaArr[i2] = m.atlasIndex;
      metaArr[i2 + 1] = m.aspect;
    }

    geometry.setAttribute(
      'aScatterPos',
      new THREE.InstancedBufferAttribute(data.scatterPos, 3)
    );
    geometry.setAttribute(
      'aBudPos',
      new THREE.InstancedBufferAttribute(data.budPos, 3)
    );
    geometry.setAttribute(
      'aBloomPos',
      new THREE.InstancedBufferAttribute(data.bloomPos, 3)
    );
    geometry.setAttribute(
      'aColor',
      new THREE.InstancedBufferAttribute(data.colors, 3)
    );
    geometry.setAttribute(
      'aProps',
      new THREE.InstancedBufferAttribute(data.props, 4)
    );
    geometry.setAttribute(
      'aUvRect',
      new THREE.InstancedBufferAttribute(uvRects, 4)
    );
    geometry.setAttribute(
      'aMeta',
      new THREE.InstancedBufferAttribute(metaArr, 2)
    );

    const uniforms = {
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

    // Camera choreography keyframes tuned to Nylander rose + compound stem
    const camPosTmp = new THREE.Vector3();
    const camTargetTmp = new THREE.Vector3();

    const keyframes = [
      // [time, camPos, targetPos]
      [0.0, [0.0, -0.35, 10.6], [0.0, -1.45, 0.0]],
      [2.6, [0.4, -0.5, 9.0], [0.0, -1.45, 0.0]],
      [5.0, [2.8, 2.4, 7.2], [0.0, -0.55, 0.0]],
      [9.4, [-0.85, 5.1, 4.3], [0.0, 0.55, 0.0]],
      [12.2, [-0.45, 2.0, 1.85], [0.0, 0.9, 0.0]],
      [14.8, [0.75, 1.65, 1.55], [0.0, 0.85, 0.0]],
      [19.2, [0.35, 0.85, 11.2], [0.0, -2.05, 0.0]],
      [24.0, [-1.7, 1.05, 11.0], [0.0, -2.05, 0.0]],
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

      // 1. Animation uniforms driven by timeline
      const assembleProgress = smoothstep(0.0, 2.5, t);
      const stemFocus =
        smoothstep(2.4, 3.4, t) * (1.0 - smoothstep(4.8, 6.0, t));
      const bloomProgress =
        smoothstep(2.8, 5.2, t) * 0.12 + smoothstep(5.2, 10.0, t) * 0.88;

      uniforms.uAssemble.value = assembleProgress;
      uniforms.uStemFocus.value = stemFocus;
      uniforms.uBloom.value = bloomProgress;

      // Enable soft background-word dimming whenever camera is zoomed inside the flower
      const camTargetDist = camera.position.distanceTo(controls.target);
      uniforms.uCloseupMode.value = smoothstep(5.0, 2.4, camTargetDist);

      // 2. HUD counters & phase updates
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
        Math.round(
          smoothstep(0.0, 4.9, t) * TOTAL_SENTENCES
        )
      );
      const langs = Math.min(
        languageData.length,
        Math.max(1, Math.round(smoothstep(0.0, 1.75, t) * languageData.length))
      );
      onStatsUpdate?.(sentences, langs);

      // 3. Camera choreography (until user drags/zooms)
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

          // Apply gentle portrait-mode distance margin when zoomed out
          if (t < 9.6 || t > 15.2) {
            const zoomOutWeight =
              t < 9.6 ? 1.0 - smoothstep(5.5, 9.6, t) : smoothstep(15.2, 18.5, t);
            const scale = 1.0 + (portraitBoost - 1.0) * zoomOutWeight;
            camPosTmp.sub(camTargetTmp).multiplyScalar(scale).add(camTargetTmp);
          }

          const camSmooth = 1.0 - Math.exp(-5.5 * dt);
          camera.position.lerp(camPosTmp, camSmooth);
          controls.target.lerp(camTargetTmp, camSmooth);
        } else if (st.autoOrbit) {
          // Gentle post-quote orbit around the completed blooming rose
          const orbitAngle = (t - 24.0) * 0.14 - 0.175;
          const radius = 11.15 * portraitBoost;
          camPosTmp.set(
            Math.sin(orbitAngle) * radius,
            1.05 + Math.sin((t - 24.0) * 0.25) * 0.3,
            Math.cos(orbitAngle) * radius
          );
          camTargetTmp.set(0.0, -2.05, 0.0);
          const camSmooth = 1.0 - Math.exp(-3.5 * dt);
          camera.position.lerp(camPosTmp, camSmooth);
          controls.target.lerp(camTargetTmp, camSmooth);
        }
      }

      controls.update();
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
