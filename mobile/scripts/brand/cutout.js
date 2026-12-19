// Usage: node cutout.js in.png out.png  → transparent, cropped PNG + JSON metadata on stdout.
const { PNG } = require('pngjs'); const fs = require('fs');
const [inp, out] = process.argv.slice(2);
const p = PNG.sync.read(fs.readFileSync(inp));
const W = p.width, H = p.height, d = p.data;
const px = (i) => [d[i*4], d[i*4+1], d[i*4+2]];
// Background = warm, low-chroma pixels (cream card, white corners, grey-cream shadow).
// Near the feet, the contact shadow is slightly green-tinted: there, anything low-chroma counts as background.
const isBg = (i) => { const [r, g, b] = px(i); const chroma = Math.max(r, g, b) - Math.min(r, g, b); const y = (i / W) | 0;
  if (y > H * 0.8) return chroma < 75 && r + g + b > 200;
  return chroma < 42 && g - r < 6 && r + g + b > 240; };
const bg = new Uint8Array(W * H);
const stack = [];
for (let x = 0; x < W; x++) stack.push(x, (H - 1) * W + x);
for (let y = 0; y < H; y++) stack.push(y * W, y * W + W - 1);
while (stack.length) {
  const i = stack.pop(); if (bg[i] || !isBg(i)) continue; bg[i] = 1;
  const x = i % W, y = (i / W) | 0;
  if (x > 0) stack.push(i - 1); if (x < W - 1) stack.push(i + 1); if (y > 0) stack.push(i - W); if (y < H - 1) stack.push(i + W);
}
// Alpha: 255 inside, 0 bg, then a 3x3 blur so the edge is anti-aliased.
const a0 = new Float32Array(W * H); for (let i = 0; i < W * H; i++) a0[i] = bg[i] ? 0 : 255;
const a = new Float32Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  let s = 0, n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H) { s += a0[yy * W + xx]; n++; } }
  a[y * W + x] = Math.min(a0[y * W + x], s / n);
}
// Drop small specks (< 40 px) that survived, but keep sparkles.
const comp = new Int32Array(W * H).fill(-1); const sizes = [];
for (let i = 0; i < W * H; i++) { if (a[i] < 128 || comp[i] >= 0) continue; const id = sizes.length; let n = 0; const st = [i]; comp[i] = id;
  while (st.length) { const j = st.pop(); n++; const x = j % W, y = (j / W) | 0; for (const k of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, y > 0 ? j - W : -1, y < H - 1 ? j + W : -1]) if (k >= 0 && comp[k] < 0 && a[k] >= 128) { comp[k] = id; st.push(k); } }
  sizes.push(n); }
for (let i = 0; i < W * H; i++) if (comp[i] >= 0 && sizes[comp[i]] < 40) a[i] = 0;
// Crop to content + padding.
let x0 = W, y0 = H, x1 = 0, y1 = 0;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (a[y * W + x] > 8) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
const PAD = 6; x0 = Math.max(0, x0 - PAD); y0 = Math.max(0, y0 - PAD); x1 = Math.min(W - 1, x1 + PAD); y1 = Math.min(H - 1, y1 + PAD);
const cw = x1 - x0 + 1, ch = y1 - y0 + 1; const o = new PNG({ width: cw, height: ch });
for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const si = (y + y0) * W + (x + x0), di = (y * cw + x) * 4; o.data[di] = d[si*4]; o.data[di+1] = d[si*4+1]; o.data[di+2] = d[si*4+2]; o.data[di+3] = Math.round(a[si]); }
fs.writeFileSync(out, PNG.sync.write(o));
// Body bounds (largest component) and eyes (two largest dark blobs inside it).
let big = sizes.indexOf(Math.max(...sizes)); let bx0 = W, by0 = H, bx1 = 0, by1 = 0;
for (let i = 0; i < W * H; i++) if (comp[i] === big) { const x = i % W, y = (i / W) | 0; bx0 = Math.min(bx0, x); by0 = Math.min(by0, y); bx1 = Math.max(bx1, x); by1 = Math.max(by1, y); }
const dark = (i) => { const [r, g, b] = px(i); return r + g + b < 170 && a[i] > 200; };
const seen = new Uint8Array(W * H); const blobs = [];
for (let i = 0; i < W * H; i++) { if (seen[i] || !dark(i)) continue; const st = [i]; seen[i] = 1; let n = 0, mx0 = W, my0 = H, mx1 = 0, my1 = 0;
  while (st.length) { const j = st.pop(); n++; const x = j % W, y = (j / W) | 0; mx0 = Math.min(mx0, x); my0 = Math.min(my0, y); mx1 = Math.max(mx1, x); my1 = Math.max(my1, y);
    for (const k of [j - 1, j + 1, j - W, j + W]) if (k >= 0 && k < W * H && !seen[k] && dark(k)) { seen[k] = 1; st.push(k); } }
  blobs.push({ n, x0: mx0, y0: my0, x1: mx1, y1: my1 }); }
const eyes = blobs.filter((b) => { const w = b.x1 - b.x0, h = b.y1 - b.y0; return w > 15 && h > 15 && w / h > 0.6 && w / h < 1.6; }).sort((p, q) => q.n - p.n).slice(0, 2).sort((p, q) => p.x0 - q.x0)
  .map((b) => { const rx = (b.x1 - b.x0) / 2 + 2, ry = (b.y1 - b.y0) / 2 + 2, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
    // Lid colour: average body colour in a ring just outside the eye (left, right, below).
    let r = 0, g = 0, bl = 0, n = 0; for (const [sx, sy] of [[cx - rx - 6, cy], [cx + rx + 6, cy], [cx, cy + ry + 7], [cx - rx - 4, cy - ry * 0.5], [cx + rx + 4, cy - ry * 0.5]]) { const i = Math.round(sy) * W + Math.round(sx); const c = px(i); r += c[0]; g += c[1]; bl += c[2]; n++; }
    const hex = '#' + [r, g, bl].map((v) => Math.round(v / n).toString(16).padStart(2, '0')).join('');
    return { cx: +(cx - x0).toFixed(1), cy: +(cy - y0).toFixed(1), rx: +rx.toFixed(1), ry: +ry.toFixed(1), lid: hex }; });
// Mean body colour (for tokens).
let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < W * H; i++) if (comp[i] === big && !dark(i)) { const c = px(i); if (c[1] > c[0] + 30) { r += c[0]; g += c[1]; b += c[2]; n++; } }
console.log(JSON.stringify({ file: out, width: cw, height: ch, body: { x0: bx0 - x0, y0: by0 - y0, x1: bx1 - x0, y1: by1 - y0 }, eyes, mint: '#' + [r, g, b].map((v) => Math.round(v / n).toString(16).padStart(2, '0')).join('') }));
