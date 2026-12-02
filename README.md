# Harshavardhan Talakanti: portfolio site

A single-page portfolio built with plain HTML, CSS and JavaScript. No framework, no build step, no trackers.
Live at https://harshavardhan-talakanti.github.io

## How this site works (plain words)

- **`index.html`** is the page. It holds all the text, split into six sections: Hero (01), About (02), Experience (03), Skills (04), Projects (05), Contact (06). Edit wording here.
- **`style.css`** is the look. The colours and fonts are at the top in `:root` (change `--accent` to change the orange). The giant outlined words are text with a transparent fill and a thin outline (`-webkit-text-stroke`). The floating chips move with a CSS `@keyframes float` animation.
- **`script.js`** adds three small behaviours:
  1. Items with class `reveal` fade in when you scroll to them (using `IntersectionObserver`).
  2. The side numbers (01 to 06) highlight the section you are in.
  3. It checks whether `assets/photo.png` exists and, if so, shows it in the hero.
- **Reduced motion:** if a visitor's device asks for less motion, all animations are switched off in CSS and the content just shows.
- **Hosting:** GitHub Pages serves the files in this repo's `main` branch directly. Pushing a change updates the site within a minute or two.
- The only outside request is Google Fonts (Anton and Inter) from the `<link>` in `index.html`.

## Add a photo later

1. Make a cutout photo with a transparent background (a PNG of just you, head and shoulders works best).
2. Save it as `assets/photo.png`.
3. Commit and push. The hero then shows your photo in place of the "HT" monogram. Delete the file to go back.

## Edit and preview locally

Open `index.html` in a browser, or run `python3 -m http.server` in this folder and visit http://localhost:8000
(the photo check needs the local server, not a double-clicked file).

## Update the live site

```
git add -A
git commit -m "Describe your change"
git push
```
