// The 3D world. Everything is built procedurally from basic Three.js shapes
// (boxes, cylinders, spheres, tori), so there are no model files or outside assets.
//
// Coordinates: the pink road runs along the -Z axis (away from the camera at the start).
//   z = +30  road start          z = -34   end of the "walk"
//   z = -134 end of the skills ride, just before the Seine
//   z = -140..-174 the river and the stone bridge
//   z = -285 the Eiffel Tower (the road leads straight to it)
// X is left/right, Y is up.

import * as THREE from 'three';

// ---------- palette (soft pastel Paris sunset) ----------
const C = {
  road: 0xf1a39b, sidewalk: 0xf8cdb8, ground: 0xf7d3bd, stone: 0xeccdbd,
  roof: 0xd98c86, water: 0x5db6c3, riverbed: 0x2f7f8c,
  treeA: 0x7cc08c, treeB: 0x63ae7c, trunk: 0xb98a6f,
  pink: 0xf48fb1, lampBulb: 0xffe3b0, yellow: 0xffd23f, eiffel: 0xc27b6e,
  building: [0xf6c1ad, 0xf3a9a0, 0xf8d3bf, 0xeeb0b5, 0xfbd9c9, 0xf5b79f]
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
const rand = rng(7);
const between = (a, b) => a + (b - a) * rand();

const lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };

// Three.js lights are no longer pre-multiplied by PI, so scale intensities up to get the soft pastel look
const LIGHT = Math.PI;

export function createWorld() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xf1f1f0, 60, 520);

  // Everything except the sky and the intro lives in this group, hidden during the intro
  const stage = new THREE.Group();
  stage.visible = false;
  scene.add(stage);

  const world = { scene, stage, mix: 0 };

  // ---------- lights ----------
  const hemi = new THREE.HemisphereLight(0xffffff, 0xeeeeee, 1.0 * LIGHT);
  const sunLight = new THREE.DirectionalLight(0xffffff, 0.0);
  sunLight.position.set(0, 12, -200);
  const fill = new THREE.DirectionalLight(0xffffff, 0.5);   // light from the camera side so facades are not dark
  fill.position.set(-20, 30, 80);
  scene.add(hemi, sunLight, fill);

  // ---------- sky: a big inside-out sphere with a gradient + sun glow shader ----------
  const skyU = {
    uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() },
    uBot: { value: new THREE.Color() }, uSunCol: { value: new THREE.Color(0xfff0cc) },
    uSun: { value: 0 }
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(900, 24, 16),
    new THREE.ShaderMaterial({
      uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `
        uniform vec3 uTop, uMid, uBot, uSunCol; uniform float uSun; varying vec3 vDir;
        void main(){
          float h = clamp(vDir.y, -0.1, 1.0);
          vec3 col = mix(uBot, uMid, smoothstep(-0.05, 0.25, h));
          col = mix(col, uTop, smoothstep(0.2, 0.9, h));
          float d = max(dot(normalize(vDir), normalize(vec3(0.0, 0.07, -1.0))), 0.0);
          col += uSunCol * (pow(d, 1500.0) * 1.4 + pow(d, 60.0) * 0.45) * uSun;   // sun disc + glow
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`
    })
  );
  sky.renderOrder = -1;
  scene.add(sky);

  // Two colour sets: pale grey for the intro, warm orange sunset for the world.
  // setMix(0..1) blends between them (used when the visitor clicks "Enter").
  const pale = { top: new THREE.Color(0xecebea), mid: new THREE.Color(0xf2f1f0), bot: new THREE.Color(0xf6f5f4),
    fog: new THREE.Color(0xf2f1f0), hemiS: new THREE.Color(0xffffff), hemiG: new THREE.Color(0xe4e2e0), sun: new THREE.Color(0xffffff), fill: new THREE.Color(0xffffff) };
  const dusk = { top: new THREE.Color(0xf09a78), mid: new THREE.Color(0xffab78), bot: new THREE.Color(0xffd2a6),
    fog: new THREE.Color(0xffc79e), hemiS: new THREE.Color(0xffdcc0), hemiG: new THREE.Color(0xf3b3a6), sun: new THREE.Color(0xffb27a), fill: new THREE.Color(0xffe6d6) };

  world.setMix = function (m) {
    world.mix = m;
    skyU.uTop.value.lerpColors(pale.top, dusk.top, m);
    skyU.uMid.value.lerpColors(pale.mid, dusk.mid, m);
    skyU.uBot.value.lerpColors(pale.bot, dusk.bot, m);
    skyU.uSun.value = m;
    scene.fog.color.lerpColors(pale.fog, dusk.fog, m);
    hemi.color.lerpColors(pale.hemiS, dusk.hemiS, m);
    hemi.groundColor.lerpColors(pale.hemiG, dusk.hemiG, m);
    hemi.intensity = (0.95 + 0.1 * m) * LIGHT;
    sunLight.color.lerpColors(pale.sun, dusk.sun, m);
    sunLight.intensity = 1.0 * m * LIGHT;
    fill.color.lerpColors(pale.fill, dusk.fill, m);
    fill.intensity = (0.3 + 0.3 * m) * LIGHT;
    stage.visible = m > 0.02;
    introShadow.visible = m < 0.6;
  };

  // soft shadow blob under the tiny intro character
  const introShadow = mesh(new THREE.CircleGeometry(1.6, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.07 }), 0, 0.01, 0);
  introShadow.rotation.x = -Math.PI / 2;
  scene.add(introShadow);

  // ---------- the build steps (run one per frame so the loader counter is real) ----------
  const steps = [];

  // 1) Ground, road, sidewalks, road dashes
  steps.push(() => {
    const groundMat = lam(C.ground);
    // two ground slabs with a gap in between: the gap is the river
    const g1 = mesh(new THREE.PlaneGeometry(1400, 190), groundMat, 0, -0.05, -45); g1.rotation.x = -Math.PI / 2;
    const g2 = mesh(new THREE.PlaneGeometry(1400, 260), groundMat, 0, -0.05, -304); g2.rotation.x = -Math.PI / 2;
    stage.add(g1, g2);
    const road = mesh(new THREE.PlaneGeometry(9, 340), lam(C.road), 0, 0.02, -140); road.rotation.x = -Math.PI / 2;
    stage.add(road);
    for (const s of [-1, 1]) {
      const w = mesh(new THREE.PlaneGeometry(3, 340), lam(C.sidewalk), s * 6, 0.03, -140); w.rotation.x = -Math.PI / 2;
      stage.add(w);
    }
    // dashed centre line as one instanced mesh
    const dash = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 2.6), new THREE.MeshBasicMaterial({ color: 0xfff0e6 }), 60);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    for (let i = 0; i < 60; i++) { m4.compose(new THREE.Vector3(0, 0.04, 26 - i * 5.5), q, new THREE.Vector3(1, 1, 1)); dash.setMatrixAt(i, m4); }
    stage.add(dash);
    // a little green park by the Ferris wheel
    const park = mesh(new THREE.CircleGeometry(26, 24), lam(0xc4e3b4), -38, 0.0, -96); park.rotation.x = -Math.PI / 2;
    stage.add(park);
  });

  // 2) The Seine: water, quay walls, sparkles
  steps.push(() => {
    const water = mesh(new THREE.PlaneGeometry(1400, 33.2), new THREE.MeshLambertMaterial({ color: C.water, emissive: 0x16505a }), 0, -2.6, -157); water.rotation.x = -Math.PI / 2;
    const bed = mesh(new THREE.PlaneGeometry(1400, 34), lam(C.riverbed), 0, -2.9, -157); bed.rotation.x = -Math.PI / 2;
    stage.add(water, bed);
    for (const z of [-140.4, -173.6]) stage.add(mesh(new THREE.BoxGeometry(1400, 2.8, 0.8), lam(C.stone), 0, -1.4, z));
    // light streaks that slowly drift across the water
    world.sparkles = [];
    const mat = new THREE.MeshBasicMaterial({ color: 0xd9fbff, transparent: true, opacity: 0.45 });
    for (let i = 0; i < 40; i++) {
      const s = mesh(new THREE.PlaneGeometry(between(3, 9), 0.18), mat, between(-120, 120), -2.58, between(-173, -141));
      s.rotation.x = -Math.PI / 2; s.userData.speed = between(0.3, 1.1);
      stage.add(s); world.sparkles.push(s);
    }
  });

  // 3) Stone bridge with arches, piers and parapets
  steps.push(() => {
    const stone = lam(C.stone), cap = lam(0xf3b8b0);
    stage.add(mesh(new THREE.BoxGeometry(15, 1, 34), stone, 0, -0.5, -157));
    for (const s of [-1, 1]) {
      stage.add(mesh(new THREE.BoxGeometry(0.6, 1.0, 34), stone, s * 7.2, 0.5, -157));
      stage.add(mesh(new THREE.BoxGeometry(0.9, 0.2, 34.2), cap, s * 7.2, 1.05, -157));
    }
    for (const z of [-151.5, -162.5]) stage.add(mesh(new THREE.BoxGeometry(15.2, 1.7, 2.4), stone, 0, -1.85, z));
    // three flat arches: half-rings squashed in height, drawn on both sides of the bridge
    [[-145.2, 5], [-157, 4.5], [-168.85, 5.15]].forEach(([z, r]) => {
      for (const s of [-1, 1]) {
        const arch = mesh(new THREE.TorusGeometry(r, 0.35, 6, 18, Math.PI), stone, s * 7.5, -2.6, z);
        arch.rotation.y = Math.PI / 2; arch.scale.set(1, 1.4 / r, 1);
        stage.add(arch);
      }
    });
  });

  // 4) Buildings along both sides of the road (+ a far skyline for depth)
  steps.push(() => {
    const windowTex = makeWindowTexture();
    const cornice = lam(0xfff1e6);
    for (const s of [-1, 1]) {
      let z = 14;
      // Buildings line the road from z=14 to z=-132 (before the river). The left side stops at z=-58 to leave
      // an open park for the Ferris wheel; beyond the bridge it stays open so the tower and sunset are visible.
      const end = s < 0 ? -58 : -132;
      while (z > end) {
        const d = between(10, 15), w = between(8, 12), h = between(11, 20);
        const x = s * (8.3 + w / 2), cz = z - d / 2;
        const color = C.building[Math.floor(rand() * C.building.length)];
        const b = new THREE.Group(); b.position.set(x, 0, cz); stage.add(b);
        b.add(mesh(new THREE.BoxGeometry(w, h, d), lam(color), 0, h / 2, 0));
        b.add(mesh(new THREE.BoxGeometry(w + 0.5, 0.5, d + 0.5), cornice, 0, h, 0));          // stone cornice
        const roof = mesh(new THREE.ConeGeometry(0.7071, 1, 4), lam(C.roof), 0, h + 0.5 + 1.8, 0);  // mansard-style roof
        roof.rotation.y = Math.PI / 4; roof.scale.set(w + 0.2, 3.6, d + 0.2); b.add(roof);
        b.add(mesh(new THREE.BoxGeometry(0.9, 2, 0.9), lam(C.roof), w * 0.25, h + 3, 0));     // chimney
        // window grid on the road-facing wall
        const tex = windowTex.clone(); tex.needsUpdate = true; tex.repeat.set(Math.round(d / 3), Math.round(h / 3.4));
        const win = mesh(new THREE.PlaneGeometry(d - 1, h - 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true }), -s * (w / 2 + 0.03), h / 2 + 0.3, 0);
        win.rotation.y = -s * Math.PI / 2; b.add(win);
        z -= d + between(0.3, 1.5);
      }
    }
    // distant blocks, mostly hidden by fog, to make the city feel deep
    for (let i = 0; i < 70; i++) {
      const s = rand() < 0.5 ? -1 : 1, w = between(10, 22), h = between(8, 28), z = between(-20, -270);
      if (z < -125 || (s < 0 && z < -50)) continue;     // keep the park and the far bank open
      stage.add(mesh(new THREE.BoxGeometry(w, h, between(10, 20)), lam(C.building[i % 6]), s * between(34, 170), h / 2, z));
    }
  });

  // 5) Trees and pink lampposts (instanced = very cheap to draw)
  steps.push(() => {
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

    const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.1, 4.2, 6), lam(C.pink), lampPos.length);
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.3, 8, 6), new THREE.MeshBasicMaterial({ color: C.lampBulb }), lampPos.length);
    const caps = new THREE.InstancedMesh(new THREE.ConeGeometry(0.42, 0.35, 8), lam(C.pink), lampPos.length);
    lampPos.forEach(([x, z], i) => {
      m4.makeTranslation(x, 2.1, z); poles.setMatrixAt(i, m4);
      m4.makeTranslation(x, 4.5, z); bulbs.setMatrixAt(i, m4);
      m4.makeTranslation(x, 4.95, z); caps.setMatrixAt(i, m4);
    });
    stage.add(poles, bulbs, caps);
  });

  // 6) Eiffel Tower (stacked slanted legs, platforms and a spire) and the Ferris wheel
  steps.push(() => {
    const iron = lam(C.eiffel), tower = new THREE.Group();
    tower.position.set(0, 0, -285); tower.scale.setScalar(1.0); stage.add(tower);
    const leg = (x0, y0, z0, x1, y1, z1, t) => {   // one slanted beam between two points
      const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1);
      const m = new THREE.Mesh(new THREE.BoxGeometry(t, t, a.distanceTo(b)), iron);
      m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b); tower.add(m);
    };
    const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    corners.forEach(([sx, sz]) => {
      leg(sx * 16, 0, sz * 16, sx * 6.5, 40, sz * 6.5, 2.6);       // first stage
      leg(sx * 6.5, 40, sz * 6.5, sx * 2.6, 80, sz * 2.6, 1.7);    // second stage
    });
    tower.add(mesh(new THREE.BoxGeometry(15, 1.8, 15), iron, 0, 40, 0));         // first platform
    tower.add(mesh(new THREE.BoxGeometry(6.5, 1.4, 6.5), iron, 0, 80, 0));       // second platform
    const top = mesh(new THREE.CylinderGeometry(0.7, 2.4, 22, 4), iron, 0, 91, 0); top.rotation.y = Math.PI / 4; tower.add(top);
    tower.add(mesh(new THREE.CylinderGeometry(0.12, 0.35, 14, 5), iron, 0, 109, 0));
    // arches under the first platform
    for (let i = 0; i < 4; i++) {
      const arch = mesh(new THREE.TorusGeometry(12, 1.0, 5, 16, Math.PI), iron, 0, 0, 0);
      arch.scale.y = 0.8; arch.rotation.y = i * Math.PI / 2; arch.translateZ(11.5); tower.add(arch);
    }
    // cross beams so the legs read as lattice
    [14, 27].forEach((y) => corners.forEach(([sx, sz]) => {
      const k = 1 - y / 40 * 0.6;
      leg(sx * 16 * k, y, sz * 16 * k, -sx * 16 * k, y, sz * 16 * k, 0.7);
      leg(sx * 16 * k, y, sz * 16 * k, sx * 16 * k, y, -sz * 16 * k, 0.7);
    }));

    // Ferris wheel
    const wheel = new THREE.Group(), pivot = new THREE.Group();
    pivot.position.set(-36, 17, -96); pivot.add(wheel); stage.add(pivot);
    const white = lam(0xffffff), pinkM = lam(C.pink);
    for (const z of [-1.4, 1.4]) {
      wheel.add(mesh(new THREE.TorusGeometry(15, 0.4, 6, 40), white, 0, 0, z));
      wheel.add(mesh(new THREE.TorusGeometry(7, 0.25, 6, 28), pinkM, 0, 0, z));
    }
    world.gondolas = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const spoke = mesh(new THREE.BoxGeometry(15, 0.2, 0.2), white, Math.cos(a) * 7.5, Math.sin(a) * 7.5, 0); spoke.rotation.z = a; wheel.add(spoke);
      const g = new THREE.Group(); g.position.set(Math.cos(a) * 15, Math.sin(a) * 15, 0);
      g.add(mesh(new THREE.BoxGeometry(2, 1.7, 2.6), i % 2 ? pinkM : lam(C.yellow), 0, -1.1, 0));
      g.add(mesh(new THREE.BoxGeometry(2.3, 0.3, 2.9), white, 0, -0.1, 0));
      wheel.add(g); world.gondolas.push(g);
    }
    wheel.add(mesh(new THREE.CylinderGeometry(1.2, 1.2, 3.6, 10), pinkM).rotateX(Math.PI / 2));
    for (const z of [-2.4, 2.4]) for (const s of [-1, 1]) {
      const a = new THREE.Vector3(s * 9, -17, z), b = new THREE.Vector3(0, 0, z);
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, a.distanceTo(b)), pinkM);
      m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b); pivot.add(m);
    }
    world.wheel = wheel;
  });

  // 7) Pink clouds: one InstancedMesh of squashed spheres, forming a cloud "floor" at y~52
  steps.push(() => {
    const N = 520;
    const clouds = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 9, 6), new THREE.MeshLambertMaterial({ color: 0xffffff }), N);
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    const tints = [0xfbc3d0, 0xf9b3c6, 0xffd9de, 0xfff0ea, 0xf7a9bf];
    for (let i = 0; i < N; i++) {
      const cx = between(-190, 190), cz = between(-60, -340), cy = 50 + between(0, 8) - Math.abs(cx) * 0.01;
      const s = between(6, 14);
      m4.compose(new THREE.Vector3(cx, cy, cz), new THREE.Quaternion(), new THREE.Vector3(s * 1.3, s * 0.5, s));
      clouds.setMatrixAt(i, m4); clouds.setColorAt(i, col.set(tints[i % tints.length]));
    }
    stage.add(clouds); world.clouds = clouds;
  });

  // 8) The characters: grey low-poly person + yellow scooter
  steps.push(() => {
    world.char = makeCharacter();
    world.scooter = makeScooter();
    scene.add(world.scooter.group, world.char.group);
  });

  // called every frame by main.js
  world.update = function (dt, time, camPos) {
    sky.position.copy(camPos);                                   // sky always surrounds the camera
    if (world.wheel) {
      world.wheel.rotation.z -= dt * 0.12;
      world.gondolas.forEach((g) => { g.rotation.z = -world.wheel.rotation.z; });   // gondolas hang level
    }
    if (world.clouds) world.clouds.position.x = Math.sin(time * 0.03) * 8;
    if (world.sparkles) world.sparkles.forEach((s) => { s.position.x += dt * s.userData.speed; if (s.position.x > 130) s.position.x = -130; });
  };

  world.setMix(0);
  return { world, steps };
}

// ---------- helpers ----------

// A small canvas drawing used as the repeating window pattern on building walls
function makeWindowTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#fff3dd'; g.beginPath(); g.roundRect(14, 12, 36, 34, 12); g.fill();       // arched-ish window
  g.fillStyle = '#e9a9a0'; g.fillRect(31, 14, 2, 30); g.fillRect(14, 28, 36, 2);          // frame bars
  g.fillStyle = '#f7c9b9'; g.fillRect(10, 47, 44, 4);                                     // sill
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Grey low-poly character. Faces -Z. pose() swings the limbs.
function makeCharacter() {
  const group = new THREE.Group();
  const body = lam(0xb7bac2), limb = lam(0x8f929c), skin = lam(0xd0d2d8), dark = lam(0x4e515c), scarf = lam(0xf48fb1);
  const rig = new THREE.Group(); group.add(rig);
  rig.add(mesh(new THREE.BoxGeometry(0.44, 0.56, 0.27), body, 0, 0.9, 0));                  // torso
  rig.add(mesh(new THREE.IcosahedronGeometry(0.21, 0), skin, 0, 1.45, 0));                  // head
  rig.add(mesh(new THREE.BoxGeometry(0.24, 0.08, 0.06), dark, 0, 1.47, -0.19));             // visor (shows which way it faces)
  rig.add(mesh(new THREE.BoxGeometry(0.46, 0.1, 0.3), scarf, 0, 1.2, 0));                   // scarf
  rig.add(mesh(new THREE.BoxGeometry(0.3, 0.38, 0.14), dark, 0, 0.95, 0.2));                // backpack
  const limbGeo = (w, h) => new THREE.BoxGeometry(w, h, w * 1.1).translate(0, -h / 2, 0);   // hangs down from its pivot
  const pivot = (geo, mat, x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); p.add(new THREE.Mesh(geo, mat)); rig.add(p); return p; };
  const legL = pivot(limbGeo(0.16, 0.62), limb, -0.1, 0.62), legR = pivot(limbGeo(0.16, 0.62), limb, 0.1, 0.62);
  const armL = pivot(limbGeo(0.12, 0.52), limb, -0.28, 1.14), armR = pivot(limbGeo(0.12, 0.52), limb, 0.28, 1.14);
  const shadow = mesh(new THREE.CircleGeometry(0.5, 14), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.15 }), 0, 0.02, 0);
  shadow.rotation.x = -Math.PI / 2; group.add(shadow);

  return {
    group, rig, shadow,
    // mode: 'walk' | 'ride' | 'idle'. t = clock in seconds, speed = how fast the legs swing
    pose(mode, t, speed = 1) {
      if (mode === 'walk') {
        const s = Math.sin(t * 6 * speed);
        legL.rotation.x = s * 0.7; legR.rotation.x = -s * 0.7;
        armL.rotation.x = -s * 0.6; armR.rotation.x = s * 0.6;
        rig.position.y = Math.abs(Math.cos(t * 6 * speed)) * 0.05; rig.rotation.x = 0.04;
      } else if (mode === 'ride') {
        legL.rotation.x = 0.2; legR.rotation.x = -0.28;
        armL.rotation.x = 1.15; armR.rotation.x = 1.15;
        rig.position.y = 0; rig.rotation.x = 0.1 + Math.sin(t * 3) * 0.01;
      } else {
        legL.rotation.x = legR.rotation.x = 0;
        armL.rotation.x = Math.sin(t * 1.6) * 0.06; armR.rotation.x = -Math.sin(t * 1.6) * 0.06;
        rig.position.y = Math.sin(t * 1.6) * 0.012; rig.rotation.x = 0;
      }
    }
  };
}

// Yellow kick-scooter. Faces -Z. spin() turns the wheels.
function makeScooter() {
  const group = new THREE.Group();
  const yellow = lam(C.yellow), wheelM = lam(0x4a4a52), hub = lam(0xfff1a8);
  group.add(mesh(new THREE.BoxGeometry(0.36, 0.07, 1.15), yellow, 0, 0.22, 0.05));          // deck
  const column = mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.0, 6), yellow, 0, 0.7, -0.6); column.rotation.x = 0.12; group.add(column);
  group.add(mesh(new THREE.BoxGeometry(0.56, 0.05, 0.06), wheelM, 0, 1.2, -0.66));          // handlebar
  const wheels = [];
  for (const z of [0.55, -0.62]) {
    const w = new THREE.Group(); w.position.set(0, 0.17, z);
    w.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.07, 10).rotateZ(Math.PI / 2), wheelM));
    w.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.09, 8).rotateZ(Math.PI / 2), hub));
    group.add(w); wheels.push(w);
  }
  return { group, spin(angle) { wheels.forEach((w) => { w.rotation.x = angle; }); } };
}
