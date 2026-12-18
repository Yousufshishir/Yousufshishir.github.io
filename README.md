# Md. Yousuf — Portfolio

A static site (HTML, CSS, JavaScript). No build step, no external requests: fonts, Three.js and every image are in this folder.

## Deploy on GitHub Pages (free)

1. Create a new public repository on GitHub. Name it `Yousufshishir.github.io` to get `https://yousufshishir.github.io/`, or any other name for `https://yousufshishir.github.io/<name>/`.
2. Upload everything in this folder (so `index.html` is at the top of the repository). With git:
   ```
   git init
   git add .
   git commit -m "Portfolio"
   git branch -M main
   git remote add origin https://github.com/Yousufshishir/<repo>.git
   git push -u origin main
   ```
3. On GitHub open **Settings → Pages**, set **Source** to **Deploy from a branch**, pick `main` and `/ (root)`, and save. The site is live after about a minute.

Netlify or Vercel also work: drag this folder in, no settings needed.

## Run it on your computer

Browsers block scripts and 3D textures when a page is opened by double-click. Start a small server in this folder instead:

```
python3 -m http.server 8000
```

then open `http://localhost:8000`.

## Edit

- Text and project cards: `index.html`
- Colours, spacing, fonts: `css/style.css` (variables are at the top, `--acc` is the orange)
- Portrait with orbiting screens in the hero: `js/orbit.js`; the Smart Fire circuit: `js/board3d.js`; the rotating screen rings: `js/ring.js`
- Screenshots: `assets/shots/<project>/NN.jpg` (540 × 1200)
- CV files: `assets/cv/`
- APK links and QR codes: the `Download APK` buttons in `index.html` and `assets/img/qr-*.svg`
