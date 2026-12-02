# Harshavardhan Talakanti: 3D portfolio world

An explorable 3D portfolio built with plain HTML, CSS and JavaScript plus [Three.js](https://threejs.org) (pinned r160, vendored in `vendor/`). No build step, no trackers, no external 3D models or audio files. GitHub Pages serves the files as they are.

Live: https://harshavardhan-talakanti.github.io

## How this works (plain words)

**The scene (`js/world.js`).** Everything you see is made in code from basic shapes: boxes for buildings, cylinders and spheres for trees and lampposts, a torus for the Ferris wheel, stacked slanted beams for the Eiffel Tower, flat planes for the road and the river. The colours are a soft pastel sunset palette. The sky is one big upside-down sphere with a small shader (a few lines of graphics code) that blends orange, pink and peach and draws the sun. The pink clouds are one `InstancedMesh`, which is a way to draw hundreds of copies of a squashed sphere very cheaply. The grey character and the yellow scooter are also built from boxes and cylinders; the arms and legs are pivots that get rotated to walk or ride.

**The world map.** The pink road runs straight "away" from the camera. Along it are the park with the Ferris wheel, the Seine and a stone bridge, and then the Eiffel Tower at the end of the road.

**The loader (`js/main.js`).** The world is built in 8 small steps, one per frame. The counter 000 to 100 is the smaller of "steps finished" and a minimum-time curve, so it never jumps. When it reaches 100 the "Click to Enter" button becomes active. Clicking it plays a pink cloud wipe while the pale grey intro colours fade into the sunset.

**The camera path.** The site is a list of 7 stops: Welcome, About, Skills, Projects, Experience, Education, Contact. Each stop says where the camera should sit and what it should look at. Every frame the camera moves a fraction of the way toward that target (an "ease toward" move), which gives smooth fly-throughs. At About the character walks toward the tower and the camera follows; at Skills the character rides the scooter down the road at a steady speed; at Projects the camera rises above the cloud layer; the Experience stop looks at the Ferris wheel; Education looks down the river; Contact looks at the tower and the sunset. The mouse or finger position nudges the camera a little for a parallax feel.

**The cloud transition.** When you change stops, a pink SVG cloud shape slides across the screen. At the moment the screen is fully covered (0.8 s), the code swaps the character into its new position and shows the new text, so there are no visible jumps.

**The text overlays.** All text lives in `index.html` as ordinary HTML sections. In 3D mode, CSS turns each section into a layer on top of the canvas and only the active one is visible (the others are `inert`, so keyboard focus skips them). The skill labels are projected from 3D positions to screen positions each frame (`vector.project(camera)`) so they float beside the road. On narrow portrait phones they stack at the bottom instead. After the ride, all skills are laid out in a grid.

**Controls.** Arrow keys (and PageUp/PageDown, Home, End), the on-screen arrows and dots, and the top-right icons all call the same `go(stopNumber)` function. Click or tap the character and it hops. In the Projects gallery, scrolling or the side arrows move the cards and the camera shifts sideways in sync.

**Sound (`js/audio.js`).** Sound effects are made live with the Web Audio API (oscillators and filtered noise), so there are no audio files. They are **off by default** and nothing plays until you press the Sound button (the speaker icon, top right; press `M` or click again to mute). The audio system is not even created before that first click.

**Simple version and reduced motion.** The page decides its mode before first paint. If the visitor has "reduce motion" turned on, or the browser has no WebGL, or JavaScript is off, they get the simple version: the same HTML sections stacked as a normal page, with no canvas, no loader and no animation. Everyone else can press the always-visible "Skip to simple version" link. Add `?simple` to the URL to force it, or `?3d` to force the 3D world even with reduce-motion on.

## Files

| File | What it is |
| --- | --- |
| `index.html` | All the content (real HTML text), the loader and the nav icons |
| `style.css` | Looks for both the simple page and the 3D overlays |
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
