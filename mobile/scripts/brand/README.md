# Brand assets

Rebuilds Nemo's cutouts and the app's icons / splash image from the official
character art (the two images on the hackathon brief's Notion page).

The scripts need two dev-only libraries that the app doesn't ship. Install them
somewhere temporary, outside the app, then run:

```bash
npm install --prefix /tmp/brand pngjs@7 @resvg/resvg-js
export NODE_PATH=/tmp/brand/node_modules

# 1. Cut Nemo out of the cream background (prints sizes + eye positions as JSON)
node scripts/brand/cutout.js original-wave.png assets/nemo/nemo-wave.png
node scripts/brand/cutout.js original-jar.png  assets/nemo/nemo-jar.png

# 2. Regenerate icon, adaptive icons, favicon and splash-icon into assets/
node scripts/brand/gen-assets.js
```

If a cutout's size changes, copy the printed `width`, `height` and `body` into
`poses` in both `gen-assets.js` and `src/components/nemo/art.ts`. Check the eye
ellipses too: the blink lids are drawn there.
