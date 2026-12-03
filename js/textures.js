// All textures are drawn in code on <canvas> elements (no image files except the sky HDRI).
import * as THREE from 'three';

export function mulberry(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const tex = (c, { srgb = true, repeat = true, aniso = 8 } = {}) => {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso; t.needsUpdate = true; return t;
};

// tileable value noise on a size x size grid (octaves summed)
function noiseField(size, rnd, octaves) {
  const out = new Float32Array(size * size);
  let amp = 1, tot = 0;
  for (let o = 0; o < octaves; o++) {
    const n = 4 << o, g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = rnd();
    const s = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const fx = (x / size) * n, fy = (y / size) * n, x0 = Math.floor(fx) % n, y0 = Math.floor(fy) % n, x1 = (x0 + 1) % n, y1 = (y0 + 1) % n;
      const tx = s(fx - Math.floor(fx)), ty = s(fy - Math.floor(fy));
      const v = (g[y0 * n + x0] * (1 - tx) + g[y0 * n + x1] * tx) * (1 - ty) + (g[y1 * n + x0] * (1 - tx) + g[y1 * n + x1] * tx) * ty;
      out[y * size + x] += v * amp;
    }
    tot += amp; amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}

// Asphalt albedo + lane markings. u across the road (0..1), v along (tile = 24 m).
export function roadTexture() {
  const W = 512, H = 512, c = mk(W, H), g = c.getContext('2d'), id = g.createImageData(W, H), rnd = mulberry(7);
  const f = noiseField(256, rnd, 5);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const n = f[((y >> 1) * 256) + (x >> 1)], grain = (rnd() - 0.5) * 0.08, v = 30 + n * 34 + grain * 120;
    const i = (y * W + x) * 4; id.data[i] = v; id.data[i + 1] = v * 1.0; id.data[i + 2] = v * 1.05; id.data[i + 3] = 255;
  }
  g.putImageData(id, 0, 0);
  const lane = (cx, w, col, dashed) => {
    g.fillStyle = col;
    if (!dashed) g.fillRect(cx - w / 2, 0, w, H);
    else { g.fillRect(cx - w / 2, 20, w, H * 0.28); g.fillRect(cx - w / 2, 20 + H * 0.5, w, H * 0.28); }
  };
  // road is 14.8 m wide mapped to 512 px: 34.6 px per metre. Centre = 256.
  g.globalAlpha = 0.9;
  lane(256 - 4, 5, '#e0a93a'); lane(256 + 4, 5, '#e0a93a');         // double yellow centre line
  lane(256 - 3.65 * 34.6, 5, '#d8d8d0', true); lane(256 + 3.65 * 34.6, 5, '#d8d8d0', true);   // dashed lane lines
  lane(8, 7, '#cfcfc8'); lane(W - 8, 7, '#cfcfc8');                  // edge lines
  g.globalAlpha = 1;
  // worn patches and cracks for realism
  g.globalAlpha = 0.18; g.strokeStyle = '#000'; g.lineWidth = 1.4;
  for (let i = 0; i < 26; i++) { g.beginPath(); let x = rnd() * W, y = rnd() * H; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (rnd() - 0.5) * 40; y += (rnd() - 0.2) * 40; g.lineTo(x, y); } g.stroke(); }
  g.globalAlpha = 1;
  return tex(c);
}

export function sandTexture() {
  const S = 256, c = mk(S, S), g = c.getContext('2d'), id = g.createImageData(S, S), rnd = mulberry(11), f = noiseField(S, rnd, 4);
  for (let i = 0; i < S * S; i++) { const n = f[i], gr = (rnd() - 0.5) * 18; id.data[i * 4] = 190 + n * 40 + gr; id.data[i * 4 + 1] = 160 + n * 36 + gr; id.data[i * 4 + 2] = 118 + n * 30 + gr; id.data[i * 4 + 3] = 255; }
  g.putImageData(id, 0, 0); return tex(c);
}
export function concreteTexture() {
  const S = 256, c = mk(S, S), g = c.getContext('2d'), id = g.createImageData(S, S), rnd = mulberry(5), f = noiseField(S, rnd, 4);
  for (let i = 0; i < S * S; i++) { const v = 72 + f[i] * 36 + (rnd() - 0.5) * 10; id.data[i * 4] = v * 1.03; id.data[i * 4 + 1] = v; id.data[i * 4 + 2] = v * 0.97; id.data[i * 4 + 3] = 255; }
  g.putImageData(id, 0, 0);
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, S); g.moveTo(0, i * 64); g.lineTo(S, i * 64); g.stroke(); }
  return tex(c);
}

// Water normal map: sum of sine waves, tileable, converted to a tangent-space normal map
export function waterNormal() {
  const S = 256, c = mk(S, S), g = c.getContext('2d'), id = g.createImageData(S, S), rnd = mulberry(3);
  const waves = Array.from({ length: 9 }, () => ({ kx: Math.round((rnd() * 2 - 1) * 5 + 1) , ky: Math.round((rnd() * 2 - 1) * 5 + 1), a: 0.3 + rnd() * 0.7, p: rnd() * 6.28 })).filter((w) => w.kx || w.ky);
  const h = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let v = 0; for (const w of waves) v += w.a * Math.sin(((x * w.kx + y * w.ky) / S) * 6.2832 + w.p) / (1 + 0.4 * Math.hypot(w.kx, w.ky)); h[y * S + x] = v; }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = h[y * S + ((x + 1) % S)] - h[y * S + ((x + S - 1) % S)], dy = h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x];
    const nx = -dx * 3, ny = -dy * 3, nz = 1, l = Math.hypot(nx, ny, nz), i = (y * S + x) * 4;
    id.data[i] = (nx / l * 0.5 + 0.5) * 255; id.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; id.data[i + 2] = (nz / l * 0.5 + 0.5) * 255; id.data[i + 3] = 255;
  }
  g.putImageData(id, 0, 0); return tex(c, { srgb: false });
}

// Building facades. Returns { map, emissive } for a palette. The tile is 8 bays wide x 16 floors high.
export function facadeTextures(kind, seed) {
  const W = 512, H = 1024, cols = 8, rows = 16, cw = W / cols, rh = H / rows, rnd = mulberry(seed);
  const pal = {
    cream: { wall: ['#d8bca6', '#cfae96'], glass: ['#33485a', '#1b2733'], band: '#b99a84' },
    teal:  { wall: ['#7fb9b5', '#6aa6a3'], glass: ['#27465a', '#142331'], band: '#5b928f' },
    navy:  { wall: ['#26364f', '#1c2a41'], glass: ['#4b6c8f', '#1a2c42'], band: '#16233a' },
    slate: { wall: ['#2a3140', '#222836'], glass: ['#3a4e66', '#17212e'], band: '#1a202c' }
  }[kind];
  const a = mk(W, H), ga = a.getContext('2d'), e = mk(W, H), ge = e.getContext('2d');
  const grad = ga.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, pal.wall[0]); grad.addColorStop(1, pal.wall[1]);
  ga.fillStyle = grad; ga.fillRect(0, 0, W, H);
  ge.fillStyle = '#000'; ge.fillRect(0, 0, W, H);
  // subtle wall noise
  for (let i = 0; i < 2600; i++) { ga.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${rnd() * 0.05})`; ga.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 5, 2 + rnd() * 5); }
  const warm = ['#ffc277', '#ffd9a3', '#ffb25c', '#fff0cf'], cool = ['#9fe3ff', '#6fd4ff', '#d6f3ff'];
  for (let r = 0; r < rows; r++) {
    const floorLit = rnd() < 0.18;                                        // some floors fully lit (offices)
    ga.fillStyle = pal.band; ga.fillRect(0, r * rh, W, 5);                // floor slab line
    for (let c = 0; c < cols; c++) {
      const x = c * cw + cw * 0.2, y = r * rh + rh * 0.2, w = cw * 0.6, h = rh * 0.58;
      const g2 = ga.createLinearGradient(0, y, 0, y + h); g2.addColorStop(0, pal.glass[0]); g2.addColorStop(1, pal.glass[1]);
      ga.fillStyle = g2; ga.fillRect(x, y, w, h);
      ga.fillStyle = 'rgba(255,255,255,.07)'; ga.fillRect(x, y, w * 0.4, h);   // glass sheen
      ga.fillStyle = pal.band; ga.fillRect(x - 3, y + h, w + 6, 4);            // sill
      if (floorLit || rnd() < 0.34) {
        const col = (kind === 'navy' || kind === 'slate') && rnd() < 0.5 ? cool[(rnd() * cool.length) | 0] : warm[(rnd() * warm.length) | 0];
        ge.fillStyle = col; ge.globalAlpha = 0.55 + rnd() * 0.45; ge.fillRect(x, y, w, h);
      }
    }
  }
  ge.globalAlpha = 1;
  return { map: tex(a, { aniso: 8 }), emissive: tex(e, { aniso: 8 }) };
}

// Palm frond: a feathered leaf on a transparent background (u along the leaf, v across)
export function frondTexture() {
  const W = 256, H = 128, c = mk(W, H), g = c.getContext('2d');
  g.lineCap = 'round';
  g.strokeStyle = '#3c5a2a'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W - 6, H / 2); g.stroke();
  for (let x = 10; x < W - 8; x += 8) {
    const t = x / W, len = 58 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.55) + 4;
    const col = `hsl(${105 + t * 18}, ${48 - t * 8}%, ${20 + t * 14}%)`;
    g.strokeStyle = col; g.lineWidth = 6.5 - t * 2.4;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, H / 2); g.quadraticCurveTo(x + 8, H / 2 + s * len * 0.6, x + 22 + t * 6, H / 2 + s * len); g.stroke(); }
  }
  return tex(c, { repeat: false });
}

export function glowTexture() {
  const S = 128, c = mk(S, S), g = c.getContext('2d'), gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.15, 'rgba(255,255,255,.55)'); gr.addColorStop(0.4, 'rgba(255,255,255,.14)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S); return tex(c, { repeat: false });
}
export function streakTexture() {   // soft elongated blob for light reflections on wet road
  const W = 64, H = 256, c = mk(W, H), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const m = g.createLinearGradient(0, 0, W, 0); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(0.5, 'rgba(0,0,0,0)'); m.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = m; g.fillRect(0, 0, W, H); return tex(c, { repeat: false });
}
export function beamTexture() {      // headlight cone fade
  const W = 64, H = 128, c = mk(W, H), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.15, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const m = g.createLinearGradient(0, 0, W, 0); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(0.5, 'rgba(0,0,0,0)'); m.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = m; g.fillRect(0, 0, W, H); return tex(c, { repeat: false });
}

// Neon sign: glowing outlined text on a dark backing
export function neonSign(text, color, opts = {}) {
  const W = 1024, H = opts.h || 256, c = mk(W, H), g = c.getContext('2d');
  g.fillStyle = 'rgba(6,10,20,.88)'; g.fillRect(0, 0, W, H);
  g.strokeStyle = color; g.lineWidth = 6; g.shadowColor = color; g.shadowBlur = 24;
  g.strokeRect(14, 14, W - 28, H - 28);
  let size = H * 0.55; g.font = `700 ${size}px Inter, Arial, sans-serif`;
  while (g.measureText(text).width > W - 120 && size > 20) { size -= 4; g.font = `700 ${size}px Inter, Arial, sans-serif`; }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 5; g.strokeStyle = color; g.shadowBlur = 30; g.strokeText(text, W / 2, H / 2 + 4);
  g.fillStyle = 'rgba(255,255,255,.92)'; g.shadowBlur = 12; g.fillText(text, W / 2, H / 2 + 4);
  return tex(c, { repeat: false });
}
