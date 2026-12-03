# Harshavardhan Talakanti – portfolio

Live: https://harshavardhan-talakanti.github.io/

A one-page portfolio (hero, about, skills, projects, experience, education, contact) with an optional cinematic 3D background: a drive down a wet coastal city street from golden hour to dusk. Each section is a stop on the drive and the camera moves as you scroll.

**To be honest about what this is:** it is a browser scene built with Three.js, not a game engine, and it does not look like a AAA game. It uses simple procedural shapes (boxes, extrusions, instanced meshes) with good lighting, reflections and post-processing to feel cinematic. I do not claim GTA-level quality.

## How it works (plain words)

- **The page is normal HTML.** All the text lives in ordinary HTML panels with solid dark backgrounds, so it is always readable, searchable and accessible. The 3D scene is a canvas fixed behind the page.
- **Scroll drives the camera.** `js/main.js` turns the scroll position into a number from 0 to 6 (which stop you are at). `js/scene.js` moves the camera along a smooth path through seven preset camera positions, and the car drives forward with it. The same number sets the time of day: lights, neon and windows turn on as it gets darker.
- **The sky** is a real sunset photo-panorama (an HDRI from Poly Haven). It is drawn as the background and also used to light and reflect in every material (image-based lighting).
- **The world** (`js/world.js`) is generated in code: a curved road, sidewalks, beach and sea, merged building blocks with window textures drawn on a canvas, palm trees, street lamps, neon signs, a pier, an observatory dome, the teal car and oncoming traffic. Nothing is downloaded except the sky image.
- **Wet road reflections** use a planar mirror (Three.js `Reflector`) blended in only where a noise mask says there are puddles, plus a glossy roughness drop in the same puddles.
- **The look** comes from post-processing: bloom on bright neon and lights, a light-shaft and lens-flare pass around the sun, ACES tone mapping, a teal/orange colour grade, vignette, film grain and anti-aliasing.
- **Performance.** The scene code and the 1 MB sky image only load when the 3D version starts, behind a loading screen with progress. It measures frame rate and drops to the Low preset (no mirror reflections or light shafts, lower resolution) if it runs slowly. A Quality button switches manually. Phones start on Low.
- **Fallbacks.** If WebGL 2 is missing, if the visitor prefers reduced motion, or if the URL has `?simple`, the clean readable page is shown instead. The "Simple version" button switches at any time. With JavaScript off, the content is still a normal page.
- **Controls:** scroll, swipe, the nav, the side dots, or the left/right arrow keys.

URL options: `?simple` (no 3D), `?scene` (force 3D), `?q=low` or `?q=high`.

## Files

- `index.html`, `style.css`, `js/main.js` – page, styling, scroll/nav behaviour.
- `js/scene.js` – renderer, sky and lighting, camera path, post-processing, quality control.
- `js/world.js`, `js/textures.js` – the procedural city, car and canvas textures.
- `vendor/` – Three.js and the few Three.js add-on modules used (post-processing, Reflector, RGBELoader), plus self-hosted fonts. No CDN, no build step.
- `assets/sky.hdr` – the sky panorama.

## Credits and licences

- **Three.js** r160 – MIT licence (`vendor/THREE-LICENSE.txt`).
- **Sky HDRI** – "Industrial Sunset 02 (Puresky)" from Poly Haven, CC0 (public domain). Sky edits by Jarod Guest, original photography by Sergej Majboroda. https://polyhaven.com/
- **Fonts** – Newsreader and Inter, SIL Open Font License 1.1, self-hosted (`vendor/fonts/README.txt`).
- No other third-party models or textures; everything else is generated in code.

## Not verified

Tested in headless Chrome with software WebGL only. Not tested: real GPU frame rate, real touch devices, Safari, Firefox.
