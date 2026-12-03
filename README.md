# Harshavardhan Talakanti – personal portfolio

This is my personal portfolio site: https://harshavardhan-talakanti.github.io/

A single page: hero, selected work (3 projects), experience timeline, skills, about/education and contact. Dark (`#0A0A0A`) with orange (`#FF5C1F`) accents and big uppercase condensed type (Anton).

## How this works (plain words)

- **Built with React + Vite + Tailwind CSS + Framer Motion.** React builds the page from small pieces (components), Tailwind styles it with utility classes, Framer Motion does the scroll reveals, and Vite bundles everything into a few small static files. There is no server and no database.
- **Where the words are:** all text is in `source/src/data.js`. Contact details, the photo, the resume and the LinkedIn link are in `source/src/config.js`.
- **Loading counter:** `Loader.jsx` counts 0 → 100 while the heading font loads, then fades away. It is skipped for people who set "reduce motion".
- **The "ride":** `Journey.jsx` draws a thin line down the left edge. As you scroll, the orange part grows and a glowing dot travels down it. Each section fades in as it scrolls into view (`Reveal.jsx`).
- **Cursor glow:** `CursorGlow.jsx` shows a soft orange glow that follows the mouse for 6 seconds after the page opens, then fades out for good. Mouse devices only.
- **Accessible and fast:** semantic HTML, a skip link, visible focus outlines, high-contrast colours, no 3D or canvas, the font is self-hosted (no external requests), and animations stop when the visitor prefers reduced motion. If JavaScript is off, a plain-HTML copy of the content is shown (generated from `data.js` at build time).
- **Deploying:** GitHub Pages serves the repo root, so the *built* files (`index.html`, `assets/`) are committed at the root and the source lives in `source/`. `npm run publish:root` builds and copies the result to the root.

## Run it locally

```bash
cd source
npm install
npm run dev          # http://localhost:5173
npm run build        # builds to source/dist
npm run publish:root # builds and copies the site to the repo root (then commit + push)
```

## Fill in the placeholders

Everything is in one file: `source/src/config.js`.

1. **Photo** – save your portrait as `source/public/assets/photo.jpg` and rebuild. Until the file exists the site shows an "HT" monogram. The build checks for the file automatically.
2. **Resume** – save your PDF as `source/public/resume.pdf` and rebuild. Until it exists, both resume buttons say "Resume coming soon" and are disabled. After `npm run publish:root`, `resume.pdf` and `assets/photo.jpg` end up at the site root (commit them).
3. **LinkedIn** – set `linkedin: 'https://www.linkedin.com/in/…'` in `config.js` and rebuild. Until then the Contact section shows a marked placeholder, not a link.

### Checklist of what is still missing

- [ ] Portrait photo (`public/assets/photo.jpg`)
- [ ] Resume PDF (`public/resume.pdf`)
- [ ] LinkedIn URL (`config.js`)

Email, phone and GitHub are already filled in. All other text is exactly what is in the written brief – no extra metrics, projects or claims.

## Credits and licences

- Anton font – SIL Open Font License 1.1 (self-hosted; licence in `source/ANTON-OFL-LICENSE.txt`).
- React, Vite, Tailwind CSS, Framer Motion – MIT.
