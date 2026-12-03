// Page behaviour: nav highlight, side dots, progress line, reveals, and the optional cinematic scene.
// The page is an ordinary scrolling page; the scene only listens to the scroll position.
const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const params = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 760;

const sections = $$('.stop');
const navLinks = $$('.nav__links a[data-sec]');
const progress = $('#progress'), sceneBtn = $('#sceneBtn'), qualBtn = $('#qualBtn'), toastEl = $('#toast'), announcer = $('#announcer');
const loader = $('#loader'), loaderBar = $('#loaderBar'), loaderLabel = $('#loaderLabel'), loaderPct = $('#loaderPct');
let scene = null, starting = null;

// ---------- gentle reveal ----------
const reveals = $$('.reveal');
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12 });
  reveals.forEach((el) => io.observe(el));
} else reveals.forEach((el) => el.classList.add('in'));
setTimeout(() => reveals.forEach((el) => el.classList.add('in')), 4000);

// ---------- side dots ----------
const dotsEl = $('#dots');
const dots = sections.map((s, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `Go to ${s.id === 'hero' ? 'Welcome' : s.id} (${i + 1} of ${sections.length})`);
  b.addEventListener('click', () => s.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })); dotsEl.appendChild(b); return b;
});

// ---------- scroll ----------
let tops = [], ticking = false, lastNear = -1;
function measure() { tops = sections.map((s) => { const r = s.getBoundingClientRect(); return r.top + scrollY + r.height / 2; }); }
function stopFloat() {
  const ref = scrollY + innerHeight / 2; let i = 0;
  while (i < tops.length - 1 && ref > tops[i + 1]) i++;
  let u = ref <= tops[0] ? 0 : i >= tops.length - 1 ? tops.length - 1 : i + (ref - tops[i]) / (tops[i + 1] - tops[i]);
  if (scrollY + innerHeight >= root.scrollHeight - 4) u = tops.length - 1;
  return u;
}
function onScroll() {
  ticking = false;
  const max = Math.max(1, root.scrollHeight - innerHeight);
  progress.style.transform = `scaleX(${Math.min(1, scrollY / max)})`;
  const u = stopFloat(), near = Math.round(u);
  navLinks.forEach((a) => a.setAttribute('aria-current', String(a.dataset.sec === sections[near].id && near > 0)));
  dots.forEach((d, i) => d.setAttribute('aria-current', String(i === near)));
  if (near !== lastNear) { lastNear = near; keepVisible(); }
  if (scene) scene.setProgress(u);
}
const queue = () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } };
addEventListener('scroll', queue, { passive: true });
function remeasure() { measure(); if (scene) scene.resize(innerWidth, innerHeight); onScroll(); }
let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(remeasure, 150); });
addEventListener('load', remeasure);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
if ('ResizeObserver' in window) new ResizeObserver(() => { measure(); queue(); }).observe($('main'));
function keepVisible() { const a = $('.nav__links a[aria-current="true"]'); if (a && mobile) a.parentElement.scrollTo({ left: a.offsetLeft - 24, behavior: 'smooth' }); }
measure(); onScroll();

// keyboard: Left/Right arrows jump between stops (Up/Down/PageUp/PageDown/Space scroll as usual)
addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || /input|textarea|select/i.test(e.target.tagName)) return;
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const cur = Math.round(stopFloat()), next = Math.max(0, Math.min(sections.length - 1, cur + (e.key === 'ArrowRight' ? 1 : -1)));
  if (next !== cur) { e.preventDefault(); sections[next].scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }); }
});

// ---------- toast ----------
let toastT = 0;
function toast(msg) { toastEl.textContent = msg; toastEl.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { toastEl.hidden = true; }, 5000); }

// ---------- cinematic scene ----------
const hasWebGL2 = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } };
let level = params.get('q') === 'high' ? 'high' : params.get('q') === 'low' ? 'low' : (mobile ? 'low' : 'high');
const setQualLabel = () => { qualBtn.textContent = 'Quality: ' + (level === 'high' ? 'High' : 'Low'); qualBtn.setAttribute('aria-label', `Graphics quality: ${level}. Press to switch.`); };

function goSimple(reason) {
  root.classList.remove('scene'); root.classList.add('simple');
  if (scene) scene.stop();
  loader.classList.add('done');
  qualBtn.hidden = true;
  if (reason) { console.warn(reason); sceneBtn.hidden = true; }
  else { sceneBtn.textContent = 'Cinematic scene'; sceneBtn.setAttribute('aria-pressed', 'false'); }
}
function setLoader(p, label) { loaderBar.style.transform = `scaleX(${p})`; loaderPct.textContent = Math.round(p * 100) + '%'; if (label) loaderLabel.textContent = label; }

async function enableScene() {
  root.classList.remove('simple'); root.classList.add('scene');
  sceneBtn.hidden = false; sceneBtn.textContent = 'Simple version'; sceneBtn.setAttribute('aria-pressed', 'true'); qualBtn.hidden = false; setQualLabel();
  if (scene) { scene.start(); measure(); onScroll(); return; }
  if (starting) return starting;
  loader.classList.remove('done'); setLoader(0.01, 'Starting');
  starting = (async () => {
    try {
      if (!hasWebGL2()) throw new Error('WebGL 2 is not available');
      const { createScene } = await import('./scene.js');
      const s = await createScene($('#canvasHost'), { quality: level, mobile, reduced, onProgress: setLoader });
      if (!root.classList.contains('scene')) { s.stop(); scene = s; return; }      // user skipped while loading
      scene = s; window.__scene = s;
      s.lost(() => goSimple('The 3D view was interrupted, so the simple version is shown.'));
      s.onAuto((m) => { level = s.level; setQualLabel(); if (m) toast(m.startsWith('auto') ? 'Switched to Low quality for smoother playback. You can switch back with the Quality button.' : 'Lowered resolution for smoother playback.'); });
      measure(); s.resize(innerWidth, innerHeight); onScroll(); s.snap(stopFloat()); s.start();
      loader.classList.add('done'); announcer.textContent = 'The cinematic scene is ready.';
    } catch (err) { console.warn(err); goSimple('The cinematic scene could not start: ' + (err && err.message)); }
    starting = null;
  })();
  return starting;
}
sceneBtn.addEventListener('click', () => { if (root.classList.contains('scene')) goSimple(); else enableScene(); });
$('#loaderSkip').addEventListener('click', () => goSimple());
qualBtn.addEventListener('click', () => { level = level === 'high' ? 'low' : 'high'; setQualLabel(); if (scene) scene.setQuality(level); });
if (root.classList.contains('scene')) enableScene();
else if (hasWebGL2()) { sceneBtn.hidden = false; sceneBtn.textContent = 'Cinematic scene'; sceneBtn.setAttribute('aria-pressed', 'false'); }
document.addEventListener('visibilitychange', () => { if (!scene) return; if (document.hidden) scene.stop(); else if (root.classList.contains('scene')) scene.start(); });
