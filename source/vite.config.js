import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { config } from './src/config.js';
import { person, projects, experience, skills, education } from './src/data.js';

const has = (f) => existsSync(resolve(import.meta.dirname, 'public', f));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Plain-HTML copy of the content for visitors without JavaScript (and for search engines).
function noscriptContent() {
  return `<noscript><main style="font-family:Arial,sans-serif;max-width:760px;margin:0 auto;padding:24px;background:#0A0A0A;color:#fff;line-height:1.5">
<h1 style="color:#FF5C1F">${esc(person.name)}</h1><p><strong>${esc(person.role)}</strong> · ${esc(person.location)}</p><p>${esc(person.line)}</p>
<h2 style="color:#FF5C1F">Work that ships</h2>${projects.map((p) => `<h3>${p.no} — ${esc(p.company)}: ${esc(p.title)} (${esc(p.dates)})</h3><ul>${p.points.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`).join('')}
<h2 style="color:#FF5C1F">Experience</h2><ul>${experience.map((e) => `<li>${esc(e.company)} — ${esc(e.role)}, ${esc(e.place)}, ${esc(e.dates)}</li>`).join('')}</ul>
<h2 style="color:#FF5C1F">Skills</h2><ul>${skills.map(([g, l]) => `<li><strong>${esc(g)}:</strong> ${esc(l.join(', '))}</li>`).join('')}</ul>
<h2 style="color:#FF5C1F">Education</h2><ul>${education.map((e) => `<li>${esc(e.degree)}, ${esc(e.school)}, ${esc(e.dates)}</li>`).join('')}</ul>
<h2 style="color:#FF5C1F">Let's work together</h2><p>Email: <a style="color:#FF5C1F" href="mailto:${config.email}">${config.email}</a><br>Phone: <a style="color:#FF5C1F" href="tel:${config.phoneHref}">${esc(config.phone)}</a><br>GitHub: <a style="color:#FF5C1F" href="${config.github}">${config.github}</a></p><p>Thank you for visiting</p></main></noscript>`;
}

export default defineConfig({
  base: './',
  plugins: [
    react(),
    { name: 'noscript-content', transformIndexHtml: (html) => html.replace('<!--NOSCRIPT-->', noscriptContent()) }
  ],
  define: { __HAS_RESUME__: JSON.stringify(has(config.resumeFile)), __HAS_PHOTO__: JSON.stringify(has(config.photoFile)) },
  build: { target: 'es2020', assetsInlineLimit: 0, chunkSizeWarningLimit: 300 }
});
