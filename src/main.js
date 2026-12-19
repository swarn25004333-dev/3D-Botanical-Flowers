import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { buildTulipPointLinesScene } from './scenes/tulipPointLines.js';
import {
  buildPointLinesLilyScene,
  buildPointLinesSpiderLilyScene,
  buildPointLinesSunflowerScene,
  buildPointLinesLavenderScene,
  buildPointLinesHydrangeaScene,
} from './scenes/pointLinesFlora.js';
import { buildWhiteBushScene } from './scenes/whiteBush.js';
import { buildAlienFloraScene } from './scenes/alienFlora.js';
import { buildHelleboreScene } from './scenes/hellebore.js';
import { buildDewRoseScene } from './scenes/dewRose.js';

const container = document.getElementById('app');
// A lower rendering budget avoids excessive GPU work on small touch screens.
const mobileQuality = matchMedia('(max-width: 900px)').matches;

// Scene & Camera
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 100);
const DEFAULT_CAM_POS = new THREE.Vector3(0, 0.02, 4.35);
const DEFAULT_TARGET = new THREE.Vector3(0, 0.0, 0);
camera.position.copy(DEFAULT_CAM_POS);

// Renderer
const renderer = new THREE.WebGLRenderer({ antialias: !mobileQuality, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobileQuality ? 1.5 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = !mobileQuality;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

// Photorealistic IBL Environment Map (for physical petals, dew drops & waxy leaves)
const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = envTex;
scene.environmentIntensity = 0.0;
pmrem.dispose();

// Floating-Point GLSL Bokeh & Studio Cyclorama Backdrop Shader (Zero Banding)
const bgUniforms = {
  uTime: { value: 0 },
  uAspect: { value: window.innerWidth / window.innerHeight },
  wPointLines: { value: 1.0 },
  uPointTint: { value: new THREE.Vector3(0.035, 0.004, 0.022) },
  uWeights: { value: new THREE.Vector4(0, 0, 0, 0) }, // white, alien, hellebore, dewrose
};

const bgScene = new THREE.Scene();
const bgCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const bgMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms: bgUniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uAspect;
      uniform float wPointLines;
      uniform vec3 uPointTint;
      uniform vec4 uWeights;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float bokehDisc(vec2 uv, vec2 center, float radius, float blur) {
        vec2 d = (uv - center) * vec2(uAspect, 1.0);
        float dist = length(d);
        return smoothstep(radius + blur, radius - blur, dist);
      }

      vec3 renderGardenBokeh(vec2 uv, vec3 topCol, vec3 midCol, vec3 botCol, vec3 sunCol, vec3 leafCol, float t) {
        vec3 base = mix(botCol, midCol, smoothstep(0.0, 0.55, uv.y));
        base = mix(base, topCol, smoothstep(0.45, 1.0, uv.y));
        float sunGlow = bokehDisc(uv, vec2(0.24, 0.82), 0.15, 0.55);
        base += sunCol * sunGlow * 0.42;
        base = mix(base, leafCol, bokehDisc(uv, vec2(0.82, 0.14), 0.18, 0.42) * 0.55);
        base = mix(base, leafCol, bokehDisc(uv, vec2(0.16, 0.12), 0.14, 0.38) * 0.45);
        for (int i = 0; i < 10; i++) {
          float fi = float(i);
          vec2 seed = vec2(fi * 0.173 + 0.12, fi * 0.291 + 0.08);
          vec2 pos = vec2(
            fract(hash21(seed) + sin(t * 0.08 + fi) * 0.025),
            fract(hash21(seed + 1.3) + cos(t * 0.07 + fi * 1.4) * 0.025)
          );
          float r = 0.05 + hash21(seed + 2.7) * 0.11;
          float b = bokehDisc(uv, pos, r, r * 0.55);
          base += sunCol * b * (0.045 + 0.03 * hash21(seed + 4.1));
        }
        return base;
      }

      void main() {
        vec2 uv = vUv;
        float t = uTime;

        // Point-Lines modes: pitch-black velvet with ultra-subtle center atmosphere
        float plGlow = bokehDisc(uv, vec2(0.5, 0.52), 0.1, 0.65);
        vec3 cPointLines = uPointTint * plGlow;

        // White Bush: smooth dark architectural studio cyclorama
        float studioSpot = bokehDisc(uv, vec2(0.5, 0.54), 0.12, 0.62);
        vec3 cWhite = mix(vec3(0.055, 0.058, 0.068), vec3(0.15, 0.155, 0.175), studioSpot);

        // Bioluminescent Flora: deep cosmic night with subtle nebula mist
        float neb1 = bokehDisc(uv, vec2(0.32 + sin(t * 0.12) * 0.04, 0.58), 0.1, 0.52);
        float neb2 = bokehDisc(uv, vec2(0.68 + cos(t * 0.1) * 0.04, 0.42), 0.1, 0.5);
        vec3 cAlien = vec3(0.003, 0.002, 0.012)
                    + vec3(0.08, 0.02, 0.16) * neb1 * 0.45
                    + vec3(0.01, 0.09, 0.14) * neb2 * 0.45;

        // Pink Hellebore: warm golden-hour sunlit peach & sage garden bokeh
        vec3 cHellebore = vec3(0.0);
        if (uWeights.z > 0.001) cHellebore = renderGardenBokeh(
          uv,
          vec3(0.86, 0.72, 0.54),
          vec3(0.64, 0.52, 0.36),
          vec3(0.32, 0.35, 0.20),
          vec3(1.0, 0.86, 0.64),
          vec3(0.24, 0.32, 0.14),
          t
        );

        // Dew Rose: lush morning garden emerald & dappled sunlight bokeh
        vec3 cDewrose = vec3(0.0);
        if (uWeights.w > 0.001) cDewrose = renderGardenBokeh(
          uv,
          vec3(0.22, 0.30, 0.14),
          vec3(0.14, 0.21, 0.08),
          vec3(0.05, 0.09, 0.03),
          vec3(0.62, 0.78, 0.36),
          vec3(0.07, 0.13, 0.04),
          t
        );

        vec3 col = cPointLines * wPointLines
                 + cWhite * uWeights.x
                 + cAlien * uWeights.y
                 + cHellebore * uWeights.z
                 + cDewrose * uWeights.w;

        float vig = smoothstep(0.95, 0.28, length((uv - 0.5) * vec2(1.15, 1.0)));
        col *= mix(0.68, 1.0, vig);
        float dither = (hash21(uv * 1024.0 + fract(t)) - 0.5) / 255.0;
        col += dither;

        gl_FragColor = vec4(max(col, 0.0), 1.0);
      }
    `,
  })
);
bgScene.add(bgMesh);

const MODES = {
  lily: {
    title: 'Stargazer Lily · Point-Lines',
    isPointLines: true,
    tint: new THREE.Vector3(0.018, 0.002, 0.012),
    bloom: 0.06,
    threshold: 0.75,
    env: 0.0,
    dotClass: 'lily',
    camZ: 4.35,
    build: buildPointLinesLilyScene,
    pos: [0, 0.0, 0],
  },
  tulip: {
    title: 'Rembrandt Tulip · Point-Lines',
    isPointLines: true,
    tint: new THREE.Vector3(0.022, 0.003, 0.01),
    bloom: 0.06,
    threshold: 0.75,
    env: 0.0,
    dotClass: 'tulip',
    camZ: 4.35,
    build: buildTulipPointLinesScene,
    pos: [0, 0.0, 0],
  },
  spider: {
    title: 'Red Spider Lily · Point-Lines',
    isPointLines: true,
    tint: new THREE.Vector3(0.024, 0.002, 0.005),
    bloom: 0.08,
    threshold: 0.72,
    env: 0.0,
    dotClass: 'spider',
    camZ: 4.5,
    build: buildPointLinesSpiderLilyScene,
    pos: [0, 0.0, 0],
  },
  sunflower: {
    title: 'Golden Sunflower · Point-Lines',
    isPointLines: true,
    tint: new THREE.Vector3(0.022, 0.015, 0.002),
    bloom: 0.06,
    threshold: 0.75,
    env: 0.0,
    dotClass: 'sunflower',
    camZ: 4.4,
    build: buildPointLinesSunflowerScene,
    pos: [0, 0.0, 0],
  },
  lavender: {
    title: 'English Lavender · Point-Lines',
    isPointLines: true,
    tint: new THREE.Vector3(0.014, 0.008, 0.028),
    bloom: 0.08,
    threshold: 0.72,
    env: 0.0,
    dotClass: 'lavender',
    camZ: 4.4,
    build: buildPointLinesLavenderScene,
    pos: [0, 0.0, 0],
  },
  hydrangea: {
    title: 'Mophead Hydrangea · Point-Lines',
    isPointLines: true,
    tint: new THREE.Vector3(0.006, 0.014, 0.028),
    bloom: 0.06,
    threshold: 0.75,
    env: 0.0,
    dotClass: 'hydrangea',
    camZ: 4.4,
    build: buildPointLinesHydrangeaScene,
    pos: [0, 0.0, 0],
  },
  white: {
    title: 'White Campanula Bush',
    isPointLines: false,
    bloom: 0.0,
    threshold: 0.92,
    env: 0.55,
    dotClass: '',
    camZ: 4.15,
    build: buildWhiteBushScene,
    pos: [0, -0.04, 0],
  },
  alien: {
    title: 'Bioluminescent Alien Flora',
    isPointLines: false,
    bloom: 0.45,
    threshold: 0.45,
    env: 0.22,
    dotClass: 'alien',
    camZ: 4.3,
    build: buildAlienFloraScene,
    pos: [0, 0.04, 0],
  },
  hellebore: {
    title: 'Double Pink Speckled Hellebore',
    isPointLines: false,
    bloom: 0.02,
    threshold: 0.88,
    env: 0.65,
    dotClass: 'hellebore',
    camZ: 3.15,
    build: buildHelleboreScene,
    pos: [0, 0.02, 0],
  },
  dewrose: {
    title: 'Bi-Color Morning Dew Rose',
    isPointLines: false,
    bloom: 0.04,
    threshold: 0.86,
    env: 0.78,
    dotClass: 'dewrose',
    camZ: 3.1,
    build: buildDewRoseScene,
    pos: [0, 0.04, 0],
  },
};

const MODE_KEYS = Object.keys(MODES);

// Post-processing
const composer = new EffectComposer(renderer);
const bgPass = new RenderPass(bgScene, bgCamera);
bgPass.clear = true;
composer.addPass(bgPass);

const renderPass = new RenderPass(scene, camera);
renderPass.clear = false;
renderPass.clearDepth = true;
composer.addPass(renderPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.06,
  0.48,
  0.75
);
bloomPass.enabled = !mobileQuality;
composer.addPass(bloomPass);

const outputPass = new OutputPass();
composer.addPass(outputPass);

// Controls
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.target.copy(DEFAULT_TARGET);
controls.minDistance = 1.6;
controls.maxDistance = 10.0;
controls.autoRotate = false;
controls.autoRotateSpeed = 1.05;

// Studio / Natural Lighting Rig
const hemiStudio = new THREE.HemisphereLight('#fffaf0', '#2b3824', 0);
scene.add(hemiStudio);

const keyLight = new THREE.DirectionalLight('#fffdf6', 0);
keyLight.position.set(2.8, 4.2, 3.8);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight('#ffe9d6', 0);
fillLight.position.set(-3.5, 1.8, 2.4);
scene.add(fillLight);

const rimStudio = new THREE.DirectionalLight('#ffffff', 0);
rimStudio.position.set(-0.5, 2.8, -3.5);
scene.add(rimStudio);

// Moody Bioluminescent Lighting Rig
const ambientAlien = new THREE.AmbientLight('#1a1438', 0);
scene.add(ambientAlien);

const keyAlien = new THREE.DirectionalLight('#dbeafe', 0);
keyAlien.position.set(1.5, 3.0, 3.5);
scene.add(keyAlien);

const magentaPoint = new THREE.PointLight('#ec4899', 0, 7);
magentaPoint.position.set(-0.6, -0.4, 2.2);
scene.add(magentaPoint);

const cyanPoint = new THREE.PointLight('#22d3ee', 0, 7);
cyanPoint.position.set(1.5, -0.5, 1.8);
scene.add(cyanPoint);

const violetRim = new THREE.PointLight('#818cf8', 0, 8);
violetRim.position.set(-1.6, 1.2, -1.5);
scene.add(violetRim);

// Subtle Floating Atmospheric Motes (for non-Point-Lines scenes)
const moteCount = 85;
const moteGeo = new THREE.BufferGeometry();
const motePos = new Float32Array(moteCount * 3);
const moteMeta = [];
for (let i = 0; i < moteCount; i++) {
  const x = (Math.random() - 0.5) * 4.5;
  const y = (Math.random() - 0.5) * 3.0;
  const z = (Math.random() - 0.5) * 2.5;
  motePos[i * 3] = x;
  motePos[i * 3 + 1] = y;
  motePos[i * 3 + 2] = z;
  moteMeta.push({ x, y, z, phase: Math.random() * Math.PI * 2, speed: 0.25 + Math.random() * 0.45 });
}
moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
const moteMat = new THREE.PointsMaterial({
  color: '#fff6e0',
  size: 0.018,
  transparent: true,
  opacity: 0.0,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
scene.add(new THREE.Points(moteGeo, moteMat));

// Lazy Scene Cache (builds each scene on first visit for instant startup)
const scenesMap = {};
const weights = {};
MODE_KEYS.forEach((k) => {
  weights[k] = k === 'lily' ? 1 : 0;
});

function ensureScene(key) {
  if (!scenesMap[key]) {
    const built = MODES[key].build();
    built.group.position.set(...MODES[key].pos);
    scene.add(built.group);
    scenesMap[key] = built;
  }
  return scenesMap[key];
}

// Build default initial scene right away
ensureScene('lily');

let activeMode = 'lily';
let autoZoomGoal = null;
let paused = false;

const switchContainer = document.querySelector('.switch-container');
const switchBtns = document.querySelectorAll('.switch-btn');
const modeTitle = document.getElementById('mode-title');
const modeDot = document.getElementById('mode-dot');
const btnRotate = document.getElementById('btn-rotate');
const btnReset = document.getElementById('btn-reset');

controls.addEventListener('start', () => {
  autoZoomGoal = null;
});

function setMode(mode) {
  if (activeMode === mode || !MODES[mode]) return;
  activeMode = mode;
  if (mobileQuality) {
    // Avoid drawing two heavy scenes at once during a transition.
    for (const key of MODE_KEYS) weights[key] = key === mode ? 1 : 0;
  }
  ensureScene(mode);
  autoZoomGoal = MODES[mode].camZ;

  switchContainer.setAttribute('data-active', mode);
  switchBtns.forEach((btn) => {
    const isSelected = btn.dataset.mode === mode;
    btn.classList.toggle('active', isSelected);
    btn.setAttribute('aria-selected', String(isSelected));
    if (isSelected) {
      btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  });

  modeTitle.textContent = MODES[mode].title;
  modeDot.className = `dot ${MODES[mode].dotClass}`.trim();
}

switchBtns.forEach((btn) => {
  btn.addEventListener('click', () => setMode(btn.dataset.mode));
});

btnRotate.addEventListener('click', () => {
  controls.autoRotate = !controls.autoRotate;
  btnRotate.setAttribute('aria-pressed', String(controls.autoRotate));
});

btnReset.addEventListener('click', () => {
  autoZoomGoal = null;
  camera.position.set(0, 0.02, MODES[activeMode].camZ);
  controls.target.copy(DEFAULT_TARGET);
  controls.update();
});

// Keyboard shortcuts: Left/Right arrows to switch flowers, Space to pause wind
window.addEventListener('keydown', (e) => {
  if (e.key === ' ') {
    paused = !paused;
    e.preventDefault();
  } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
    e.preventDefault();
    const nextIdx = (MODE_KEYS.indexOf(activeMode) + 1) % MODE_KEYS.length;
    setMode(MODE_KEYS[nextIdx]);
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
    e.preventDefault();
    const prevIdx = (MODE_KEYS.indexOf(activeMode) - 1 + MODE_KEYS.length) % MODE_KEYS.length;
    setMode(MODE_KEYS[prevIdx]);
  }
});

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  bgUniforms.uAspect.value = w / h;
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.setSize(w, h);
});

const clock = new THREE.Clock();
let simTime = 0;
const tmpTint = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!paused) simTime += dt;
  const lerpAlpha = 1 - Math.exp(-dt * 7.5);

  bgUniforms.uTime.value = simTime;

  let totalBloom = 0;
  let totalThreshold = 0;
  let totalEnv = 0;
  let totalPL = 0;
  tmpTint.set(0, 0, 0);

  for (const key of MODE_KEYS) {
    const targetW = key === activeMode ? 1 : 0;
    weights[key] = THREE.MathUtils.lerp(weights[key], targetW, lerpAlpha);
    const w = weights[key];

    if (w > 0.005) {
      const s = ensureScene(key);
      s.group.visible = true;
      s.group.scale.setScalar(Math.max(0.001, w));
      if (!MODES[key].isPointLines) {
        s.group.rotation.y = (1 - w) * (key === activeMode ? 0.45 : -0.45);
      } else {
        s.group.rotation.y = Math.sin(simTime * 0.23) * 0.1;
        s.group.rotation.x = Math.sin(simTime * 0.17 + 1.0) * 0.04;
      }
      s.update(simTime);
    } else if (scenesMap[key]) {
      scenesMap[key].group.visible = false;
    }

    const m = MODES[key];
    totalBloom += m.bloom * w;
    totalThreshold += m.threshold * w;
    totalEnv += m.env * w;
    if (m.isPointLines) {
      totalPL += w;
      tmpTint.addScaledVector(m.tint, w);
    }
  }

  if (autoZoomGoal !== null) {
    const dir = camera.position.clone().sub(controls.target);
    const curDist = dir.length();
    const nextDist = THREE.MathUtils.lerp(curDist, autoZoomGoal, 1 - Math.exp(-dt * 5.0));
    dir.setLength(nextDist);
    camera.position.copy(controls.target).add(dir);
    if (Math.abs(nextDist - autoZoomGoal) < 0.01) autoZoomGoal = null;
  }

  bgUniforms.wPointLines.value = totalPL;
  if (totalPL > 0.001) {
    bgUniforms.uPointTint.value.copy(tmpTint).divideScalar(totalPL);
  }
  bgUniforms.uWeights.value.set(
    weights.white,
    weights.alien,
    weights.hellebore,
    weights.dewrose
  );

  scene.environmentIntensity = totalEnv;
  // The bioluminescent scene relies on bloom for its appearance.
  bloomPass.enabled = !mobileQuality || weights.alien > 0.01;
  bloomPass.strength = totalBloom;
  bloomPass.threshold = totalThreshold;

  const aFactor = weights.alien;
  const rFactor = weights.dewrose;
  const sFactor = Math.max(0, 1 - aFactor - totalPL);

  hemiStudio.intensity = 0.72 * sFactor * (1 - 0.25 * rFactor);
  keyLight.intensity = 1.65 * sFactor * (1 - 0.18 * rFactor);
  fillLight.intensity = 0.65 * sFactor;
  rimStudio.intensity = 0.72 * sFactor;

  ambientAlien.intensity = 0.8 * aFactor;
  keyAlien.intensity = 1.1 * aFactor;
  magentaPoint.intensity = 3.5 * aFactor;
  cyanPoint.intensity = 3.8 * aFactor;
  violetRim.intensity = 4.0 * aFactor;

  const mAttr = moteGeo.attributes.position;
  for (let i = 0; i < moteCount; i++) {
    const m = moteMeta[i];
    mAttr.setY(i, m.y + Math.sin(simTime * m.speed + m.phase) * 0.12);
    mAttr.setX(i, m.x + Math.cos(simTime * m.speed * 0.8 + m.phase) * 0.08);
  }
  mAttr.needsUpdate = true;
  moteMat.opacity = Math.max(0, 0.22 * (1 - totalPL - weights.white));

  controls.update();
  composer.render();
}

animate();
