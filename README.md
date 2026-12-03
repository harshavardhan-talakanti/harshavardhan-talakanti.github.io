# Harshavardhan Talakanti: San Francisco golden-hour portfolio

A personal portfolio built as one slow, scroll-driven fly-through of a pink, low-poly San Francisco at golden hour. Plain HTML, CSS and JavaScript plus [Three.js](https://threejs.org) r160, vendored in `vendor/`. No build step, no CDN, no trackers, no external models, images or audio files.

Live: https://harshavardhan-talakanti.github.io

## What this is, honestly

It is a **stylised browser scene inspired by a low-poly "fly-through" reel, not a copy of it.** Everything is generated in code (flat-shaded low-poly shapes, a simple guide character, block letters), set in San Francisco: Golden Gate Bridge, the Bay with a ferry, the SkyStar wheel, salmon Painted Ladies, Coit Tower, Salesforce Tower and the Transamerica Pyramid. The guide is a generic stylised character; no face likeness and the photo is not used in 3D.

## How this works (plain words)

- The page is a normal scrolling page with 8 tall sections. As you scroll, a smoothed number says "how far through the 8 scenes are we". The 3D camera follows that number slowly, so it lingers on each scene.
- 1 Hero, 2 Scooter journey, 3 About me, 4 Ascent and fall, 5 Projects (floating cards), 6 Skills (labels floating past on the scooter ride), 7 Experience & education, 8 Contact.
- There are 7 little "sets" built far apart in the same 3D space; only the one you are in is drawn. A white paint-stroke wipe covers the jump from one set to the next.
- All readable text (name, about, projects, skills, experience, contact) is ordinary HTML laid over the canvas, so it stays sharp and accessible. The 3D only carries art.
- Navigation: scroll, swipe, arrow keys / PageUp / PageDown / Home / End, the prev/next buttons or the dots on the left. The top-left pill shows the current scene.
- Sound is off by default. The button turns on a small synthesised ambient pad and a whoosh on scene changes (WebAudio, no audio files).
- Quality adapts: it starts on High on desktop and Low on phones (`?q=low` or `?q=high` to force), and drops itself to Low if the frame rate is poor. The "Quality" button switches manually.
- Fallbacks: with reduced-motion on, no WebGL2, no JavaScript or `?simple`, you get a plain readable stacked page with all the content. `?scene` forces the animation even with reduced-motion. The "Simple version" / "Animated scene" button toggles.

## Run locally

```
python3 -m http.server 8000
# open http://localhost:8000
```

ES modules need a server (opening `index.html` as a file will not work).

## Fill in the placeholders

Edit `js/config.js`:

| Item | State | What to do |
| --- | --- | --- |
| LinkedIn | placeholder ("[YOUR LINKEDIN URL]") | set `linkedin` to your profile URL |
| Resume | disabled "Resume coming soon" | put the PDF in the site root and set `resumeFile: 'resume.pdf'` |
| Photo | not used in 3D | optionally add `assets/photo.jpg`; nothing reads it today |

Email, phone (`tel:`/`mailto:` links) and GitHub are set in the same file.

## Files

- `index.html`, `style.css`: content and layout (all text lives here).
- `js/world.js`: builds the low-poly world, character, scooters and block letters.
- `js/scenes.js`: the 8 scenes (camera paths, colour grades, actors, skill label anchors).
- `js/engine.js`: renderer, sky, lights, wipes, labels, adaptive quality.
- `js/main.js`: page controller, navigation, fallbacks. `js/audio.js`: sound. `js/config.js`: your details.
- `vendor/`: Three.js r160 (MIT) and `BufferGeometryUtils`; Inter font (SIL OFL).

## Not verified

Tested with headless Chrome using software WebGL only. Real-GPU frame rates, touch gestures on a real phone, Safari/Firefox and the actual sound output were not checked.
