// The 3D world: "Neural City", a neon night city. Everything is built procedurally from basic
// Three.js shapes (boxes, cylinders, spheres, tori, points, lines), so there are no model files
// or outside assets. The decorations are visual metaphors for the kind of work I do (RAG, vector
// search, neural networks, computer-vision face landmarks); they are not data or claims.
//
// Map (the road runs along -Z, away from the camera at the start; X is left/right, Y is up):
//   z = +30   road start, hero view, the intro
//   z = -5    the holographic terminal (About)
//   z = -15..-81  right side: three "career" towers with neon signs + the face-scan checkpoint (Experience)
//   z = -20..-36  left side: the rooftop viewpoint (Contact)
//   z = -36..-132 the glowing data highway (the Skills ride) and, on the left, the RAG district
//   z = -140..-174 the river and the steel bridge
//   z = -212  observatory and campus hall (Education)
//   z = -285  the lattice tower; the big neural-network constellation hangs in the sky behind it
//   y = ~60   the floating command deck above the clouds (Projects)

import * as THREE from 'three';

// Three.js lights are no longer pre-multiplied by PI, so scale intensities up for a readable night scene
const LIGHT = Math.PI;
const CYAN = 0x41d8ff, ORANGE = 0xff8a2a, BLUE = 0x4d7cff;
const C = {
  road: 0x10131a, sidewalk: 0x1b2030, ground: 0x0c0f16, steel: 0x3a4252, steelDark: 0x262c3a,
  water: 0x0b2236, riverbed: 0x050a12, treeA: 0x1f4a47, treeB: 0x1a3b4d, trunk: 0x2a2623,
  building: [0x1a2133, 0x222b40, 0x161c2c, 0x2a3144, 0x1e2638, 0x252d3d]
};

// Small seeded random generator so the world looks the same on every visit
function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(11);
const between = (a, b) => a + (b - a) * rand();

const lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });   // "emissive": ignores lights, so it glows
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };

export function createWorld(opts = {}) {
  const lite = !!opts.mobile;                       // phones get fewer particles / clouds
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x070a10, 30, 400);

  // Everything except the sky and the intro lives in this group, hidden during the intro
  const stage = new THREE.Group();
  stage.visible = false;
  scene.add(stage);

  const world = { scene, stage, mix: 0, activeStop: 'intro', roof: { x: -10.4, y: 24.5, z: -27 } };
  const view = { value: 700 };                      // shared by all point-sprite shaders (see setView)
  const flickers = [];                              // neon materials that flicker a little

  // ---------- lights ----------
  const hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 1.0 * LIGHT);
  const moonLight = new THREE.DirectionalLight(0x9ec0ff, 0.0);       // cold moonlight
  moonLight.position.set(30, 90, -250);
  const fill = new THREE.DirectionalLight(0x7fa0d8, 0.5);            // cool light from the camera side so facades are readable
  fill.position.set(-20, 30, 80);
  const under = new THREE.DirectionalLight(ORANGE, 0.0);             // orange light from below: lights the undersides of clouds
  under.position.set(0, -60, -40);
  scene.add(hemi, moonLight, fill, under);

  // ---------- sky: a big inside-out sphere with a gradient, stars and a moon (small shader) ----------
  const skyU = {
    uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uBot: { value: new THREE.Color() },
    uNight: { value: 0 }, uTime: { value: 0 }
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(900, 24, 16),
    new THREE.ShaderMaterial({
      uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `
        uniform vec3 uTop, uMid, uBot; uniform float uNight, uTime; varying vec3 vDir;
        float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        void main(){
          vec3 dir = normalize(vDir);
          float h = clamp(dir.y, -0.1, 1.0);
          vec3 col = mix(uBot, uMid, smoothstep(-0.05, 0.25, h));
          col = mix(col, uTop, smoothstep(0.2, 0.9, h));
          col += vec3(1.0, 0.5, 0.2) * 0.14 * smoothstep(0.14, 0.0, h) * uNight;      // warm city glow at the horizon
          // stars: a fine grid of cells, a few of which hold a star (some twinkle)
          float r = hash(floor(dir * 650.0));
          float star = step(0.9975, r) * smoothstep(0.02, 0.25, dir.y);
          star *= 0.55 + 0.45 * sin(uTime * 2.0 + r * 60.0);
          col += vec3(0.8, 0.9, 1.0) * star * uNight;
          // big moon + soft halo
          float d = dot(dir, normalize(vec3(0.34, 0.30, -1.0)));
          float disc = smoothstep(0.9970, 0.9974, d);
          float shade = 0.82 + 0.18 * smoothstep(0.9970, 0.9985, d);                     // soft limb darkening
          col += vec3(0.62, 0.7, 0.85) * disc * shade * uNight;
          col += vec3(0.35, 0.5, 0.8) * (pow(max(d, 0.0), 160.0) * 0.55 + pow(max(d, 0.0), 24.0) * 0.12) * uNight;
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`
    })
  );
  sky.renderOrder = -1;
  scene.add(sky);

  // Two colour sets: near-black for the intro, deep navy night for the world.
  // setMix(0..1) blends between them (used when the visitor clicks "Enter").
  const dark = { top: new THREE.Color(0x05070b), mid: new THREE.Color(0x070a10), bot: new THREE.Color(0x0a0e16),
    fog: new THREE.Color(0x070a10), hemiS: new THREE.Color(0x9fb4d6), hemiG: new THREE.Color(0x1a2438), fill: new THREE.Color(0x9fb4d6) };
  const night = { top: new THREE.Color(0x03060f), mid: new THREE.Color(0x0a1530), bot: new THREE.Color(0x1b3262),
    fog: new THREE.Color(0x0b1430), hemiS: new THREE.Color(0x6f8fd0), hemiG: new THREE.Color(0x2a58b0), fill: new THREE.Color(0x86a6e0) };

  world.setMix = function (m) {
    world.mix = m;
    skyU.uTop.value.lerpColors(dark.top, night.top, m);
    skyU.uMid.value.lerpColors(dark.mid, night.mid, m);
    skyU.uBot.value.lerpColors(dark.bot, night.bot, m);
    skyU.uNight.value = m;
    scene.fog.color.lerpColors(dark.fog, night.fog, m);
    hemi.color.lerpColors(dark.hemiS, night.hemiS, m);
    hemi.groundColor.lerpColors(dark.hemiG, night.hemiG, m);
    hemi.intensity = (0.8 - 0.2 * m) * LIGHT;
    moonLight.intensity = 0.9 * m * LIGHT;
    fill.color.lerpColors(dark.fill, night.fill, m);
    fill.intensity = (0.55 - 0.1 * m) * LIGHT;
    under.intensity = 0.8 * m * LIGHT;
    stage.visible = m > 0.02;
    introGlow.visible = m < 0.6;
  };
  const introGlow = mesh(new THREE.RingGeometry(1.2, 1.28, 48), basic(CYAN, { transparent: true, opacity: 0.35 }), 0, 0.01, 0);
  introGlow.rotation.x = -Math.PI / 2;
  scene.add(introGlow);

  // main.js calls this on resize so point sprites keep a sensible pixel size
  world.setView = (heightPx, fovDeg, pixelRatio) => { view.value = (heightPx * 0.5 / Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2)) * pixelRatio; };

  // ---------- shared helpers ----------
  const glowTex = makeGlowTexture();
  // Glowing round dots (Points with a tiny shader). Per-point position, colour and size.
  function makePoints(count) {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), size = new Float32Array(count);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uScale: view }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: 'attribute vec3 aColor; attribute float aSize; uniform float uScale; varying vec3 vC; void main(){ vC = aColor; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = max(1.5, aSize * uScale / -mv.z); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying vec3 vC;\nvoid main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vC, a * a * 1.3);\n#include <colorspace_fragment>\n}'
    });
    const pts = new THREE.Points(g, mat); pts.frustumCulled = false;
    return { pts, pos, col, size, g, touch() { g.attributes.position.needsUpdate = true; g.attributes.aColor.needsUpdate = true; g.attributes.aSize.needsUpdate = true; } };
  }
  const colorOf = (hex) => new THREE.Color(hex);
  const cCyan = colorOf(CYAN), cOrange = colorOf(ORANGE), cBlue = colorOf(BLUE), cWhite = colorOf(0xdff6ff);
  function neonFlicker(mat, rate = 3) { flickers.push({ mat, base: mat.color.clone(), phase: rand() * 10, rate }); }
  function halo(color, w, h, x, y, z, opacity = 0.5) {   // soft glow sheet behind signs/lights
    const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: glowTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }), x, y, z);
    return m;
  }

  // ---------- the build steps (run one per frame; each has a label shown in the boot-log loader) ----------
  const steps = [];
  const step = (label, fn) => steps.push({ label, fn });

  // 1) Ground, wet road, glowing lane lines, street light pools
  step('ground + data highway', () => {
    const groundMat = lam(C.ground);
    const g1 = mesh(new THREE.PlaneGeometry(1400, 190), groundMat, 0, -0.05, -45); g1.rotation.x = -Math.PI / 2;
    const g2 = mesh(new THREE.PlaneGeometry(1400, 260), groundMat, 0, -0.05, -304); g2.rotation.x = -Math.PI / 2;   // gap between = the river
    stage.add(g1, g2);
    const road = mesh(new THREE.PlaneGeometry(9, 340), lam(C.road), 0, 0.02, -140); road.rotation.x = -Math.PI / 2;
    stage.add(road);
    for (const s of [-1, 1]) {
      const w = mesh(new THREE.PlaneGeometry(3, 340), lam(C.sidewalk), s * 6, 0.03, -140); w.rotation.x = -Math.PI / 2;
      const edge = mesh(new THREE.PlaneGeometry(0.14, 340), basic(s < 0 ? ORANGE : CYAN), s * 4.4, 0.04, -140); edge.rotation.x = -Math.PI / 2;   // LED road edges
      stage.add(w, edge);
    }
    // glowing lane dashes (one instanced mesh)
    const dash = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.2, 2.4), basic(0xbfefff), 120);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    for (let i = 0; i < 60; i++) for (const x of [-2.2, 2.2]) { m4.compose(new THREE.Vector3(x, 0.045, 26 - i * 5.5), q, new THREE.Vector3(1, 1, 1)); dash.setMatrixAt(i * 2 + (x > 0 ? 1 : 0), m4); }
    stage.add(dash);
    // pools of light + their "wet road" reflection under each street lamp
    const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTex, color: 0xff9a40, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }), 220);
    let n = 0;
    for (let z = 24; z > -296; z -= 12) for (const s of [-1, 1]) {
      m4.compose(new THREE.Vector3(s * 3.4, 0.05, z), q, new THREE.Vector3(5, 5, 1)); pools.setMatrixAt(n++, m4);
      m4.compose(new THREE.Vector3(s * 3.9, 0.055, z + 3), q, new THREE.Vector3(0.9, 11, 1)); pools.setMatrixAt(n++, m4);
    }
    pools.count = n; stage.add(pools);
  });

  // 2) River and steel bridge
  step('river + steel bridge', () => {
    const water = mesh(new THREE.PlaneGeometry(1400, 33.2), new THREE.MeshLambertMaterial({ color: C.water, emissive: 0x06162a }), 0, -2.6, -157); water.rotation.x = -Math.PI / 2;
    const bed = mesh(new THREE.PlaneGeometry(1400, 34), lam(C.riverbed), 0, -2.9, -157); bed.rotation.x = -Math.PI / 2;
    stage.add(water, bed);
    for (const z of [-140.4, -173.6]) stage.add(mesh(new THREE.BoxGeometry(1400, 2.8, 0.8), lam(C.steelDark), 0, -1.4, z));
    // light reflections: thin streaks that slowly drift on the dark water
    world.streaks = [];
    const mats = [basic(CYAN, { transparent: true, opacity: 0.5 }), basic(ORANGE, { transparent: true, opacity: 0.5 }), basic(0x9fb4d6, { transparent: true, opacity: 0.3 })];
    for (let i = 0; i < 60; i++) {
      const s = mesh(new THREE.PlaneGeometry(0.18, between(2, 8)), mats[i % 3], between(-110, 110), -2.58, between(-173, -141));
      s.rotation.x = -Math.PI / 2; s.userData.speed = between(0.3, 1.0);
      stage.add(s); world.streaks.push(s);
    }
    // bridge: steel deck, parapets with a cyan light strip, piers, flat arches
    const steel = lam(C.steel), dark = lam(C.steelDark);
    stage.add(mesh(new THREE.BoxGeometry(15, 1, 34), dark, 0, -0.5, -157));
    for (const s of [-1, 1]) {
      stage.add(mesh(new THREE.BoxGeometry(0.6, 1.0, 34), steel, s * 7.2, 0.5, -157));
      stage.add(mesh(new THREE.BoxGeometry(0.12, 0.1, 34), basic(CYAN), s * 7.2, 1.05, -157));
    }
    for (const z of [-151.5, -162.5]) stage.add(mesh(new THREE.BoxGeometry(15.2, 1.7, 2.4), dark, 0, -1.85, z));
    [[-145.2, 5], [-157, 4.5], [-168.85, 5.15]].forEach(([z, r]) => {
      for (const s of [-1, 1]) {
        const arch = mesh(new THREE.TorusGeometry(r, 0.35, 6, 18, Math.PI), steel, s * 7.5, -2.6, z);
        arch.rotation.y = Math.PI / 2; arch.scale.set(1, 1.4 / r, 1); stage.add(arch);
      }
    });
  });

  // 3) City blocks with lit windows + neon, the career towers, the rooftop viewpoint, observatory + campus
  step('city blocks + neon signs', () => {
    const winTex = [0, 1, 2].map(() => makeWindowTexture());
    const cornice = lam(0x394058);
    const neonColors = [CYAN, ORANGE, BLUE];
    function building(s, x, z, w, d, h, color, flat) {          // one block (s = which side of the road, -1 left / +1 right)
      const b = new THREE.Group(); b.position.set(x, 0, z); stage.add(b);
      b.add(mesh(new THREE.BoxGeometry(w, h, d), lam(color), 0, h / 2, 0));
      b.add(mesh(new THREE.BoxGeometry(w + 0.5, 0.5, d + 0.5), cornice, 0, h, 0));
      if (!flat) b.add(mesh(new THREE.BoxGeometry(w * 0.55, 2.2, d * 0.55), lam(0x2d344a), 0, h + 1.35, 0));
      const tex = winTex[Math.floor(rand() * 3)].clone(); tex.needsUpdate = true;
      tex.repeat.set(Math.max(1, Math.round(d / 4.2)), Math.max(1, Math.round(h / 4.2))); tex.offset.set(rand(), rand());
      const win = mesh(new THREE.PlaneGeometry(d - 1, h - 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true }), -s * (w / 2 + 0.03), h / 2 + 0.3, 0);
      win.rotation.y = -s * Math.PI / 2; b.add(win);
      return b;
    }
    function neonOn(b, s, w, d, h) {                           // vertical neon bar + glowing roof edge
      const col = neonColors[Math.floor(rand() * 3)];
      if (rand() < 0.6) {
        const m = basic(col); neonFlicker(m, between(2, 6));
        b.add(mesh(new THREE.BoxGeometry(0.22, between(3, 7), 0.8), m, -s * (w / 2 + 0.15), between(5, h - 3), between(-d / 2 + 1.5, d / 2 - 1.5)));
      }
      if (rand() < 0.5) {
        const m = basic(neonColors[Math.floor(rand() * 3)]);
        b.add(mesh(new THREE.BoxGeometry(0.14, 0.14, d), m, -s * (w / 2), h + 0.5, 0));
      }
    }
    function side(s, zStart, zEnd) {                           // generic blocks from zStart down to zEnd
      let z = zStart;
      while (true) {
        const d = between(10, 15), w = between(8, 12), h = between(12, 26);
        if (z - d < zEnd) break;
        const b = building(s, s * (8.3 + w / 2), z - d / 2, w, d, h, C.building[Math.floor(rand() * 6)], rand() < 0.4);
        neonOn(b, s, w, d, h);
        z -= d + between(0.3, 1.5);
      }
    }
    side(-1, 14, -19);                       // left side, up to the rooftop building
    side(1, 14, -14);                        // right side, up to the career towers
    side(1, -84, -132);                      // right side, after the career towers

    // Rooftop viewpoint (Contact): a tall block with a flat roof, railing, mast and blinking light
    {
      const x = -14.3, z = -28, w = 12, d = 16, h = 24;
      const b = building(-1, x, z, w, d, h, 0x1d2536, true);
      neonOn(b, -1, w, d, h);
      const rx = x + w / 2 - 0.5, topY = h + 0.25;
      const rail = basic(CYAN, { transparent: true, opacity: 0.9 });
      b.add(mesh(new THREE.BoxGeometry(0.08, 0.08, d - 0.6), rail, rx - x, topY + 1.05, 0));
      for (let i = 0; i <= 8; i++) b.add(mesh(new THREE.BoxGeometry(0.08, 1.05, 0.08), lam(C.steel), rx - x, topY + 0.52, -d / 2 + 0.3 + i * (d - 0.6) / 8));
      b.add(mesh(new THREE.BoxGeometry(2.4, 1.4, 2), lam(0x2d344a), -3.5 , topY + 0.7, 4));       // air-conditioning box
      b.add(mesh(new THREE.CylinderGeometry(0.06, 0.1, 7, 6), lam(C.steel), -4, topY + 3.5, -5));  // radio mast
      const blink = basic(ORANGE); b.add(mesh(new THREE.SphereGeometry(0.22, 8, 6), blink, -4, topY + 7.1, -5)); world.blink = blink;
    }

    // Career towers (Experience): Lenskart, Walmart, Stitch Fix, in the order of the timeline, with big neon name signs
    const career = [['Lenskart', CYAN, -24, 30], ['Walmart', BLUE, -48, 26], ['Stitch Fix', ORANGE, -72, 34]];
    career.forEach(([name, col, z, h]) => {
      const w = 12, d = 18, x = 8.3 + w / 2;
      building(1, x, z, w, d, h, 0x18202f, true);
      const signMat = new THREE.MeshBasicMaterial({ map: makeSignTexture(name, col), transparent: true });
      const sign = mesh(new THREE.PlaneGeometry(11.5, 3.6), signMat, 8.2, h * 0.62, z); sign.rotation.y = -Math.PI / 2;
      const glow = halo(col, 17, 8, 8.1, h * 0.62, z, 0.4); glow.rotation.y = -Math.PI / 2;
      stage.add(sign, glow);
      flickers.push({ mat: signMat, base: new THREE.Color(1, 1, 1), phase: rand() * 9, rate: 2.2 });
      stage.add(mesh(new THREE.BoxGeometry(0.2, 0.2, d), basic(col), 8.2, h + 0.4, z));       // glowing roof edge
    });

    // Education: observatory with a telescope beam, and a campus hall with columns
    {
      const dome = new THREE.Group(); dome.position.set(-26, 0, -212); stage.add(dome);
      dome.add(mesh(new THREE.CylinderGeometry(8, 8.6, 6, 24), lam(C.steelDark), 0, 3, 0));
      dome.add(mesh(new THREE.SphereGeometry(8, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), lam(0x2b3550), 0, 6, 0));
      dome.add(mesh(new THREE.TorusGeometry(8.05, 0.12, 6, 40), basic(CYAN), 0, 6.05, 0).rotateX(Math.PI / 2));
      const slit = mesh(new THREE.BoxGeometry(1.6, 9, 0.4), basic(0x07101e), 0, 10, 7.2); slit.rotation.x = -0.45; dome.add(slit);
      const scope = mesh(new THREE.CylinderGeometry(0.5, 0.7, 9, 10), lam(C.steel), 0, 11, 3); scope.rotation.x = -0.9; dome.add(scope);
      const beam = mesh(new THREE.CylinderGeometry(0.12, 0.5, 220, 8, 1, true), new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), 0, 115, -16);
      beam.rotation.x = -0.09; dome.add(beam);
      const hall = new THREE.Group(); hall.position.set(30, 0, -212); stage.add(hall);
      hall.add(mesh(new THREE.BoxGeometry(38, 9, 14), lam(0x1f2738), 0, 4.5, 0));
      hall.add(mesh(new THREE.BoxGeometry(40, 0.8, 16), lam(0x394058), 0, 9.4, 0));
      for (let i = 0; i < 9; i++) hall.add(mesh(new THREE.CylinderGeometry(0.45, 0.5, 8.5, 8), lam(0x4b556d), -16 + i * 4, 4.25, 8));
      const tex = makeWindowTexture(); tex.repeat.set(9, 1.6);
      const hw = mesh(new THREE.PlaneGeometry(36, 7), new THREE.MeshBasicMaterial({ map: tex, transparent: true }), 0, 5, 7.05); hall.add(hw);
      hall.add(mesh(new THREE.BoxGeometry(38, 0.14, 0.14), basic(ORANGE), 0, 9.9, 8.1));
      // glowing campus paths
      for (const px of [-12, 4]) { const p = mesh(new THREE.PlaneGeometry(0.5, 40), basic(CYAN, { transparent: true, opacity: 0.6 }), px, 0.05, -190); p.rotation.x = -Math.PI / 2; stage.add(p); }
    }

    // Far skyline blocks, mostly hidden by fog, for depth
    for (let i = 0; i < (lite ? 40 : 70); i++) {
      const s = rand() < 0.5 ? -1 : 1, w = between(10, 22), h = between(10, 38), z = between(-20, -270);
      if ((z < -125 && z > -180) || (s < 0 && z < -50 && z > -140)) continue;
      const x = s * between(34, 170);
      if (z < -190 && Math.abs(x) < 70) continue;                // keep the campus area clear
      stage.add(mesh(new THREE.BoxGeometry(w, h, between(10, 20)), lam(C.building[i % 6]), x, h / 2, z));
    }
  });

  // 4) Trees and street lamps (instanced = very cheap to draw)
  step('trees + street lights', () => {
    const treePos = [], lampPos = [];
    for (let z = 24; z > -296; z -= 7) for (const s of [-1, 1]) { if (z < -138 && z > -176) continue; treePos.push([s * 7, z + between(-1, 1)]); }
    for (let z = 24; z > -296; z -= 12) for (const s of [-1, 1]) lampPos.push([s * 4.9, z]);
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.24, 1.8, 5), lam(C.trunk), treePos.length);
    const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.25, 0), lam(0xffffff), treePos.length);
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    treePos.forEach(([x, z], i) => {
      m4.makeTranslation(x, 0.9, z); trunks.setMatrixAt(i, m4);
      const sc = between(0.8, 1.1);
      m4.compose(new THREE.Vector3(x, 2.9, z), new THREE.Quaternion(), new THREE.Vector3(sc, sc * 1.25, sc)); crowns.setMatrixAt(i, m4);
      crowns.setColorAt(i, col.set(rand() < 0.5 ? C.treeA : C.treeB));
    });
    stage.add(trunks, crowns);
    const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.1, 4.2, 6), lam(C.steel), lampPos.length);
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 8, 6), basic(0xffa648), lampPos.length);
    const caps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.4, 0.3, 8), lam(C.steelDark), lampPos.length);
    lampPos.forEach(([x, z], i) => {
      m4.makeTranslation(x, 2.1, z); poles.setMatrixAt(i, m4);
      m4.makeTranslation(x, 4.45, z); bulbs.setMatrixAt(i, m4);
      m4.makeTranslation(x, 4.85, z); caps.setMatrixAt(i, m4);
    });
    stage.add(poles, bulbs, caps);
  });

  // 5) The lattice tower, glowing amber with neon outlines
  step('landmark tower', () => {
    const iron = lam(0x232a3a, { emissive: 0xff7a1a, emissiveIntensity: 0.5 });
    const edgeMat = new THREE.LineBasicMaterial({ color: 0xffc27a });
    const tower = new THREE.Group(); tower.position.set(0, 0, -285); stage.add(tower);
    const outline = (m) => { m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), edgeMat)); return m; };
    const leg = (x0, y0, z0, x1, y1, z1, t) => {
      const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1);
      const m = new THREE.Mesh(new THREE.BoxGeometry(t, t, a.distanceTo(b)), iron);
      m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b); tower.add(outline(m));
    };
    const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    corners.forEach(([sx, sz]) => { leg(sx * 16, 0, sz * 16, sx * 6.5, 40, sz * 6.5, 2.6); leg(sx * 6.5, 40, sz * 6.5, sx * 2.6, 80, sz * 2.6, 1.7); });
    tower.add(outline(mesh(new THREE.BoxGeometry(15, 1.8, 15), iron, 0, 40, 0)));
    tower.add(outline(mesh(new THREE.BoxGeometry(6.5, 1.4, 6.5), iron, 0, 80, 0)));
    const top = mesh(new THREE.CylinderGeometry(0.7, 2.4, 22, 4), iron, 0, 91, 0); top.rotation.y = Math.PI / 4; tower.add(outline(top));
    tower.add(mesh(new THREE.CylinderGeometry(0.12, 0.35, 14, 5), iron, 0, 109, 0));
    for (let i = 0; i < 4; i++) {
      const arch = mesh(new THREE.TorusGeometry(12, 1.0, 5, 16, Math.PI), iron, 0, 0, 0);
      arch.scale.y = 0.8; arch.rotation.y = i * Math.PI / 2; arch.translateZ(11.5); tower.add(arch);
    }
    [14, 27].forEach((y) => corners.forEach(([sx, sz]) => {
      const k = 1 - y / 40 * 0.6;
      leg(sx * 16 * k, y, sz * 16 * k, -sx * 16 * k, y, sz * 16 * k, 0.7);
      leg(sx * 16 * k, y, sz * 16 * k, sx * 16 * k, y, -sz * 16 * k, 0.7);
    }));
    const beacon = basic(CYAN); tower.add(mesh(new THREE.SphereGeometry(0.9, 10, 8), beacon, 0, 117, 0)); world.beacon = beacon;
    tower.add(halo(CYAN, 22, 22, 0, 117, 0, 0.7));
    tower.add(halo(0xff8a2a, 70, 130, 0, 55, 0, 0.18));
  });

  // 6) The neural-network constellation in the sky: nodes, edges and travelling signals
  step('neural sky', () => {
    const layers = lite ? [4, 6, 8, 8, 6, 4] : [5, 8, 11, 12, 11, 8, 5];
    const nodes = [], layerIdx = [];
    layers.forEach((n, li) => {
      layerIdx.push([]);
      for (let i = 0; i < n; i++) {
        const x = -185 + li * (370 / (layers.length - 1)), y = 52 + (i + 0.5) / n * 120 + between(-5, 5), z = -335 + between(-14, 14);
        layerIdx[li].push(nodes.length); nodes.push(new THREE.Vector3(x, y, z));
      }
    });
    const edges = [], out = nodes.map(() => []);
    layers.forEach((n, li) => {
      if (li === layers.length - 1) return;
      for (const a of layerIdx[li]) {
        const cand = layerIdx[li + 1].slice().sort((p, q) => Math.abs(nodes[p].y - nodes[a].y) - Math.abs(nodes[q].y - nodes[a].y));
        const pick = [cand[0], cand[1], cand[Math.floor(2 + rand() * (cand.length - 2))]];
        new Set(pick).forEach((b) => { edges.push([a, b]); out[a].push(b); });
      }
    });
    const lp = new Float32Array(edges.length * 6);
    edges.forEach(([a, b], i) => { nodes[a].toArray(lp, i * 6); nodes[b].toArray(lp, i * 6 + 3); });
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
    const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x2fa6d6, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    lines.frustumCulled = false;

    const np = makePoints(nodes.length);
    const phases = nodes.map(() => rand() * 6.28), orange = nodes.map(() => rand() < 0.18);
    nodes.forEach((v, i) => { v.toArray(np.pos, i * 3); np.size[i] = 20; });
    const pulseN = lite ? 22 : 44, pp = makePoints(pulseN);
    const pulses = Array.from({ length: pulseN }, () => ({ from: layerIdx[0][Math.floor(rand() * layerIdx[0].length)], to: -1, t: rand(), speed: between(0.25, 0.55) }));
    pulses.forEach((p) => { p.to = out[p.from][Math.floor(rand() * out[p.from].length)]; });
    const group = new THREE.Group(); group.add(lines, np.pts, pp.pts); stage.add(group);

    world.neural = { update(time, dt) {
      nodes.forEach((v, i) => {
        const k = 0.5 + 0.5 * Math.sin(time * 1.4 + phases[i]), c = orange[i] ? cOrange : cCyan;
        np.col[i * 3] = c.r * (0.35 + 0.65 * k); np.col[i * 3 + 1] = c.g * (0.35 + 0.65 * k); np.col[i * 3 + 2] = c.b * (0.35 + 0.65 * k);
        np.size[i] = 17 + 7 * k;
      });
      np.touch();
      pulses.forEach((p, i) => {
        p.t += dt * p.speed;
        if (p.t >= 1) {                                         // reached the next node: continue forward, or restart at the input layer
          p.from = p.to; const nxt = out[p.from];
          if (!nxt.length) p.from = layerIdx[0][Math.floor(rand() * layerIdx[0].length)];
          const o = out[p.from]; p.to = o[Math.floor(rand() * o.length)]; p.t = 0;
        }
        const a = nodes[p.from], b = nodes[p.to];
        pp.pos[i * 3] = a.x + (b.x - a.x) * p.t; pp.pos[i * 3 + 1] = a.y + (b.y - a.y) * p.t; pp.pos[i * 3 + 2] = a.z + (b.z - a.z) * p.t;
        pp.col[i * 3] = cWhite.r; pp.col[i * 3 + 1] = cWhite.g; pp.col[i * 3 + 2] = cWhite.b; pp.size[i] = 5;
      });
      pp.touch();
    } };
  });

  // 7) RAG district: documents fly into a cloud of glowing vector points; a query beam lights up its nearest neighbours
  step('rag district', () => {
    const C0 = new THREE.Vector3(-10.5, 7.5, -66);                  // centre of the vector-space cloud
    const N = lite ? 110 : 190, cp = makePoints(N), pts = [], base = [];
    const centres = [new THREE.Vector3(-3, 1, 1), new THREE.Vector3(3, -1, -2), new THREE.Vector3(0, 2.5, 3)];   // three "topics"
    for (let i = 0; i < N; i++) {
      const c = centres[i % 3], v = new THREE.Vector3(between(-1, 1) + between(-1, 1), between(-1, 1) + between(-1, 1), between(-1, 1) + between(-1, 1)).multiplyScalar(1.7).add(c).add(C0);
      pts.push(v); base.push([cBlue, cCyan, cWhite][i % 3]);
      v.toArray(cp.pos, i * 3);
    }
    // the corpus: a glowing pedestal with a stack of document pages
    const ped = new THREE.Group(); ped.position.set(-7.4, 0, -54); stage.add(ped);
    ped.add(mesh(new THREE.CylinderGeometry(1.6, 1.9, 1.2, 12), lam(C.steelDark), 0, 0.6, 0));
    ped.add(mesh(new THREE.TorusGeometry(1.7, 0.06, 6, 28), basic(CYAN), 0, 1.2, 0).rotateX(Math.PI / 2));
    ped.add(halo(CYAN, 7, 7, 0, 1.3, 0, 0.45).rotateX(-Math.PI / 2));
    const SRC = new THREE.Vector3(-7.4, 2.4, -54);
    const T = lite ? 18 : 30;
    const tiles = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.9, 1.2), new THREE.MeshBasicMaterial({ color: 0xcfeeff, transparent: true, opacity: 0.85, side: THREE.DoubleSide }), T);
    const tileState = Array.from({ length: T }, (_, i) => ({ t: i / T, target: Math.floor(rand() * N), spin: between(1, 3) }));
    // the query: a bright orange bead circling the cloud, with beams to its 5 nearest neighbours
    const query = mesh(new THREE.SphereGeometry(0.3, 10, 8), basic(ORANGE));
    query.add(halo(ORANGE, 3, 3, 0, 0, 0, 0.7));
    const beamPos = new Float32Array(5 * 6), bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(beamPos, 3));
    const beams = new THREE.LineSegments(bg, new THREE.LineBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.95 })); beams.frustumCulled = false;
    const group = new THREE.Group(); group.add(cp.pts, tiles, query, beams); stage.add(group);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
    const flash = new Float32Array(N), nn = [-1, -1, -1, -1, -1], dist = new Float32Array(N);

    world.rag = { update(time, dt) {
      // documents glide in an arc from the pedestal to a point in the cloud, shrinking as they "get embedded"
      tileState.forEach((s, i) => {
        s.t += dt * 0.16;
        if (s.t >= 1) { flash[s.target] = 1; s.t = 0; s.target = Math.floor(rand() * N); }
        const k = s.t * s.t * (3 - 2 * s.t), tg = pts[s.target];
        p.set(SRC.x + (tg.x - SRC.x) * k, SRC.y + (tg.y - SRC.y) * k + Math.sin(Math.PI * k) * 5, SRC.z + (tg.z - SRC.z) * k);
        e.set(time * s.spin * 0.4, k * 3, time * 0.5); q.setFromEuler(e);
        const size = 1 - 0.85 * k * k; sc.set(size, size, size);
        m4.compose(p, q, sc); tiles.setMatrixAt(i, m4);
      });
      tiles.instanceMatrix.needsUpdate = true;
      // query bead orbits; find the 5 closest points to it
      query.position.set(C0.x + Math.cos(time * 0.45) * 6, C0.y + Math.sin(time * 0.7) * 2.2, C0.z + Math.sin(time * 0.45) * 5);
      for (let i = 0; i < N; i++) dist[i] = pts[i].distanceToSquared(query.position);
      nn.fill(-1);
      for (let k = 0; k < 5; k++) {                              // pick the k-th closest point not already chosen
        let best = -1, bd = 1e9;
        for (let i = 0; i < N; i++) if (dist[i] < bd && nn.indexOf(i) < 0) { best = i; bd = dist[i]; }
        nn[k] = best;
      }
      for (let i = 0; i < N; i++) {
        const c = base[i], hit = nn.indexOf(i) >= 0 && nn.indexOf(i) < 5;
        flash[i] = Math.max(0, flash[i] - dt * 2);
        const col = hit ? cOrange : c, f = hit ? 1 : 0.45 + flash[i];
        cp.col[i * 3] = col.r * f; cp.col[i * 3 + 1] = col.g * f; cp.col[i * 3 + 2] = col.b * f;
        cp.size[i] = hit ? 2.4 : 1.0 + flash[i] * 1.2;
      }
      cp.touch();
      for (let k = 0; k < 5; k++) { query.position.toArray(beamPos, k * 6); pts[nn[k]].toArray(beamPos, k * 6 + 3); }
      bg.attributes.position.needsUpdate = true;
    } };
  });

  // 8) Holographic terminal (About), face-landmark scan checkpoint (Experience), command deck (Projects)
  step('hologram terminal + scanner', () => {
    // --- terminal: dark console, tilted holographic screen drawn on a canvas that redraws ~12x/second
    const term = new THREE.Group(); term.position.set(0, 0, -5.6); stage.add(term);
    term.add(mesh(new THREE.BoxGeometry(2.6, 1.0, 0.9), lam(C.steelDark), 0, 0.5, 0));
    term.add(mesh(new THREE.BoxGeometry(2.4, 0.06, 0.7), basic(CYAN), 0, 1.02, 0));
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 300;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const screen = mesh(new THREE.PlaneGeometry(3.6, 2.1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false }), 0, 2.55, -0.1);
    screen.rotation.x = -0.12; term.add(screen);
    term.add(halo(CYAN, 6, 4, 0, 2.55, -0.2, 0.35));
    term.add(mesh(new THREE.TorusGeometry(1.5, 0.03, 6, 40), basic(ORANGE), 0, 1.1, 0).rotateX(Math.PI / 2));
    const g = cv.getContext('2d'); let lastDraw = -1;
    function drawHolo(time) {
      g.clearRect(0, 0, 512, 300);
      g.fillStyle = 'rgba(6,24,40,0.55)'; g.fillRect(0, 0, 512, 300);
      g.strokeStyle = '#41d8ff'; g.lineWidth = 3; g.strokeRect(4, 4, 504, 292);
      g.fillStyle = '#41d8ff'; g.font = 'bold 16px monospace'; g.fillText('> rag.pipeline  [running]', 18, 30);
      const labels = ['QUERY', 'RETRIEVE', 'GENERATE'];                  // a RAG pipeline drawn as three boxes
      labels.forEach((t, i) => {
        const x = 24 + i * 165, active = Math.floor(time * 1.2) % 3 === i;
        g.strokeStyle = active ? '#ff8a2a' : '#41d8ff'; g.lineWidth = active ? 4 : 2; g.strokeRect(x, 60, 130, 56);
        g.fillStyle = active ? '#ff8a2a' : '#bfefff'; g.font = 'bold 18px monospace'; g.fillText(t, x + 14, 95);
        if (i < 2) { g.strokeStyle = '#41d8ff'; g.beginPath(); g.moveTo(x + 134, 88); g.lineTo(x + 160, 88); g.stroke(); }
      });
      const dx = 24 + ((time * 120) % 440); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(dx, 88, 5, 0, 6.28); g.fill();   // data packet moving along
      g.font = '13px monospace'; g.fillStyle = '#7fe6ff';                // scrolling hex log (meaningless filler)
      for (let i = 0; i < 8; i++) { const seed = Math.floor(time * 3) + i; let s = ''; for (let k = 0; k < 6; k++) s += ((Math.sin(seed * 12.9 + k * 4.1) * 43758.5) % 1 + 1).toString(16).slice(3, 7) + ' '; g.fillText(s, 18, 150 + i * 17); }
      g.fillStyle = '#ff8a2a'; g.fillRect(18, 285 - 8, 120 + 60 * Math.sin(time * 2), 4);
      tex.needsUpdate = true;
    }
    world.terminal = { update(time) { if (world.activeStop !== 'about') return; if (time - lastDraw > 0.08) { lastDraw = time; drawHolo(time); } screen.position.y = 2.55 + Math.sin(time * 1.5) * 0.03; } };

    // --- face-landmark scan checkpoint: a low-poly head with a 68-point mesh, a scan band and glasses
    const scan = new THREE.Group(); scan.position.set(6.4, 4.8, -20); stage.add(scan);
    const headG = new THREE.IcosahedronGeometry(1, 1);
    const head = mesh(headG, lam(0x232b3d), 0, 0, 0); head.scale.set(0.88, 1.12, 0.98);
    head.add(new THREE.LineSegments(new THREE.WireframeGeometry(headG), new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.22 })));
    const face = faceLandmarks();                                // 68 points + the lines joining them
    const fp = makePoints(68); face.points.forEach((v, i) => { v.toArray(fp.pos, i * 3); });
    const lg = new THREE.BufferGeometry().setFromPoints(face.segments);
    const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.85 }));
    const glassMat = basic(ORANGE);
    const glasses = new THREE.Group();
    for (const sx of [-1, 1]) glasses.add(mesh(new THREE.TorusGeometry(0.27, 0.03, 6, 20), glassMat, sx * 0.38, 0.3, 0.9));
    glasses.add(mesh(new THREE.BoxGeometry(0.2, 0.03, 0.03), glassMat, 0, 0.33, 0.9));
    for (const sx of [-1, 1]) glasses.add(mesh(new THREE.BoxGeometry(0.03, 0.03, 0.8), glassMat, sx * 0.65, 0.33, 0.52));
    const band = mesh(new THREE.BoxGeometry(2.6, 0.04, 2.6), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    const rig = new THREE.Group(); rig.scale.setScalar(1.9); rig.add(head, fp.pts, lines, glasses, band); scan.add(rig);
    scan.add(mesh(new THREE.TorusGeometry(2.6, 0.05, 6, 48), basic(CYAN), 0, -3.6, 0).rotateX(Math.PI / 2));
    scan.add(mesh(new THREE.CylinderGeometry(2.6, 2.6, 3.6, 24, 1, true), new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), 0, -1.8, 0));
    scan.add(halo(CYAN, 9, 9, 0, 0, -1.5, 0.28));
    world.scan = { update(time) {
      rig.rotation.y = -0.6 + Math.sin(time * 0.6) * 0.45;      // head slowly turns, as if being tracked
      scan.position.y = 4.8 + Math.sin(time * 1.1) * 0.15;
      const by = -1.2 + ((time * 0.5) % 1) * 2.6; band.position.y = by;   // the scan band sweeps up the face
      face.points.forEach((v, i) => {
        const near = Math.abs(v.y - by) < 0.25, c = near ? cOrange : cCyan;
        fp.col[i * 3] = c.r; fp.col[i * 3 + 1] = c.g; fp.col[i * 3 + 2] = c.b; fp.size[i] = near ? 0.22 : 0.13;
      });
      fp.touch();
    } };

    // --- command deck (Projects): a floating round platform with a hologram grid and drifting frames
    const deck = new THREE.Group(); deck.position.set(0, 60, -205); stage.add(deck);
    deck.add(mesh(new THREE.CylinderGeometry(34, 36, 1.4, 48), lam(C.steelDark), 0, 0, 0));
    deck.add(mesh(new THREE.TorusGeometry(34.2, 0.35, 6, 64), basic(ORANGE), 0, 0.8, 0).rotateX(Math.PI / 2));
    deck.add(mesh(new THREE.TorusGeometry(20, 0.18, 6, 64), basic(CYAN), 0, 0.8, 0).rotateX(Math.PI / 2));
    const grid = new THREE.GridHelper(60, 24, CYAN, 0x1d5f7a); grid.position.y = 0.8; grid.material.transparent = true; grid.material.opacity = 0.55; deck.add(grid);
    const frames = new THREE.Group(); deck.add(frames);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2, f = new THREE.Group();
      const shape = new THREE.PlaneGeometry(14, 8);
      f.add(new THREE.LineSegments(new THREE.EdgesGeometry(shape), new THREE.LineBasicMaterial({ color: i % 2 ? ORANGE : CYAN })));
      f.add(mesh(shape, new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false })));
      f.position.set(Math.cos(a) * 25, 6 + (i % 2) * 3, Math.sin(a) * 25); f.rotation.y = -a + Math.PI / 2;
      f.userData.phase = i; frames.add(f);
    }
    deck.add(halo(CYAN, 90, 90, 0, -2, 0, 0.12).rotateX(-Math.PI / 2));
    world.deck = { update(time) { frames.rotation.y = time * 0.05; frames.children.forEach((f) => { f.position.y = 6 + Math.sin(time * 0.8 + f.userData.phase) * 1.2; }); } };
  });

  // 9) Data highway packets + mission nodes
  step('data packets + mission nodes', () => {
    // packets: small glowing bars streaming along the road lanes
    const P = lite ? 50 : 90;
    const packets = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.06, 0.9), basic(0xffffff), P);
    const info = [], col = new THREE.Color();
    for (let i = 0; i < P; i++) {
      const lane = [-3.5, -1.2, 1.2, 3.5][i % 4];
      info.push({ x: lane + between(-0.2, 0.2), z: between(10, -170), v: (lane < 0 ? -1 : 1) * between(9, 18) });
      packets.setColorAt(i, col.set([CYAN, ORANGE, 0xdff6ff][i % 3]));
    }
    stage.add(packets);
    const m4 = new THREE.Matrix4();
    world.packets = { update(dt) {
      info.forEach((p, i) => {
        p.z += p.v * dt; if (p.z > 12) p.z = -170; if (p.z < -170) p.z = 12;
        m4.makeTranslation(p.x, 0.07, p.z); packets.setMatrixAt(i, m4);
      });
      packets.instanceMatrix.needsUpdate = true;
    } };

    // mission nodes: glowing orbs floating above the highway; ride through them to collect
    const nodes = [], orbGeo = new THREE.IcosahedronGeometry(0.32, 0), cageGeo = new THREE.OctahedronGeometry(0.5, 0);
    for (let i = 0; i < 10; i++) {
      const g = new THREE.Group(), x = -0.9 + between(-2.3, 2.3), z = -52 - i * 7.4;
      g.position.set(x, 1.3, z);
      g.add(mesh(orbGeo, basic(ORANGE)));
      g.add(new THREE.LineSegments(new THREE.EdgesGeometry(cageGeo), new THREE.LineBasicMaterial({ color: CYAN })));
      g.add(halo(CYAN, 2.4, 2.4, 0, 0, 0.1, 0.7));
      stage.add(g); nodes.push({ g, x, z, got: false, t: 0 });
    }
    world.nodes = nodes;
    world.resetNodes = () => { nodes.forEach((n) => { n.got = false; n.t = 0; n.g.visible = true; n.g.scale.setScalar(1); }); };
    // returns how many nodes were newly collected by a rider at (x, z)
    world.collectNodes = (x, z) => { let c = 0; nodes.forEach((n) => { if (!n.got && Math.abs(n.z - z) < 1.1 && Math.abs(n.x - x) < 1.4) { n.got = true; c++; } }); return c; };
  });

  // 10) Dark cloud banks, lit from below by an orange glow
  step('cloud banks', () => {
    const N = lite ? 200 : 320;
    const clouds = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 9, 6), new THREE.MeshLambertMaterial({ color: 0xffffff }), N);
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    const tints = [0x1b2540, 0x232f4d, 0x141b30, 0x2b3a5e, 0x1f2a44];
    for (let i = 0; i < N; i++) {
      const band = i < N * 0.75;                                 // most clouds sit far ahead; a few drift at the sides
      const cx = band ? between(-200, 200) : (rand() < 0.5 ? -1 : 1) * between(48, 190);
      const cz = band ? between(-150, -340) : between(-40, -150);
      const cy = band ? between(36, 48) : between(40, 56);
      const s = between(6, 14);
      m4.compose(new THREE.Vector3(cx, cy, cz), new THREE.Quaternion(), new THREE.Vector3(s * 1.3, s * 0.5, s));
      clouds.setMatrixAt(i, m4); clouds.setColorAt(i, col.set(tints[i % tints.length]));
    }
    stage.add(clouds); world.clouds = clouds;
  });

  // 11) The characters: rider in a dark jacket + a dark scooter with neon accents
  step('rider online', () => {
    world.char = makeCharacter();
    world.scooter = makeScooter();
    scene.add(world.scooter.group, world.char.group);
  });

  world.setStop = (id) => { world.activeStop = id; };

  // called every frame by main.js
  world.update = function (dt, time, camPos) {
    sky.position.copy(camPos);                                   // the sky always surrounds the camera
    skyU.uTime.value = time;
    const id = world.activeStop;
    if (world.neural && id !== 'projects') world.neural.update(time, dt);
    if (world.rag && id === 'skills') world.rag.update(time, dt);
    if (world.packets && (id === 'skills' || id === 'hero')) world.packets.update(dt);
    if (world.terminal) world.terminal.update(time);
    if (world.scan && id === 'experience') world.scan.update(time);
    if (world.deck && id === 'projects') world.deck.update(time);
    if (world.nodes) world.nodes.forEach((n) => {                // nodes spin; collected ones pop and vanish
      if (!n.g.visible) return;
      n.g.rotation.y += dt * 2; n.g.position.y = 1.3 + Math.sin(time * 2 + n.z) * 0.15;
      if (n.got) { n.t += dt * 3; n.g.scale.setScalar(1 + n.t * 2); if (n.t >= 1) n.g.visible = false; }
    });
    if (world.streaks) world.streaks.forEach((s) => { s.position.x += dt * s.userData.speed; if (s.position.x > 120) s.position.x = -120; });
    if (world.blink) world.blink.color.setRGB(1, 0.54, 0.16).multiplyScalar(Math.sin(time * 3) > 0 ? 1 : 0.12);
    if (world.beacon) world.beacon.color.setRGB(0.25, 0.85, 1).multiplyScalar(0.55 + 0.45 * Math.sin(time * 2.4));
    flickers.forEach((f) => {                                    // neon signs hum and occasionally stutter
      const v = (0.82 + 0.18 * Math.sin(time * f.rate + f.phase)) * (Math.sin(time * f.rate * 2.7 + f.phase * 2) > 0.985 ? 0.25 : 1);
      f.mat.color.copy(f.base).multiplyScalar(v);
    });
  };

  world.setMix(0);
  return { world, steps };
}

// ---------- helpers ----------

function makeGlowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// A repeating tile of 4x4 windows; about half are lit (warm or cyan), the rest dark
function makeWindowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const lit = ['#ffd48a', '#ffbf66', '#8fe6ff', '#ffe3b0'];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const on = Math.random() < 0.5;       // random pattern (only a texture, not part of the layout)
    g.fillStyle = on ? lit[Math.floor(Math.random() * lit.length)] : '#0a0f1a';
    g.globalAlpha = on ? 0.95 : 0.85;
    g.fillRect(i * 32 + 6, j * 32 + 7, 20, 17);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// A neon sign: bold text with a glow, on a transparent canvas
function makeSignTexture(text, hex) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160;
  const g = c.getContext('2d'), col = '#' + new THREE.Color(hex).getHexString();
  g.fillStyle = 'rgba(4,8,16,0.88)'; g.fillRect(0, 0, 512, 160);
  g.strokeStyle = col; g.lineWidth = 6; g.shadowColor = col; g.shadowBlur = 18; g.strokeRect(8, 8, 496, 144);
  g.font = 'bold 84px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffffff'; g.fillText(text.toUpperCase(), 256, 84, 460);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// 68 face-landmark points (jaw 17, brows 10, nose 9, eyes 12, mouth 20) on a simple face shape, plus the line segments that join them.
// Local coordinates: x right, y up, z toward the viewer.
function faceLandmarks() {
  const P = [], seg = [];
  const surf = (x, y) => new THREE.Vector3(x, y, Math.sqrt(Math.max(0.12, 1 - 0.85 * x * x - 0.45 * y * y)) * 0.95);
  const add = (pts, loop) => { const s = P.length; pts.forEach(([x, y]) => P.push(surf(x, y)));
    for (let i = 0; i < pts.length - (loop ? 0 : 1); i++) seg.push(P[s + i], P[s + (i + 1) % pts.length]); };
  const arc = (n, cx, cy, rx, ry, a0, a1) => Array.from({ length: n }, (_, i) => { const a = a0 + (a1 - a0) * i / (n - (a1 - a0 >= 6.28 ? 0 : 1)); return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
  add(arc(17, 0, 0.15, 0.88, 1.05, Math.PI * 1.06, Math.PI * 1.94), false);                           // jaw
  add(Array.from({ length: 5 }, (_, i) => [-0.7 + i * 0.14, 0.58 + 0.09 * Math.sin(i / 4 * Math.PI)]), false);   // left brow
  add(Array.from({ length: 5 }, (_, i) => [0.14 + i * 0.14, 0.58 + 0.09 * Math.sin(i / 4 * Math.PI)]), false);   // right brow
  add(Array.from({ length: 4 }, (_, i) => [0, 0.38 - i * 0.12]), false);                                // nose bridge
  add(Array.from({ length: 5 }, (_, i) => [-0.2 + i * 0.1, -0.12 - 0.05 * Math.sin(i / 4 * Math.PI)]), false);   // nose base
  add(arc(6, -0.38, 0.3, 0.17, 0.07, 0, Math.PI * 2), true);                                           // left eye
  add(arc(6, 0.38, 0.3, 0.17, 0.07, 0, Math.PI * 2), true);                                            // right eye
  add(arc(12, 0, -0.5, 0.32, 0.12, 0, Math.PI * 2), true);                                             // outer lips
  add(arc(8, 0, -0.5, 0.2, 0.045, 0, Math.PI * 2), true);                                              // inner lips
  return { points: P, segments: seg };
}

// Low-poly character in a dark jacket. Faces -Z. pose() swings the limbs.
function makeCharacter() {
  const group = new THREE.Group();
  const jacket = lam(0x1b212e), pants = lam(0x12161f), skin = lam(0xb9bfc9), trim = basic(ORANGE), visorM = basic(CYAN), pack = lam(0x0e1118);
  const rig = new THREE.Group(); group.add(rig);
  rig.add(mesh(new THREE.BoxGeometry(0.44, 0.56, 0.27), jacket, 0, 0.9, 0));                 // torso
  rig.add(mesh(new THREE.BoxGeometry(0.46, 0.06, 0.29), trim, 0, 0.72, 0));                  // orange hem stripe
  rig.add(mesh(new THREE.IcosahedronGeometry(0.21, 0), skin, 0, 1.45, 0));                   // head
  rig.add(mesh(new THREE.SphereGeometry(0.235, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), lam(0x151a24), 0, 1.47, 0));   // dark hood / cap
  rig.add(mesh(new THREE.BoxGeometry(0.24, 0.06, 0.05), visorM, 0, 1.46, -0.2));             // glowing visor (shows which way it faces)
  rig.add(mesh(new THREE.BoxGeometry(0.46, 0.08, 0.3), jacket, 0, 1.2, 0));                  // collar
  rig.add(mesh(new THREE.BoxGeometry(0.3, 0.4, 0.14), pack, 0, 0.95, 0.2));                  // backpack
  rig.add(mesh(new THREE.BoxGeometry(0.04, 0.3, 0.02), trim, 0.1, 1.0, 0.28));               // backpack light strip
  const limbGeo = (w, h) => new THREE.BoxGeometry(w, h, w * 1.1).translate(0, -h / 2, 0);
  const pivot = (geo, mat, x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); p.add(new THREE.Mesh(geo, mat)); rig.add(p); return p; };
  const legL = pivot(limbGeo(0.16, 0.62), pants, -0.1, 0.62), legR = pivot(limbGeo(0.16, 0.62), pants, 0.1, 0.62);
  const armL = pivot(limbGeo(0.12, 0.52), jacket, -0.28, 1.14), armR = pivot(limbGeo(0.12, 0.52), jacket, 0.28, 1.14);
  const shadow = mesh(new THREE.CircleGeometry(0.5, 14), basic(0x000000, { transparent: true, opacity: 0.35 }), 0, 0.02, 0);
  shadow.rotation.x = -Math.PI / 2; group.add(shadow);
  return {
    group, rig, shadow,
    // mode: 'walk' | 'ride' | 'idle' | 'type'. t = clock in seconds
    pose(mode, t, speed = 1) {
      if (mode === 'walk') {
        const s = Math.sin(t * 6 * speed);
        legL.rotation.x = s * 0.7; legR.rotation.x = -s * 0.7; armL.rotation.x = -s * 0.6; armR.rotation.x = s * 0.6;
        rig.position.y = Math.abs(Math.cos(t * 6 * speed)) * 0.05; rig.rotation.x = 0.04;
      } else if (mode === 'ride') {
        legL.rotation.x = 0.2; legR.rotation.x = -0.28; armL.rotation.x = 1.15; armR.rotation.x = 1.15;
        rig.position.y = 0; rig.rotation.x = 0.1 + Math.sin(t * 3) * 0.01;
      } else if (mode === 'type') {                              // typing on the hologram
        legL.rotation.x = legR.rotation.x = 0;
        armL.rotation.x = 1.45 + Math.sin(t * 13) * 0.1; armR.rotation.x = 1.4 + Math.cos(t * 11) * 0.1;
        rig.position.y = Math.sin(t * 1.6) * 0.012; rig.rotation.x = 0.05;
      } else {
        legL.rotation.x = legR.rotation.x = 0;
        armL.rotation.x = Math.sin(t * 1.6) * 0.06; armR.rotation.x = -Math.sin(t * 1.6) * 0.06;
        rig.position.y = Math.sin(t * 1.6) * 0.012; rig.rotation.x = 0;
      }
    }
  };
}

// Dark electric scooter with an orange under-glow, a cyan headlight and neon wheel rings. Faces -Z.
function makeScooter() {
  const group = new THREE.Group();
  const body = lam(0x1a1e29), metal = lam(0x2b3140), wheelM = lam(0x0d0f14);
  group.add(mesh(new THREE.BoxGeometry(0.4, 0.08, 1.2), body, 0, 0.22, 0.05));                 // deck
  group.add(mesh(new THREE.BoxGeometry(0.36, 0.02, 1.1), basic(ORANGE), 0, 0.17, 0.05));       // orange under-glow strip
  const column = mesh(new THREE.CylinderGeometry(0.04, 0.045, 1.0, 6), metal, 0, 0.7, -0.6); column.rotation.x = 0.12; group.add(column);
  group.add(mesh(new THREE.BoxGeometry(0.58, 0.05, 0.06), metal, 0, 1.2, -0.66));              // handlebar
  const head = basic(CYAN); group.add(mesh(new THREE.BoxGeometry(0.18, 0.1, 0.06), head, 0, 1.1, -0.72)); group.userData.head = head;   // headlight
  group.add(mesh(new THREE.BoxGeometry(0.2, 0.05, 0.04), basic(0xff3b2a), 0, 0.3, 0.68));      // tail light
  const wheels = [];
  for (const z of [0.55, -0.62]) {
    const w = new THREE.Group(); w.position.set(0, 0.17, z);
    w.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 12).rotateZ(Math.PI / 2), wheelM));
    w.add(mesh(new THREE.TorusGeometry(0.17, 0.012, 5, 18).rotateY(Math.PI / 2), basic(CYAN), 0.045, 0, 0));
    w.add(mesh(new THREE.TorusGeometry(0.17, 0.012, 5, 18).rotateY(Math.PI / 2), basic(CYAN), -0.045, 0, 0));
    group.add(w); wheels.push(w);
  }
  const lightSrc = new THREE.PointLight(CYAN, 1.2 * LIGHT, 7, 1.6); lightSrc.position.set(0, 1.5, -0.8); group.add(lightSrc);   // lights the rider
  return { group, spin(angle) { wheels.forEach((w) => { w.rotation.x = angle; }); } };
}
