// A calm 3D backdrop: a slowly breathing topographic "contour map" in navy on warm paper.
// Seven small markers (one per section) sit along a thin path; scrolling the page glides the camera along it.
// It is decorative only: every word on the site is plain HTML above this canvas.
import * as THREE from 'three';

const PAPER = 0xf6f3ee, NAVY = 0x1f3a5f;
const STEP = 60;                                   // distance between stops along -z
const MX = [0, -16, 15, -12, 17, -8, 6];           // x position of each stop's marker (gentle S-curve)

// Terrain height. The same formula runs in the vertex shader (see below) so markers sit exactly on the ground.
const terr = (x, z) => 5.0 * Math.sin(x * 0.035 + 1.3) * Math.cos(z * 0.03 + 0.4) + 3.0 * Math.sin(x * 0.07 + z * 0.05) + 1.2 * Math.sin(z * 0.13 + x * 0.09 + 2.0);

export function createScene(host, { reduced = false, mobile = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: !mobile });
  renderer.setClearColor(PAPER, 1);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.6));
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 900);

  // ---- terrain drawn as contour lines (a shader: lines appear where the height crosses a whole number) ----
  const seg = mobile ? 150 : 250;
  const geo = new THREE.PlaneGeometry(760, 760, seg, seg); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uMotion: { value: reduced ? 0 : 1 }, uPaper: { value: new THREE.Color(PAPER) }, uInk: { value: new THREE.Color(NAVY) } },
    vertexShader: `
      uniform float uTime, uMotion; varying float vH, vDist;
      float terr(vec2 p){ return 5.0*sin(p.x*0.035+1.3)*cos(p.y*0.03+0.4) + 3.0*sin(p.x*0.07+p.y*0.05) + 1.2*sin(p.y*0.13+p.x*0.09+2.0); }
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        float h = terr(w.xz) + uMotion * 0.5 * sin(w.x*0.1 + w.z*0.08 + uTime*0.4);   // a very slow "breathing"
        w.y = h; vH = h;
        vec4 mv = viewMatrix * w; vDist = length(mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uPaper, uInk; varying float vH, vDist;
      void main(){
        float v = vH * 0.6;                                   // one line per 1/0.6 height units
        float w = fwidth(v);
        float line = 1.0 - smoothstep(0.0, w * 1.5, abs(fract(v - 0.5) - 0.5));
        float v5 = v / 5.0, w5 = fwidth(v5);
        float major = 1.0 - smoothstep(0.0, w5 * 2.2, abs(fract(v5 - 0.5) - 0.5));   // every 5th line is a bit stronger
        float calm = 1.0 - smoothstep(0.25, 0.7, w);          // drop lines that get too dense far away (no shimmer)
        float near = 1.0 - smoothstep(60.0, 230.0, vDist);    // fade into the paper colour at the horizon
        float a = (line * 0.24 + major * 0.26) * calm * near;
        vec3 base = uPaper * (0.975 + 0.025 * clamp(vH / 9.0, -1.0, 1.0));
        gl_FragColor = vec4(mix(uPaper, mix(base, uInk, a), near), 1.0);
      }`
  });
  const ground = new THREE.Mesh(geo, mat); ground.position.set(0, 0, -200); ground.frustumCulled = false; scene.add(ground);

  // ---- the path and the section markers ----
  const stopPts = MX.map((x, i) => new THREE.Vector3(x, terr(x, -STEP * i), -STEP * i));
  const pathPts = new THREE.CatmullRomCurve3(stopPts.map((p) => new THREE.Vector3(p.x, p.y + 0.4, p.z))).getPoints(220).map((p) => { p.y = terr(p.x, p.z) + 0.35; return p; });
  const pathLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pathPts), new THREE.LineBasicMaterial({ color: NAVY, transparent: true, opacity: 0.55 }));
  scene.add(pathLine);

  const inkMat = () => new THREE.MeshBasicMaterial({ color: NAVY, transparent: true, opacity: 0.9 });
  const markers = stopPts.map((p, i) => {
    const g = new THREE.Group(); g.position.copy(p);
    const s = 1;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 7 * s, 6), inkMat()); pole.position.y = 3.5 * s;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3 * s, 0.07, 8, 120), inkMat()); ring.position.y = 8 * s;
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.7 * s, 0.05, 8, 80), inkMat()); ring2.position.y = 8 * s; ring2.rotation.x = Math.PI / 2.2;
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.35 * s, 16, 12), inkMat()); dot.position.y = 8 * s;
    g.add(pole, ring, ring2, dot); scene.add(g);
    return { g, ring, ring2, mats: [pole.material, ring.material, ring2.material, dot.material] };
  });

  // ---- camera rail: positions and look-at points, smoothly interpolated by scroll ----
  let sideLook = 1, portrait = false;                                  // look a little left of each marker so it sits right of the text
  let posCurve, lookCurve;
  function buildRail() {
    posCurve = new THREE.CatmullRomCurve3(stopPts.map((p) => new THREE.Vector3(p.x - 4 * sideLook, 17, p.z + 28)));
    lookCurve = new THREE.CatmullRomCurve3(stopPts.map((p) => new THREE.Vector3(p.x - 10 * sideLook, portrait ? p.y - 9 : p.y + 2, p.z - 8)));
  }
  buildRail();

  let target = 0, cur = 0, running = false, last = 0, time = 0, raf = 0;
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  const onMove = (e) => { pointer.x = (e.clientX / innerWidth) * 2 - 1; pointer.y = (e.clientY / innerHeight) * 2 - 1; };
  if (!mobile && !reduced) addEventListener('pointermove', onMove, { passive: true });

  const tmpP = new THREE.Vector3(), tmpL = new THREE.Vector3();
  function frame(dt) {
    time += dt;
    cur = reduced ? target : cur + (target - cur) * (1 - Math.exp(-3.2 * dt));      // ease toward the scroll position
    const t = Math.min(1, Math.max(0, cur / (MX.length - 1)));
    posCurve.getPoint(t, tmpP); lookCurve.getPoint(t, tmpL);
    pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-2.5 * dt)); pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-2.5 * dt));
    const sway = reduced ? 0 : Math.sin(time * 0.35) * 0.35;
    camera.position.set(tmpP.x + pointer.sx * 1.4 + sway, tmpP.y - pointer.sy * 0.8, tmpP.z);
    camera.lookAt(tmpL);
    mat.uniforms.uTime.value = time;
    markers.forEach((m, i) => {
      if (!reduced) { m.ring.rotation.y += dt * 0.25; m.ring2.rotation.z += dt * 0.35; }
      const d = m.g.position.distanceTo(camera.position);
      const o = Math.max(0, Math.min(1, (200 - d) / 110)) * (Math.abs(cur - i) < 0.6 ? 1 : 0.75);
      m.mats.forEach((mm) => { mm.opacity = 0.9 * o; });
      m.g.visible = o > 0.02;
    });
    renderer.render(scene, camera);
  }
  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    frame(dt); raf = requestAnimationFrame(loop);
  }

  return {
    setProgress(u) { target = u; if (!running) frame(0.016); },
    start() { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(loop); },
    stop() { running = false; cancelAnimationFrame(raf); },
    resize(w, h) {
      renderer.setSize(w, h); camera.aspect = w / h; camera.fov = w / h < 0.8 ? 62 : 50; camera.updateProjectionMatrix();
      const s = w / h > 1.1 ? 1 : 0, pt = w / h < 0.9; if (s !== sideLook || pt !== portrait) { sideLook = s; portrait = pt; buildRail(); }
      if (!running) frame(0.016);
    },
    jump(u) { cur = target = u; },
    el: renderer.domElement,
    lost(cb) { renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cb(); }); }
  };
}
