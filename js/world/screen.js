// What the monitor shows: a dark screen with one word (the opening and the first shot),
// the story timeline, and the contact mail.
import * as THREE from 'three';
import { MON } from './desk.js';
import { interactive, clamp, smooth } from './kit.js';
import { canvasTex } from './tex.js';
import { STORY, STUDY, EMAIL } from '../data.js';

const SANS = 'Geist, system-ui, sans-serif', MONO = '"Geist Mono", ui-monospace, monospace';
const SUN = '#ffcf6b', LILAC = '#b9a6ee';
const WORD = 'PORTFOLIO';
const out4 = (p) => 1 - Math.pow(1 - clamp(p, 0, 1), 4);

export class Screen {
  constructor(head, { mobile, api }) {
    this.api = api;
    this.cw = mobile ? 1280 : 1920; this.ch = mobile ? 720 : 1080;
    this.state = 'hero'; this.story = STORY.length - 1; this.clipRects = [];

    this.canvas = document.createElement('canvas');
    this.canvas.width = this.cw; this.canvas.height = this.ch;
    this.g = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex });
    this.mat.color.setScalar(1.18);
    this.plane = new THREE.Mesh(new THREE.PlaneGeometry(MON.w, MON.h), this.mat);
    this.plane.position.z = .0006;
    head.add(this.plane);

    // a slow band of light that crosses the word now and then
    const band = canvasTex(256, 4, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(.3, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(255,255,255,1)'); gr.addColorStop(.7, 'rgba(255,255,255,0)'); g.clearRect(0, 0, w, h); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    band.center.set(.5, .5); band.rotation = -.42; band.repeat.set(.5, 1);
    this.band = band;
    this.sheen = new THREE.Mesh(new THREE.PlaneGeometry(MON.w, MON.h), new THREE.MeshBasicMaterial({ map: band, color: 0xb9a6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.sheen.position.z = .0012;
    head.add(this.sheen);

    this.hot = interactive(this.plane, { label: 'Start the tour ↓', cursor: 'Open', onClick: (hit) => this.click(hit) });
    this.draw();
  }

  play() {} pause() {}

  setState(s) {
    if (s === this.state) return;
    this.state = s;
    this.hot.label = s === 'story' ? 'Open this chapter' : s === 'contact' ? 'Copy my email' : 'Start the tour ↓';
    this.draw();
  }
  setStory(i) { this.story = i; if (this.state === 'story') this.draw(); }

  click(hit) {
    if (this.state === 'story') {
      let i = this.story;
      if (hit && hit.uv) { const x = hit.uv.x, y = 1 - hit.uv.y, k = this.clipRects.findIndex(r => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1); if (k >= 0) i = k; }
      this.api.openStory(i);
    } else if (this.state === 'contact') this.api.copyEmail();
    else this.api.goto(1);
  }

  update(t, dt, near) {
    const on = this.state === 'hero' && near > .4 && !this.introOn;
    const u = (t % 7) / 1.8;
    this.sheen.material.opacity = on && u < 1 ? Math.sin(u * Math.PI) * .2 : 0;
    this.sheen.visible = this.sheen.material.opacity > .004;
    if (this.sheen.visible) this.band.offset.x = .75 - u * 1.0;
  }

  // ---------- drawing ----------
  begin() { const g = this.g, k = this.cw / 1920; g.setTransform(k, 0, 0, k, 0, 0); g.globalAlpha = 1; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; return g; }
  draw() {
    this.introOn = false;
    this.begin();
    if (this.state === 'story') this.drawStory();
    else if (this.state === 'contact') this.drawContact();
    else if (this.state === 'work') this.bg(.85);   // the reels play in front of it, so the screen goes quiet
    else this.drawHero(99);
    this.tex.needsUpdate = true;
  }

  // black screen, a violet glow rising from below, a little ember in one corner
  bg(k = 1) {
    const g = this.g;
    g.fillStyle = '#050308'; g.fillRect(0, 0, 1920, 1080);
    const a = g.createRadialGradient(960, 1290, 40, 960, 1290, 1180);
    a.addColorStop(0, `rgba(132,98,255,${.6 * k})`); a.addColorStop(.42, `rgba(92,54,210,${.2 * k})`); a.addColorStop(1, 'rgba(40,20,90,0)');
    g.fillStyle = a; g.fillRect(0, 0, 1920, 1080);
    const b = g.createRadialGradient(1790, -160, 0, 1790, -160, 980);
    b.addColorStop(0, `rgba(255,138,76,${.2 * k})`); b.addColorStop(1, 'rgba(255,138,76,0)');
    g.fillStyle = b; g.fillRect(0, 0, 1920, 1080);
    const c = g.createRadialGradient(110, 60, 0, 110, 60, 760);
    c.addColorStop(0, `rgba(110,90,255,${.1 * k})`); c.addColorStop(1, 'rgba(110,90,255,0)');
    g.fillStyle = c; g.fillRect(0, 0, 1920, 1080);
  }

  // the word rises letter by letter from behind its own baseline
  drawHero(t) {
    const g = this.g, fs = 262, base = 626, track = -4;
    this.bg(smooth(t / .9));
    g.font = `700 ${fs}px ${SANS}`;
    const ws = [...WORD].map(ch => g.measureText(ch).width + track), total = ws.reduce((a, b) => a + b, 0) - track;
    let x = 960 - total / 2;
    const fill = g.createLinearGradient(0, base - fs * .74, 0, base);
    fill.addColorStop(0, '#ffffff'); fill.addColorStop(1, '#c9bbff');
    [...WORD].forEach((ch, i) => {
      const e = out4((t - .4 - i * .06) / .7);
      if (e > 0) {
        g.save();
        g.beginPath(); g.rect(x - 30, base - fs * .86, ws[i] + 60, fs * .9); g.clip();
        g.globalAlpha = Math.min(1, e * 1.6); g.fillStyle = fill;
        g.fillText(ch, x, base + (1 - e) * fs * .82);
        g.restore();
      }
      x += ws[i];
    });
    const line = out4((t - .95) / .8);
    if (line > 0) { g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(960 - total / 2 * line, base + 62, total * line, 2); }
    const a = smooth((t - 1.15) / .6);
    if (a > 0) {
      g.globalAlpha = a; g.textAlign = 'center';
      g.fillStyle = LILAC; g.font = `500 30px ${MONO}`;
      g.fillText('R O N A K   B I S H T', 960, base - fs * .86 - 34 + (1 - a) * 12);
      g.fillStyle = 'rgba(255,255,255,.78)'; g.font = `400 40px ${SANS}`;
      g.fillText('Graphic design  ·  Motion  ·  Video editing', 960, base + 138 - (1 - a) * 12);
      g.globalAlpha = 1; g.textAlign = 'left';
    }
  }
  drawIntro(t) { this.introOn = true; this.begin(); this.drawHero(t); this.tex.needsUpdate = true; }

  drawStory() {
    const g = this.g, c = STORY[this.story];
    this.bg(.8);
    g.fillStyle = LILAC; g.font = `500 30px ${MONO}`; g.fillText('THE STORY SO FAR', 96, 132);
    g.textAlign = 'right'; g.fillStyle = 'rgba(255,255,255,.55)'; g.fillText(`${String(this.story + 1).padStart(2, '0')} / ${String(STORY.length).padStart(2, '0')}`, 1824, 132); g.textAlign = 'left';
    g.fillStyle = '#fff'; g.font = `700 150px ${SANS}`; g.fillText(c.title, 88, 330);
    g.fillStyle = SUN; g.font = `500 54px ${SANS}`; g.fillText(c.role, 96, 418);
    g.fillStyle = 'rgba(255,255,255,.62)'; g.font = `400 44px ${SANS}`; g.fillText(c.when, 96 + g.measureText(c.role).width * 54 / 44 + 40, 418);
    // timeline: one clip per chapter, as wide as the time it took
    const X0 = 96, X1 = 1824, Y = 590, TH = 200;
    const total = STORY.reduce((a, s) => a + s.grow, 0);
    let x = X0; this.clipRects = [];
    // long names shrink to fit their clip instead of being cut off
    const fit = (txt, size, weight, room) => { g.font = `${weight} ${size}px ${SANS}`; return Math.max(size * .6, Math.min(size, size * room / g.measureText(txt).width)); };
    STORY.forEach((s, i) => {
      const w = (X1 - X0) * s.grow / total, on = i === this.story;
      g.fillStyle = 'rgba(255,255,255,.6)'; g.font = `500 38px ${MONO}`; g.fillText(s.year, x + 8, Y - 30);
      g.fillStyle = on ? '#ffffff' : 'rgba(140,112,236,.5)';
      g.beginPath(); g.roundRect(x + 5, Y, w - 10, TH, 22); g.fill();
      g.save(); g.beginPath(); g.rect(x + 5, Y, w - 34, TH); g.clip();
      g.fillStyle = on ? '#2d1a86' : '#fff'; g.font = `600 ${fit(s.title, 44, 600, w - 70)}px ${SANS}`; g.fillText(s.title, x + 32, Y + 84);
      g.fillStyle = on ? 'rgba(45,26,134,.66)' : 'rgba(255,255,255,.6)'; g.font = `400 ${fit(s.role, 32, 400, w - 70)}px ${SANS}`; g.fillText(s.role, x + 32, Y + 138);
      g.restore();
      this.clipRects.push({ x0: x / 1920, x1: (x + w) / 1920, y0: (Y - 60) / 1080, y1: (Y + TH + 20) / 1080 });
      if (on) this.playX = x + 5;
      x += w;
    });
    // study strip
    const st = STUDY.reduce((a, s) => a + s.grow, 0); x = X0;
    STUDY.forEach(s => {
      const w = (X1 - X0) * s.grow / st;
      g.setLineDash([12, 9]); g.strokeStyle = 'rgba(255,255,255,.34)'; g.lineWidth = 2;
      g.beginPath(); g.roundRect(x + 5, Y + TH + 30, w - 10, 76, 16); g.stroke(); g.setLineDash([]);
      g.save(); g.beginPath(); g.rect(x + 5, Y + TH + 30, w - 30, 76); g.clip();
      g.fillStyle = 'rgba(255,255,255,.66)'; g.font = `400 30px ${MONO}`; const ls = Math.max(20, Math.min(30, 30 * (w - 64) / g.measureText(s.label).width)); g.font = `400 ${ls}px ${MONO}`; g.fillText(s.label, x + 30, Y + TH + 79);
      g.restore();
      x += w;
    });
    // playhead
    g.fillStyle = SUN; g.fillRect(this.playX - 2, Y - 18, 4, TH + 140);
    g.beginPath(); g.moveTo(this.playX - 18, Y - 34); g.lineTo(this.playX + 18, Y - 34); g.lineTo(this.playX + 18, Y - 14); g.lineTo(this.playX, Y + 6); g.lineTo(this.playX - 18, Y - 14); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,.5)'; g.font = `400 30px ${MONO}`; g.textAlign = 'right';
    g.fillText('pick a clip to open the chapter', X1, 1010); g.textAlign = 'left';
  }

  drawContact() {
    const g = this.g;
    this.bg(1);
    g.fillStyle = LILAC; g.font = `500 30px ${MONO}`; g.fillText('NEW MESSAGE', 150, 190);
    const row = (label, value, y) => {
      g.fillStyle = 'rgba(255,255,255,.5)'; g.font = `400 40px ${SANS}`; g.fillText(label, 150, y);
      g.fillStyle = '#fff'; g.font = `500 46px ${SANS}`; g.fillText(value, 360, y);
      g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(150, y + 34, 1620, 2);
    };
    row('To', EMAIL, 300); row('Subject', 'A project for you', 420);
    g.fillStyle = '#fff'; g.font = `700 210px ${SANS}`; g.fillText('Say hello', 140, 720);
    g.fillStyle = SUN; g.fillText('.', 140 + g.measureText('Say hello').width, 720);
    g.fillStyle = SUN; g.beginPath(); g.roundRect(150, 820, 520, 120, 60); g.fill();
    g.fillStyle = '#1a1030'; g.font = `600 48px ${SANS}`; g.fillText('Copy my email  ↗', 208, 897);
    g.fillStyle = 'rgba(255,255,255,.6)'; g.font = `400 40px ${SANS}`; g.fillText('Reels, ads, thumbnails, motion, brand creatives', 720, 894);
  }
}
