// The 8 scenes in order: which set they use, how the camera moves while you scroll through them (v = 0..1),
// where the character is, and the sky/light mood. "Very slow" comes from long scroll distance + damped camera.
import * as THREE from 'three';
import { SET_SPACING } from './world.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const L3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const GRADES = {
  sunset: { top: '#d96a82', mid: '#f79a62', hor: '#ffd27a', sun: 1, hemiSky: '#ffc9a8', hemiGround: '#ffc2b8', dir: '#ffbe90', dirI: 1.7, hemiI: 1.75, fog: '#f7b79a' },
  blue: { top: '#4f9ee8', mid: '#9fd0f5', hor: '#e6f2ff', sun: 0, hemiSky: '#cfe6ff', hemiGround: '#f0d8e0', dir: '#fff0e0', dirI: 1.6, hemiI: 1.5, fog: '#cfe4f8' },
  pale: { top: '#86bdf0', mid: '#f6c9d4', hor: '#ffe3d2', sun: 0.4, hemiSky: '#ffe0e8', hemiGround: '#f6c0cc', dir: '#ffd9b8', dirI: 1.6, hemiI: 1.6, fog: '#f9d6dc' },
  day: { top: '#5aa8ee', mid: '#a9d6f7', hor: '#eaf5ff', sun: 0, hemiSky: '#dcecff', hemiGround: '#c8d2e0', dir: '#fff6ea', dirI: 1.7, hemiI: 1.5, fog: '#d4e6f6' }
};
const fitDist = (w, h, aspect, fov) => { const tv = Math.tan(THREE.MathUtils.degToRad(fov) / 2), th = tv * aspect; return Math.max(h / 2 / tv, w / 2 / th) * 1.08; };
// dwell: moves between n stops but lingers on each one
const dwell = (v, n) => { const t = v * n, i = Math.min(n - 1, Math.floor(t)), f = t - i; return i + (i < n - 1 ? ss(0.62, 1, f) : 0); };

export const SCENE_NAMES = ['Hero', 'Scooter ride', 'About me', 'Ascent', 'Projects', 'Skills', 'Experience & education', 'Contact'];

// label anchors for the Skills scene (street set, local coordinates), in the exact order given
export const SKILL_ANCHORS = Array.from({ length: 10 }, (_, i) => [i % 2 ? 8.5 : -8.5, 4.6 + (i % 3) * 0.8, -172 - i * 24]);
const SKILL_Z0 = -140, SKILL_LEN = 250;

export const SCENES = [
  { // 1 HERO
    set: 'hero', grade: () => ['sunset', 'sunset', 0], fog: [260, 1700],
    cam: (v, c) => ({ p: L3([2.2, 11.9, 9.5], [-1.6, 12.5, 7.8], ss(0, 1, v)), l: L3([-10, 12.3, -60], [-16, 13.4, -75], ss(0, 1, v)) }),
    actors: (v) => ({ char: { mode: 'stand', pos: [0, 10, -0.5], ry: Math.PI, scale: 1.45 } })
  },
  { // 2 SCOOTER JOURNEY
    set: 'street', grade: () => ['sunset', 'sunset', 0], fog: [160, 1300],
    cam: (v) => { const z = 30 - v * 190; return { p: [0.8 + Math.sin(v * 3) * 0.8, lerp(3.3, 5.2, v), z + 10.5], l: [-1.6, 3.0, z - 30] }; },
    actors: (v) => { const z = 30 - v * 190; return { char: { mode: 'ride', pos: [-1.6, 0, z], ry: Math.PI, scale: 1.5 }, scooter: { pos: [-1.6, 0, z], ry: 0, scale: 1.5, color: '#f4efe8', wheelsSpeed: 14 } }; }
  },
  { // 3 ABOUT ME
    set: 'plaza', grade: () => ['sunset', 'sunset', 0], fog: [200, 1400],
    cam: (v, c) => {
      const d = fitDist(52, 28, c.aspect, c.fov) * 1.7, t = ss(0, 0.5, v), a = lerp(-0.6, 0.6, t), R = lerp(d * 1.0, d * 0.9, t);
      const orbitP = [Math.sin(a) * R, lerp(11, 15, t), Math.cos(a) * R], orbitL = [0, 12, 0];
      const k = ss(0.52, 0.72, v);
      return { p: L3(orbitP, [1.0, 3.6, -14], k), l: L3(orbitL, [-1.5, 4.4, -30], k) };
    },
    actors: (v) => ({ char: { mode: 'stand', pos: [-6.5, 0, -30], ry: 0.35, scale: 1.9 }, scooter: { pos: [-1.0, 0, -29.4], ry: Math.PI - 0.5, scale: 1.9, color: '#ffd23a', wheelsSpeed: 0 } })
  },
  { // 4 ASCENT then FALL
    set: 'sky', grade: (v) => ['sunset', 'blue', ss(0.42, 0.56, v)], fog: [60, 900],
    cam: (v) => {
      if (v < 0.5) { const t = ss(0, 0.5, v); return { p: L3([10, -16, 44], [3, 36, 26], t), l: L3([0, 6, 0], [0, 42, 0], t) }; }
      const t = (v - 0.5) / 0.5, y = lerp(190, 70, t); return { p: [4, y - 7, 14], l: [0, y - 0.5, 0] };
    },
    actors: (v) => (v < 0.5 ? {} : { char: { mode: 'fall', pos: [0, lerp(190, 70, (v - 0.5) / 0.5), 0], ry: 0, scale: 2.0 } }),
    veil: (v) => Math.max(0, 1 - Math.abs(v - 0.5) / 0.05)
  },
  { // 5 PROJECTS GALLERY
    set: 'gallery', grade: () => ['pale', 'pale', 0], fog: [120, 800],
    cam: (v, c) => {
      const f = dwell(v, 3), x = lerp(-13.5, 13.5, f / 2), d = fitDist(7.6, 15.6, c.aspect, c.fov) * 1.15;
      return { p: [x + Math.sin(v * 6) * 0.5, 8.8, d - 1], l: [x, 6.6 + 3 * (c.aspect < 0.8 ? 0.4 : 0), 0] };
    },
    cardIndex: (v) => Math.round(dwell(v, 3)),
    actors: () => ({})
  },
  { // 6 SKILLS: ride again, labels float in the world
    set: 'street', grade: () => ['sunset', 'sunset', 0], fog: [160, 1300],
    cam: (v) => { const z = SKILL_Z0 - v * SKILL_LEN, a = lerp(-0.7, 0.7, ss(0, 1, v)); return { p: [-1.6 + Math.sin(a) * 7.5, lerp(3.6, 4.4, v), z + Math.cos(a) * 10.5], l: [-1.6, 3.3, z - 14] }; },
    actors: (v) => { const z = SKILL_Z0 - v * SKILL_LEN; return { char: { mode: 'ride', pos: [-1.6, 0, z], ry: Math.PI, scale: 1.5 }, scooter: { pos: [-1.6, 0, z], ry: 0, scale: 1.5, color: '#f4efe8', wheelsSpeed: 14 } }; }
  },
  { // 7 EXPERIENCE & EDUCATION: stops along the boardwalk
    set: 'stops', grade: () => ['sunset', 'sunset', 0], fog: [200, 1500],
    cam: (v) => { const t = ss(0, 1, v), z = lerp(70, -50, t); return { p: [8, lerp(4, 7, t), z], l: [-48, 12, z - 24] }; },
    actors: () => ({})
  },
  { // 8 CONTACT
    set: 'contact', grade: () => ['day', 'day', 0], fog: [300, 1600],
    cam: (v, c) => { const d = fitDist(50, 26, c.aspect, c.fov) * (c.aspect > 1 ? 1.95 : 1.38), t = ss(0, 1, v); return { p: [lerp(8, -6, t), lerp(10, 13, t), d * lerp(1.0, 0.94, t)], l: [0, c.aspect > 1 ? 7 : 8.5, 0] }; },
    actors: () => ({})
  }
];
export const SKILL_RANGE = { z0: SKILL_Z0, len: SKILL_LEN };
export const setX = (idxName, names) => names.indexOf(idxName) * SET_SPACING;
