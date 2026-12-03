// Page + scene controller. The page is a normal scrolling page; the 3D scene just reads the scroll position.
import { config } from './config.js';
import * as audio from './audio.js';
import { SCENE_NAMES } from './scenes.js';

const root = document.documentElement, $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const params = new URLSearchParams(location.search), mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- contact details come from config.js ----------
{
  const e = $('#cEmail'); e.href = 'mailto:' + config.email; e.textContent = config.email;
  const p = $('#cPhone'); p.href = 'tel:' + config.phoneHref; p.textContent = config.phone;
  const g = $('#cGithub'); g.href = config.github; g.textContent = config.github.replace('https://', '');
  if (config.linkedin) { $('#cLinkedin').innerHTML = ''; const a = document.createElement('a'); a.href = config.linkedin; a.rel = 'noopener'; a.textContent = config.linkedin.replace(/^https?:\/\//, ''); $('#cLinkedin').append(a); }
  if (config.resumeFile) { const a = document.createElement('a'); a.id = 'cResume'; a.className = 'btn'; a.href = config.resumeFile; a.setAttribute('download', ''); a.textContent = 'Download Resume'; $('#cResume').replaceWith(a); }
}

// ---------- nav: dots, prev/next, keyboard ----------
const sections = $$('.sc'), N = sections.length, dotsEl = $('#dots'), nowNo = $('#nowNo'), nowName = $('#nowName');
const dots = SCENE_NAMES.map((name, i) => { const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `Go to scene ${i + 1}: ${name}`); b.title = `${i + 1}. ${name}`; b.addEventListener('click', () => goTo(i)); li.append(b); dotsEl.append(li); return b; });
let sceneLen = 1, cur = 0;
const measure = () => { sceneLen = sections[0].offsetHeight || innerHeight * 2.6; };
const goTo = (i) => {
  i = Math.max(0, Math.min(N - 1, i));
  if (root.classList.contains('simple')) { sections[i].scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); return; }
  scrollTo({ top: i * sceneLen + sceneLen * (i === 0 ? 0 : 0.02), behavior: 'auto' });
};
const here = () => (root.classList.contains('simple') ? Math.max(0, sections.findIndex((s) => s.getBoundingClientRect().bottom > innerHeight * 0.4)) : cur);
$('#prev').addEventListener('click', () => goTo(here() - 1)); $('#next').addEventListener('click', () => goTo(here() + 1));
addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || /input|textarea|select/i.test(e.target.tagName)) return;
  const k = e.key;
  if (k === 'ArrowRight' || k === 'PageDown') { e.preventDefault(); goTo(here() + 1); }
  else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); goTo(here() - 1); }
  else if (k === 'Home') { e.preventDefault(); goTo(0); } else if (k === 'End') { e.preventDefault(); goTo(N - 1); }
});
function setNow(i) { cur = i; nowNo.textContent = i + 1; nowName.textContent = SCENE_NAMES[i]; dots.forEach((d, k) => d.setAttribute('aria-current', String(k === i))); }
setNow(0);
let toastT = 0; const toast = (m) => { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 5000); };

// ---------- sound (off by default; nothing is created until it is switched on) ----------
const soundBtn = $('#soundBtn');
soundBtn.addEventListener('click', () => { const on = audio.setEnabled(!audio.isOn()); soundBtn.textContent = 'Sound: ' + (on ? 'on' : 'off'); soundBtn.setAttribute('aria-pressed', String(on)); });

// ---------- modes ----------
const modeBtn = $('#modeBtn'), qualBtn = $('#qualBtn');
let engine = null, starting = null, level = params.get('q') === 'high' ? 'high' : params.get('q') === 'low' ? 'low' : (mobile ? 'low' : 'high');
const qualLabel = () => { qualBtn.textContent = 'Quality: ' + (level === 'high' ? 'High' : 'Low'); };
const setLoader = (p, label) => { $('#loaderBar').style.transform = `scaleX(${p})`; $('#loaderPct').textContent = Math.round(p * 100) + '%'; if (label) $('#loaderLabel').textContent = label; };
function goSimple(why) {
  root.classList.remove('scene'); root.classList.add('simple'); engine?.stop(); $('#loader').classList.add('done');
  sections.forEach((s) => s.style.removeProperty('--o')); $$('.panel').forEach((p) => p.style.removeProperty('--o'));
  modeBtn.textContent = 'Animated scene'; if (why) { console.warn(why); }
}
async function goScene() {
  root.classList.remove('simple'); root.classList.add('scene'); modeBtn.textContent = 'Simple version'; qualLabel(); measure();
  if (engine) { engine.start(); return; }
  if (starting) return starting;
  $('#loader').classList.remove('done'); setLoader(0.04, 'Loading…');
  starting = (async () => {
    try {
      const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) throw new Error('WebGL 2 is not available');
      const { createEngine } = await import('./engine.js');
      engine = await createEngine({ mobile, reduced, level, onProgress: setLoader, onScene: (i) => { setNow(i); audio.play('swish'); }, onAuto: (m) => { level = engine.level; qualLabel(); toast(m); }, getLen: () => sceneLen });
      engine.lost(() => goSimple('The 3D view was interrupted, so the simple version is shown.'));
      window.__scene = engine; measure(); engine.start(); engine.snap();
      $('#loader').classList.add('done');
    } catch (err) { console.warn(err); goSimple('Animated scene could not start: ' + (err && err.message)); }
    starting = null;
  })();
  return starting;
}
modeBtn.addEventListener('click', () => (root.classList.contains('scene') ? goSimple() : goScene()));
qualBtn.addEventListener('click', () => { level = level === 'high' ? 'low' : 'high'; qualLabel(); engine?.setQuality(level); });
$('#loaderSkip').addEventListener('click', () => goSimple());
addEventListener('resize', () => { measure(); engine?.resize(innerWidth, innerHeight); });
addEventListener('load', measure);
document.fonts?.ready.then(measure);
document.addEventListener('visibilitychange', () => { if (!engine) return; if (document.hidden) engine.stop(); else if (root.classList.contains('scene')) engine.start(); });
if (root.classList.contains('scene')) goScene(); else { modeBtn.textContent = 'Animated scene'; measure(); if (!reduced || params.has('scene')) { /* simple by choice or no WebGL */ } }
