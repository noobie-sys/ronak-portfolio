// The three hands-on pieces: reels on a floating phone, designs on the gallery wall, the toolkit case on the desk.
import * as THREE from 'three';
import { std, phys, box, rbox, cyl, group, place, interactive, removeHot, roundedPlane, damp, clamp, lerp, smooth } from './kit.js';
import { loadTex, iconTex, canvasTex } from './tex.js';
import { DESK, PHONE_REST, BOX, MON } from './desk.js';
import { VIDEOS, DESIGNS, TOOLS, BRANDS } from '../data.js';

const gsap = window.gsap;

/* ====================================================================== Reels */
// Videos float in front of the monitor, with no phone around them. The one in the middle plays at full strength;
// the rest stand back and fade the further they are from the middle, and brighten as they slide in.
const REEL_H = .158;   // height of an upright video, in metres
export class Reels {
  constructor(scene, { mobile, api, narrow }) {
    this.api = api; this.narrow = narrow || (() => false);
    this.cat = 0; this.idx = 0; this.pos = 0; this.active = 0; this.target = 0;
    this.home = new THREE.Vector3(MON.x, 1.165, .95);

    // the phone stays where it lives on the desk; tapping it is a shortcut to this section
    this.phone = group(scene, { x: PHONE_REST.x, y: PHONE_REST.y, z: PHONE_REST.z });
    this.phone.quaternion.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, PHONE_REST.ry, 'YXZ'));
    this.phone.add(rbox(.0765, .162, .0085, .011, phys({ color: 0x16141b, roughness: .3, clearcoat: .6, clearcoatRoughness: .25 })));
    this.phone.add(place(new THREE.Mesh(roundedPlane(.0705, .1525, .0085), new THREE.MeshBasicMaterial({ color: 0x08060c })), { z: .0044, cast: false }));
    this.phone.add(rbox(.03, .03, .003, .008, std({ color: 0x1c1a22, roughness: .4 }), { x: -.016, y: .058, z: -.0052 }));
    interactive(this.phone, { label: 'Phone · see the videos', cursor: 'Open', onClick: () => api.goto(1) });

    // phones have no lens blur, so a soft dark veil drops behind the videos instead
    this.veil = place(new THREE.Mesh(new THREE.PlaneGeometry(4, 3), new THREE.MeshBasicMaterial({ color: 0x160b2c, transparent: true, opacity: 0, depthWrite: false })), { x: this.home.x, y: this.home.y, z: this.home.z - .09, cast: false, recv: false });
    this.veil.visible = false; this.veilMax = mobile ? .62 : 0; scene.add(this.veil);

    this.rig = group(scene);
    this.rig.position.copy(this.home);
    this.cards = [];
    this.video = document.createElement('video');
    Object.assign(this.video, { muted: true, loop: true, playsInline: true, preload: 'auto' });
    this.video.setAttribute('playsinline', ''); this.video.setAttribute('muted', '');
    this.vtex = new THREE.VideoTexture(this.video);
    this.vtex.colorSpace = THREE.SRGBColorSpace;
    this.videoFor = -1;
    this.video.addEventListener('playing', () => { this.videoReady = true; });
    this.build();
  }

  get items() { return VIDEOS[this.cat].items; }
  // upright, square and wide videos each keep their own shape
  size(item) {
    const a = item.w / item.h, slim = this.narrow();
    if (a > 1.15) { const w = slim ? .112 : .225; return [w, w / a]; }
    if (a < .87) return [REEL_H * a, REEL_H];
    const w = slim ? .1 : .14; return [w, w / a];
  }

  build() {
    this.cards.forEach(c => { gsap.killTweensOf(c); removeHot(c.m.userData.hot); this.rig.remove(c.m); c.m.geometry.dispose(); c.m.material.dispose(); });
    let x = 0, prev = 0;
    this.slim = this.narrow();
    this.cards = this.items.map((item, i) => {
      const [w, h] = this.size(item);
      if (i) x += prev / 2 + .014 + w / 2; prev = w;
      const mat = new THREE.MeshBasicMaterial({ map: loadTex(item.poster), transparent: true, opacity: 0 });
      const m = new THREE.Mesh(roundedPlane(w, h, .0075), mat);
      this.rig.add(m);
      const c = { m, item, i, x, appear: 0, poster: mat.map };
      interactive(m, { label: item.title, cursor: 'Play', shots: [1], onClick: () => (i === this.idx ? this.open() : this.go(i)) });
      gsap.to(c, { appear: 1, duration: .55, delay: .05 + Math.abs(i - this.idx) * .06, ease: 'power3.out' });
      return c;
    });
    this.videoFor = -1; this.videoReady = false;
    this.api.onReel(this.items[this.idx], this.idx, this.items.length);
  }

  setCategory(i) {
    if (i === this.cat) return;
    this.cat = i; this.idx = 0; this.pos = 0;
    this.build();
    this.api.sfx('pop');
  }
  go(i) {
    const n = this.items.length;
    this.idx = ((i % n) + n) % n;
    this.api.onReel(this.items[this.idx], this.idx, n);
    this.api.sfx('tick');
  }
  step(d) { this.go(this.idx + d); }
  open() { this.api.openViewer(this.items, this.idx); }
  drag(dx) { this.pos = clamp(this.pos - dx / 150, -.4, this.items.length - .6); this.dragging = true; }
  dragEnd() { this.dragging = false; this.go(Math.round(this.pos)); }

  update(t, dt, ptr, shotNear) {
    if (this.slim !== this.narrow()) this.build();   // the window turned upright or wide: wide videos change size
    this.target = shotNear;
    this.active = damp(this.active, this.target, 4.2, dt);
    const a = smooth(this.active);
    this.rig.visible = a > .02;
    this.veil.material.opacity = this.veilMax * smooth((a - .2) / .6); this.veil.visible = this.veil.material.opacity > .01;
    if (!this.rig.visible) { if (!this.video.paused) { this.video.pause(); this.videoFor = -1; } return; }

    // the whole row drifts a little and leans toward the pointer
    this.rig.position.set(this.home.x, this.home.y - (1 - a) * .03 + Math.sin(t * 1.1) * .0025, this.home.z);
    this.rig.rotation.set(-ptr.y * .05 * a, ptr.x * .09 * a, 0);

    if (!this.dragging) this.pos = damp(this.pos, this.idx, 9, dt);
    const settled = Math.abs(this.pos - this.idx) < .04 && a > .8;
    // one shared video plays on the middle card
    if (settled && this.videoFor !== this.idx) {
      this.videoFor = this.idx; this.videoReady = false;
      this.video.src = this.items[this.idx].loop;
      this.video.play().catch(() => {});
    }
    if (a < .5 && !this.video.paused) { this.video.pause(); this.videoFor = -1; }

    const n = this.cards.length, p = clamp(this.pos, 0, n - 1), i0 = Math.floor(p), i1 = Math.min(n - 1, i0 + 1);
    const mid = lerp(this.cards[i0].x, this.cards[i1].x, p - i0) + (this.pos - p) * .1;   // where the row is centred right now
    this.cards.forEach(c => {
      const k = c.i - this.pos, ak = Math.abs(k), show = a * c.appear;
      c.m.position.set((c.x - mid) * (.55 + .45 * show), (1 - c.appear) * -.02, -Math.pow(ak, 1.25) * .028 * show);
      c.m.rotation.y = -clamp(k, -3, 3) * .2 * show;
      c.m.scale.setScalar((1 - Math.min(ak, 3) * .07) * (.8 + .2 * show));
      // full in the middle, about a third one step away, fainter again two steps away, gone after three
      const far = ak <= 1 ? 1 - .64 * ak : ak <= 2 ? .36 - .21 * (ak - 1) : .15 * clamp(1 - (ak - 2) / 1.2, 0, 1);
      c.m.material.opacity = far * smooth((a - .15) / .6) * c.appear;
      c.m.material.color.setScalar(lerp(.72, 1.08, clamp(1 - ak, 0, 1)));
      c.m.visible = c.m.material.opacity > .01;
      c.m.renderOrder = 10 - Math.round(ak);
      const wantVideo = c.i === this.videoFor && this.videoReady && settled;
      const map = wantVideo ? this.vtex : c.poster;
      if (c.m.material.map !== map) { c.m.material.map = map; c.m.material.needsUpdate = true; }
    });
  }
}

/* ==================================================================== Gallery */
// Where the five frames hang: [centre x, centre y, widest, tallest]. Each set of five picks the arrangement that
// suits its pieces, and every frame takes the shape of the piece inside it.
const HANG = {
  mixed: [[0, 0, .66, .84], [-.6, .28, .42, .5], [-.6, -.28, .42, .5], [.6, .28, .42, .5], [.6, -.28, .42, .5]],
  tall: [[-.8, .04, .33, .62], [-.4, -.04, .33, .62], [0, .04, .33, .62], [.4, -.04, .33, .62], [.8, .04, .33, .62]],
  wide: [[-.42, .38, .77, .33], [.42, .38, .77, .33], [-.42, 0, .77, .33], [.42, 0, .77, .33], [0, -.38, .77, .33]],
};
const MAT = .075;   // white border, as a share of the picture's short side
export class Gallery {
  constructor(scene, { mobile, api }) {
    this.api = api; this.cat = 0; this.page = 0;
    this.root = group(scene, { x: .014, y: 1.56, z: 2.4, ry: Math.PI / 2 });
    const dark = std({ color: 0x18151c, roughness: .45 });
    const mat = std({ color: 0xf6f2ec, roughness: .9 });
    this.frames = [];
    for (let i = 0; i < 5; i++) {
      const g = group(this.root);
      const flip = group(g);
      const bars = [0, 1, 2, 3].map(() => { const b = box(1, 1, 1, dark); flip.add(b); return b; });
      const back = box(1, 1, 1, mat, { cast: false }); flip.add(back);
      const picMat = std({ color: 0x8c8c8c, roughness: .7, emissive: 0xffffff, emissiveIntensity: .5 }); // half self-lit: light plays on the prints without washing them out
      const pic = place(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), picMat), { cast: false });
      flip.add(pic);
      const f = { g, flip, bars, back, pic, picMat, w: .3, h: .4, x: 0, y: 0, lift: 0, liftT: 0, item: null, index: 0 };
      interactive(g, { label: '', cursor: 'Open', shots: [2], onEnter: (h) => { h.label = f.item ? (f.item.slides ? `${f.item.title} · ${f.item.slides.length} slides` : f.item.title) : ''; f.liftT = 1; this.hover = i; this.lit = i; }, onLeave: () => { f.liftT = 0; if (this.hover === i) { this.hover = -1; this.hold = 1.4; } }, onClick: () => f.item && (f.item.slides ? api.openViewer(f.item.slides, 0) : api.openViewer(this.items, f.index)) });
      this.frames.push(f);
    }

    // the studio spot: hangs from the ceiling in front of the wall, soft-edged, one frame at a time
    this.hover = -1; this.lit = 2; this.hold = 1.2; this.spotK = 0;
    const SP = { y: 1.03, z: 1.3 };
    const spot = this.spot = new THREE.SpotLight(0xfff0dc, 0, 0, .25, .9, 1.1);
    spot.position.set(0, SP.y, SP.z);
    this.aim = new THREE.Object3D(); this.root.add(spot, this.aim); spot.target = this.aim;
    if (!mobile) { spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.camera.near = .4; spot.shadow.camera.far = 4; spot.shadow.bias = -.002; spot.shadow.normalBias = .02; spot.shadow.radius = 5; spot.shadow.needsUpdate = true; }
    const metal = std({ color: 0x141217, roughness: .4, metalness: .6 });
    const track = box(.9, .022, .032, metal, { y: 2.7 - 1.56 - .012, z: SP.z, cast: false });                  // ceiling track
    const rod = cyl(.007, .007, .09, metal, { y: SP.y + .06, z: SP.z, cast: false }, 8);
    this.root.add(track, rod);
    this.head = group(this.root, { y: SP.y, z: SP.z });
    this.rig = [track, rod, this.head];
    const canGeo = new THREE.CylinderGeometry(.036, .03, .12, 24, 1, true); canGeo.rotateX(Math.PI / 2);
    const can = new THREE.Mesh(canGeo, metal); can.material.side = THREE.DoubleSide; this.head.add(can);
    this.lens = new THREE.Mesh(new THREE.CircleGeometry(.03, 24), new THREE.MeshBasicMaterial({ color: 0xfff0dc }));
    this.lens.position.z = .05; this.head.add(this.lens);
    this.aimW = new THREE.Vector3();
    this.apply(false);
  }
  get items() { return DESIGNS[this.cat].items; }
  get pages() { return Math.ceil(this.items.length / 5); }

  layoutFrame(f) {
    // f.w × f.h is the picture itself; the white border and the frame go around it
    const B = .022, M = Math.min(f.w, f.h) * MAT, W = f.w + M * 2, H = f.h + M * 2;
    const [t, b, l, r] = f.bars;
    t.scale.set(W + B * 2, B, .03); t.position.set(0, H / 2 + B / 2, .015);
    b.scale.set(W + B * 2, B, .03); b.position.set(0, -H / 2 - B / 2, .015);
    l.scale.set(B, H, .03); l.position.set(-W / 2 - B / 2, 0, .015);
    r.scale.set(B, H, .03); r.position.set(W / 2 + B / 2, 0, .015);
    f.back.scale.set(W, H, .008); f.back.position.set(0, 0, .006);
    f.pic.scale.set(f.w, f.h, 1); f.pic.position.set(0, 0, .0105);
    f.g.position.set(f.x, f.y, f.lift * .035);
  }
  setTex(f, item, index) {
    f.item = item; f.index = index;
    f.g.visible = !!item;
    if (!item) return;
    const tex = loadTex(item.card);
    f.picMat.map = tex; f.picMat.emissiveMap = tex; f.picMat.needsUpdate = true;
  }
  apply(animate = true) {
    const def = DESIGNS[this.cat];
    const set = this.items.slice(this.page * 5, this.page * 5 + 5);
    const shape = Math.exp(set.reduce((sum, it) => sum + Math.log(it.w / it.h), 0) / Math.max(1, set.length));   // typical width ÷ height of this set
    const kind = shape < .66 ? 'tall' : shape > 1.3 ? 'wide' : 'mixed', lay = HANG[kind];
    const fit = this.frames.map((f, i) => {
      const index = this.page * 5 + i, item = this.items[index] || null;
      const [x, y, mw, mh] = lay[i], a = item ? item.w / item.h : f.w / f.h;
      let w, h;   // the biggest picture of this shape that fits the place, border included
      if (a <= 1) { w = Math.min(mw / (1 + 2 * MAT), mh / (1 / a + 2 * MAT)); h = w / a; } else { h = Math.min(mh / (1 + 2 * MAT), mw / (a + 2 * MAT)); w = h * a; }
      const m = Math.min(w, h) * MAT;
      return { index, item, x, y, w, h, W: w + m * 2 + .044, H: h + m * 2 + .044 };   // W × H: the frame's outside edge
    });
    // every arrangement is then pulled in until the frames sit snug with one even gap, whatever their shapes
    const gap = .032;
    if (kind === 'mixed') [[1, 2, -1], [3, 4, 1]].forEach(([top, low, side]) => {   // one big piece, two stacked on each side
      const colW = Math.max(fit[top].W, fit[low].W);
      fit[top].x = fit[low].x = side * (fit[0].W / 2 + gap + colW / 2);
      fit[top].y = fit[top].H / 2 + gap / 2; fit[low].y = -fit[low].H / 2 - gap / 2;
    });
    if (kind === 'tall') {   // five in a row, stepping up and down a little
      let x = -(fit.reduce((sum, f) => sum + f.W, 0) + gap * 4) / 2;
      fit.forEach(f => { f.x = x + f.W / 2; x += f.W + gap; });
    }
    if (kind === 'wide') {   // two, two and one
      const rowH = [Math.max(fit[0].H, fit[1].H), Math.max(fit[2].H, fit[3].H), fit[4].H];
      [[0, 1], [2, 3]].forEach(([l, r]) => { fit[l].x = -(gap + fit[l].W) / 2; fit[r].x = (gap + fit[r].W) / 2; });
      fit[2].y = fit[3].y = 0; fit[4].x = 0;
      fit[0].y = fit[1].y = rowH[1] / 2 + gap + rowH[0] / 2; fit[4].y = -(rowH[1] / 2 + gap + rowH[2] / 2);
    }
    this.frames.forEach((f, i) => {
      const { index, item, x, y, w, h } = fit[i];
      if (!animate) { Object.assign(f, { x, y, w, h }); this.setTex(f, item, index); this.layoutFrame(f); return; }
      gsap.killTweensOf(f); gsap.killTweensOf(f.flip.rotation);
      gsap.to(f, { x, y, w, h, duration: .7, delay: i * .07, ease: 'power3.inOut', onUpdate: () => this.layoutFrame(f) });
      f.flip.rotation.y = 0;
      gsap.to(f.flip.rotation, { y: Math.PI, duration: .3, delay: i * .07, ease: 'power2.in', onComplete: () => {
        this.setTex(f, item, index); f.flip.rotation.y = -Math.PI;
        gsap.to(f.flip.rotation, { y: 0, duration: .45, ease: 'power3.out' });
      } });
    });
    this.api.onGallery(def, this.page, this.pages);
  }
  setCategory(i) { if (i === this.cat) return; this.cat = i; this.page = 0; this.apply(); this.api.sfx('pop'); }
  step(d) { const n = this.pages; if (n < 2) return; this.page = (this.page + d + n) % n; this.apply(); this.api.sfx('whoosh'); }
  drag() {} dragEnd(dx) { if (Math.abs(dx) > 60) this.step(dx < 0 ? 1 : -1); }
  // rig = show the fitting itself; on a tall phone screen it would hang behind the headline, so only its light is kept there
  update(t, dt, on = 1, night = 0, rig = true) {
    if (this.rig[0].visible !== rig) this.rig.forEach(m => { m.visible = rig; });
    // the spot moves on by itself every few seconds; a hovered frame takes it straight away
    if (on && this.hover < 0) {
      this.hold -= dt;
      if (this.hold <= 0) { let n = this.lit; for (let k = 0; k < 5; k++) { n = (n + 1) % 5; if (this.frames[n].item) break; } this.lit = n; this.hold = 2.6; }
    }
    const cur = this.frames[this.lit], sp = this.spot;
    this.spotK = damp(this.spotK, on, 2.4, dt);
    this.aim.position.x = damp(this.aim.position.x, cur.x, 4.2, dt); this.aim.position.y = damp(this.aim.position.y, cur.y, 4.2, dt);
    sp.intensity = (6.5 - 3 * night) * this.spotK;   // a gentle lift on one frame, never a glare on the prints
    sp.angle = damp(sp.angle, Math.atan((Math.hypot(cur.w, cur.h) * .62) / 1.62), 4, dt);    // the pool is cut to the size of the frame it is on
    if (sp.castShadow) sp.shadow.autoUpdate = this.spotK > .02;   // no shadow pass while the spot is off
    this.aim.getWorldPosition(this.aimW); this.head.lookAt(this.aimW);
    this.lens.material.color.setScalar(.12 + 1.5 * this.spotK);
    this.frames.forEach((f, i) => {
      if (Math.abs(f.lift - f.liftT) > .002) { f.lift = damp(f.lift, f.liftT, 12, dt); f.g.position.z = f.lift * .035; }
      f.picMat.emissiveIntensity = damp(f.picMat.emissiveIntensity, on ? (i === this.lit ? .54 : .44) : .5, 5, dt);
    });
  }
}

/* ==================================================================== Toolbox */
// A slim case on the right end of the desk. The lid lifts: half the tools stand in the box like pens,
// the other half are held on the inside of the lid, so the whole kit faces the visitor at once.
const BW = .47, BD = .18, BH = .06, OPEN = 100 * Math.PI / 180, S = .07;
function tileGeo() {
  const r = S * .22, h = S / 2, sh = new THREE.Shape();
  sh.moveTo(-h + r, -h); sh.lineTo(h - r, -h); sh.quadraticCurveTo(h, -h, h, -h + r); sh.lineTo(h, h - r); sh.quadraticCurveTo(h, h, h - r, h);
  sh.lineTo(-h + r, h); sh.quadraticCurveTo(-h, h, -h, h - r); sh.lineTo(-h, -h + r); sh.quadraticCurveTo(-h, -h, -h + r, -h);
  const g = new THREE.ExtrudeGeometry(sh, { depth: .006, bevelEnabled: true, bevelThickness: .0015, bevelSize: .0015, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -.0075);
  return g;
}
export class Toolbox {
  constructor(scene, { mobile, api }) {
    this.api = api; this.set = 'tools'; this.shown = 'tools'; this.lidA = 0; this.sel = null; this.over = null;
    const root = this.root = group(scene, { x: BOX.x, y: DESK.top, z: BOX.z });
    const shell = (mobile ? std : phys)({ color: 0x17141b, roughness: .4, ...(mobile ? {} : { clearcoat: .55, clearcoatRoughness: .28 }) });
    const velvet = std({ color: 0x5b40b8, roughness: 1 });
    const gold = std({ color: 0xe0b04a, roughness: .28, metalness: 1 });
    const T = .008;
    root.add(
      rbox(BW, T, BD, .003, shell, { y: T / 2 }),
      rbox(BW, BH, T, .003, shell, { y: BH / 2, z: BD / 2 - T / 2 }),
      rbox(BW, BH, T, .003, shell, { y: BH / 2, z: -BD / 2 + T / 2 }),
      rbox(T, BH, BD, .003, shell, { x: -BW / 2 + T / 2, y: BH / 2 }),
      rbox(T, BH, BD, .003, shell, { x: BW / 2 - T / 2, y: BH / 2 }),
      box(BW - T * 2, .004, BD - T * 2, velvet, { y: T + .002, cast: false }),
      rbox(.05, .02, .006, .002, gold, { y: BH - .016, z: BD / 2 + .002 }),
    );
    if (api.shade) api.shade(root, 0, 0, BW + .2, BD + .22, .5).position.y = -DESK.top + .775;

    // lid, hinged on the back edge
    const lid = this.lid = group(root, { y: BH, z: -BD / 2 });
    lid.add(rbox(BW, .012, BD, .004, shell, { y: .006, z: BD / 2 }));
    lid.add(place(new THREE.Mesh(new THREE.PlaneGeometry(BW - .024, BD - .024), velvet), { y: -.0006, z: BD / 2, rx: Math.PI / 2, cast: false }));
    [-.16, .16].forEach(x => root.add(cyl(.006, .006, .05, gold, { x, y: BH, z: -BD / 2, rz: Math.PI / 2 }, 10)));
    const label = (text, sub) => canvasTex(1024, 150, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.textBaseline = 'middle';
      g.fillStyle = '#ffd98a'; g.font = '600 62px Geist, system-ui, sans-serif'; g.textAlign = 'left';
      g.fillText(text.split('').join(String.fromCharCode(8202)), 4, h / 2 + 3);
      g.fillStyle = 'rgba(255,255,255,.7)'; g.font = '400 36px "Geist Mono", monospace'; g.textAlign = 'right';
      g.fillText(sub, w - 4, h / 2 + 3);
    });
    this.labels = {};
    [['tools', 'TOOLKIT', `${TOOLS.length} tools I work in`], ['brands', 'BRANDS', `${BRANDS.length} I have made work for`]].forEach(([k, a, b]) => {
      const m = place(new THREE.Mesh(new THREE.PlaneGeometry(BW - .07, (BW - .07) * 150 / 1024), new THREE.MeshBasicMaterial({ map: label(a, b), transparent: true })), { y: -.0012, z: BD - .026, rx: Math.PI / 2, cast: false, recv: false });
      m.visible = k === 'tools'; lid.add(m); this.labels[k] = m;
    });

    // tiles
    const geo = tileGeo();
    const body = (mobile ? std : phys)({ color: 0xf5f3f7, roughness: .3, ...(mobile ? {} : { clearcoat: .6, clearcoatRoughness: .2 }) });
    this.tiles = [];
    const make = (list, set, pitch) => {
      const perRow = Math.ceil(list.length / 2);
      list.forEach((def, i) => {
        const onLid = i < perRow, c = onLid ? i : i - perRow, n = onLid ? perRow : list.length - perRow;
        const x = (c - (n - 1) / 2) * pitch;
        // holder: where the tile lives. g: the tile itself, free to pop forward on hover.
        const holder = onLid ? group(lid, { x, y: -.009, z: .082, rx: Math.PI / 2 }) : group(root, { x, y: BH - .004 + S / 2, z: .028, rx: -.17 });
        const g = group(holder);
        g.add(place(new THREE.Mesh(geo, body), {}));
        const tex = iconTex(def.icon);
        g.add(place(new THREE.Mesh(roundedPlane(S * .97, S * .97, S * .21), std({ map: tex, color: 0x8a8a8a, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .55, roughness: .35, transparent: true })), { z: .0002, cast: false }));
        const t = { g, holder, def, set, i, onLid, a: 0, hover: 0, hoverT: 0, wait: 0, ph: i * 1.7 };
        g.visible = false;
        const canOpen = set === 'brands' && def.work.length > 0;
        interactive(g, { label: def.name, cursor: canOpen ? 'Open' : '', shots: [3],
          onEnter: () => { this.over = t; this.tell(); }, onLeave: () => { if (this.over === t) this.over = null; this.tell(); },
          onClick: () => {
            this.sel = t; this.tell();
            if (canOpen) api.openViewer(def.work, 0);               // brands open their work
            else api.sfx('pop');                                     // tools only say what they are for
          } });
        this.tiles.push(t);
      });
    };
    make(TOOLS, 'tools', .086);
    make(BRANDS, 'brands', .104);
  }
  tell() { const t = this.over || this.sel; this.api.onTool(t && t.set === this.set ? t.def : null, this.set); }
  setSet(s) { if (s === this.set) return; this.set = s; this.sel = null; this.over = null; this.api.sfx('pop'); this.tell(); }
  update(t, dt, ptr, near) {
    const want = near > .5, swapping = this.shown !== this.set;
    let most = 0;
    this.tiles.forEach(tl => {
      const on = want && !swapping && tl.set === this.shown && this.lidA > .6;
      tl.wait = on ? tl.wait + dt : 0;
      const col = tl.onLid ? tl.i : tl.i - Math.ceil((tl.set === 'tools' ? TOOLS : BRANDS).length / 2);
      const target = on && tl.wait > col * .05 + (tl.onLid ? 0 : .16) ? 1 : 0;
      tl.a = damp(tl.a, target, target ? 9 : 16, dt);
      tl.hoverT = (this.over === tl || this.sel === tl) ? 1 : 0;
      tl.hover = damp(tl.hover, tl.hoverT, 12, dt);
      const a = smooth(tl.a);
      most = Math.max(most, tl.a);
      tl.g.visible = a > .02;
      if (!tl.g.visible) return;
      const over = 1 + 1.6 * Math.pow(a - 1, 3) + .6 * Math.pow(a - 1, 2);       // a small overshoot as it lands
      tl.g.scale.setScalar(Math.max(.001, over) * (1 + tl.hover * .1));
      tl.g.position.set(0, tl.onLid ? 0 : -(1 - a) * .06 + Math.sin(t * 1.3 + tl.ph) * .0012, tl.hover * .016);
      tl.g.rotation.set(-tl.hover * .1, Math.sin(t * .9 + tl.ph) * .02 * a, 0);
    });
    // the lid waits for the tiles to drop before it closes, and closes fully before the other set comes up
    const lidT = want && !swapping ? 1 : (most > .3 ? this.lidA : 0);
    this.lidA = damp(this.lidA, lidT, lidT ? 4.2 : 7, dt);
    if (swapping && this.lidA < .05) { this.shown = this.set; Object.entries(this.labels).forEach(([k, m]) => { m.visible = k === this.set; }); }
    const e = this.lidA, back = 1 + 1.9 * Math.pow(e - 1, 3) + .9 * Math.pow(e - 1, 2);
    this.lid.rotation.x = -OPEN * (e <= 0 ? 0 : back);
  }
}
