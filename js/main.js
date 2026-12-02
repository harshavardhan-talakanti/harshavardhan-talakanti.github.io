// Page behaviour: nav highlight, scroll progress, gentle reveals, and the optional calm 3D scene.
// The page is an ordinary scrolling page; the scene only listens to scroll position.
const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 760;

const sections = $$('.stop');
const navLinks = $$('.nav__links a[data-sec]');
const progress = $('#progress');
const sceneBtn = $('#sceneBtn');
let scene = null, sceneFailed = false;

// ---------- gentle reveal when sections scroll into view ----------
const reveals = $$('.reveal');
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12 });
  reveals.forEach((el) => io.observe(el));
} else reveals.forEach((el) => el.classList.add('in'));
// safety: never leave content hidden
setTimeout(() => reveals.forEach((el) => el.classList.add('in')), 4000);

// ---------- scroll: progress bar, active nav link, camera position ----------
let tops = [], ticking = false;
function measure() { tops = sections.map((s) => { const r = s.getBoundingClientRect(); return { c: r.top + scrollY + r.height / 2 }; }); }
function onScroll() {
  ticking = false;
  const y = scrollY, max = Math.max(1, root.scrollHeight - innerHeight);
  progress.style.transform = `scaleX(${Math.min(1, y / max)})`;
  const ref = y + innerHeight / 2;
  let i = 0; while (i < tops.length - 1 && ref > tops[i + 1].c) i++;
  let u = 0;
  if (ref <= tops[0].c) u = 0; else if (i >= tops.length - 1) u = tops.length - 1; else u = i + (ref - tops[i].c) / (tops[i + 1].c - tops[i].c);
  if (y + innerHeight >= root.scrollHeight - 4) u = tops.length - 1;     // at the very bottom: last stop
  const near = Math.round(u);
  navLinks.forEach((a) => a.setAttribute('aria-current', String(a.dataset.sec === sections[near].id && near > 0)));
  if (scene) scene.setProgress(u);
}
const queue = () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } };
addEventListener('scroll', queue, { passive: true });
function remeasure() { measure(); if (scene) scene.resize(innerWidth, innerHeight); onScroll(); }
addEventListener('resize', remeasure);
addEventListener('load', remeasure);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
if ('ResizeObserver' in window) new ResizeObserver(() => { measure(); queue(); }).observe($('main'));
measure(); onScroll();

// keep the nav's active link visible in the horizontally scrolling phone nav
const keepVisible = () => { const a = $('.nav__links a[aria-current="true"]'); if (a && a.scrollIntoView && mobile) { const box = a.parentElement; box.scrollTo({ left: a.offsetLeft - 24, behavior: 'smooth' }); } };
addEventListener('scrollend', keepVisible);

// ---------- the calm 3D scene (loaded only when wanted) ----------
function goSimple(why) {
  root.classList.remove('scene'); root.classList.add('simple');
  if (scene) scene.stop();
  if (why) { sceneFailed = true; sceneBtn.hidden = true; console.warn(why); }
  else { sceneBtn.textContent = 'Scene: off'; sceneBtn.setAttribute('aria-pressed', 'false'); }
}
async function enableScene() {
  try {
    if (!scene) {
      const cv = document.createElement('canvas');
      if (!(cv.getContext('webgl2'))) throw new Error('WebGL not available');
      const { createScene } = await import('./scene.js');
      scene = createScene($('#canvasHost'), { reduced, mobile });
      scene.lost(() => goSimple('WebGL context lost'));
      scene.resize(innerWidth, innerHeight);
    }
    root.classList.remove('simple'); root.classList.add('scene');
    sceneBtn.hidden = false; sceneBtn.textContent = 'Scene: on'; sceneBtn.setAttribute('aria-pressed', 'true');
    measure(); onScroll(); scene.start();
  } catch (err) { goSimple('The 3D scene could not start: ' + err.message); }
}
sceneBtn.addEventListener('click', () => { if (root.classList.contains('scene')) { goSimple(); } else enableScene(); });
if (root.classList.contains('scene')) enableScene();
else { try { const t = document.createElement('canvas'); if (t.getContext('webgl2')) { sceneBtn.hidden = false; sceneBtn.textContent = 'Scene: off'; sceneBtn.setAttribute('aria-pressed', 'false'); } } catch (e) {} }
document.addEventListener('visibilitychange', () => { if (!scene) return; if (document.hidden) scene.stop(); else if (root.classList.contains('scene')) scene.start(); });
