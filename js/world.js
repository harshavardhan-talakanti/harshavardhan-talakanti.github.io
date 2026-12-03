// The San Francisco toy world. Everything is generated in code from simple shapes (boxes, cones, spheres, tubes).
// Each "set" is one location (hero terrace, street, plaza, sky, cloud gallery, boardwalk, contact view).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';

export const SET_SPACING = 1200;
export const COL = {
  pink: '#f27d8a', salmon: '#f4a09a', coral: '#ee7a72', peach: '#f7c4a8', dusty: '#f0b8b4', plaza: '#eeaaa6', road: '#ee9fa6',
  deepPink: '#e0245e', cream: '#f6e3d3', white: '#ffffff', green: '#5dbb6a', green2: '#4ea65d', green3: '#79c76f', hill: '#86cf7c',
  water: '#3f86d6', water2: '#5aa0e6', orange: '#e5553c', brown: '#8a5a44', slate: '#8a4a52', dark: '#241a26', navy: '#1b1b28'
};
const rnd = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

// ---------- batching: many shapes with their own colours -> one mesh ----------
class Batch {
  constructor() { this.g = []; this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3(1, 1, 1); }
  add(geo, color, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    this.e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'); this.q.setFromEuler(this.e);
    this.p.set(o.x || 0, o.y || 0, o.z || 0); this.s.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
    this.m.compose(this.p, this.q, this.s); g.applyMatrix4(this.m);
    const c = new THREE.Color(color), n = g.attributes.position.count, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); this.g.push(g); return this;
  }
  box(w, h, d, x, y, z, color, o = {}) { return this.add(new THREE.BoxGeometry(w, h, d), color, { ...o, x, y: y + h / 2 * (o.centered ? 0 : 1), z }); }
  cyl(rt, rb, h, seg, x, y, z, color, o = {}) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, { ...o, x, y: y + h / 2, z }); }
  ico(r, x, y, z, color, o = {}) { return this.add(new THREE.IcosahedronGeometry(r, o.detail ?? 1), color, { ...o, x, y, z }); }
  beam(a, b, t, color) {         // thin bar between two points
    const d = new THREE.Vector3().subVectors(b, a), len = d.length(), mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    const g = new THREE.BoxGeometry(t, len, t).toNonIndexed(); g.deleteAttribute('uv');
    this.m.compose(mid, q, this.s.set(1, 1, 1)); g.applyMatrix4(this.m);
    const c = new THREE.Color(color), n = g.attributes.position.count, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); this.g.push(g); return this;
  }
  mesh(mat, shadow = true) {
    const m = new THREE.Mesh(mergeGeometries(this.g), mat); m.castShadow = shadow; m.receiveShadow = true; this.g.forEach((g) => g.dispose()); this.g = []; return m;
  }
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const prismGeo = (w, h, d) => { const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g; };

// ---------- reusable toy parts ----------
function tree(B, x, y, z, s = 1, r = Math.random) {
  const gs = [COL.green, COL.green2, COL.green3], c = gs[(r() * 3) | 0];
  B.cyl(0.22 * s, 0.3 * s, 1.5 * s, 5, x, y, z, '#8a5a3c');
  B.ico(1.25 * s, x, y + 2.3 * s, z, c, { detail: 0, sy: 1.15 }); B.ico(0.9 * s, x + 0.2 * s, y + 3.2 * s, z, gs[(r() * 3) | 0], { detail: 0 });
}
function victorian(B, x, y, z, w, h, color, ry = 0) {
  // a toy "Painted Lady": coloured body, cream trim, bay window, gable roof, dark windows
  const c = Math.cos(ry), s = Math.sin(ry), P = (lx, ly, lz) => ({ x: x + lx * c + lz * s, y: y + ly, z: z - lx * s + lz * c, ry });
  const d = 7;
  const add = (geo, col, lx, ly, lz) => B.add(geo, col, P(lx, ly, lz));
  add(new THREE.BoxGeometry(w, h, d), color, 0, h / 2, 0);
  add(new THREE.BoxGeometry(w + 0.5, 0.35, d + 0.5), COL.cream, 0, 0.18, 0);
  for (let f = 1; f < Math.round(h / 3.2); f++) add(new THREE.BoxGeometry(w + 0.3, 0.22, d + 0.3), COL.cream, 0, f * 3.2, 0);
  add(prismGeo(w + 0.7, w * 0.62, d + 0.7), COL.slate, 0, h, 0);
  add(prismGeo(w * 0.5, w * 0.34, 1.6), COL.cream, 0, h * 0.72, d / 2 + 0.2);                 // front gable
  add(new THREE.BoxGeometry(w * 0.52, h * 0.5, 1.3), COL.cream, 0, h * 0.5, d / 2 + 0.5);        // bay window
  add(new THREE.BoxGeometry(w * 0.4, h * 0.42, 1.34), color, 0, h * 0.5, d / 2 + 0.52);
  const rows = Math.max(2, Math.round(h / 3.2));
  for (let r = 0; r < rows; r++) for (const sx of [-0.3, 0.3]) add(new THREE.BoxGeometry(0.8, 1.5, 0.12), '#3a3a52', sx * w, 1.9 + r * 3.1, d / 2 + 0.05);
  add(new THREE.BoxGeometry(1.1, 2.0, 0.2), '#7a4a5a', 0, 1.0, d / 2 + 0.2);                      // door
  add(new THREE.BoxGeometry(1.6, 0.18, 1.0), COL.cream, 0, 2.2, d / 2 + 0.6);
}
function block(B, x, y, z, w, h, d, color, bands = 0, bandColor = '#4a5a78') {
  B.box(w, h, d, x, y, z, color); B.box(w + 0.3, 0.5, d + 0.3, x, y + h, z, '#ffffff', { });
  for (let i = 1; i <= bands; i++) B.box(w + 0.06, h * 0.08, d + 0.06, x, y + (h * i) / (bands + 1), z, bandColor);
}
function lattice(B, x, z, H, color = COL.pink) {      // pink lattice pylon: 4 legs + X braces
  const b = 4.2, t = 0.5, lv = [0, 0.33, 0.66, 1];
  const corner = (sx, sz, k) => V(x + sx * (b * (1 - 0.8 * k)), k * H, z + sz * (b * (1 - 0.8 * k)));
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B.beam(corner(sx, sz, 0), corner(sx, sz, 1), t, color);
  for (let i = 0; i < 3; i++) for (const [[a, b2], [c, d]] of [[[[-1, -1], [1, -1]], [[1, -1], [1, 1]]], [[[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]]) {
    for (const [p, q] of [[a, b2], [c, d]]) { B.beam(corner(p[0], p[1], lv[i]), corner(q[0], q[1], lv[i + 1]), 0.28, COL.salmon); B.beam(corner(q[0], q[1], lv[i]), corner(p[0], p[1], lv[i + 1]), 0.28, COL.salmon); }
  }
  for (const k of lv.slice(1)) for (const [p, q] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) B.beam(corner(p[0], p[1], k), corner(q[0], q[1], k), 0.3, color);
  B.box(3, 0.7, 3, x, H, z, COL.cream);
}
function cloud(B, x, y, z, s, color, r) {
  const n = 5 + ((r() * 3) | 0);
  for (let i = 0; i < n; i++) { const a = (i / n) * 2 - 1; B.ico(s * (0.55 + r() * 0.5) * (1 - Math.abs(a) * 0.35), x + a * s * 1.5, y + (r() - 0.3) * s * 0.35, z + (r() - 0.5) * s * 0.7, color, { detail: 1, sy: 0.62 }); }
}
function goldenGate(B, xa, xb, towers, deckY, towerH, z) {
  const O = COL.orange, D = '#d9503a';
  B.box(xb - xa, 1.2, 6, (xa + xb) / 2, deckY - 1.2, z, D); B.box(xb - xa, 0.5, 6.4, (xa + xb) / 2, deckY, z, '#f2c0b0'); 
  for (const tx of towers) {
    for (const s of [-1, 1]) B.box(3.2, towerH, 3.2, tx, 0, z + s * 3.6, O);
    for (const f of [0.34, 0.58, 0.8, 0.96]) B.box(2.6, 2.4, 10.4, tx, towerH * f, z, O);
    B.box(4, 1.4, 11, tx, towerH, z, '#d9503a');
  }
  const [t1, t2] = towers, sag = 8, top = towerH;
  const cable = (s) => {
    const pts = [];
    const seg = (xs, xe, y0, y1, mid) => { for (let i = 0; i <= 12; i++) { const u = i / 12; pts.push(V(xs + (xe - xs) * u, y0 + (y1 - y0) * u - mid * (1 - Math.pow(2 * u - 1, 2)) + 0, z + s * 3.6)); } };
    seg(xa, t1, deckY + 4, top, -1.5); seg(t1, t2, top, top, sag * 2.2); seg(t2, xb, top, deckY + 4, -1.5);
    for (let i = 0; i < pts.length - 1; i++) B.beam(pts[i], pts[i + 1], 0.55, O);
    for (let i = 0; i < pts.length; i += 2) if (pts[i].y > deckY + 3) B.beam(V(pts[i].x, deckY + 0.3, pts[i].z), pts[i], 0.14, '#f08060');
  };
  cable(-1); cable(1);
}
function wheelParts(R) {
  // SkyStar-style big wheel: rim + spokes + hanging gondolas, A-frame stand. Returns {static, spin, gondolas}
  const sb = new Batch();
  const hubH = R + 3;
  for (const dz of [-2.6, 2.6]) { sb.beam(V(-R * 0.62, 0, dz), V(0, hubH, dz), 0.9, COL.cream); sb.beam(V(R * 0.62, 0, dz), V(0, hubH, dz), 0.9, COL.cream); }
  sb.box(R * 1.5, 0.6, 7, 0, 0, 0, COL.pink); sb.cyl(1.2, 1.2, 5.6, 8, 0, hubH - 0.2, 0, COL.salmon, { rx: Math.PI / 2, y: 0 });
  const rb = new Batch();
  rb.add(new THREE.TorusGeometry(R, 0.7, 4, 36), COL.white, { sz: 1 });
  rb.add(new THREE.TorusGeometry(R * 0.62, 0.35, 4, 28), COL.cream, {});
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; rb.beam(V(0, 0, 0), V(Math.cos(a) * R, Math.sin(a) * R, 0), 0.3, COL.cream); }
  rb.add(new THREE.CylinderGeometry(1.6, 1.6, 2.2, 10), COL.pink, { rx: Math.PI / 2 });
  const gb = []; const cols = [COL.white, COL.pink, COL.salmon, COL.cream, COL.coral, '#f9d9a0'];
  for (let i = 0; i < 16; i++) { const g = new Batch(); g.box(2.2, 1.6, 2.4, 0, -2.4, 0, cols[i % cols.length]); g.box(2.4, 0.3, 2.6, 0, -0.8, 0, '#ffffff'); g.beam(V(0, -0.8, 0), V(0, 0, 0), 0.18, COL.cream); gb.push(g); }
  return { sb, rb, gb, hubH };
}
function coit(B, x, y, z, s = 1) {
  B.cyl(2.7 * s, 3.1 * s, 22 * s, 12, x, y, z, COL.cream); B.cyl(3.6 * s, 3.6 * s, 6 * s, 12, x, y + 22 * s, z, '#f3dccb');
  B.cyl(3.7 * s, 3.7 * s, 1.4 * s, 12, x, y + 25 * s, z, '#b48a86'); B.cyl(3.0 * s, 2.0 * s, 2.5 * s, 12, x, y + 28 * s, z, COL.cream); B.cyl(0.2 * s, 1.3 * s, 3 * s, 8, x, y + 30.5 * s, z, '#d9a08a');
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; B.box(0.7 * s, 3.4 * s, 0.4 * s, x + Math.cos(a) * 3.1 * s, y + 8 * s, z + Math.sin(a) * 3.1 * s, '#d9b8aa', { ry: -a }); }
}
function salesforce(B, x, y, z, h = 80, c1 = '#9db4cc') { B.add(new THREE.CylinderGeometry(3.8, 6.4, h, 10), c1, { x, y: y + h / 2, z }); B.ico(3.8, x, y + h, z, '#b6c8dc', { detail: 1, sy: 0.9 }); B.cyl(0.2, 0.5, 8, 5, x, y + h + 3, z, '#cfd8e2'); }
function transamerica(B, x, y, z, h = 66) { B.add(new THREE.ConeGeometry(6.5, h, 4), '#f0f0f4', { x, y: y + h / 2, z, ry: Math.PI / 4 }); B.box(2.2, h * 0.34, 3.4, x - 4.6, y, z, '#e2e2ea'); B.box(2.2, h * 0.34, 3.4, x + 4.6, y, z, '#e2e2ea'); B.cyl(0.1, 0.35, 8, 4, x, y + h, z, '#e8e8f0'); }
function ferry(mat) {
  const B = new Batch();
  B.box(15, 2.2, 4.6, 0, 0.2, 0, '#f8f0e8');
  { const bow = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(0, -2.3), new THREE.Vector2(0, 2.3), new THREE.Vector2(-5, 0)]), { depth: 2.2, bevelEnabled: false }); bow.rotateX(-Math.PI / 2); B.add(bow, '#f8f0e8', { x: -7.5, y: 0.2 }); }
  B.box(15.2, 0.5, 4.8, 0, 1.6, 0, '#d94a4a'); B.box(10, 1.7, 3.6, 0.5, 2.4, 0, '#ffffff'); B.box(8, 0.5, 3.8, 0.5, 3.9, 0, '#d9d2c8');
  B.box(5, 1.4, 3.0, 1, 4.4, 0, '#ffffff'); for (let i = 0; i < 6; i++) B.box(1, 0.7, 3.9, -3.2 + i * 1.5, 2.9, 0, '#2a3a5a'); B.cyl(0.7, 0.9, 3, 8, 3.5, 5.6, 0, '#e0453c'); B.cyl(0.75, 0.75, 0.5, 8, 3.5, 7.8, 0, '#2a2a30');
  return B.mesh(mat);
}

// character: a stylised low-poly guy in dark clothes (generic face: no likeness)
export function makeCharacter(mat) {
  const root = new THREE.Group(), parts = {};
  const mk = (geo, col) => { const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: col, flatShading: true })); m.castShadow = true; return m; };
  const pivot = (name, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parts[name] = g; return g; };
  const hips = pivot('hips', 0, 0.95, 0); root.add(hips);
  const torso = mk(new THREE.BoxGeometry(0.62, 0.78, 0.36), '#1f2230'); torso.position.y = 0.4; hips.add(torso);
  const shoulders = mk(new THREE.BoxGeometry(0.74, 0.22, 0.4), '#171924'); shoulders.position.y = 0.72; hips.add(shoulders);
  const headG = pivot('head', 0, 1.02, 0); hips.add(headG);
  const head = mk(new THREE.IcosahedronGeometry(0.25, 0), '#e8b490'); head.scale.set(1, 1.08, 1); headG.add(head);
  const hair = mk(new THREE.IcosahedronGeometry(0.27, 0), '#1a1412'); hair.position.set(0, 0.06, -0.03); hair.scale.set(1.0, 0.85, 1.0); headG.add(hair);
  for (const sx of [-0.09, 0.09]) { const e = mk(new THREE.BoxGeometry(0.045, 0.045, 0.02), '#241a1a'); e.position.set(sx, 0.02, 0.235); headG.add(e); }
  const arm = (side) => { const g = pivot('arm' + (side < 0 ? 'L' : 'R'), side * 0.42, 0.72, 0); const up = mk(new THREE.BoxGeometry(0.2, 0.6, 0.2), '#1f2230'); up.position.y = -0.3; g.add(up); const hand = mk(new THREE.IcosahedronGeometry(0.11, 0), '#e8b490'); hand.position.y = -0.64; g.add(hand); hips.add(g); };
  arm(-1); arm(1);
  const leg = (side) => { const g = pivot('leg' + (side < 0 ? 'L' : 'R'), side * 0.17, 0, 0); const th = mk(new THREE.BoxGeometry(0.27, 0.5, 0.3), '#2b2d3a'); th.position.y = -0.25; g.add(th);
    const kn = pivot('knee' + (side < 0 ? 'L' : 'R'), 0, -0.5, 0); g.add(kn); const sh = mk(new THREE.BoxGeometry(0.25, 0.5, 0.27), '#2b2d3a'); sh.position.y = -0.25; kn.add(sh);
    const shoe = mk(new THREE.BoxGeometry(0.28, 0.14, 0.42), '#f2ece4'); shoe.position.set(0, -0.54, 0.07); kn.add(shoe); hips.add(g); };
  leg(-1); leg(1);
  root.userData.parts = parts;
  return root;
}
export function poseCharacter(ch, mode, t) {
  const p = ch.userData.parts, sw = Math.sin(t * 1.1);
  const set = (n, x = 0, y = 0, z = 0) => p[n].rotation.set(x, y, z);
  ch.rotation.x = 0; p.hips.position.set(0, 0.95, 0);
  if (mode === 'stand') { set('armL', 0.0, 0, 0.12 + sw * 0.02); set('armR', 0, 0, -0.12 - sw * 0.02); set('legL'); set('legR'); set('kneeL'); set('kneeR'); set('head', 0.02, Math.sin(t * 0.4) * 0.08, 0); p.hips.position.y = 0.95 + Math.sin(t * 1.3) * 0.006; }
  else if (mode === 'ride') { p.hips.position.set(0, 1.0, -0.3); set('legL', -1.25, 0, 0.1); set('legR', -1.25, 0, -0.1); set('kneeL', 1.2); set('kneeR', 1.2); set('armL', -1.15, 0, 0.12); set('armR', -1.15, 0, -0.12); set('head', 0.0, sw * 0.04, 0); }
  else if (mode === 'fall') { ch.rotation.x = -Math.PI / 2 + 0.25; set('armL', 0, 0, 1.45 + Math.sin(t * 5) * 0.08); set('armR', 0, 0, -1.45 - Math.sin(t * 5) * 0.08); set('legL', 0.1, 0, 0.35); set('legR', 0.1, 0, -0.35); set('kneeL', 0.2); set('kneeR', 0.2); set('head', -0.5, 0, 0); }
}
export function makeScooter(color) {
  const g = new THREE.Group(), L = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
  const add = (geo, c, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, L(c)); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; g.add(m); return m; };
  add(new THREE.BoxGeometry(0.62, 0.16, 1.5), color, 0, 0.36, -0.15);                 // floor
  add(new THREE.BoxGeometry(0.66, 0.5, 0.8), color, 0, 0.62, 0.75);                    // rear body
  add(new THREE.IcosahedronGeometry(0.36, 0), color, 0, 0.64, 1.12).scale.set(1, 0.9, 1.2);
  add(new THREE.BoxGeometry(0.6, 0.95, 0.14), color, 0, 0.82, -0.82, -0.28);          // front shield
  add(new THREE.BoxGeometry(0.46, 0.16, 0.7), '#4a2a2a', 0, 0.95, 0.62);               // seat
  add(new THREE.BoxGeometry(0.9, 0.07, 0.07), '#2a2a30', 0, 1.34, -0.95);              // handlebars
  add(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 8), '#fff2c0', 0, 1.16, -1.06, Math.PI / 2);   // headlight
  for (const z of [-1.05, 0.95]) { const w = add(new THREE.CylinderGeometry(0.31, 0.31, 0.16, 12), '#26262e', 0, 0.31, z); w.rotation.z = Math.PI / 2; const h = add(new THREE.CylinderGeometry(0.15, 0.15, 0.2, 8), '#f2ece4', 0, 0.31, z); h.rotation.z = Math.PI / 2; g.userData['w' + (z < 0 ? 'F' : 'R')] = [w, h]; }
  return g;
}

// ---------- chunky 3D block letters (5x7 grid, rounded cells) ----------
const GLYPH = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'], B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'], U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'], M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'], G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'], N: ['10001', '11001', '10101', '10101', '10011', '10001', '10001'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'], H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001']
};
export function blockLetters(lines, cell = 1.5, color = COL.deepPink, depth = 3.2) {
  const s = new THREE.Shape(), r = 0.2, a = 0.5 - 0.06; // rounded square
  const R = cell * 0.5 * 1.0, rr = R * 0.28;
  s.moveTo(-R + rr, -R); s.lineTo(R - rr, -R); s.quadraticCurveTo(R, -R, R, -R + rr); s.lineTo(R, R - rr); s.quadraticCurveTo(R, R, R - rr, R); s.lineTo(-R + rr, R); s.quadraticCurveTo(-R, R, -R, R - rr); s.lineTo(-R, -R + rr); s.quadraticCurveTo(-R, -R, -R + rr, -R);
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: cell * 0.03, bevelThickness: cell * 0.12, bevelSegments: 1, curveSegments: 2 });
  geo.translate(0, 0, -depth / 2);
  const cells = []; const pitch = cell * 6.1, lineH = cell * 8.4;
  lines.forEach((text, li) => {
    const chars = [...text]; const width = chars.reduce((w, ch) => w + (ch === ' ' ? cell * 3 : pitch), 0) - cell;
    let x = -width / 2;
    for (const ch of chars) {
      if (ch === ' ') { x += cell * 3; continue; }
      const rows = GLYPH[ch];
      rows.forEach((row, ry) => [...row].forEach((v, cx) => { if (v === '1') cells.push([x + cx * cell + cell / 2, (lines.length - 1 - li) * lineH + (6 - ry) * cell + cell / 2]); }));
      x += pitch;
    }
  });
  const mat = new THREE.MeshLambertMaterial({ color, flatShading: true });
  const im = new THREE.InstancedMesh(geo, mat, cells.length), m4 = new THREE.Matrix4();
  cells.forEach(([x, y], i) => { m4.makeTranslation(x, y, 0); im.setMatrixAt(i, m4); });
  im.castShadow = true; im.receiveShadow = true;
  const w = Math.max(...lines.map((t) => [...t].reduce((a, ch) => a + (ch === ' ' ? cell * 3 : pitch), 0) - cell)), h = (lines.length - 1) * lineH + 7 * cell;
  im.userData = { w, h }; return im;
}

// ---------- cards for the gallery: canvas "project images" (art only, text is in HTML) ----------
function cardTexture(kind, no) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const g = c.getContext('2d');
  const pal = { 1: ['#ff8fa3', '#ffd0a8', '#e0245e'], 2: ['#8cc4ff', '#ffe0ee', '#3f6ad6'], 3: ['#ffd36e', '#ff9ab0', '#ef6a3a'], 0: ['#f6b4c0', '#ffe9dc', '#e58f93'] }[kind];
  const gr = g.createLinearGradient(0, 0, 0, 1024); gr.addColorStop(0, pal[0]); gr.addColorStop(1, pal[1]); g.fillStyle = gr; g.fillRect(0, 0, 512, 1024);
  g.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(80 + i * 62, 760 + (i % 2) * 70, 70 + (i % 3) * 20, 0, 7); g.fill(); }
  g.fillStyle = pal[2]; g.globalAlpha = 0.9; g.beginPath(); g.moveTo(0, 1024); g.lineTo(0, 640); g.lineTo(170, 520); g.lineTo(320, 640); g.lineTo(512, 470); g.lineTo(512, 1024); g.fill(); g.globalAlpha = 1;
  g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(256, 470, 120, 0, 7); g.fill(); g.fillStyle = pal[2]; g.beginPath(); g.arc(256, 470, 70, 0, 7); g.fill();
  if (no) { g.fillStyle = '#ffffff'; g.font = '900 150px Inter, Arial, sans-serif'; g.textAlign = 'center'; g.fillText(no, 256, 190); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ---------- the sets ----------
export function buildWorld({ mobile = false } = {}) {
  const root = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const waterMat = new THREE.MeshLambertMaterial({ color: COL.water, flatShading: true });
  const sets = {}, dyn = { wheels: [], ferries: [], clouds: [], cardMeshes: [] };
  let idx = 0;
  const newSet = (name) => { const g = new THREE.Group(); g.position.x = idx++ * SET_SPACING; g.name = name; g.visible = false; root.add(g); sets[name] = g; return g; };
  const R = rnd(7);
  const addWheel = (set, x, z, Rr, rotY = 0) => {
    const wp = wheelParts(Rr), grp = new THREE.Group(); grp.position.set(x, 0, z); grp.rotation.y = rotY;
    grp.add(wp.sb.mesh(mat)); const spin = new THREE.Group(); spin.position.y = wp.hubH; spin.add(wp.rb.mesh(mat)); grp.add(spin);
    const gondolas = wp.gb.map((b, i) => { const gm = b.mesh(mat); const a = (i / 16) * Math.PI * 2; gm.position.set(Math.cos(a) * Rr, Math.sin(a) * Rr, 0); spin.add(gm); return gm; });
    set.add(grp); dyn.wheels.push({ spin, gondolas, speed: 0.045 });
  };
  const sea = (set, y = 0, size = 3000) => { const w = new THREE.Mesh(new THREE.PlaneGeometry(size, size, 1, 1), waterMat); w.rotation.x = -Math.PI / 2; w.position.y = y; w.receiveShadow = true; set.add(w); return w; };
  const sunPath = (set, x, z, len) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(40, len), new THREE.MeshBasicMaterial({ color: '#ffb36a', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.08, z); set.add(m); };
  const cloudsFor = (set, n, ymin, ymax, spread, zmin, zmax, color, seed = 3, avoid = 0) => { const r = rnd(seed), B = new Batch(); for (let i = 0; i < n; i++) { let x = (r() - 0.5) * spread; if (avoid && Math.abs(x) < avoid) x = Math.sign(x || 1) * (avoid + r() * 60); cloud(B, x, ymin + r() * (ymax - ymin), zmin + r() * (zmax - zmin), 10 + r() * 18, color, r); } const m = B.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: new THREE.Color(color).multiplyScalar(0.28) }), false); set.add(m); return m; };

  // 0 HERO: pink terrace over the Bay, Golden Gate centre-left, wheel behind it
  { const s = newSet('hero'), B = new Batch(), r = rnd(11);
    B.cyl(9.4, 9.4, 10, 28, 0, 0, 2, COL.pink); B.cyl(9.9, 9.9, 0.7, 28, 0, 9.3, 2, '#fbd0cf'); B.cyl(9.1, 9.1, 0.2, 28, 0, 9.98, 2, '#f7b3b6'); B.cyl(11, 11, 0.5, 28, 0, 8.4, 2, '#e2646f');
    for (let i = 0; i < 26; i++) { const a = (-0.62 + (i / 25) * 1.24) * Math.PI - Math.PI / 2; const x = Math.cos(a) * 9.1, z = 2 + Math.sin(a) * 9.1; if (z < 2 + 2) B.box(1.0, 1.0, 0.7, x, 10.0, z, '#fbd0cf', { ry: -a - Math.PI / 2 }); }
    for (const [x, z] of [[-7.5, 5], [7.6, 4.5], [-6, -4.5], [6.2, -4.2]]) tree(B, x, 10, z, 0.95, r);
    B.box(2.4, 0.6, 1.2, -4.5, 10, 7, '#e2646f'); B.box(2.4, 0.6, 1.2, 4.5, 10, 7, '#e2646f');
    goldenGate(B, -330, 70, [-190, -40], 20, 62, -135);
    for (const [x, z, sx, h] of [[-390, -140, 120, 38], [-300, -250, 150, 30], [150, -140, 140, 44], [230, -260, 160, 36], [-80, -330, 220, 22]]) B.ico(1, x, 0, z, COL.hill, { detail: 1, sx, sy: h, sz: sx * 0.7 });
    for (let i = 0; i < 40; i++) tree(B, -330 + r() * 120 - 40, 14 + r() * 8, -150 - r() * 120, 2.2, r);
    transamerica(B, 120, 26, -130, 70); salesforce(B, 160, 26, -150, 92);
    for (let i = 0; i < 12; i++) block(B, 70 + r() * 150, 24, -120 - r() * 60, 8 + r() * 8, 14 + r() * 26, 8 + r() * 6, ['#f4a09a', '#f7c4a8', '#ee9aa8', '#f08a84'][(r() * 4) | 0], 2, '#7a6a88');
    B.box(8, 0.8, 70, 26, 1.5, -40, '#c88a7a'); for (let i = 0; i < 9; i++) B.box(0.7, 3, 0.7, 22 + (i % 2) * 8, -0.5, -8 - i * 7.5, '#6a4a44');
    s.add(B.mesh(mat)); sea(s); sunPath(s, -110, -240, 400);
    addWheel(s, -50, -255, 34, 0.2); 
    const f = ferry(mat); f.position.set(-60, 1, -58); s.add(f); dyn.ferries.push({ m: f, x0: -170, x1: 120, speed: 2.0 });
    cloudsFor(s, 8, 70, 130, 700, -520, -200, COL.dusty, 5); }

  // 1 STREET: pink road between Victorians and lattice towers, wheel ahead
  { const s = newSet('street'), B = new Batch(), r = rnd(21), len = 760;
    B.box(16, 0.3, len, 0, -0.15, -len / 2 + 80, COL.road); for (const sx of [-1, 1]) B.box(7, 0.5, len, sx * 11.5, -0.1, -len / 2 + 80, COL.dusty);
    for (let z = 60; z > -len + 80; z -= 8) B.box(0.4, 0.34, 3.6, 0, 0.0, z, '#ffe9e6'); for (const sx of [-1, 1]) B.box(0.3, 0.36, len, sx * 7.4, 0.0, -len / 2 + 80, '#ffffff');
    for (let z = 70; z > -len + 80; z -= 9.5) for (const sx of [-1, 1]) {
      const k = r(), col = ['#f4a09a', '#f08a84', '#f7c4a8', '#ee9aa8', '#f6d9c4', '#e8786f'][(r() * 6) | 0];
      if (k < 0.7) victorian(B, sx * 19.5, 0, z, 5.4 + r() * 0.8, 9 + ((r() * 3) | 0) * 3.2, col, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
      else block(B, sx * 21, 0, z, 9, 14 + r() * 14, 8.5, col, 3, '#8a6a88');
      if (r() < 0.55) tree(B, sx * 14.2, 0.2, z + 4, 0.9, r);
    }
    for (let z = 30; z > -len + 120; z -= 70) for (const sx of [-1, 1]) lattice(B, sx * 12.6, z, 34 + (r() * 6));
    for (let z = 60; z > -len + 80; z -= 28) for (const sx of [-1, 1]) { B.cyl(0.1, 0.14, 4.4, 5, sx * 9.2, 0, z, '#8a5a60'); B.ico(0.3, sx * 9.2, 4.6, z, '#fff2c0', { detail: 0 }); }
    s.add(B.mesh(mat));
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshLambertMaterial({ color: '#f1b0a4' })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.4; ground.receiveShadow = true; s.add(ground);
    addWheel(s, 0, -len + 20, 42, 0);
    cloudsFor(s, 12, 80, 150, 900, -800, -100, COL.dusty, 9); }

  // 2 PLAZA: dusty-pink plaza, salmon buildings, trees, billboard
  { const s = newSet('plaza'), B = new Batch(), r = rnd(31);
    B.cyl(150, 150, 0.4, 40, 0, -0.4, 0, COL.plaza); B.cyl(66, 66, 0.2, 40, 0, 0, -4, '#f4c2bc'); B.cyl(46, 46, 0.2, 40, 0, 0.2, -4, '#ee9ca2');
    for (let i = 0; i < 26; i++) { const x = -78 + i * 6.2; const k = r(); if (k < 0.5) victorian(B, x, 0, -58 - r() * 4, 5.6, 10 + ((r() * 3) | 0) * 3.2, ['#f4a09a', '#f08a84', '#f7c4a8', '#ee9aa8', '#e8786f'][(r() * 5) | 0], 0); else block(B, x, 0, -62, 9, 14 + r() * 22, 8, ['#f4a09a', '#ee8a82', '#f2b0a0'][(r() * 3) | 0], 3, '#8a6a88'); }
    for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) block(B, sx * (84 + i * 1.5), 0, 20 - i * 22, 9, 16 + r() * 20, 14, '#f4a09a', 3, '#8a6a88');
    for (let i = 0; i < 40; i++) { const a = r() * Math.PI * 2, rad = 40 + r() * 42; if (Math.abs(Math.cos(a) * rad) < 38 && Math.sin(a) * rad < 30 && Math.sin(a) * rad > -50) continue; tree(B, Math.cos(a) * rad, 0, Math.sin(a) * rad - 4, 1.4, r); }
    for (let i = 0; i < 8; i++) { const x = -42 + i * 12; B.cyl(0.12, 0.16, 5.4, 5, x, 0, 18, '#8a5a60'); B.ico(0.4, x, 5.6, 18, '#fff2c0', { detail: 0 }); }
    lattice(B, -64, -30, 40); lattice(B, 64, -30, 40);
    // dark billboard wall
    B.box(40, 16.5, 1.2, 0, 0.0, -34, '#2a1f2c'); B.box(41.6, 0.8, 1.6, 0, 16.5, -34, COL.pink); B.box(1.4, 3, 1.4, -17, -0.1, -34.1, '#1a1220'); B.box(1.4, 3, 1.4, 17, -0.1, -34.1, '#1a1220');
    for (let i = 0; i < 22; i++) { const wlen = 6 + r() * 20; B.box(wlen, 0.22, 0.12, -17 + wlen / 2 + r() * (34 - wlen), 4 + i * 0.52, -33.3, '#ffffff'); }
    s.add(B.mesh(mat));
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshLambertMaterial({ color: '#f1b0a4' })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.5; s.add(ground);
    const lt = blockLetters(['ABOUT', 'ME'], 1.5, COL.deepPink, 3.4); lt.position.set(0, 0.4, 0); s.add(lt); s.userData.letters = lt;
    cloudsFor(s, 10, 70, 140, 900, -700, -200, COL.dusty, 13); }

  // 3 SKY: bridge tower top, brown triangular arch, pink clouds (up) then blue sky + white clouds (fall)
  { const s = newSet('sky'), B = new Batch(), r = rnd(41);
    for (const sg of [-1, 1]) B.box(4, 90, 4, 0, -50, sg * 6, COL.orange);
    for (const f of [-18, -2, 14, 28, 38]) B.box(3.4, 3.2, 16, 0, f, 0, COL.orange); B.box(5.4, 2.4, 17, 0, 41, 0, '#d9503a');
    for (const sg of [-1, 1]) for (let i = 0; i < 20; i++) { const x0 = sg * i * 8, x1 = sg * (i + 1) * 8, f = (x) => 41 - 41 * Math.pow(Math.abs(x) / 160, 1.8) * 0.9 - 0 ; for (const zz of [-6, 6]) B.beam(V(x0, f(x0), zz), V(x1, f(x1), zz), 0.7, COL.orange); }
    s.add(B.mesh(mat));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(26, 2.4, 3, 3), new THREE.MeshLambertMaterial({ color: COL.brown, flatShading: true })); ring.position.set(46, 70, -90); ring.rotation.z = Math.PI / 6; ring.castShadow = true; s.add(ring);
    cloudsFor(s, 46, -30, 6, 500, -220, 80, '#f4a6b8', 51);
    cloudsFor(s, 34, 40, 190, 700, -300, 140, '#ffffff', 61, 46);
    s.userData.fallClouds = true;
    s.userData.faller = true; }

  // 4 GALLERY: cards floating over pink clouds
  { const s = newSet('gallery'), r = rnd(51);
    cloudsFor(s, 60, -14, -2, 520, -150, 70, '#f4a6b8', 71); cloudsFor(s, 30, -18, -6, 520, -130, 40, '#ffffff', 72);
    const kinds = [0, 1, 2, 3, 0], nos = ['', '01', '02', '03', ''];
    kinds.forEach((k, i) => {
      const grp = new THREE.Group(); grp.position.set((i - 2) * 13.5, 9 + Math.sin(i * 1.7) * 0.6, -(i === 2 ? 2 : 0));
      const frame = new THREE.Mesh(new THREE.BoxGeometry(7.6, 14.8, 0.7), new THREE.MeshLambertMaterial({ color: '#fff4ee', flatShading: true })); frame.castShadow = true; grp.add(frame);
      const art = new THREE.Mesh(new THREE.PlaneGeometry(7, 14.2), new THREE.MeshBasicMaterial({ map: cardTexture(k, nos[i]) })); art.position.z = 0.37; grp.add(art);
      s.add(grp); dyn.cardMeshes.push(grp);
    }); }

  // 5 STOPS: Painted Ladies on the hill, boardwalk, pier, ferry, Coit Tower, skyline
  { const s = newSet('stops'), B = new Batch(), r = rnd(61);
    B.box(10, 0.5, 300, 0, 0, -40, COL.road); B.box(2.4, 0.9, 300, 6, 0, -40, '#fbd0cf');
    for (let i = 0; i < 30; i++) B.box(0.5, 2.6, 0.5, 7.6, -0.2, 90 - i * 10, '#6a4a44');
    B.add(new THREE.BoxGeometry(30.6, 1, 340), COL.hill, { x: -15, y: 2.6, z: -40, rz: -0.197 }); B.box(160, 1, 340, -110, 5.5, -40, COL.hill); B.box(18, 0.4, 340, -42, 6.45, -40, '#f1b0a4');
    const cols = ['#f4a09a', '#ee9aa8', '#f7c4a8', '#f08a84', '#f6d9c4', '#e8786f'];
    for (let i = 0; i < 6; i++) victorian(B, -50, 6.5, 20 - i * 14, 6.4, 13 + (i % 3) * 2, cols[i], Math.PI / 2);
    for (let i = 0; i < 14; i++) tree(B, -26 - r() * 5, 4.2, 100 - i * 18, 1.8, r);
    coit(B, -110, 6, -130, 1.3); transamerica(B, -150, 6, -220, 80); salesforce(B, -190, 6, -240, 110);
    for (let i = 0; i < 16; i++) block(B, -150 - r() * 150, 6, -170 - r() * 120, 10 + r() * 8, 16 + r() * 30, 10, cols[(r() * 6) | 0], 2, '#7a6a88');
    B.box(16, 0.8, 120, 36, 0.8, -30, '#c88a7a'); for (let i = 0; i < 11; i++) for (const sx of [-1, 1]) B.box(0.8, 3.4, 0.8, 36 + sx * 7, -0.7, 20 - i * 10, '#6a4a44');
    for (let i = 0; i < 6; i++) B.box(1, 3.2, 1, 36 + (i % 2 ? 6 : -6), 1.6, 20 - i * 18, '#fff2c0');
    s.add(B.mesh(mat)); sea(s, -0.4); sunPath(s, 60, -300, 600);
    const f = ferry(mat); f.rotation.y = Math.PI / 2; f.position.set(80, 0.6, 0); s.add(f); dyn.ferries.push({ m: f, z0: 160, z1: -260, speed: 1.8, axis: 'z' });
    cloudsFor(s, 8, 70, 130, 800, -400, 0, COL.dusty, 81); }

  // 6 CONTACT: daytime SF: grey-blue buildings, Coit Tower, Salesforce Tower on the right
  { const s = newSet('contact'), B = new Batch(), r = rnd(71);
    B.cyl(150, 150, 0.4, 36, 0, -0.4, 14, '#c9d4e0'); B.cyl(60, 60, 0.2, 36, 0, 0, 14, '#aebccc');
    const greys = ['#8fa3b8', '#a9b8c8', '#7e92a8', '#9fb0c4', '#b4c2d2', '#6f84a0'];
    for (let i = 0; i < 40; i++) { const x = -150 + i * 7.6 + (r() - 0.5) * 3, z = -70 - r() * 90, h = 14 + r() * 50 * (1 - Math.abs(x) / 240); block(B, x, 0, z, 6 + r() * 6, h, 8, greys[(r() * 6) | 0], 5, '#44587a'); }
    for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) block(B, sx * (62 + i * 14), 0, 4 - i * 12, 10, 14 + r() * 22, 10, greys[(r() * 6) | 0], 5, '#44587a');
    coit(B, -48, 0, -100, 1.5); salesforce(B, 62, 0, -92, 120, '#8aa4c0'); transamerica(B, 24, 0, -100, 80);
    for (let i = 0; i < 24; i++) { const a = r() * Math.PI * 2, rad = 50 + r() * 60; tree(B, Math.cos(a) * rad, 0, Math.sin(a) * rad * 0.6 + 4, 1.3, r); }
    s.add(B.mesh(mat)); 
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshLambertMaterial({ color: '#c3cfdc' })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.5; s.add(ground);
    const lt = blockLetters(['GET IN', 'TOUCH'], 1.5, COL.deepPink, 3.4); lt.position.set(0, 0.4, 0); s.add(lt); s.userData.letters = lt;
    cloudsFor(s, 10, 90, 160, 900, -500, -150, '#ffffff', 91); }

  return { root, sets, dyn, mat };
}
