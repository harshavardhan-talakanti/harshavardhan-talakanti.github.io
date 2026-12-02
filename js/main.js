// Main controller: decides 3D vs simple mode, runs the loader, the camera "director",
// the stop-by-stop journey, the HTML overlays, controls and sound toggle.
//
// How it fits together (see README for the plain-words version):
//   world.js  builds the 3D scene.      audio.js  makes the sound effects.
//   This file moves the camera between STOPS and shows the matching HTML section on top.

import * as audio from './audio.js';

const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

// The journey, in order. "id" matches the HTML section id.
const STOPS = [
  { id: 'hero', name: 'Welcome' }, { id: 'about', name: 'About' }, { id: 'skills', name: 'Skills' },
  { id: 'projects', name: 'Projects' }, { id: 'experience', name: 'Experience' },
  { id: 'education', name: 'Education' }, { id: 'contact', name: 'Contact' }
];

// ---------- simple version helpers ----------
function goSimple(message) {
  root.classList.remove('world3d'); root.classList.add('simple');
  $$('.stop').forEach((s) => s.removeAttribute('inert'));
  $('#skipLink').textContent = 'Skip to content';
  if (message) $('#simpleNote').firstChild.textContent = message + ' ';
  if (stopLoop) stopLoop();
}
let stopLoop = null;

// "Skip to simple version" link
$('#skipLink').addEventListener('click', (e) => {
  if (root.classList.contains('world3d')) { e.preventDefault(); goSimple(); $('#simple-main').focus({ preventScroll: true }); window.scrollTo(0, 0); }
});
// "Try the 3D world" button inside the simple version (reloads with ?3d so reduced motion is overridden on purpose)
$('#to3d').addEventListener('click', () => { location.href = location.pathname + '?3d'; });

// ---------- sound button (works in both modes; OFF by default) ----------
const soundBtn = $('#soundBtn');
function renderSound() {
  const on = audio.isOn();
  soundBtn.setAttribute('aria-pressed', String(on));
  soundBtn.setAttribute('aria-label', on ? 'Sound effects: on. Press to mute.' : 'Sound effects: off. Press to turn on.');
  $('#soundText').textContent = on ? 'Sound on' : 'Sound off';
  soundBtn.classList.toggle('is-on', on);
}
soundBtn.addEventListener('click', () => { audio.setEnabled(!audio.isOn()); renderSound(); });
renderSound();

if (root.classList.contains('world3d')) start3D().catch((err) => { console.error(err); goSimple('The 3D world could not start on this device, so here is the simple version.'); });

async function start3D() {
  // Load Three.js and the world only now (dynamic import) so a failure falls back to the simple page
  const [THREE, { createWorld }] = await Promise.all([import('three'), import('./world.js')]);

  // ---------- renderer + camera ----------
  const host = $('#canvasHost');
  const mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 700;
  const renderer = new THREE.WebGLRenderer({ antialias: !mobile, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.4 : 1.75));
  host.appendChild(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); goSimple('The 3D view was interrupted, so here is the simple version.'); });

  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 1600);
  const { world, steps } = createWorld();

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.9 ? 68 : 55;       // wider view on portrait phones
    camera.updateProjectionMatrix();
    skillList.classList.toggle('stack', camera.aspect < 0.9);
  }
  const skillList = $('#skillList');
  addEventListener('resize', resize);
  resize();

  // ---------- state of the character ----------
  // S describes where the rider is and what they're doing. Each stop's enter() sets it.
  const S = { x: 0, z: 0, rider: true, walking: false, riding: false, speed: 0, wheel: 0, hop: 0 };
  let time = 0;

  function mount(x, z) {               // character stands on the scooter
    S.rider = true; S.walking = false; S.riding = false; S.speed = 0; S.x = x; S.z = z;
    world.scooter.group.add(world.char.group);
    world.char.group.position.set(0, 0.23, 0.12); world.char.group.rotation.set(0, 0, 0);
    world.scooter.group.rotation.y = 0;
  }
  function parkAndWalk() {             // scooter parked, character walks toward the tower
    S.rider = false; S.walking = true; S.riding = false; S.x = 0.4; S.z = -3.6;
    world.scooter.group.position.set(-1.6, 0, -8); world.scooter.group.rotation.y = 0.5;
    world.char.group.parent.remove(world.char.group);
    world.scooter.group.parent.add(world.char.group);
    world.char.group.rotation.set(0, 0, 0);
  }

  // ---------- skill labels that float in the world during the ride ----------
  const labels = $$('li', skillList).map((li, i) => ({
    li, on: false,
    anchor: new THREE.Vector3(i % 2 ? 5.6 : -4.4, 3.5 + (i % 3) * 0.5, -46 - i * 8.6)   // alternate left/right of the road
  }));
  function resetLabels() {
    skillList.classList.remove('summary');
    labels.forEach((l) => { l.on = false; l.li.classList.remove('on', 'recent'); l.li.style.opacity = ''; l.li.style.transform = ''; });
  }
  function showSummary() { skillList.classList.add('summary'); labels.forEach((l) => { l.li.style.opacity = ''; l.li.style.transform = ''; l.li.classList.add('on'); }); }

  // ---------- what each stop does with the character and the camera ----------
  const galleryEl = $('#gallery');
  let galProg = 0;                                    // 0..1: how far the gallery is scrolled (drives camera parallax)
  const stopDefs = {
    // enter() = set up the character. cam(p) = where the camera should be; p is the point to follow.
    intro:      { enter() { mount(0, 0); }, cam: () => [0, 1.35, 9.5, 0, 0.85, 0] },
    hero:       { enter() { mount(0, 0); }, cam: () => [-1.8, 5.2, 12, 0.5, 19, -120] },
    about:      { enter() { parkAndWalk(); }, entry: { x: 0.4, z: -3.6 },
                  cam: (p) => [p.x - 3.4, 2.3, p.z + 6.5, p.x + 1, 1.7, p.z - 16] },
    skills:     { enter() { mount(-0.9, -36); S.riding = true; resetLabels(); }, entry: { x: -0.9, z: -36 },
                  cam: (p) => [p.x + 3.4, 2.5, p.z + 7, p.x - 1.2, 1.5, p.z - 14] },
    projects:   { enter() { mount(-0.9, -132); }, cam: () => { const gx = (galProg - 0.5) * 44; return [gx, 74, -118, gx * 0.7, 54, -260]; } },
    experience: { enter() { mount(-0.9, -132); }, cam: () => [3, 8, -60, -30, 15, -98] },
    education:  { enter() { mount(-0.9, -132); }, cam: () => [4, 3.5, -157, 60, 3, -185] },
    contact:    { enter() { mount(-0.9, -132); }, cam: () => [2.5, 6, -150, -4, 20, -285] }
  };

  // ---------- camera director ----------
  const camPos = new THREE.Vector3(0, 1.35, 9.5), camLook = new THREE.Vector3(0, 0.85, 0);
  const tPos = new THREE.Vector3(), tLook = new THREE.Vector3();
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };       // mouse/touch position for gentle parallax
  addEventListener('pointermove', (e) => { pointer.x = (e.clientX / innerWidth) * 2 - 1; pointer.y = (e.clientY / innerHeight) * 2 - 1; });

  let currentId = 'intro', transitionUntil = 0;
  function updateCamera(dt) {
    const def = stopDefs[currentId];
    // while a transition is running, follow the point the character WILL be at; afterwards follow the real one
    const p = (time < transitionUntil && def.entry) ? def.entry : S;
    const c = def.cam(p);
    pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-3 * dt)); pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-3 * dt));
    tPos.set(c[0] + pointer.sx * 0.9 + Math.sin(time * 0.4) * 0.15, c[1] - pointer.sy * 0.45 + Math.sin(time * 0.6) * 0.08, c[2]);
    tLook.set(c[3] + pointer.sx * 2.5, c[4] - pointer.sy * 1.2, c[5]);
    const k = 1 - Math.exp(-1.7 * dt);                // smooth "ease toward the target" = the fly-through
    camPos.lerp(tPos, k); camLook.lerp(tLook, k);
    camera.position.copy(camPos); camera.lookAt(camLook);
  }

  // ---------- per-frame world update ----------
  function updateWorld(dt) {
    if (!world.char) { world.update(dt, time, camera.position); return; }   // characters are built in the last loader step
    // walking (About) and riding (Skills) move the character along the road
    if (currentId === 'about' && S.walking) {
      S.z -= 1.5 * dt;
      if (S.z <= -34) { S.z = -34; S.walking = false; }
    }
    if (currentId === 'skills' && S.riding) {
      const target = S.z > -116 ? 7.5 : 0;           // slow down near the end of the road
      S.speed += (target - S.speed) * (1 - Math.exp(-2 * dt));
      S.z -= S.speed * dt;
      if (S.z < -118 && S.speed < 0.3) { S.riding = false; S.speed = 0; showSummary(); }   // coasted to a stop near the bridge
      S.wheel -= S.speed * dt / 0.17;                // wheel turn = distance / radius
    }
    if (S.hop > 0) S.hop = Math.max(0, S.hop - dt / 0.6);
    const hopY = Math.sin((1 - S.hop) * Math.PI) * (S.hop > 0 ? 0.9 : 0);

    world.scooter.spin(S.wheel);
    if (S.rider) {
      world.scooter.group.position.set(S.x, hopY, S.z);
      world.char.pose('ride', time, 1);
      world.scooter.group.rotation.z = S.riding ? Math.sin(time * 9) * 0.01 : 0;
    } else {
      world.char.group.position.set(S.x, hopY, S.z);
      world.char.pose(S.walking ? 'walk' : 'idle', time, 1);
    }
    if (!S.rider) world.scooter.group.position.y = 0;
    world.update(dt, time, camera.position);

    if (currentId === 'skills') updateLabels();
  }

  const tmp = new THREE.Vector3();
  function updateLabels() {
    const stack = skillList.classList.contains('stack');
    labels.forEach((l, i) => {
      if (!l.on && S.z < l.anchor.z + 20) { l.on = true; l.li.classList.add('on'); audio.play('label'); }
    });
    if (skillList.classList.contains('summary')) return;
    if (stack) {                                    // portrait: show the three most recent labels in a column
      const on = labels.filter((l) => l.on);
      labels.forEach((l) => l.li.classList.toggle('recent', on.indexOf(l) >= on.length - 3 && l.on));
      return;
    }
    labels.forEach((l) => {                         // landscape: pin each label to its spot in the world
      if (!l.on) return;
      tmp.copy(l.anchor).project(camera);
      const visible = tmp.z < 1 && Math.abs(tmp.x) < 1.15 && tmp.y > -1 && tmp.y < 1.1;
      l.li.style.opacity = visible ? '1' : '0';
      l.li.style.transform = `translate(${(tmp.x * 0.5 + 0.5) * innerWidth}px, ${(-tmp.y * 0.5 + 0.5) * innerHeight}px) translate(-50%, -100%)`;
    });
  }

  // ---------- navigation between stops ----------
  const wipe = $('#wipe'), announcer = $('#announcer'), hud = $('#hud'), dotsEl = $('#dots');
  let pending = null, index = -1;

  STOPS.forEach((s, i) => {
    const li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button'; b.setAttribute('aria-label', `Go to ${s.name}`); b.title = s.name;
    b.addEventListener('click', () => go(i));
    li.appendChild(b); dotsEl.appendChild(li);
  });

  function showSection(id) {
    $$('.stop').forEach((s) => { const on = s.id === id; s.classList.toggle('active', on); if (on) s.removeAttribute('inert'); else s.setAttribute('inert', ''); });
  }
  function renderHud() {
    $$('button', dotsEl).forEach((b, i) => { b.classList.toggle('on', i === index); if (i === index) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    $$('#topnav [data-go]').forEach((a) => a.classList.toggle('on', a.dataset.go === STOPS[index].id));
    $('#prevBtn').disabled = index <= 0; $('#nextBtn').disabled = index >= STOPS.length - 1;
  }

  function playWipe() { wipe.classList.remove('go'); void wipe.offsetWidth; wipe.classList.add('go'); audio.play('whoosh'); }

  function go(i) {
    i = Math.max(0, Math.min(STOPS.length - 1, i));
    if (i === index && !pending) return;
    index = i; const id = STOPS[i].id;
    clearTimeout(pending);
    audio.play('ui');
    showSection(null);                                // hide the old text at once
    playWipe();
    currentId = id; transitionUntil = time + 1.1;     // camera starts flying right away
    renderHud();
    // At the middle of the cloud wipe (screen fully covered) swap the character state and show the new text
    pending = setTimeout(() => {
      pending = null;
      stopDefs[id].enter();
      showSection(id);
      announcer.textContent = `Stop ${i + 1} of ${STOPS.length}: ${STOPS[i].name}`;
      history.replaceState(null, '', '#' + id);
    }, 800);
  }

  // Links with data-go (nav icons, "Start the Ride") navigate in the 3D world
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-go]');
    if (!a || !root.classList.contains('world3d') || introActive) return;
    e.preventDefault();
    go(STOPS.findIndex((s) => s.id === a.dataset.go));
  });
  $('#prevBtn').addEventListener('click', () => go(index - 1));
  $('#nextBtn').addEventListener('click', () => go(index + 1));

  // Keyboard: arrows / PageUp / PageDown / Home / End move between stops; M toggles sound
  addEventListener('keydown', (e) => {
    if (!root.classList.contains('world3d') || introActive || e.altKey || e.ctrlKey || e.metaKey) return;
    const inGallery = e.target.closest && e.target.closest('#gallery');
    let handled = true;
    if ((e.key === 'ArrowRight' && !inGallery) || e.key === 'ArrowDown' || e.key === 'PageDown') go(index + 1);
    else if ((e.key === 'ArrowLeft' && !inGallery) || e.key === 'ArrowUp' || e.key === 'PageUp') go(index - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(STOPS.length - 1);
    else if (e.key.toLowerCase() === 'm' && !/input|textarea/i.test(e.target.tagName)) { audio.setEnabled(!audio.isOn()); renderSound(); }
    else handled = false;
    if (handled) e.preventDefault();
  });

  // Project gallery: arrows scroll sideways; scroll position drives the camera parallax
  const step = () => (galleryEl.querySelector('.card')?.offsetWidth || 320) + 18;
  $('#galPrev').addEventListener('click', () => { audio.play('ui'); galleryEl.scrollBy({ left: -step(), behavior: 'smooth' }); });
  $('#galNext').addEventListener('click', () => { audio.play('ui'); galleryEl.scrollBy({ left: step(), behavior: 'smooth' }); });
  galleryEl.addEventListener('scroll', () => { galProg = galleryEl.scrollLeft / Math.max(1, galleryEl.scrollWidth - galleryEl.clientWidth); }, { passive: true });

  // Click/tap the character to make it hop
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  renderer.domElement.addEventListener('pointerdown', (e) => {
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    if (ray.intersectObjects([world.char.group, world.scooter.group], true).length) { S.hop = 1; audio.play('hop'); }
  });

  // ---------- intro / loader ----------
  const intro = $('#intro'), introNum = $('#introNum'), enterBtn = $('#enterBtn');
  let introActive = true, built = 0, shownCount = 0, mixTarget = 0, mixValue = 0, ready = false;
  const startTime = performance.now(), MIN_MS = 1900;     // counter never finishes faster than this
  showSection(null);
  $$('.stop').forEach((s) => s.setAttribute('inert', ''));

  function updateLoader() {
    if (built < steps.length) { steps[built](); built++; if (built === steps.length) stopDefs.intro.enter(); }   // build one piece per frame; place the rider when the last piece (the character) exists
    const timeFrac = Math.min(1, (performance.now() - startTime) / MIN_MS);
    const target = Math.min(built / steps.length, timeFrac * timeFrac * (3 - 2 * timeFrac)) * 100;
    shownCount += (target - shownCount) * 0.25;
    const n = target >= 99.9 && shownCount > 99 ? 100 : Math.min(99, Math.floor(shownCount));
    introNum.textContent = String(n).padStart(3, '0');
    if (n >= 100 && !ready) {
      ready = true; enterBtn.disabled = false; enterBtn.textContent = 'Click to Enter'; enterBtn.focus({ preventScroll: true });
    }
  }
  enterBtn.addEventListener('click', () => {
    if (!ready) return;
    audio.play('enter'); playWipe();
    intro.classList.add('leaving');
    setTimeout(() => { mixTarget = 1; }, 650);                         // fade pale grey -> sunset behind the clouds
    index = 0; currentId = 'hero'; transitionUntil = time + 1.1; renderHud();
    setTimeout(() => {
      introActive = false; intro.remove(); stopDefs.hero.enter();
      root.classList.add('entered'); showSection('hero');
      announcer.textContent = `Stop 1 of ${STOPS.length}: Welcome`;
    }, 800);
  });

  // Deep link: open straight at a stop if the URL has a #hash (after entering)
  const hashStop = STOPS.findIndex((s) => '#' + s.id === location.hash);

  // ---------- main loop ----------
  let raf = 0, last = performance.now();
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000); last = now; time += dt;
    if (introActive) updateLoader();
    if (mixValue !== mixTarget) { mixValue += (mixTarget - mixValue) * (1 - Math.exp(-1.6 * dt)); if (Math.abs(mixTarget - mixValue) < 0.003) mixValue = mixTarget; world.setMix(mixValue); }
    updateWorld(dt);
    updateCamera(dt);
    renderer.render(world.scene, camera);
  }
  stopLoop = () => { cancelAnimationFrame(raf); renderer.dispose(); host.remove(); };
  raf = requestAnimationFrame(frame);

  // Handy for deep links like #skills once the intro is done
  enterBtn.addEventListener('click', () => { if (hashStop > 0) setTimeout(() => go(hashStop), 1900); });
}
