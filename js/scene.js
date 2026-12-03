// Engine: renderer, HDRI sky + image-based lighting, shadows, post-processing, camera rail, quality control.
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { build, carZ, at, yawAt } from './world.js';

const STOPS = 7;
const SUN_AZ = THREE.MathUtils.degToRad(20), SUN_EL_VISUAL = THREE.MathUtils.degToRad(2.5), SUN_EL_LIGHT = THREE.MathUtils.degToRad(8);
const SUN_PIXEL_U = 614 / 1024;                       // where the sun sits in the HDRI image (found by scanning it for the brightest pixel)
const dirFrom = (az, el) => new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
const tick = () => new Promise((r) => requestAnimationFrame(() => r()));

// camera rig: [position, look-at] for each stop, in the car's own frame (x right, y up, -z forward)
const RIGS = [
  { p: [-1.9, 1.2, 10.5], l: [-0.6, 1.7, -30] },        // 0 hero: low behind the car, sun ahead
  { p: [-6.4, 1.1, 2.8], l: [0.8, 1.0, -1.5] },      // 1 about: low side view
  { p: [4.8, 2.5, 9.5], l: [0.5, 1.6, -26] },        // 2 skills: chase view through the gantry
  { p: [11.5, 3.8, 5.5], l: [-2.5, 1.6, -13] },      // 3 projects: from the sea side, pier lights behind
  { p: [3.5, 1.7, 12.0], l: [-10, 7.5, -40] },       // 4 experience: looking up at the signs
  { p: [6.5, 10.5, 13], l: [0.5, 0.6, -14] },        // 5 education: drone view
  { p: [6.0, 1.3, -6.5], l: [-3.2, 1.1, 0.4] }       // 6 contact: in front, headlights toward us
];

const GRADE = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uGrain: { value: 0.035 }, uVig: { value: 0.55 }, uCA: { value: 0.0016 }, uAspect: { value: 1.7 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uGrain, uVig, uCA, uAspect; varying vec2 vUv;
    float hash(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
    void main(){
      vec2 c = vUv - 0.5; vec2 off = c * uCA * (1.0 + dot(c, c) * 5.0);
      vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, col * vec3(0.90, 1.0, 1.08), (1.0 - l) * 0.45);           // teal in the shadows
      col = mix(col, col * vec3(1.10, 1.0, 0.88), smoothstep(0.35, 1.0, l) * 0.45);   // warm in the highlights
      col = (col - 0.5) * 1.07 + 0.5;
      float vig = 1.0 - smoothstep(0.3, 0.95, length(c * vec2(uAspect, 1.0) * 0.95));
      col *= mix(1.0, vig, uVig);
      col += (hash(vUv * vec2(1920.0, 1080.0) + fract(uTime) * 61.0) - 0.5) * uGrain;
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }`
};
const SUNFX = {
  uniforms: { tDiffuse: { value: null }, uSun: { value: new THREE.Vector2(0.5, 0.5) }, uAspect: { value: 1.7 }, uOn: { value: 0 }, uShaft: { value: 1 }, uFlare: { value: 1 } },
  vertexShader: GRADE.vertexShader,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uSun; uniform float uAspect, uOn, uShaft, uFlare; varying vec2 vUv;
    float L(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
    void main(){
      vec4 base = texture2D(tDiffuse, vUv); vec3 add = vec3(0.0);
      if (uOn > 0.001) {
        vec2 stp = (uSun - vUv) / 30.0 * 0.85, p = vUv; float w = 1.0, acc = 0.0;
        for (int i = 0; i < 30; i++) { p += stp; acc += max(L(texture2D(tDiffuse, p).rgb) - 3.0, 0.0) * w; w *= 0.94; }
        add += vec3(1.0, 0.64, 0.36) * acc * uShaft / 30.0;
        float vis = 0.0; for (int i = 0; i < 5; i++) vis += step(4.0, L(texture2D(tDiffuse, uSun + vec2(float(i) - 2.0, 0.0) * 0.004).rgb)); vis /= 5.0;
        vec2 d = (vUv - uSun) * vec2(uAspect, 1.0);
        add += vec3(1.0, 0.55, 0.26) * exp(-abs(d.y) * 70.0) * exp(-abs(d.x) * 2.0) * 0.22 * vis * uFlare;     // anamorphic streak
        vec2 axis = (vec2(0.5) - uSun) * vec2(uAspect, 1.0);
        for (int i = 0; i < 4; i++) { float k = 0.55 + float(i) * 0.6; vec2 g = uSun * vec2(uAspect, 1.0) + axis * k; float r = 0.035 + float(i) * 0.02;
          float ring = smoothstep(r, r - 0.012, length(vUv * vec2(uAspect, 1.0) - g)); vec3 tint = i % 2 == 0 ? vec3(0.1, 0.8, 0.8) : vec3(1.0, 0.5, 0.2);
          add += tint * ring * 0.05 * vis * uFlare; }
        add *= uOn;
      }
      gl_FragColor = vec4(base.rgb + add, base.a);
    }`
};

export async function createScene(host, { quality = 'high', mobile = false, reduced = false, onProgress = () => {}, hdrUrl = 'assets/sky.hdr' } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(46, 1, 0.3, 3200);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const PRESET = {
    high: { pr: mobile ? 1 : Math.min(dpr, 1.75), reflector: !mobile, shafts: true, msaa: mobile ? 0 : 4, shadow: 2048, fxaa: mobile, bloomScale: 1 },
    low: { pr: 1, reflector: false, shafts: false, msaa: 0, shadow: 1024, fxaa: true, bloomScale: 0.5 }
  };
  let level = quality in PRESET ? quality : 'high', prScale = 1, P = PRESET[level], auto = true, onAuto = () => {};

  // ---------- sky (HDRI from Poly Haven, CC0) + image-based lighting ----------
  onProgress(0.02, 'Loading sky');
  const hdr = await new Promise((res, rej) => new RGBELoader().load(hdrUrl, res, (e) => { if (e.total) onProgress(0.02 + 0.33 * (e.loaded / e.total), 'Loading sky'); }, rej));
  hdr.wrapS = THREE.RepeatWrapping; hdr.minFilter = hdr.magFilter = THREE.LinearFilter; hdr.generateMipmaps = false;
  const sunDirVisual = dirFrom(SUN_AZ, SUN_EL_VISUAL), sunDir = dirFrom(SUN_AZ, SUN_EL_LIGHT);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: hdr }, uOff: { value: SUN_PIXEL_U - SUN_AZ / (2 * Math.PI) }, uDusk: { value: 0 } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D map; uniform float uOff, uDusk; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir); float phi = atan(d.x, -d.z);
        vec2 uv = vec2(fract(phi / 6.2831853 + uOff), 0.5 + asin(clamp(d.y, -1.0, 1.0)) / 3.14159265);
        vec3 c = min(texture2D(map, uv).rgb, vec3(7.0));
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        vec3 golden = c * vec3(1.05, 0.80, 0.58);                                         // golden-hour warmth
        vec3 dusk = (mix(vec3(l) * vec3(0.30, 0.42, 0.85), c * vec3(0.5, 0.52, 0.85), 0.45)) * 0.62 + vec3(0.012, 0.022, 0.06);
        gl_FragColor = vec4(mix(golden, dusk, uDusk), 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 24), skyMat); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
  const pmrem = new THREE.PMREMGenerator(renderer);
  { const s2 = new THREE.Scene(); s2.add(new THREE.Mesh(sky.geometry, skyMat)); scene.environment = pmrem.fromScene(s2, 0, 0.1, 3000).texture; }

  // ---------- lights: low golden sun with soft shadows ----------
  const sun = new THREE.DirectionalLight(0xffa25a, 4.2); sun.castShadow = true;
  sun.shadow.camera.left = -70; sun.shadow.camera.right = 70; sun.shadow.camera.top = 70; sun.shadow.camera.bottom = -70; sun.shadow.camera.near = 1; sun.shadow.camera.far = 520;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.08; sun.shadow.radius = 3;
  scene.add(sun, sun.target);
  scene.fog = new THREE.FogExp2(0xcc8a6a, 0.0027);

  // ---------- world ----------
  const world = await build({ scene, mobile, quality: { reflectorSize: mobile ? null : [1024, 576] }, onStep: (i, n, label) => onProgress(0.36 + 0.5 * (i / n), 'Building: ' + label) });
  onProgress(0.88, 'Compiling shaders');

  // ---------- post-processing chain (rebuilt when quality changes) ----------
  let composer = null, bloom = null, sunfx = null, grade = null, fxaa = null, W = 1, H = 1;
  function buildComposer() {
    if (composer) { composer.renderTarget1.dispose(); composer.renderTarget2.dispose(); }
    const pr = P.pr * prScale;
    renderer.setPixelRatio(pr); renderer.setSize(W, H);
    const rt = new THREE.WebGLRenderTarget(Math.max(2, W * pr), Math.max(2, H * pr), { type: THREE.HalfFloatType, samples: P.msaa });
    composer = new EffectComposer(renderer, rt); composer.setPixelRatio(pr); composer.setSize(W, H);
    composer.addPass(new RenderPass(scene, camera));
    sunfx = new ShaderPass(SUNFX); sunfx.enabled = P.shafts; composer.addPass(sunfx);
    bloom = new UnrealBloomPass(new THREE.Vector2(W * pr * P.bloomScale, H * pr * P.bloomScale), 0.6, 0.7, 1.0); composer.addPass(bloom);
    composer.addPass(new OutputPass());
    grade = new ShaderPass(GRADE); grade.uniforms.uAspect.value = W / H; composer.addPass(grade);
    if (P.fxaa) { fxaa = new ShaderPass(FXAAShader); fxaa.material.uniforms.resolution.value.set(1 / (W * pr), 1 / (H * pr)); composer.addPass(fxaa); } else fxaa = null;
    if (world.reflector) world.reflector.visible = P.reflector;
    sun.shadow.mapSize.set(P.shadow, P.shadow); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    const scale = (H * pr) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    world.glowMats.forEach((m) => { m.uniforms.uScale.value = scale; });
  }

  // ---------- camera rail ----------
  const posCurve = new THREE.CatmullRomCurve3(RIGS.map((r) => new THREE.Vector3(...r.p)), false, 'centripetal');
  const lookCurve = new THREE.CatmullRomCurve3(RIGS.map((r) => new THREE.Vector3(...r.l)), false, 'centripetal');
  let target = 0, cur = 0, running = false, last = 0, time = 0, raf = 0, lastCarZ = carZ(0);
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  if (!mobile && !reduced) addEventListener('pointermove', (e) => { pointer.x = (e.clientX / innerWidth) * 2 - 1; pointer.y = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });
  const fwd = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), pL = new THREE.Vector3(), lL = new THREE.Vector3(), carP = new THREE.Vector3(), tmp = new THREE.Vector3();
  const skyNight = { c: new THREE.Color() }, fogA = new THREE.Color(0xb8704c), fogB = new THREE.Color(0x141d36);

  function frame(dt) {
    time += dt;
    cur = reduced ? target : cur + (target - cur) * (1 - Math.exp(-2.6 * dt));
    const t = Math.min(1, Math.max(0, cur / (STOPS - 1))), dusk = t;
    const cz = carZ(cur), th = yawAt(cz), dz = cz - lastCarZ, speed = dt > 0 ? Math.abs(dz) / dt : 0; lastCarZ = cz;
    world.update(reduced ? 0 : dt, time, { carZ: cz, speed, dusk, dz, reduced });
    // camera: interpolate in the car's frame, then move to the world
    posCurve.getPoint(t, pL); lookCurve.getPoint(t, lL);
    pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-2.5 * dt)); pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-2.5 * dt));
    const sway = reduced ? 0 : 1;
    pL.x += pointer.sx * 0.5 + Math.sin(time * 0.5) * 0.06 * sway; pL.y += -pointer.sy * 0.25 + Math.sin(time * 0.8) * 0.03 * sway;
    lL.x += pointer.sx * 1.2; lL.y += -pointer.sy * 0.5;
    at(cz, 1.9, 0, carP);
    camera.position.copy(pL).applyAxisAngle(Y, th).add(carP);
    tmp.copy(lL).applyAxisAngle(Y, th).add(carP); camera.lookAt(tmp);
    camera.updateMatrixWorld();
    // sky follows the camera; sun light follows the car so the shadow map stays sharp around it
    sky.position.copy(camera.position);
    sun.target.position.copy(carP); sun.position.copy(carP).addScaledVector(sunDir, 260);
    const night = world.night || 0;
    skyMat.uniforms.uDusk.value = dusk;
    sun.color.setRGB(1.0, 0.62 + 0.2 * dusk, 0.34 + 0.55 * dusk); sun.intensity = 4.4 * (1 - 0.93 * THREE.MathUtils.smoothstep(dusk, 0.35, 1.0));
    world.envMats.forEach((m) => { m.envMapIntensity = (m.userData.e0 ?? (m.userData.e0 = m.envMapIntensity)) * (1 - 0.72 * dusk); });
    scene.fog.color.copy(fogA).lerp(fogB, Math.pow(dusk, 0.8)); scene.fog.density = 0.0020 + 0.0016 * dusk;
    renderer.toneMappingExposure = 0.92 - 0.1 * dusk;
    bloom.strength = (0.32 + 0.5 * night) * (P === PRESET.low ? 0.9 : 1); bloom.threshold = 1.3; bloom.radius = 0.6;
    grade.uniforms.uTime.value = time;
    // sun effects: where is the sun on screen, and is it in front of us?
    tmp.copy(camera.position).addScaledVector(sunDirVisual, 1000).project(camera);
    camera.getWorldDirection(fwd);
    const facing = THREE.MathUtils.smoothstep(fwd.dot(sunDirVisual), 0.2, 0.55);
    sunfx.uniforms.uSun.value.set(tmp.x * 0.5 + 0.5, tmp.y * 0.5 + 0.5); sunfx.uniforms.uAspect.value = W / H;
    sunfx.uniforms.uOn.value = facing * (1 - 0.8 * dusk); sunfx.uniforms.uShaft.value = 0.9;
    composer.render(dt);
  }

  // ---------- adaptive quality: watch the frame rate, step down if it is poor ----------
  const hist = []; let bad = 0;
  function monitor(dtMs) {
    hist.push(dtMs); if (hist.length < 90) return;
    const avg = hist.reduce((a, b) => a + b, 0) / hist.length; hist.length = 0;
    const fps = 1000 / avg;
    if (!auto || document.hidden) return;
    if (fps < 26) bad++; else bad = Math.max(0, bad - 1);
    if (bad >= 2) {
      bad = 0;
      if (level === 'high') { api.setQuality('low', true); }
      else if (prScale > 0.65) { prScale = Math.max(0.65, prScale * 0.82); buildComposer(); onAuto('pixel ratio ' + (P.pr * prScale).toFixed(2)); }
    }
  }
  function loop(now) { if (!running) return; const dt = Math.min(0.1, (now - last) / 1000); monitor(now - last); last = now; frame(dt); raf = requestAnimationFrame(loop); }

  const api = {
    el: renderer.domElement, world, get level() { return level; },
    setProgress(u) { target = u; },
    start() { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(loop); },
    stop() { running = false; cancelAnimationFrame(raf); },
    resize(w, h) { W = w; H = h; camera.aspect = w / h; camera.fov = w / h < 0.8 ? 62 : w / h < 1.3 ? 54 : 46; camera.updateProjectionMatrix(); buildComposer(); },
    setQuality(l, automatic = false) { if (!PRESET[l]) return; level = l; P = PRESET[l]; prScale = 1; if (!automatic) auto = false; buildComposer(); onAuto(automatic ? 'auto: ' + l : ''); hist.length = 0; },
    onAuto(cb) { onAuto = cb; },
    snap(u) { if (u !== undefined) target = u; cur = target; for (let i = 0; i < 3; i++) frame(0.016); },
    lost(cb) { renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cb(); }); },
    info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, pr: renderer.getPixelRatio(), level })
  };
  api.resize(host.clientWidth || innerWidth, host.clientHeight || innerHeight);
  try { await renderer.compileAsync(scene, camera); } catch (e) { renderer.compile(scene, camera); }
  onProgress(0.96, 'Almost there');
  await tick(); frame(0.016); await tick();
  onProgress(1, 'Ready');
  return api;
}
