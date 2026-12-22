// Procedural textures: everything the room needs is painted in code, so the site loads no texture files.
import * as THREE from 'three';

let seed = 7;
export const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
export const rr = (a, b) => a + (b - a) * rnd();

export function canvasTex(w, h, draw, { srgb = true, repeat = null, aniso = 8 } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

function speckle(g, w, h, n, alpha, light = true) {
  for (let i = 0; i < n; i++) {
    const v = light ? 255 : 0;
    g.fillStyle = `rgba(${v},${v},${v},${rnd() * alpha})`;
    g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
  }
}

// Floor boards: one colour sheet and one gloss sheet painted from the same plank layout.
export function floorTex() {
  const S = 1024, rows = 9, ph = S / rows, planks = [];
  for (let r = 0; r < rows; r++) { let x = -rnd() * 400; while (x < S) { const len = 380 + rnd() * 420; planks.push({ r, x, len, t: rnd(), g: rnd() }); x += len; } }
  const opt = { repeat: [2.2, 2.6] };
  const map = canvasTex(S, S, (g) => {
    planks.forEach(({ r, x, len, t }) => {
      g.fillStyle = `rgb(${118 + t * 54 | 0},${47 + t * 30 | 0},${27 + t * 17 | 0})`;
      g.fillRect(x, r * ph, len, ph);
      for (let i = 0; i < 46; i++) {
        const y = r * ph + rnd() * ph;
        g.strokeStyle = `rgba(${rnd() < .55 ? '58,18,8' : '236,150,96'},${0.05 + rnd() * 0.11})`;
        g.lineWidth = .6 + rnd() * 1.4;
        g.beginPath(); g.moveTo(x, y);
        g.bezierCurveTo(x + len * .3, y + rr(-5, 5), x + len * .7, y + rr(-5, 5), x + len, y + rr(-3, 3));
        g.stroke();
      }
      g.fillStyle = 'rgba(30,9,4,.6)'; g.fillRect(x + len - 2, r * ph, 2.5, ph);
    });
    for (let r = 0; r < rows; r++) { g.fillStyle = 'rgba(30,9,4,.65)'; g.fillRect(0, r * ph, S, 2.5); g.fillStyle = 'rgba(255,200,150,.09)'; g.fillRect(0, r * ph + 3, S, 1.5); }
  }, opt);
  const rough = canvasTex(S, S, (g) => {
    planks.forEach(({ r, x, len, g: k }) => { const v = 62 + k * 38 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, r * ph, len, ph); g.fillStyle = 'rgb(210,210,210)'; g.fillRect(x + len - 2, r * ph, 2.5, ph); });
    for (let r = 0; r < rows; r++) { g.fillStyle = 'rgb(210,210,210)'; g.fillRect(0, r * ph, S, 2.5); }
    speckle(g, S, S, 9000, .1, true);
  }, { ...opt, srgb: false });
  return { map, rough };
}

// Dark desk wood.
export function deskTex() {
  return canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#231716'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 620; i++) {
      const y = rnd() * h;
      g.strokeStyle = `rgba(${rnd() < .55 ? '6,3,5' : '128,82,62'},${0.05 + rnd() * 0.12})`;
      g.lineWidth = .5 + rnd() * 1.6;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(w * .3, y + rr(-9, 9), w * .7, y + rr(-9, 9), w, y + rr(-5, 5));
      g.stroke();
    }
  });
}

// Warm bed-frame / window wood.
export function warmWoodTex() {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#c0703c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 300; i++) {
      const x = rnd() * w;
      g.strokeStyle = `rgba(${rnd() < .5 ? '90,40,14' : '250,180,120'},${0.05 + rnd() * 0.12})`;
      g.lineWidth = .6 + rnd() * 1.8;
      g.beginPath();
      g.moveTo(x, 0);
      g.bezierCurveTo(x + rr(-8, 8), h * .3, x + rr(-8, 8), h * .7, x + rr(-5, 5), h);
      g.stroke();
    }
  });
}

// Fine grey noise, used as bump / roughness so flat colours never look like plastic.
export function noiseTex(size = 256, strength = 0.5, repeat = [4, 4]) {
  return canvasTex(size, size, (g, w, h) => {
    const d = g.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      const v = 128 + (rnd() - .5) * 255 * strength;
      d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v;
      d.data[i * 4 + 3] = 255;
    }
    g.putImageData(d, 0, 0);
  }, { srgb: false, repeat });
}

// Woven cloth: bump for bedding and curtain.
export function weaveTex(repeat = [18, 18]) {
  return canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) {
      const v = ((x + y) / 4) % 2 ? 150 : 104;
      g.fillStyle = `rgb(${v + rr(-14, 14)},${v},${v})`;
      g.fillRect(x, y, 4, 4);
    }
  }, { srgb: false, repeat });
}

// Buttoned leather: creases between buttons and a dimple at each one.
export function tuftTex(cols = 2, rows = 3) {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, w, h);
    const pts = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) pts.push([(c + .5) / cols * w, (r + .5) / rows * h]);
    g.lineCap = 'round';
    pts.forEach(([x, y]) => {
      [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
        const L = (dx && dy) ? 150 : 120;
        const gr = g.createLinearGradient(x, y, x + dx * L, y + dy * L);
        gr.addColorStop(0, 'rgba(20,20,20,.75)'); gr.addColorStop(1, 'rgba(20,20,20,0)');
        g.strokeStyle = gr; g.lineWidth = 9;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx * L, y + dy * L); g.stroke();
      });
      const rg = g.createRadialGradient(x, y, 0, x, y, 62);
      rg.addColorStop(0, 'rgba(0,0,0,.9)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(x, y, 62, 0, 7); g.fill();
    });
    speckle(g, w, h, 5000, .07, true); speckle(g, w, h, 5000, .07, false);
  }, { srgb: false });
}

// Quilted duvet: a soft pillow of height in every square, stitched lines between them.
export function quiltTex(cols, rows) {
  return canvasTex(768, 768, (g, w, h) => {
    g.fillStyle = '#5a5a5a'; g.fillRect(0, 0, w, h);
    const cw = w / cols, ch = h / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const cx = (c + .5) * cw, cy = (r + .5) * ch, R = Math.max(cw, ch) * .72;
      const rg = g.createRadialGradient(cx, cy, 0, cx, cy, R);
      rg.addColorStop(0, '#d2d2d2'); rg.addColorStop(.55, '#a0a0a0'); rg.addColorStop(1, '#4a4a4a');
      g.fillStyle = rg; g.fillRect(c * cw, r * ch, cw, ch);
    }
    g.strokeStyle = '#262626'; g.lineWidth = 5;
    for (let c = 0; c <= cols; c++) { g.beginPath(); g.moveTo(c * cw, 0); g.lineTo(c * cw, h); g.stroke(); }
    for (let r = 0; r <= rows; r++) { g.beginPath(); g.moveTo(0, r * ch); g.lineTo(w, r * ch); g.stroke(); }
    speckle(g, w, h, 16000, .08, true); speckle(g, w, h, 16000, .08, false);
  }, { srgb: false });
}

// White print on black, wrapped round a jar.
export function labelTex(text, sub) {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#131116'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f4f1ec'; g.textAlign = 'center';
    g.font = '700 58px Geist, system-ui, sans-serif'; g.fillText(text, w / 2, 122);
    g.fillRect(w / 2 - 92, 142, 184, 3);
    g.font = '500 22px "Geist Mono", monospace'; g.fillText(sub, w / 2, 178);
  });
}

// Dots for the fur shells of the rug.
export function furTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) {
      const v = 60 + rnd() * 195 | 0;
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.beginPath(); g.arc(rnd() * w, rnd() * h, .7 + rnd() * 1.1, 0, 7); g.fill();
    }
  }, { srgb: false, repeat: [7, 7] });
}

function cloud(g, x, y, s, col) {
  for (let i = 0; i < 9; i++) {
    const cx = x + rr(-1, 1) * s * 1.5, cy = y + rr(-.25, .25) * s, r = s * rr(.35, .8);
    const rg = g.createRadialGradient(cx, cy, 0, cx, cy, r);
    rg.addColorStop(0, col); rg.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
    g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
  }
}
export function skyTex(night = false) {
  return canvasTex(1024, 768, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    if (night) {
      gr.addColorStop(0, '#070a24'); gr.addColorStop(.55, '#151a4a'); gr.addColorStop(1, '#3a2c66');
    } else {
      gr.addColorStop(0, '#c9a0e6'); gr.addColorStop(.35, '#f3a9c4'); gr.addColorStop(.7, '#ffc3a0'); gr.addColorStop(1, '#ffe2a8');
    }
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (night) {
      for (let i = 0; i < 260; i++) {
        g.fillStyle = `rgba(255,255,255,${.25 + rnd() * .75})`;
        const s = rnd() < .08 ? 2.4 : 1.2;
        g.fillRect(rnd() * w, rnd() * h * .8, s, s);
      }
      const mx = w * .56, my = h * .42;
      const mg = g.createRadialGradient(mx, my, 0, mx, my, 150);
      mg.addColorStop(0, 'rgba(210,220,255,.55)'); mg.addColorStop(1, 'rgba(210,220,255,0)');
      g.fillStyle = mg; g.fillRect(mx - 150, my - 150, 300, 300);
      g.fillStyle = '#f4f2ff'; g.beginPath(); g.arc(mx, my, 34, 0, 7); g.fill();
      g.fillStyle = '#101540'; g.beginPath(); g.arc(mx + 14, my - 8, 30, 0, 7); g.fill();
      cloud(g, w * .3, h * .62, 90, 'rgba(70,70,130,.35)');
      cloud(g, w * .75, h * .75, 110, 'rgba(60,60,120,.35)');
    } else {
      const sx = w * .44, sy = h * .64;
      const sg = g.createRadialGradient(sx, sy, 0, sx, sy, 380);
      sg.addColorStop(0, 'rgba(255,246,214,1)'); sg.addColorStop(.25, 'rgba(255,214,150,.75)'); sg.addColorStop(1, 'rgba(255,200,140,0)');
      g.fillStyle = sg; g.fillRect(0, 0, w, h);
      cloud(g, w * .62, h * .3, 120, 'rgba(255,214,226,.7)');
      cloud(g, w * .3, h * .46, 100, 'rgba(255,190,200,.62)');
      cloud(g, w * .82, h * .58, 130, 'rgba(255,170,170,.55)');
      cloud(g, w * .5, h * .68, 90, 'rgba(255,226,200,.6)');
    }
  });
}

// Darker towards the edges of a wall or floor: fakes the soft shading rooms have in their corners.
export function aoTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    const edge = (x0, y0, x1, y1, a) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); };
    edge(0, 0, w * .32, 0, .6); edge(w, 0, w * .68, 0, .6); edge(0, 0, 0, h * .3, .5); edge(0, h, 0, h * .7, .6);
  }, { srgb: false });
}
export function blobTex() {
  return canvasTex(128, 128, (g, w) => {
    const rg = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(.55, 'rgba(255,255,255,.6)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(0, 0, w, w);
  }, { srgb: false });
}

export function glowTex() {
  return canvasTex(128, 128, (g, w) => {
    const rg = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(.25, 'rgba(255,255,255,.55)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(0, 0, w, w);
  });
}

// Rounded-rectangle alpha mask (white inside).
export function roundMask(w, h, r) {
  return canvasTex(w, h, (g) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#fff';
    g.beginPath(); g.roundRect(0, 0, w, h, r); g.fill();
  }, { srgb: false });
}

// A sticky note with handwriting.
export function noteTex(color, lines, ink = '#2b2140') {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    const sh = g.createLinearGradient(0, 0, 0, h);
    sh.addColorStop(0, 'rgba(0,0,0,.10)'); sh.addColorStop(.16, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(255,255,255,.10)');
    g.fillStyle = sh; g.fillRect(0, 0, w, h);
    g.fillStyle = ink; g.textAlign = 'center';
    const fs = lines.length > 2 ? 46 : 56;
    g.font = `700 ${fs}px Caveat, cursive`;
    lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * (fs + 4) + fs * .3));
  });
}

// Image helpers ---------------------------------------------------------------
const loader = new THREE.TextureLoader();
const cache = new Map();
export function loadTex(url, onLoad) {
  if (cache.has(url)) { const t = cache.get(url); if (onLoad) (t.image ? onLoad(t) : t.userData.waiters.push(onLoad)); return t; }
  const t = loader.load(url, (tex) => { tex.userData.waiters.forEach(f => f(tex)); tex.userData.waiters = []; });
  t.userData.waiters = onLoad ? [onLoad] : [];
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  cache.set(url, t);
  return t;
}

// SVG or bitmap logo painted on a rounded tile.
export function iconTex(url, onReady) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const paint = (img) => {
    g.clearRect(0, 0, 256, 256);
    g.save();
    g.beginPath(); g.roundRect(0, 0, 256, 256, 56); g.clip();
    g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
    g.drawImage(img, 0, 0, 256, 256);
    g.restore();
    t.needsUpdate = true;
    if (onReady) onReady();
  };
  const img = new Image();
  img.onload = () => paint(img);
  if (url.endsWith('.svg')) {
    fetch(url).then(r => r.text()).then(s => {
      if (!/\swidth=/.test(s.slice(0, 200))) s = s.replace('<svg', '<svg width="256" height="256"');
      img.src = URL.createObjectURL(new Blob([s], { type: 'image/svg+xml' }));
    });
  } else img.src = url;
  return t;
}
