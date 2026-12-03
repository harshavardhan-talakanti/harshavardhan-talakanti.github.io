// The world: a coastal city road at golden hour, built in code from primitives (no 3D model files).
// build() is async so the loading screen can show progress between steps.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import * as T from './textures.js';

// ---------- the road centre line and helpers ----------
export const C = (z) => 28 * Math.sin(z / 260);
export const dC = (z) => (28 / 260) * Math.cos(z / 260);
export const yawAt = (z) => Math.atan(dC(z));
const ROAD_HALF = 7.4;
// a world point at distance z along the road, `off` metres to its right, height y
export function at(z, off, y = 0, out = new THREE.Vector3()) { const th = Math.atan(dC(z)); return out.set(C(z) + Math.cos(th) * off, y, z - Math.sin(th) * off); }
export const STOP_SPACING = 92, CAR_Z0 = -12;
export const carZ = (u) => CAR_Z0 - u * STOP_SPACING;

// GLSL shared by the road material and the reflection overlay, so puddles match exactly
export const PUDDLE_GLSL = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
float puddle(vec2 p){ float n = vnoise(p * 0.16) * 0.6 + vnoise(p * 0.5) * 0.3 + vnoise(p * 1.6) * 0.1; return smoothstep(0.53, 0.65, n); }
`;

const rndGlobal = T.mulberry(2026);
const between = (r, a, b) => a + (b - a) * r();
const tick = () => new Promise((r) => requestAnimationFrame(() => r()));

export async function build({ scene, quality, mobile, onStep }) {
  const rnd = T.mulberry(99);
  const world = { uWet: { value: 1 }, dyn: [], mats: {}, lowDetail: mobile };
  const lite = mobile;                          // fewer objects on phones
  const group = new THREE.Group(); scene.add(group); world.group = group;
  const steps = []; const step = (label, fn) => steps.push({ label, fn });
  const envMats = [];                            // materials whose env intensity follows time of day
  const std = (o) => { const m = new THREE.MeshStandardMaterial(o); envMats.push(m); return m; };
  const phys = (o) => { const m = new THREE.MeshPhysicalMaterial(o); envMats.push(m); return m; };
  world.envMats = envMats;
  const glowTex = T.glowTexture();

  // ---------- glow points (lamps, neon, tail lights): one draw call, additive ----------
  const glowPos = [], glowCol = [], glowSize = [];
  const addGlow = (x, y, z, color, size, boost = 1) => { glowPos.push(x, y, z); const c = new THREE.Color(color); glowCol.push(c.r * boost, c.g * boost, c.b * boost); glowSize.push(size); };
  const makeGlowMat = () => new THREE.ShaderMaterial({
    uniforms: { map: { value: glowTex }, uScale: { value: 600 }, uOpacity: { value: 1 } },
    vertexShader: `attribute float aSize; attribute vec3 aColor; varying vec3 vC; varying float vFade; uniform float uScale;
      void main(){ vC = aColor; vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = -mv.z; gl_PointSize = clamp(aSize * uScale / max(d, 1.0), 2.0, 56.0);
        vFade = (1.0 - smoothstep(500.0, 900.0, d)) * smoothstep(2.5, 14.0, d); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; uniform float uOpacity; varying vec3 vC; varying float vFade;
      void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC * t.a, t.a * vFade * uOpacity); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  });
  const glowMats = [];
  const buildPoints = (pos, col, size, dynamic = false) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(col), 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(size), 1));
    const m = makeGlowMat(); glowMats.push(m);
    const p = new THREE.Points(g, m); p.frustumCulled = false; group.add(p); return p;
  };
  world.glowMats = glowMats;

  // ---------- helper: a ribbon of ground following the road ----------
  function ribbon(z0, z1, cols, stepZ, tile) {
    const n = Math.ceil((z0 - z1) / stepZ) + 1, m = cols.length, pos = [], uv = [], idx = [], v3 = new THREE.Vector3();
    for (let i = 0; i < n; i++) { const z = z0 - i * stepZ; cols.forEach((c, j) => { at(z, c.o, c.y, v3); pos.push(v3.x, v3.y, v3.z); uv.push(j / (m - 1), (z0 - z) / tile); }); }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = a + m, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }

  // =====================================================================
  step('wet asphalt, sidewalks, beach and sea', () => {
    const roadTex = T.roadTexture(); roadTex.repeat.set(1, 1);
    const roadMat = std({ map: roadTex, roughness: 0.5, metalness: 0.0, envMapIntensity: 1.0 });
    roadMat.onBeforeCompile = (sh) => {
      sh.uniforms.uWet = world.uWet;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform float uWet;\n' + PUDDLE_GLSL)
        .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= mix(1.0, 0.55, puddle(vWp.xz) * uWet);')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.035, puddle(vWp.xz) * uWet);');
    };
    const road = new THREE.Mesh(ribbon(90, -1000, [{ o: -ROAD_HALF, y: 0 }, { o: ROAD_HALF, y: 0 }], 2, 24), roadMat);
    road.receiveShadow = true; group.add(road); world.road = road;

    const conc = T.concreteTexture(); const concMat = std({ map: conc, roughness: 0.8, metalness: 0, envMapIntensity: 0.7 });
    for (const s of [1, -1]) {
      const m = new THREE.Mesh(ribbon(90, -1000, [{ o: s * ROAD_HALF, y: 0 }, { o: s * (ROAD_HALF + 0.05), y: 0.16 }, { o: s * 11.5, y: 0.16 }], 3, 6), concMat);
      m.receiveShadow = true; group.add(m);
    }
    const sand = T.sandTexture(); sand.repeat.set(2, 1);
    const sandMat = std({ map: sand, roughness: 0.95, metalness: 0, envMapIntensity: 0.6 });
    const beach = new THREE.Mesh(ribbon(90, -1000, [{ o: 11.5, y: 0.1 }, { o: 16, y: 0.0 }, { o: 26, y: -0.25 }, { o: 44, y: -0.95 }], 4, 8), sandMat);
    beach.receiveShadow = true; group.add(beach);
    const lot = new THREE.Mesh(ribbon(90, -1000, [{ o: -11.5, y: 0.16 }, { o: -14, y: 0.0 }, { o: -700, y: 0.0 }], 6, 8), std({ map: conc, roughness: 0.9, metalness: 0, color: 0x9a9690 }));
    lot.receiveShadow = true; group.add(lot);

    // the sea: a huge plane with an animated normal map; reflects the HDRI sky through image-based lighting
    const wn = T.waterNormal(); wn.repeat.set(220, 220);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), phys({ color: 0x0b2b45, roughness: 0.07, metalness: 0.0, normalMap: wn, normalScale: new THREE.Vector2(0.55, 0.55), envMapIntensity: 1.1, clearcoat: 0.0 }));
    sea.position.set(0, -0.95, -300); group.add(sea); world.sea = sea; world.waterNormal = wn;
  });

  // =====================================================================
  step('city blocks and towers', () => {
    const kinds = ['cream', 'teal', 'navy', 'slate'];
    const fac = kinds.map((k, i) => T.facadeTextures(k, 31 + i * 7));
    const wallMats = fac.map((f, i) => std({ map: f.map, emissiveMap: f.emissive, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: i >= 2 ? 0.28 : 0.72, metalness: i >= 2 ? 0.55 : 0.04, envMapIntensity: i >= 2 ? 1.4 : 0.8 }));
    world.wallMats = wallMats;
    const roofMat = std({ color: 0x3b3f48, roughness: 0.9, metalness: 0.05 });
    const walls = [[], [], [], []], roofs = [];
    const TW = 24, TH = 48;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(1, 1, 1), pv = new THREE.Vector3();
    const neonList = [], bldgs = [];
    const NEON = [0xff7a2a, 0x22e6d2, 0xff8a3d, 0x2fd3ff, 0xff4f9a];

    function addBuilding(z, side, lateral, w, d, h, kind, extra = {}) {
      // lateral = distance of the road-facing wall from the road centre line (negative = left)
      const th = Math.atan(dC(z));
      const off = side < 0 ? lateral - d / 2 : lateral + d / 2;
      const boxes = [{ w, d, h, yo: 0 }];
      if (h > 26) boxes.push({ w: w * 0.72, d: d * 0.72, h: h * 0.28, yo: h, shift: side * (d * 0.1) });
      for (const b of boxes) {
        const g = new THREE.BoxGeometry(b.w, b.h, b.d); g.translate(0, b.h / 2 + b.yo, 0);
        // scale UVs so every window keeps the same real-world size (8 bays = 24 m wide, 16 floors = 48 m tall)
        const uv = g.attributes.uv, u0 = Math.floor(rnd() * 8) / 8, v0 = Math.floor(rnd() * 16) / 16;
        for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
          const i = f * 4 + k, fw = (f < 2) ? b.d : b.w;
          uv.setXY(i, uv.getX(i) * fw / TW + u0, uv.getY(i) * b.h / TH + v0);
        }
        const idx = g.index.array, wallIdx = [], roofIdx = [];
        for (let t = 0; t < idx.length; t += 6) { const f = t / 6; if (f === 2) roofIdx.push(...idx.slice(t, t + 6)); else if (f !== 3) wallIdx.push(...idx.slice(t, t + 6)); }
        const gw = g.clone(); gw.setIndex(wallIdx); const gr = g.clone(); gr.setIndex(roofIdx);
        e.set(0, th, 0); q.setFromEuler(e); at(z, off + (b.shift || 0), 0, pv); m4.compose(pv, q, sc); gw.applyMatrix4(m4); gr.applyMatrix4(m4);
        walls[kind].push(gw); roofs.push(gr);
      }
      // roof machinery
      if (rnd() < 0.8) { const rb = new THREE.BoxGeometry(2 + rnd() * 4, 1.5 + rnd() * 2, 2 + rnd() * 4); rb.translate((rnd() - 0.5) * w * 0.4, h + (h > 26 ? h * 0.28 : 0) + 1, (rnd() - 0.5) * d * 0.4); e.set(0, th, 0); q.setFromEuler(e); at(z, off, 0, pv); m4.compose(pv, q, sc); rb.applyMatrix4(m4); roofs.push(rb); }
      const info = { z, side, lateral, w, d, h, kind, th, off };
      bldgs.push(info);
      // neon trim on the road-facing wall of the nearer buildings
      if (extra.neon !== false && Math.abs(lateral) < 40) {
        const faceL = lateral + (side < 0 ? 0.14 : -0.14);
        const col = NEON[(rnd() * NEON.length) | 0], col2 = NEON[(rnd() * 3) | 0];
        const topY = h + (h > 26 ? h * 0.28 : 0);
        const strip = (zo, y0, hh, c) => neonList.push({ p: at(z + zo * Math.cos(th), faceL, y0 + hh / 2, new THREE.Vector3()), th, s: [0.35, hh, 0.35], c });
        if (rnd() < 0.8) { strip(-w / 2 + 0.6, 0, h * 0.9, col); strip(w / 2 - 0.6, 0, h * 0.9, col2); }
        if (rnd() < 0.7) neonList.push({ p: at(z, faceL, h * (0.6 + rnd() * 0.3), new THREE.Vector3()), th, s: [0.3, 0.3, w * 0.96], c: col });   // horizontal band
        if (rnd() < 0.6) neonList.push({ p: at(z, faceL, 2.3, new THREE.Vector3()), th, s: [0.22, 3.1, w * 0.82], c: 0xffc98a, warm: true });             // shop-front glow
        if (rnd() < 0.5) addGlow(...at(z, faceL, h * 0.62, new THREE.Vector3()).toArray(), col, 12, 0.35);
        if (h > 30 && rnd() < 0.6) addGlow(...at(z, off, topY + 2.5, new THREE.Vector3()).toArray(), 0xff2a2a, 5, 0.9);   // red aircraft beacon
      }
      return info;
    }
    world.addBuilding = addBuilding;

    // first row (road-facing), left side
    let z = 70;
    while (z > -840) {
      const w = between(rnd, 16, 30), d = between(rnd, 15, 24), h = between(rnd, 13, 42), r = rnd();
      const kind = r < 0.4 ? 0 : r < 0.75 ? 1 : 2;
      const gap = rnd() < 0.12 ? between(rnd, 12, 18) : between(rnd, 1.5, 5);
      addBuilding(z - w / 2, -1, -14.2, w, d, h, kind);
      z -= w + gap;
    }
    // second row: taller towers set back
    z = 40;
    while (z > -860) {
      const w = between(rnd, 22, 36), d = between(rnd, 22, 32), h = between(rnd, 50, 120), lat = -(between(rnd, 44, 56));
      addBuilding(z - w / 2, -1, lat, w, d, h, rnd() < 0.55 ? 2 : 3, { neon: false });
      z -= w + between(rnd, 6, 22);
    }
    // third row and the far skyline (slate silhouettes in the haze)
    z = 20;
    while (z > -980) {
      const w = between(rnd, 28, 46), d = between(rnd, 26, 40), h = between(rnd, 80, 190), lat = -(between(rnd, 100, 160));
      addBuilding(z - w / 2, -1, lat, w, d, h, 3, { neon: false });
      z -= w + between(rnd, 10, 30);
    }
    for (let i = 0; i < (lite ? 6 : 10); i++) {      // a cluster at the end of the road
      const w = between(rnd, 30, 50), d = between(rnd, 30, 50), h = between(rnd, 100, 220);
      addBuilding(-960 - rnd() * 60, i % 2 ? 1 : -1, (i % 2 ? 1 : -1) * between(rnd, 20, 90) + (i % 2 ? 40 : 0), w, d, h, 3, { neon: false });
    }
    // low beachfront pavilions on the sea side
    for (let zz = -60; zz > -820; zz -= between(rnd, 90, 140)) addBuilding(zz, 1, 18, between(rnd, 12, 18), 7, between(rnd, 4, 6), 0, {});
    world.bldgs = bldgs;

    world.wallMeshes = [];
    walls.forEach((arr, i) => {
      if (!arr.length) return;
      const merged = mergeGeometries(arr, false);
      const mesh = new THREE.Mesh(merged, wallMats[i]); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); world.wallMeshes.push(mesh);
    });
    const rg = mergeGeometries(roofs, false);
    const roofMesh = new THREE.Mesh(rg, roofMat); roofMesh.castShadow = true; roofMesh.receiveShadow = true; group.add(roofMesh);

    // neon strips: one instanced mesh, per-instance colour, brighter than 1 so bloom picks it up
    const neonMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.6, 2.6), toneMapped: false });
    const neon = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), neonMat, neonList.length);
    const col = new THREE.Color();
    neonList.forEach((n, i) => { e.set(0, n.th, 0); q.setFromEuler(e); sc.set(...n.s); m4.compose(n.p, q, sc); neon.setMatrixAt(i, m4); col.setHex(n.c); if (n.warm) col.multiplyScalar(0.55); neon.setColorAt(i, col); });
    sc.set(1, 1, 1); neon.instanceMatrix.needsUpdate = true; group.add(neon); world.neonMat = neonMat; world.neon = neon;
  });

  // =====================================================================
  step('neon signs and landmarks', () => {
    const signMats = [];
    const sign = (text, color, z, lateral, y, w, h, side = -1, hh = 256, blade = false) => {
      if (side < 0) { let best = null; for (const b of world.bldgs) if (b.side < 0 && b.lateral > -22 && (!best || Math.abs(b.z - z) < Math.abs(best.z - z))) best = b;
        if (best) { z = best.z; lateral = best.lateral + 0.6; y = Math.min(y, best.h * 0.7); if (blade) { w = 15; hh = 384; lateral = best.lateral + w / 2 + 0.35; } else w = Math.min(w * 1.7, best.w * 0.95); h = w * hh / 1024; } }
      const t = T.neonSign(text, color, { h: hh });
      const m = new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.5, 1.5, 1.5), toneMapped: false, transparent: true, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); const th = Math.atan(dC(z));
      at(z, lateral, y, mesh.position); mesh.rotation.y = blade ? th : th + (side < 0 ? Math.PI / 2 : -Math.PI / 2);
      group.add(mesh); signMats.push(m); (world.signMeshes ||= []).push(mesh);
      addGlow(mesh.position.x + (blade ? 0 : side < 0 ? 0.6 : -0.6), y, mesh.position.z + (blade ? 0.8 : 0), color, w * 0.9, 0.35);
      return mesh;
    };
    world.signMats = signMats;
    const zs = (u) => carZ(u);
    // welcome arch at the start, on the sea side
    sign('WELCOME', '#ff9a3c', zs(0) - 70, 16, 11, 14, 3.4, 1, 256);
    // experience stop: three company signs on the first-row buildings
    sign('STITCH FIX', '#ff8a3d', zs(4) - 16, -14.6, 10, 15, 4, -1, 256, true);
    sign('WALMART', '#2fd3ff', zs(4) - 40, -14.6, 11, 15, 4, -1, 256, true);
    sign('LENSKART', '#22e6d2', zs(4) - 66, -14.6, 10, 15, 4, -1, 256, true);
    // contact stop: rooftop sign behind the car
    sign('OPEN TO WORK', '#ff8a3d', zs(6) + 48, -14.6, 24, 22, 5.5, -1);
    sign('HOTEL', '#ff4f9a', zs(1) - 10, -14.6, 20, 9, 3.6, -1, 256, true);
    sign('BEACH CLUB', '#22e6d2', zs(2) + 40, 18.5, 5.6, 10, 2.6, 1);
    sign('CAFE', '#ff9a3c', zs(3) + 30, -14.6, 6, 6, 2.4, -1, 256, true);
    sign('OPEN', '#ff4f9a', zs(5) - 40, -14.6, 6, 5, 2.2, -1, 256, true);

    // overhead gantries the car drives through (Skills and Education stops)
    const gMat = std({ color: 0x20262f, roughness: 0.5, metalness: 0.7 }), gLight = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 2.6, 2.4), toneMapped: false });
    for (const u of [2, 5]) {
      const z = zs(u) - 8, th = Math.atan(dC(z)), g = new THREE.Group();
      for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 9, 0.5), gMat); p.position.set(s * 9.3, 4.5, 0); p.castShadow = true; g.add(p); }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.7, 0.9), gMat); beam.position.y = 9.2; beam.castShadow = true; g.add(beam);
      const led = new THREE.Mesh(new THREE.BoxGeometry(18.4, 0.14, 0.16), gLight); led.position.set(0, 8.78, 0.36); g.add(led);
      const led2 = led.clone(); led2.position.z = -0.36; g.add(led2);
      at(z, 0, 0, g.position); g.rotation.y = th; group.add(g);
      for (let k = -4; k <= 4; k++) addGlow(...at(z, k * 2.1, 8.7, new THREE.Vector3()).toArray(), 0x39e6d6, 5, 0.5);
    }
    world.gantryLight = gLight;

    // pier on the sea side (Projects stop)
    { const z = zs(3) - 14, deck = std({ color: 0x4a3a30, roughness: 0.7, metalness: 0.0 });
      const d = new THREE.Mesh(new THREE.BoxGeometry(90, 0.3, 6), deck); d.castShadow = d.receiveShadow = true;
      const th = Math.atan(dC(z)); const g = new THREE.Group(); at(z, 12 + 45 + 6, 1.7, g.position); g.rotation.y = th; g.add(d);
      const pile = new THREE.CylinderGeometry(0.25, 0.25, 3, 6), pm = std({ color: 0x2c2420, roughness: 0.9 });
      const piles = new THREE.InstancedMesh(pile, pm, 2 * 16), m4 = new THREE.Matrix4(); let n = 0;
      for (let i = 0; i < 16; i++) for (const s of [-1, 1]) { m4.makeTranslation(-42 + i * 5.6, -1.5, s * 2.6); piles.setMatrixAt(n++, m4); }
      g.add(piles); group.add(g);
      for (let i = 0; i < 10; i++) { addGlow(...at(z, 12 + 6 + i * 8.5, 4.4, new THREE.Vector3()).toArray(), 0xffb060, 9, 0.55); addGlow(...at(z + 2.7, 12 + 6 + i * 8.5, 2.2, new THREE.Vector3()).toArray(), 0x22e6d2, 4, 0.4); addGlow(...at(z - 2.7, 12 + 6 + i * 8.5, 2.2, new THREE.Vector3()).toArray(), 0x22e6d2, 4, 0.4); }
      const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.06, 2.8, 5), gMat, 10); for (let i = 0; i < 10; i++) { m4.makeTranslation(-40 + 6 + i * 8.5 - 6, 3.1, 0); post.setMatrixAt(i, m4); } g.add(post);
    }
    // observatory dome on a left building near the Education stop
    { const z = zs(5) - 25; let best = null; for (const b of world.bldgs) if (b.side < 0 && b.lateral > -20 && Math.abs(b.z - z) < (best ? Math.abs(best.z - z) : 1e9)) best = b;
      if (best) { const dome = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), phys({ color: 0xd9e6ef, roughness: 0.25, metalness: 0.6, clearcoat: 0.6 })); dome.castShadow = true;
        const topY = best.h + (best.h > 26 ? best.h * 0.28 : 0); at(best.z, best.off, topY, dome.position); group.add(dome);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(5.1, 0.12, 8, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 2.4, 2.4), toneMapped: false })); ring.position.copy(dome.position); ring.position.y += 0.1; group.add(ring); world.domeRing = ring; } }
  });

  // =====================================================================
  step('palm trees and street lamps', () => {
    // palm geometry: curved trunk + 12 feathered fronds; instanced
    const H = 9, bend = 1.1;
    const trunkPos = [], trunkIdx = [], trunkUv = [];
    const rings = 12, seg = 8;
    for (let j = 0; j <= rings; j++) { const t = j / rings, cx = bend * t * t * 3.2, cy = t * H, r = 0.34 - 0.17 * t + (j % 3 === 0 ? 0.03 : 0);
      for (let k = 0; k <= seg; k++) { const a = (k / seg) * Math.PI * 2; trunkPos.push(cx + Math.cos(a) * r, cy, Math.sin(a) * r); trunkUv.push(k / seg, t * 4); } }
    for (let j = 0; j < rings; j++) for (let k = 0; k < seg; k++) { const a = j * (seg + 1) + k, b = a + 1, c = a + seg + 1, d = c + 1; trunkIdx.push(a, c, b, b, c, d); }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(trunkPos, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(trunkUv, 2)); tg.setIndex(trunkIdx); tg.computeVertexNormals();
    const crown = new THREE.Vector3(bend * 3.2, H, 0);
    const fp = [], fuv = [], fidx = [], FR = 12, FL = 5.6;
    for (let f = 0; f < FR; f++) {
      const yaw = (f / FR) * Math.PI * 2 + rnd() * 0.3, pitch = 0.35 + rnd() * 0.5, len = FL * (0.85 + rnd() * 0.3), segs = 10, wd = 1.5;
      const base = fp.length / 3;
      for (let s = 0; s <= segs; s++) { const t = s / segs, lx = t * len, ly = len * (pitch * t - 0.95 * t * t * 0.8), w = wd * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.04)), 0.7);
        for (const side of [-1, 1]) { const p = new THREE.Vector3(lx, ly, side * w).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw).add(crown); fp.push(p.x, p.y, p.z); fuv.push(t, side < 0 ? 0 : 1); } }
      for (let s = 0; s < segs; s++) { const a = base + s * 2, b = a + 1, c = a + 2, d = a + 3; fidx.push(a, c, b, b, c, d); }
    }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(fuv, 2)); fg.setIndex(fidx); fg.computeVertexNormals();
    const trunkMat = std({ color: 0x6b5a48, roughness: 0.9, metalness: 0 });
    const frondMat = std({ map: T.frondTexture(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.65, metalness: 0, envMapIntensity: 0.8 });
    frondMat.onBeforeCompile = (sh) => {      // a little wind: the crown sways, more the higher the vertex
      sh.uniforms.uTime = world.windTime = world.windTime || { value: 0 };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
        float sw = max(0.0, transformed.y - 4.0) * 0.035; float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
        transformed.x += sin(uTime * 1.4 + ph) * sw; transformed.z += cos(uTime * 1.1 + ph * 1.3) * sw * 0.8; transformed.y += sin(uTime * 2.3 + position.x * 2.0 + ph) * 0.05 * (position.y > 6.0 ? 1.0 : 0.0);`);
    };
    const list = [];
    for (let z = 40; z > -840; z -= between(rnd, 11, 15)) list.push([z, 12.6 + rnd() * 0.8, 1]);
    for (let z = 36; z > -840; z -= between(rnd, 15, 20)) list.push([z, -9.6 - rnd() * 0.6, -1]);
    for (let z = 20; z > -840; z -= between(rnd, 34, 60)) list.push([z, 20 + rnd() * 10, 1]);       // a few on the beach
    const N = lite ? Math.ceil(list.length * 0.65) : list.length;
    const trunks = new THREE.InstancedMesh(tg, trunkMat, N), fronds = new THREE.InstancedMesh(fg, frondMat, N);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), pv = new THREE.Vector3();
    for (let i = 0; i < N; i++) { const [z, off] = list[i], s = 0.8 + rnd() * 0.5; at(z, off, off > 0 ? (off > 14 ? -0.05 : 0.12) : 0.16, pv); e.set((rnd() - 0.5) * 0.08, rnd() * 6.28, (rnd() - 0.5) * 0.08); q.setFromEuler(e); sc.set(s, s * (0.9 + rnd() * 0.3), s); m4.compose(pv, q, sc); trunks.setMatrixAt(i, m4); fronds.setMatrixAt(i, m4); }
    trunks.castShadow = fronds.castShadow = true; trunks.receiveShadow = true; group.add(trunks, fronds);

    // street lamps: instanced poles + glowing heads + soft light pools on the wet road
    const lampSpots = []; for (let z = 30; z > -830; z -= 30) { lampSpots.push([z, -9.2, -1]); lampSpots.push([z - 15, 10.4, 1]); }
    const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.14, 7.2, 6), std({ color: 0x1b2028, roughness: 0.5, metalness: 0.8 }), lampSpots.length);
    const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.0, 1.0), toneMapped: false }), lampSpots.length);
    const poolMat = new THREE.MeshBasicMaterial({ map: glowTex, color: new THREE.Color(1.0, 0.62, 0.3), transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), poolMat, lampSpots.length);
    lampSpots.forEach(([z, off, s], i) => {
      const th = Math.atan(dC(z)); at(z, off, 3.6, pv); e.set(0, th, 0); q.setFromEuler(e); sc.set(1, 1, 1); m4.compose(pv, q, sc); pole.setMatrixAt(i, m4);
      at(z, off - s * 1.2, 7.3, pv); m4.compose(pv, q, sc); head.setMatrixAt(i, m4); addGlow(pv.x, pv.y, pv.z, 0xffa860, 3.2, 0.45);
      at(z, off - s * 3.5, 0.04, pv); sc.set(16, 1, 16); m4.compose(pv, q, sc); pools.setMatrixAt(i, m4);
    });
    pole.castShadow = true; group.add(pole, head, pools); world.poolMat = poolMat; world.lampHeadMat = head.material;
  });

  // =====================================================================
  step('hero car and traffic', () => {
    // ---- hero car: extruded side profile (rounded by a bevel) + glass cabin + wheels ----
    const car = new THREE.Group(); world.car = car;
    const paint = phys({ color: 0x0f7280, roughness: 0.22, metalness: 0.55, clearcoat: 1.0, clearcoatRoughness: 0.06, envMapIntensity: 1.4 });
    const glass = phys({ color: 0x06090f, roughness: 0.04, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.2 });
    const dark = std({ color: 0x0b0d12, roughness: 0.55, metalness: 0.4 });
    const prof = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
    const ext = (shape, w, bev = 0.07) => { const g = new THREE.ExtrudeGeometry(shape, { depth: w - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 4, curveSegments: 10 }); g.translate(0, 0, -(w - bev * 2) / 2); g.rotateY(Math.PI / 2); return g; };
    // +x of the profile is the FRONT of the car; after rotateY it points to -z
    const body = new THREE.Mesh(ext(prof([[-2.2, 0.32], [2.25, 0.3], [2.32, 0.5], [2.1, 0.66], [1.2, 0.78], [0.55, 0.84], [-0.9, 0.9], [-1.8, 0.92], [-2.25, 0.8], [-2.3, 0.55]]), 1.82), paint);
    const cabin = new THREE.Mesh(ext(prof([[0.78, 0.86], [0.2, 1.32], [-1.0, 1.34], [-1.62, 0.96], [-1.7, 0.86]]), 1.5, 0.05), glass);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.05, 1.05), paint); roof.position.set(0, 1.375, 0.18);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.03, 1.2), dark); hood.position.set(0, 0.86, -1.25); hood.rotation.x = 0.1;
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.06, 0.38), dark); spoiler.position.set(0, 1.18, 2.05);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.1), dark); p.position.set(s * 0.6, 1.02, 2.02); car.add(p); }
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 4.4), dark); skirt.position.set(0, 0.28, 0);
    car.add(body, cabin, roof, hood, spoiler, skirt);
    const wheelGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.3, 24).rotateZ(Math.PI / 2), rimGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.32, 14).rotateZ(Math.PI / 2);
    const tire = std({ color: 0x0a0a0c, roughness: 0.85, metalness: 0.0 }), rim = std({ color: 0xc8ccd2, roughness: 0.22, metalness: 1.0, envMapIntensity: 1.6 });
    world.wheels = [];
    for (const [x, z] of [[-0.93, -1.42], [0.93, -1.42], [-0.93, 1.38], [0.93, 1.38]]) {
      const w = new THREE.Group(), t = new THREE.Mesh(wheelGeo, tire), r = new THREE.Mesh(rimGeo, rim); w.add(t, r);
      for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.5), rim); sp.rotation.x = (k / 5) * Math.PI; w.add(sp); }
      w.position.set(x, 0.37, z); car.add(w); world.wheels.push(w);
    }
    const headMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3.7, 3.1), toneMapped: false });
    const tailMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 0.12, 0.08), toneMapped: false });
    world.tailMat = tailMat; world.headMat = headMat;
    for (const s of [-1, 1]) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.06), headMat); h.position.set(s * 0.68, 0.62, -2.36); h.rotation.x = -0.1; car.add(h);
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.06), tailMat); t.position.set(s * 0.66, 0.78, 2.34); car.add(t);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.04, 0.05), tailMat); bar.position.set(0, 0.8, 2.35); car.add(bar);
    car.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    // underglow + volumetric-looking headlight beams
    const under = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTex, color: new THREE.Color(0.1, 1.2, 1.2), transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    under.position.y = 0.06; car.add(under); world.underglow = under.material;
    const beamMat = new THREE.MeshBasicMaterial({ map: T.beamTexture(), color: new THREE.Color(1.0, 0.9, 0.7), transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    for (const s of [-1, 1]) {
      const flat = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 22).rotateX(-Math.PI / 2), beamMat); flat.position.set(s * 0.68, 0.5, -13.3);
      const tall = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 22).rotateX(-Math.PI / 2).rotateZ(Math.PI / 2), beamMat); tall.position.set(s * 0.68, 0.62, -13.3);
      car.add(flat, tall);
    }
    world.beamMat = beamMat;
    // real lights: two spot lights as headlights (only visible once it gets dark)
    world.spots = [];
    for (const s of [-1, 1]) { const sp = new THREE.SpotLight(0xffe2b8, 0, 70, 0.5, 0.65, 2); sp.position.set(s * 0.68, 0.7, -2.2); const tg = new THREE.Object3D(); tg.position.set(s * 1.4, 0.2, -22); car.add(sp, tg); sp.target = tg; world.spots.push(sp); }
    // tail-light + head-light glow points (dynamic: positions follow the car)
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(4 * 3), 3)); g.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array([1.6, 0.1, 0.06, 1.6, 0.1, 0.06, 1.6, 1.4, 1.1, 1.6, 1.4, 1.1]), 3)); g.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array([3.4, 3.4, 4.2, 4.2]), 1));
    const cm = makeGlowMat(); glowMats.push(cm); const carGlow = new THREE.Points(g, cm); carGlow.frustumCulled = false; group.add(carGlow); world.carGlow = carGlow;
    group.add(car);

    // ---- oncoming traffic: dark bodies + bright headlights, always moving ----
    const NT = lite ? 8 : 16;
    const tBody = new THREE.InstancedMesh(new THREE.BoxGeometry(1.8, 0.7, 4.3), std({ color: 0xffffff, roughness: 0.3, metalness: 0.7, envMapIntensity: 1.2 }), NT);
    const tCab = new THREE.InstancedMesh(new THREE.BoxGeometry(1.55, 0.5, 2.2), std({ color: 0x0a0e14, roughness: 0.1, metalness: 0.4, envMapIntensity: 1.6 }), NT);
    const cols = [0x1d2a3d, 0xb03a1e, 0xd8d2c4, 0x153a3f, 0x2a2a30, 0x7c1f2e];
    const tcol = new THREE.Color();
    const traffic = Array.from({ length: NT }, (_, i) => ({ z: 60 - (i / NT) * 560 + (rnd() - 0.5) * 20, lane: i % 2 ? -1.9 : -5.5, v: 13 + rnd() * 9 }));
    traffic.forEach((c, i) => { tBody.setColorAt(i, tcol.setHex(cols[i % cols.length])); });
    const tg2 = new THREE.BufferGeometry(); tg2.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NT * 2 * 3), 3));
    const tc = new Float32Array(NT * 2 * 3), ts = new Float32Array(NT * 2); for (let i = 0; i < NT * 2; i++) { tc.set([1.7, 1.55, 1.25], i * 3); ts[i] = 3.2; }
    tg2.setAttribute('aColor', new THREE.BufferAttribute(tc, 3)); tg2.setAttribute('aSize', new THREE.BufferAttribute(ts, 1));
    const tm = makeGlowMat(); glowMats.push(tm); const tPts = new THREE.Points(tg2, tm); tPts.frustumCulled = false;
    tBody.frustumCulled = false; tCab.frustumCulled = false; group.add(tBody, tCab, tPts);
    world.traffic = { list: traffic, tBody, tCab, tPts, NT };
  });

  // =====================================================================
  step('reflections on the wet road', () => {
    if (!world.road || !quality.reflectorSize) return;
    // Reflector = a planar mirror; our shader blends the reflection in only where there are puddles / wet sheen
    const shader = {
      name: 'WetRoadReflector',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uWet: world.uWet, uStrength: { value: 1 }, uTime: { value: 0 } },
      vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vWp;
        void main(){ vUv = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform sampler2D tDiffuse; uniform float uWet, uStrength, uTime; varying vec4 vUv; varying vec3 vWp;
        ${PUDDLE_GLSL}
        void main(){
          float pd = puddle(vWp.xz);
          vec4 uv = vUv; vec2 rip = vec2(vnoise(vWp.xz * 3.0 + uTime * 0.6), vnoise(vWp.xz * 3.0 - uTime * 0.5)) - 0.5;
          uv.xy += rip * 0.0035 * uv.w * (0.3 + pd);
          vec3 refl = texture2DProj(tDiffuse, uv).rgb;
          vec3 V = normalize(cameraPosition - vWp); float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0);
          float a = clamp((0.16 + 0.9 * pd) * (0.25 + 0.75 * fres + 0.2) * uWet * uStrength, 0.0, 0.95);
          gl_FragColor = vec4(refl, a);
        }`
    };
    // plane geometry is built in the XY plane (the Reflector expects a +Z normal) and the mesh is rotated flat
    const z0 = 90, z1 = -1000, n = Math.ceil((z0 - z1) / 3) + 1, pos = [], idx = [], v3 = new THREE.Vector3();
    for (let i = 0; i < n; i++) { const z = z0 - i * 3; for (const o of [-ROAD_HALF, ROAD_HALF]) { at(z, o, 0, v3); pos.push(v3.x, -v3.z, 0); } }
    for (let i = 0; i < n - 1; i++) { const a = i * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const size = quality.reflectorSize;
    const refl = new Reflector(g, { textureWidth: size[0], textureHeight: size[1], clipBias: 0.003, shader, multisample: 0 });
    refl.rotation.x = -Math.PI / 2; refl.position.y = 0.012; refl.material.transparent = true; refl.material.depthWrite = false; refl.renderOrder = 2;
    refl.material.polygonOffset = true; refl.material.polygonOffsetFactor = -2; refl.material.polygonOffsetUnits = -2;
    group.add(refl); world.reflector = refl;
  });

  // run the steps with a frame between each so the loader can paint
  for (let i = 0; i < steps.length; i++) { onStep && onStep(i, steps.length, steps[i].label); await tick(); steps[i].fn(); await tick(); }
  // static glow points
  world.glow = buildPoints(glowPos, glowCol, glowSize);

  // ---------- per-frame updates ----------
  const tmp = new THREE.Vector3(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  world.update = (dt, time, state) => {
    // state: { carZ, speed, dusk }
    const { carZ: cz, speed, dusk } = state;
    const th = yawAt(cz);
    const car = world.car;
    at(cz, 1.9, 0, car.position); car.position.y = 0.02 + Math.sin(time * 9) * 0.004 * (1 + Math.min(speed, 1) * 2); car.rotation.set(Math.sin(time * 1.3) * 0.002, th, 0);
    car.rotation.z = Math.sin(time * 1.1) * 0.002;
    for (const w of world.wheels) w.rotation.x += (state.dz || 0) / 0.37 * -1;
    // brake lights glow harder when the car is slowing / standing
    world.tailMat.color.setRGB(3.2 + (speed < 0.2 ? 2.2 : 0), 0.12, 0.08);
    // glow points on the car
    const pa = world.carGlow.geometry.attributes.position; car.updateMatrixWorld();
    [[-0.66, 0.78, 2.4], [0.66, 0.78, 2.4], [-0.68, 0.62, -2.4], [0.68, 0.62, -2.4]].forEach((p, i) => { tmp.set(...p).applyMatrix4(car.matrixWorld); pa.setXYZ(i, tmp.x, tmp.y, tmp.z); }); pa.needsUpdate = true;
    // traffic
    const T2 = world.traffic, pp = T2.tPts.geometry.attributes.position;
    T2.list.forEach((c, i) => {
      c.z += c.v * dt; if (c.z > cz + 70) c.z -= 520; if (c.z < cz - 450) c.z += 520;
      const t = Math.atan(dC(c.z)); at(c.z, c.lane, 0.55, tmp); e.set(0, t + Math.PI, 0); q.setFromEuler(e); m4.compose(tmp, q, one); T2.tBody.setMatrixAt(i, m4);
      at(c.z, c.lane, 1.12, tmp); m4.compose(tmp, q, one); T2.tCab.setMatrixAt(i, m4);
      for (const s of [-1, 1]) { at(c.z - 2.15 * Math.cos(t), c.lane + s * 0.65, 0.6, tmp); pp.setXYZ(i * 2 + (s > 0 ? 1 : 0), tmp.x, tmp.y, tmp.z); }
    });
    T2.tBody.instanceMatrix.needsUpdate = true; T2.tCab.instanceMatrix.needsUpdate = true; if (T2.tBody.instanceColor) T2.tBody.instanceColor.needsUpdate = true; pp.needsUpdate = true;
    // sea waves drift, wind
    if (world.waterNormal && !state.reduced) { world.waterNormal.offset.x = time * 0.004; world.waterNormal.offset.y = time * 0.0025; }
    if (world.windTime) world.windTime.value = state.reduced ? 0 : time;
    if (world.reflector) { world.reflector.material.uniforms.uTime.value = time; }
    // --- time of day: lights come on as dusk falls ---
    const night = THREE.MathUtils.smoothstep(dusk, 0.12, 0.75);
    world.wallMats.forEach((m) => { m.emissiveIntensity = 0.10 + 1.15 * night; });
    world.neonMat.color.setScalar(1.3 + 2.0 * night);
    world.signMats.forEach((m) => m.color.setScalar(0.9 + 1.2 * night));
    world.lampHeadMat.color.setRGB(0.6 + 2.6 * night, 0.4 + 1.6 * night, 0.2 + 0.8 * night);
    world.poolMat.opacity = 0.0 + 0.55 * night;
    world.underglow.opacity = 0.1 + 0.55 * night;
    world.beamMat.opacity = 0.02 + 0.08 * night;
    world.spots.forEach((s) => { s.intensity = 80 + 700 * night; });
    world.glowMats.forEach((m) => { m.uniforms.uOpacity.value = 0.35 + 0.65 * night; });
    world.gantryLight.color.setRGB(0.6 + 0.6 * night, 1.4 + 1.8 * night, 1.3 + 1.6 * night);
    world.uWet.value = 0.9;
    world.night = night;
  };
  return world;
}
