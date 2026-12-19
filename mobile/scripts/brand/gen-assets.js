// Builds the app's brand PNGs from the two Nemo cutouts.
const { Resvg } = require('@resvg/resvg-js'); const { PNG } = require('pngjs'); const fs = require('fs'); const path = require('path');
const ART = path.resolve(__dirname, '../../assets/nemo'); const OUT = process.argv[2] || path.resolve(__dirname, '../../assets');
const PAPER = '#F5EFE6';
const poses = {
  wave: { file: 'nemo-wave.png', w: 452, h: 342, body: { x0: 12, y0: 6, x1: 408, y1: 335 } },
  jar: { file: 'nemo-jar.png', w: 458, h: 402, body: { x0: 35, y0: 8, x1: 420, y1: 395 } },
};
// Same rule as <Nemo>: body = 86% of box width, feet at 92% of box height, centred on the body.
function place(pose, box) {
  const s = (box * 0.86) / (pose.body.x1 - pose.body.x0);
  return { s, w: pose.w * s, h: pose.h * s, x: box / 2 - ((pose.body.x0 + pose.body.x1) / 2) * s, y: box * 0.92 - pose.body.y1 * s };
}
const b64 = (f) => fs.readFileSync(path.join(ART, f)).toString('base64');
function silhouette(f) { // white shape, original alpha (Android monochrome icon)
  const p = PNG.sync.read(fs.readFileSync(path.join(ART, f))); for (let i = 0; i < p.data.length; i += 4) { const dark = p.data[i] + p.data[i + 1] + p.data[i + 2] < 300; p.data[i] = p.data[i + 1] = p.data[i + 2] = 255; if (dark) p.data[i + 3] = 0; }
  return PNG.sync.write(p).toString('base64');
}
function render(name, size, { bg, inner = 1, offsetY = 0, data } = {}) {
  const pose = poses.wave; const box = size * inner; const pl = place(pose, box); const o = (size - box) / 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${bg ? `<rect width="${size}" height="${size}" fill="${bg}"/>` : ''}
    <image x="${o + pl.x}" y="${o + pl.y + offsetY * size}" width="${pl.w}" height="${pl.h}" href="data:image/png;base64,${data || b64(pose.file)}"/></svg>`;
  fs.writeFileSync(path.join(OUT, name), new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng());
  console.log('wrote', name);
}
render('splash-icon.png', 1024); // exact <Nemo> box, transparent
render('icon.png', 1024, { bg: PAPER, inner: 0.84, offsetY: -0.02 });
render('favicon.png', 48, { bg: PAPER, inner: 0.96 });
render('android-icon-foreground.png', 1024, { inner: 0.66 }); // inside the 66% safe zone
render('android-icon-monochrome.png', 1024, { inner: 0.66, data: silhouette(poses.wave.file) });
fs.writeFileSync(path.join(OUT, 'android-icon-background.png'), new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><rect width="1024" height="1024" fill="${PAPER}"/></svg>`).render().asPng());
console.log('wrote android-icon-background.png');
