# Harshavardhan Talakanti: portfolio

A calm, readable portfolio built with plain HTML, CSS and JavaScript, plus [Three.js](https://threejs.org) (pinned r160, vendored in `vendor/`) for an optional 3D background. No build step, no trackers, no CDN: the fonts are self-hosted too. GitHub Pages serves the files as they are.

Live: https://harshavardhan-talakanti.github.io

## How this works (plain words)

**It is a normal, scrolling web page first.** `index.html` holds seven sections (Welcome, About, Skills, Projects, Experience, Education, Contact) as ordinary HTML text. Nothing you read is drawn inside the 3D canvas, so the text can never be hidden by the scene. Links, the phone number and the email are real `<a>` links.

**The look (`style.css`).** One warm off-white "paper" colour, deep charcoal text and a single muted navy accent. Headlines use the serif font Newsreader, body text uses Inter; both are in `vendor/fonts/` (SIL Open Font Licence). Text panels ("sheets") are almost opaque so contrast stays high on top of the scene. The top bar is always visible, highlights the section you are in and has a thin progress line. On phones the links become a swipeable row.

**The calm 3D scene (`js/scene.js`).** Behind the page is a slowly "breathing" topographic map: a large grid whose height is a few smooth sine waves, drawn by a small shader as thin navy contour lines on paper, fading into the paper colour at the horizon. Seven small ring markers sit along a thin path, one per section. As you scroll, the camera glides along that path (`js/main.js` turns the scroll position into a number from 0 to 6 and the scene eases the camera toward it). The mouse nudges the camera very slightly. Motion is slow and small on purpose.

**Scene toggle.** The "Scene: on/off" button in the top bar turns the 3D background off (a plain paper page) or on again.

**Simple version and fallbacks.** The page decides its mode before first paint. You get the plain page (same content, no canvas) if you have "reduce motion" turned on, if the URL has `?simple`, or if WebGL is not available (the script detects that and switches itself, and hides the toggle). With JavaScript off you also get the plain page. Add `?scene` to the URL to force the scene even with reduce-motion on (it then renders without animation).

**Gentle reveals.** Sections fade up a few pixels as they scroll into view (an `IntersectionObserver`). This is skipped for reduced motion, and a timer makes sure nothing stays hidden.

## Files

| File | What it is |
| --- | --- |
| `index.html` | All the content (real HTML text) and the nav |
| `style.css` | The whole look, for both the scene and the plain page |
| `js/main.js` | Nav highlight, progress line, reveals, scene on/off, fallback |
| `js/scene.js` | The contour-map landscape, markers and camera path |
| `vendor/three.module.min.js` | Three.js r160 (MIT licence in `vendor/THREE-LICENSE.txt`) |
| `vendor/fonts/` | Newsreader and Inter (woff2) with licence notes |

## Edit and preview locally

Run `python3 -m http.server` in this folder and open http://localhost:8000 (modules need a server; double-clicking `index.html` will not work).

## Update the live site

```
git add -A
git commit -m "Describe your change"
git push
```
