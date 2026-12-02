# Harshavardhan Talakanti: 3D portfolio world

An explorable 3D portfolio built with plain HTML, CSS and JavaScript plus [Three.js](https://threejs.org) (pinned r160, vendored in `vendor/`). No build step, no trackers, no external 3D models or audio files. GitHub Pages serves the files as they are.

Live: https://harshavardhan-talakanti.github.io

## How this works (plain words)

**The idea: "Neural City".** The portfolio is a night city whose landmarks are visual metaphors for the kind of work it describes (retrieval, neural networks, face landmarks). They are decoration, not data or claims.

**The scene (`js/world.js`).** Everything is made in code from basic shapes: boxes for buildings, cylinders and spheres for trees and street lights, flat planes for the road and the river. Windows, neon signs and the hologram are small drawings made on the fly (canvas textures). The sky is one big upside-down sphere with a small shader (a few lines of graphics code) that draws the deep navy gradient, the stars and the moon. Hundreds of copies of a shape (windows, clouds, document tiles) are drawn cheaply with `InstancedMesh`. The glowing dots (network nodes, data packets, vector points) are one custom `Points` shader each. The character and the dark scooter with its cyan glow are built from boxes and cylinders; arms and legs are pivots that rotate to ride or type.

**The world map.** A glowing data highway runs "away" from the camera. Along it: the hologram terminal (About), a RAG district where document tiles fly into a glowing vector-space cloud and a query beam lights up the nearest neighbours (Skills), a river with a steel bridge, neon-signed towers for Stitch Fix, Walmart and Lenskart (a scanner shows a 68-point face-landmark mesh over a low-poly head), then an observatory and campus (Education). A huge neural-network constellation hangs in the sky, with signals travelling along its edges. The Projects stop rises above the clouds to a command-deck hangar; Contact is on a rooftop.

**The loader (`js/main.js`).** The world is built in 11 small steps, one per frame, and each step prints a line in the boot terminal. The counter 000 to 100 is the smaller of "steps finished" and a minimum-time curve, so it never jumps. When it reaches 100 the "Click to Enter" button becomes active.

**The camera path.** The site is a list of 7 stops: Welcome, About, Skills, Projects, Experience, Education, Contact. Each stop says where the camera should sit and what it should look at. Every frame the camera moves a fraction of the way toward that target (an "ease toward" move), which gives smooth fly-throughs. The mouse or finger position nudges the camera a little for a parallax feel. At Skills you ride down the data highway; moving the pointer (or dragging a finger) steers, and you can collect glowing data nodes (a small score badge counts them; it is just a game, not a metric).

**The glitch transition.** When you change stops, the screen glitches and a scan line sweeps across. At the moment the screen is fully covered (0.8 s), the code moves the character and shows the new text, so there are no visible jumps.

**The text overlays.** All text lives in `index.html` as ordinary HTML sections. In 3D mode, CSS turns each section into a layer on top of the canvas and only the active one is visible (the others are `inert`, so keyboard focus skips them). The skill labels are projected from 3D positions to screen positions each frame (`vector.project(camera)`) so they float beside the road. On narrow portrait phones they stack at the bottom instead. After the ride, all skills are laid out in a grid.

**Controls.** Arrow keys (and PageUp/PageDown, Home, End), the on-screen arrows and dots, and the top-right icons all call the same `go(stopNumber)` function. Click or tap the character and it hops. In the Projects gallery, scrolling or the side arrows move the cards and the camera shifts sideways in sync.

**Sound (`js/audio.js`).** Sound effects are made live with the Web Audio API (oscillators and filtered noise), so there are no audio files. They are **off by default** and nothing plays until you press the Sound button (the speaker icon, top right; press `M` or click again to mute). The audio system is not even created before that first click.

**Simple version and reduced motion.** The page decides its mode before first paint. If the visitor has "reduce motion" turned on, or the browser has no WebGL, or JavaScript is off, they get the simple version: the same HTML sections stacked as a normal page, with no canvas, no loader and no animation. Everyone else can press the always-visible "Skip to simple version" link. Add `?simple` to the URL to force it, or `?3d` to force the 3D world even with reduce-motion on.

## Files

| File | What it is |
| --- | --- |
| `index.html` | All the content (real HTML text), the loader and the nav icons |
| `style.css` | Dark theme for both the simple page and the 3D overlays |
| `js/main.js` | Mode switch, loader, stops, camera, controls, labels |
| `js/world.js` | The procedural 3D scene |
| `js/audio.js` | Synthesised sound effects |
| `vendor/three.module.min.js` | Three.js r160 (MIT licence in `vendor/THREE-LICENSE.txt`) |

## Edit and preview locally

Run `python3 -m http.server` in this folder and open http://localhost:8000 (modules need a server; double-clicking `index.html` will not work).

## Update the live site

```
git add -A
git commit -m "Describe your change"
git push
```
