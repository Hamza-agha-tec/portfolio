/**
 * Procedural textures. Everything is drawn into a canvas at runtime, so the
 * repo carries no image assets and nothing extra is downloaded.
 *
 * Each builder returns a THREE texture. `normalFromHeight` turns a greyscale
 * height canvas into a normal map, which is where most of the surface
 * realism comes from.
 */
import * as THREE from 'three';

const cache = new Map();
export function cached(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}

function canvas(size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}

function finish(c, { repeat = 1, srgb = false } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Value noise, tiling, cheap. */
function noise(ctx, size, { cells = 16, alpha = 0.3, mono = true } = {}) {
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  const grid = [];
  for (let i = 0; i <= cells; i++) {
    grid[i] = [];
    for (let j = 0; j <= cells; j++) {
      grid[i][j] = i === cells || j === cells ? grid[i % cells][j % cells] : Math.random();
    }
  }
  const smooth = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * cells, fy = (y / size) * cells;
      const x0 = Math.floor(fx), y0 = Math.floor(fy);
      const tx = smooth(fx - x0), ty = smooth(fy - y0);
      const a = grid[x0][y0], b = grid[x0 + 1][y0], c2 = grid[x0][y0 + 1], d2 = grid[x0 + 1][y0 + 1];
      const v = a * (1 - tx) * (1 - ty) + b * tx * (1 - ty) + c2 * (1 - tx) * ty + d2 * tx * ty;
      const i = (y * size + x) * 4;
      const amt = (v - 0.5) * 255 * alpha;
      d[i] += amt; d[i + 1] += amt; d[i + 2] += mono ? amt : amt * 0.4;
    }
  }
  ctx.putImageData(img, 0, 0);
}

/** Greyscale height canvas -> tangent-space normal map texture. */
export function normalFromHeight(src, strength = 2.2, repeat = 1) {
  const size = src.width;
  const sctx = src.getContext('2d');
  const h = sctx.getImageData(0, 0, size, size).data;
  const out = canvas(size);
  const octx = out.getContext('2d');
  const img = octx.createImageData(size, size);
  const at = (x, y) => h[((((y + size) % size) * size + ((x + size) % size)) * 4)] / 255;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength;
      const dy = (at(x, y - 1) - at(x, y + 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      img.data[i] = ((dx / len) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((dy / len) * 0.5 + 0.5) * 255;
      img.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  return finish(out, { repeat });
}

/* ---------------- surfaces ---------------- */

export function plaster(hex, repeat = 1) {
  return cached('plaster' + hex + repeat, () => {
    const size = 512, c = canvas(size), ctx = c.getContext('2d');
    ctx.fillStyle = '#' + new THREE.Color(hex).getHexString();
    ctx.fillRect(0, 0, size, size);
    noise(ctx, size, { cells: 24, alpha: 0.18 });
    noise(ctx, size, { cells: 90, alpha: 0.1 });
    // faint vertical weathering
    ctx.globalAlpha = 0.05;
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? '#000' : '#fff';
      const x = Math.random() * size;
      ctx.fillRect(x, 0, 1 + Math.random() * 3, size);
    }
    ctx.globalAlpha = 1;

    const hmap = canvas(size), hctx = hmap.getContext('2d');
    hctx.fillStyle = '#808080';
    hctx.fillRect(0, 0, size, size);
    noise(hctx, size, { cells: 70, alpha: 0.5 });
    return { map: finish(c, { repeat, srgb: true }), normalMap: normalFromHeight(hmap, 0.55, repeat) };
  });
}

export function asphalt(repeat = 6) {
  return cached('asphalt' + repeat, () => {
    const size = 512, c = canvas(size), ctx = c.getContext('2d');
    ctx.fillStyle = '#2b2b2e';
    ctx.fillRect(0, 0, size, size);
    noise(ctx, size, { cells: 60, alpha: 0.35 });
    noise(ctx, size, { cells: 160, alpha: 0.5 });
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = 'rgba(190,188,182,' + (0.05 + Math.random() * 0.12) + ')';
      ctx.fillRect(Math.random() * size, Math.random() * size, 1.5, 1.5);
    }
    const hmap = canvas(size), hctx = hmap.getContext('2d');
    hctx.fillStyle = '#808080';
    hctx.fillRect(0, 0, size, size);
    noise(hctx, size, { cells: 140, alpha: 0.8 });
    return { map: finish(c, { repeat, srgb: true }), normalMap: normalFromHeight(hmap, 1.6, repeat) };
  });
}

export function pavement(repeat = 8) {
  return cached('pavement' + repeat, () => {
    const size = 512, c = canvas(size), ctx = c.getContext('2d');
    ctx.fillStyle = '#b9ad98';
    ctx.fillRect(0, 0, size, size);
    noise(ctx, size, { cells: 40, alpha: 0.2 });
    ctx.strokeStyle = 'rgba(70,62,52,.45)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 4; i++) {
      const p = (i / 4) * size;
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke();
    }
    const hmap = canvas(size), hctx = hmap.getContext('2d');
    hctx.fillStyle = '#9a9a9a';
    hctx.fillRect(0, 0, size, size);
    noise(hctx, size, { cells: 50, alpha: 0.3 });
    hctx.strokeStyle = '#303030';
    hctx.lineWidth = 4;
    for (let i = 0; i <= 4; i++) {
      const p = (i / 4) * size;
      hctx.beginPath(); hctx.moveTo(p, 0); hctx.lineTo(p, size); hctx.stroke();
      hctx.beginPath(); hctx.moveTo(0, p); hctx.lineTo(size, p); hctx.stroke();
    }
    return { map: finish(c, { repeat, srgb: true }), normalMap: normalFromHeight(hmap, 2.4, repeat) };
  });
}

export function roofTile(hex = 0x8c4a35, repeat = 4) {
  return cached('roof' + hex + repeat, () => {
    const size = 512, c = canvas(size), ctx = c.getContext('2d');
    const base = new THREE.Color(hex);
    ctx.fillStyle = '#' + base.getHexString();
    ctx.fillRect(0, 0, size, size);
    const rows = 10, rh = size / rows;
    for (let r = 0; r < rows; r++) {
      ctx.fillStyle = 'rgba(0,0,0,' + (0.1 + (r % 2) * 0.06) + ')';
      ctx.fillRect(0, r * rh + rh * 0.82, size, rh * 0.18);
      for (let x = 0; x < size; x += rh) {
        ctx.strokeStyle = 'rgba(0,0,0,.18)';
        ctx.beginPath(); ctx.moveTo(x + (r % 2) * rh * 0.5, r * rh); ctx.lineTo(x + (r % 2) * rh * 0.5, r * rh + rh); ctx.stroke();
      }
    }
    noise(ctx, size, { cells: 50, alpha: 0.18 });
    const hmap = canvas(size), hctx = hmap.getContext('2d');
    hctx.fillStyle = '#909090'; hctx.fillRect(0, 0, size, size);
    for (let r = 0; r < rows; r++) {
      const g = hctx.createLinearGradient(0, r * rh, 0, r * rh + rh);
      g.addColorStop(0, '#5a5a5a'); g.addColorStop(0.7, '#c8c8c8'); g.addColorStop(1, '#484848');
      hctx.fillStyle = g; hctx.fillRect(0, r * rh, size, rh);
    }
    return { map: finish(c, { repeat, srgb: true }), normalMap: normalFromHeight(hmap, 2.8, repeat) };
  });
}

export function wood(hex = 0x6b4a2f, repeat = 3) {
  return cached('wood' + hex + repeat, () => {
    const size = 512, c = canvas(size), ctx = c.getContext('2d');
    ctx.fillStyle = '#' + new THREE.Color(hex).getHexString();
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 160; i++) {
      ctx.strokeStyle = 'rgba(0,0,0,' + (0.02 + Math.random() * 0.06) + ')';
      ctx.lineWidth = 1 + Math.random() * 3;
      const y = Math.random() * size;
      ctx.beginPath(); ctx.moveTo(0, y);
      ctx.bezierCurveTo(size / 3, y + (Math.random() - 0.5) * 12, (size * 2) / 3, y + (Math.random() - 0.5) * 12, size, y);
      ctx.stroke();
    }
    const planks = 6, ph = size / planks;
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2;
    for (let i = 1; i < planks; i++) { ctx.beginPath(); ctx.moveTo(0, i * ph); ctx.lineTo(size, i * ph); ctx.stroke(); }
    noise(ctx, size, { cells: 80, alpha: 0.12 });
    const hmap = canvas(size), hctx = hmap.getContext('2d');
    hctx.fillStyle = '#8c8c8c'; hctx.fillRect(0, 0, size, size);
    noise(hctx, size, { cells: 100, alpha: 0.35 });
    hctx.strokeStyle = '#303030'; hctx.lineWidth = 3;
    for (let i = 1; i < planks; i++) { hctx.beginPath(); hctx.moveTo(0, i * ph); hctx.lineTo(size, i * ph); hctx.stroke(); }
    return { map: finish(c, { repeat, srgb: true }), normalMap: normalFromHeight(hmap, 1.5, repeat) };
  });
}

export function zellige(repeat = 4) {
  return cached('zellige' + repeat, () => {
    const size = 512, c = canvas(size), ctx = c.getContext('2d');
    ctx.fillStyle = '#17323a'; ctx.fillRect(0, 0, size, size);
    const n = 8, s = size / n;
    const palette = ['#2d7d74', '#1d5660', '#c9a227', '#e8e2d2', '#216a73'];
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        ctx.save();
        ctx.translate(x * s + s / 2, y * s + s / 2);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = palette[(x + y) % palette.length];
        const k = s * 0.36;
        ctx.fillRect(-k, -k, k * 2, k * 2);
        ctx.restore();
      }
    }
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2;
    for (let i = 0; i <= n; i++) {
      ctx.beginPath(); ctx.moveTo(i * s, 0); ctx.lineTo(i * s, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * s); ctx.lineTo(size, i * s); ctx.stroke();
    }
    const hmap = canvas(size), hctx = hmap.getContext('2d');
    hctx.fillStyle = '#c0c0c0'; hctx.fillRect(0, 0, size, size);
    hctx.strokeStyle = '#303030'; hctx.lineWidth = 5;
    for (let i = 0; i <= n; i++) {
      hctx.beginPath(); hctx.moveTo(i * s, 0); hctx.lineTo(i * s, size); hctx.stroke();
      hctx.beginPath(); hctx.moveTo(0, i * s); hctx.lineTo(size, i * s); hctx.stroke();
    }
    return { map: finish(c, { repeat, srgb: true }), normalMap: normalFromHeight(hmap, 2.0, repeat) };
  });
}

/** Lit window grid for distant filler buildings. */
export function windowGrid(cols = 6, rows = 10) {
  return cached('wgrid' + cols + rows, () => {
    const size = 256, c = canvas(size), ctx = c.getContext('2d');
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, size, size);
    const cw = size / cols, rh = size / rows;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const lit = Math.random();
        if (lit < 0.42) continue;
        const warm = lit > 0.86;
        ctx.fillStyle = warm ? '#ffd9a0' : '#f2c57c';
        ctx.globalAlpha = 0.5 + Math.random() * 0.5;
        ctx.fillRect(x * cw + cw * 0.22, y * rh + rh * 0.24, cw * 0.56, rh * 0.46);
      }
    }
    ctx.globalAlpha = 1;
    return finish(c, { srgb: true });
  });
}

export function disposeTextures() {
  cache.forEach((v) => {
    if (v && v.isTexture) v.dispose();
    else if (v) Object.values(v).forEach((t) => t && t.isTexture && t.dispose());
  });
  cache.clear();
}
