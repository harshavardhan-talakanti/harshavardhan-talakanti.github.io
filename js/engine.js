// The 3D engine: renderer, sky, lights, camera driven by scroll, character, paint-swirl wipes, floating skill labels.
import * as THREE from 'three';
import { buildWorld, makeCharacter, poseCharacter, makeScooter } from './world.js';
import { SCENES, GRADES, SKILL_ANCHORS } from './scenes.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const tick = () => new Promise((r) => requestAnimationFrame(() => r()));
const PRESET = { high: { pr: 2, shadow: 2048 }, low: { pr: 1.25, shadow: 0 } };
const PANELS = [ // [fade-in start, fade-in end, fade-out start, fade-out end] as fractions of each scene
  [0, 0.01, 0.78, 0.9], null, [0.58, 0.7, 0.93, 1.01], null, [0.1, 0.2, 0.93, 1.01], null, [0.1, 0.22, 0.93, 1.01], [0.1, 0.22, 2, 3]
];

export async function createEngine({ mobile, reduced, level, onProgress, onScene, onAuto, getLen }) {
  const canvas = document.getElementById('gl'), wipe = document.getElementById('wipe'), veil = document.getElementById('veil'), labelsEl = document.getElementById('labels');
  onProgress(0.08, 'Starting renderer');
  await document.fonts?.load('900 100px Inter').catch(() => {});
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.3, 6000);
  const hemi = new THREE.HemisphereLight('#ffc9a8', '#f0a0a8', 1.05), sun = new THREE.DirectionalLight('#ffb47a', 2.1);
  sun.castShadow = true; sun.shadow.camera.left = -90; sun.shadow.camera.right = 90; sun.shadow.camera.top = 90; sun.shadow.camera.bottom = -90; sun.shadow.camera.near = 20; sun.shadow.camera.far = 700; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.25; sun.shadow.radius = 3;
  scene.add(hemi, sun, sun.target); scene.fog = new THREE.Fog('#f7b79a', 200, 1500);

  // sky: a gradient dome with a low sun, recoloured per scene
  const sunDir = new THREE.Vector3(-0.28, 0.1, -0.95).normalize();
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: sunDir }, sunAmt: { value: 1 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top, mid, hor, sunDir; uniform float sunAmt; varying vec3 vD;
      void main(){ vec3 d = normalize(vD); float h = d.y; vec3 c = mix(hor, mid, smoothstep(0.0, 0.22, h)); c = mix(c, top, smoothstep(0.18, 0.75, h));
        if (h < 0.0) c = mix(hor, mid, smoothstep(0.0, -0.4, h) * 0.3);
        float s = max(dot(d, sunDir), 0.0); c += vec3(1.0, 0.72, 0.38) * (pow(s, 24.0) * 0.55 + pow(s, 400.0) * 0.8) * sunAmt; c = mix(c, vec3(1.0, 0.95, 0.85), smoothstep(0.9986, 0.9992, s) * sunAmt);
        gl_FragColor = vec4(c, 1.0); }`,
    side: THREE.BackSide, depthWrite: false, fog: false
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), skyMat); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  onProgress(0.2, 'Building San Francisco');
  await tick();
  const world = buildWorld({ mobile }); scene.add(world.root);
  onProgress(0.7, 'Adding the guide');
  await tick();
  const char = makeCharacter(), scooters = { '#f4efe8': makeScooter('#f4efe8'), '#ffd23a': makeScooter('#ffd23a') };
  scene.add(char, ...Object.values(scooters));
  const names = Object.keys(world.sets), setX = (n) => world.sets[n].position.x;

  // floating skill labels (HTML, positioned from 3D points)
  const skillTexts = Array.from(document.querySelectorAll('#skillList li')).map((li) => li.textContent);
  const labels = skillTexts.map((t) => { const d = document.createElement('div'); d.className = 'lbl'; d.textContent = t; labelsEl.append(d); return d; });

  // paint-swirl wipe (white brush strokes)
  const wctx = wipe.getContext('2d'); let WW = 1, HH = 1;
  const STROKES = Array.from({ length: 8 }, (_, i) => ({ y: (i + 0.5) / 8, ph: i * 1.7, dir: i % 2 ? -1 : 1, delay: i * 0.05 }));
  function drawWipe(p) {
    wctx.clearRect(0, 0, WW, HH); if (p <= 0.002) return;
    for (const pass of [0, 1]) {
      wctx.lineCap = 'round'; wctx.lineJoin = 'round'; wctx.strokeStyle = pass ? '#ffffff' : '#ffc4d2'; wctx.lineWidth = HH / 5.2 + (pass ? 0 : 26);
      for (const s of STROKES) {
        const q = Math.min(1, Math.max(0, (p * 1.45 - s.delay)));
        if (q <= 0) continue; wctx.beginPath(); const n = 28, end = Math.max(1, Math.floor(n * q));
        for (let k = 0; k <= end; k++) { const t = (s.dir > 0 ? k / n : 1 - k / n); const x = -0.1 * WW + t * 1.2 * WW, y = s.y * HH + Math.sin(t * 7 + s.ph) * HH * 0.07 + Math.sin(t * 3 + s.ph * 0.5) * HH * 0.05; k ? wctx.lineTo(x, y) : wctx.moveTo(x, y); }
        wctx.stroke();
      }
    }
  }

  // ---------- quality ----------
  let P = PRESET[level] || PRESET.high, auto = true, prScale = 1, W = 1, H = 1;
  function applyQuality() {
    const pr = Math.min(devicePixelRatio || 1, P.pr) * prScale; renderer.setPixelRatio(pr); renderer.setSize(W, H, false);
    sun.castShadow = P.shadow > 0; if (P.shadow) { sun.shadow.mapSize.set(P.shadow, P.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    wipe.width = Math.floor(W * Math.min(pr, 1.5)); wipe.height = Math.floor(H * Math.min(pr, 1.5)); WW = wipe.width; HH = wipe.height;
  }

  // ---------- state ----------
  let uS = 0, running = false, last = 0, raf = 0, time = 0, activeScene = -1, panels = [], px = 0, py = 0, tx = 0, ty = 0, camP = new THREE.Vector3(), camL = new THREE.Vector3();
  panels = Array.from(document.querySelectorAll('.sc')).map((s) => s.querySelector('.panel'));
  const cards = Array.from(document.querySelectorAll('.card'));
  if (!mobile && !reduced) addEventListener('pointermove', (e) => { tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });
  const cFrom = { top: new THREE.Color(), mid: new THREE.Color(), hor: new THREE.Color() }, tmpA = new THREE.Color(), tmpB = new THREE.Color();
  const V3 = new THREE.Vector3(), fwd = new THREE.Vector3();

  function setActive(i) {
    if (i === activeScene) return;
    activeScene = i; const sc = SCENES[i];
    for (const [n, g] of Object.entries(world.sets)) g.visible = n === sc.set;
    onScene(i);
  }
  const mixCol = (out, a, b, k) => out.set(a).lerp(tmpB.set(b), k);

  function frame(dt) {
    time += dt;
    const len = getLen(), u = Math.min(SCENES.length - 0.0001, Math.max(0, scrollY / len));
    const rate = reduced ? 100 : 1.5 + Math.min(5, Math.abs(u - uS) * 1.0);
    uS += (u - uS) * (1 - Math.exp(-dt * rate));
    const idx = Math.min(SCENES.length - 1, Math.floor(uS + 1e-6)), v = Math.min(1, uS - idx), sc = SCENES[idx];
    const dB = Math.abs(uS - Math.round(uS)), wp = (Math.round(uS) >= 1 && Math.round(uS) <= SCENES.length - 1) ? 1 - ss(0, 0.1, dB) : 0;
    setActive(idx);
    // camera
    const aspect = W / H, fov = aspect < 0.8 ? 62 : aspect < 1.3 ? 56 : 48;
    if (Math.abs(camera.fov - fov) > 0.1 || Math.abs(camera.aspect - aspect) > 0.001) { camera.fov = fov; camera.aspect = aspect; camera.updateProjectionMatrix(); }
    const ox = setX(sc.set), c = sc.cam(v, { aspect, fov });
    px += (tx - px) * (1 - Math.exp(-dt * 2)); py += (ty - py) * (1 - Math.exp(-dt * 2));
    camP.set(c.p[0] + ox + px * 0.5, c.p[1] - py * 0.25 + Math.sin(time * 0.35) * 0.08, c.p[2]); camL.set(c.l[0] + ox + px * 0.8, c.l[1] - py * 0.3, c.l[2]);
    camera.position.copy(camP); camera.lookAt(camL);
    // actors
    const a = sc.actors(v); const shadowC = V3.copy(camL);
    char.visible = !!a.char; for (const s of Object.values(scooters)) s.visible = false;
    if (a.char) { const ch = a.char; char.position.set(ch.pos[0] + ox, ch.pos[1], ch.pos[2]); char.rotation.y = ch.ry; char.scale.setScalar(ch.scale); poseCharacter(char, ch.mode, time); shadowC.copy(char.position); if (ch.mode === 'fall') char.rotation.x = Math.PI / 2 - 0.25; }
    if (a.scooter) { const so = a.scooter, s = scooters[so.color]; s.visible = true; s.position.set(so.pos[0] + ox, so.pos[1], so.pos[2]); s.rotation.y = so.ry; s.scale.setScalar(so.scale); if (so.wheelsSpeed) for (const k of ['wF', 'wR']) s.userData[k]?.forEach((m) => { m.rotation.x += so.wheelsSpeed * dt; }); }
    if (a.char && a.char.mode === 'ride') char.rotation.y = a.char.ry;
    // mood: sky colours, fog, light
    const [ga, gb, k] = sc.grade(v), A = GRADES[ga], Bg = GRADES[gb];
    for (const key of ['top', 'mid', 'hor']) mixCol(skyMat.uniforms[key].value, A[key], Bg[key], k);
    skyMat.uniforms.sunAmt.value = (A.sun + (Bg.sun - A.sun) * k);
    mixCol(scene.fog.color, A.fog, Bg.fog, k); scene.fog.near = sc.fog[0]; scene.fog.far = sc.fog[1];
    mixCol(hemi.color, A.hemiSky, Bg.hemiSky, k); mixCol(hemi.groundColor, A.hemiGround, Bg.hemiGround, k); hemi.intensity = A.hemiI + (Bg.hemiI - A.hemiI) * k;
    mixCol(sun.color, A.dir, Bg.dir, k); sun.intensity = A.dirI + (Bg.dirI - A.dirI) * k;
    sun.target.position.copy(shadowC); sun.position.set(shadowC.x - 0.55 * 300, shadowC.y + 0.5 * 300, shadowC.z + 0.65 * 300); sun.target.updateMatrixWorld();
    sky.position.copy(camera.position);
    // moving things
    for (const w of world.dyn.wheels) { w.spin.rotation.z -= w.speed * dt; w.gondolas.forEach((g) => { g.rotation.z = -w.spin.rotation.z; }); }
    for (const f of world.dyn.ferries) { if (f.axis === 'z') { f.m.position.z -= f.speed * dt; if (f.m.position.z < f.z1) f.m.position.z = f.z0; } else { f.m.position.x += f.speed * dt; if (f.m.position.x > f.x1) f.m.position.x = f.x0; } }
    for (const [i, g] of world.dyn.cardMeshes.entries()) g.position.y = 9 + Math.sin(time * 0.6 + i * 1.7) * 0.5;
    const lt = world.sets.plaza.userData.letters, lc = world.sets.contact.userData.letters; if (lt) lt.position.y = 0.4 + Math.sin(time * 0.5) * 0.12; if (lc) lc.position.y = 0.4 + Math.sin(time * 0.5 + 1) * 0.12;
    // overlays
    panels.forEach((p, i) => { if (!p) return; const f = PANELS[i] || [0, 0.1, 0.9, 1]; let o = 0; if (i === idx) o = ss(f[0], f[1], v) * (1 - ss(f[2], f[3], v)); else if (i === idx - 1 && wp > 0) o = 0; p.style.setProperty('--o', (o * (1 - wp)).toFixed(3)); p.style.pointerEvents = o > 0.5 ? 'auto' : 'none'; });
    if (idx === 4) { const ci = sc.cardIndex(v); cards.forEach((el, j) => el.classList.toggle('on', j === ci)); }
    veil.style.opacity = (sc.veil ? sc.veil(v) : 0).toFixed(3);
    // skill labels
    if (idx === 5) {
      const ox2 = setX('street'); camera.getWorldDirection(fwd);
      labels.forEach((el, i) => {
        const an = SKILL_ANCHORS[i]; V3.set(an[0] + ox2, an[1], an[2]); const rel = V3.clone().sub(camera.position), depth = rel.dot(fwd);
        const pr = V3.project(camera), sx = (pr.x * 0.5 + 0.5) * W, sy = (-pr.y * 0.5 + 0.5) * H;
        const o = ss(10, 18, depth) * (1 - ss(46, 62, depth)) * (1 - wp); const s = 0.85 + 0.3 * (1 - ss(10, 60, depth));
        el.style.opacity = o.toFixed(3); el.style.transform = `translate(${Math.max(8, Math.min(W - el.offsetWidth - 8, sx - el.offsetWidth / 2)).toFixed(1)}px, ${(sy - el.offsetHeight).toFixed(1)}px) scale(${s.toFixed(3)})`;
      });
    } else labels.forEach((el) => { el.style.opacity = 0; });
    drawWipe(wp);
    renderer.render(scene, camera);
  }

  // ---------- adaptive quality ----------
  const hist = []; let bad = 0;
  function monitor(ms) {
    hist.push(ms); if (hist.length < 80) return; const avg = hist.reduce((x, y) => x + y, 0) / hist.length; hist.length = 0;
    if (!auto || document.hidden) return; const fps = 1000 / avg;
    bad = fps < 24 ? bad + 1 : 0;
    if (bad >= 2) { bad = 0; if (api.level === 'high') api.setQuality('low', true); else if (prScale > 0.62) { prScale = Math.max(0.62, prScale * 0.82); applyQuality(); onAuto('Lowered the resolution a little for smoother playback.'); } }
  }
  const loop = (now) => { if (!running) return; const dt = Math.min(0.1, (now - last) / 1000); monitor(now - last); last = now; frame(dt); raf = requestAnimationFrame(loop); };
  const api = {
    level, world, get uS() { return uS; },
    start() { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(loop); },
    stop() { running = false; cancelAnimationFrame(raf); },
    resize(w, h) { W = w; H = h; applyQuality(); },
    setQuality(l, automatic = false) { if (!PRESET[l]) return; api.level = l; P = PRESET[l]; prScale = 1; if (!automatic) auto = false; applyQuality(); hist.length = 0; if (automatic) onAuto('Switched to Low quality for smoother playback. You can switch back with the Quality button.'); },
    snap() { uS = Math.min(SCENES.length - 0.0001, scrollY / getLen()); for (let i = 0; i < 3; i++) frame(0.016); },
    lost(cb) { canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cb(); }); },
    goto(u) { uS = u; for (let i = 0; i < 2; i++) frame(0.016); },
    info: () => ({ uS,  calls: renderer.info.render.calls, tris: renderer.info.render.triangles, pr: renderer.getPixelRatio(), level: api.level })
  };
  api.resize(innerWidth, innerHeight);
  onProgress(0.9, 'Compiling');
  await tick(); for (const n of names) { for (const [k, g] of Object.entries(world.sets)) g.visible = k === n; renderer.compile(scene, camera); }
  frame(0.016); await tick();
  onProgress(1, 'Ready');
  return api;
}
