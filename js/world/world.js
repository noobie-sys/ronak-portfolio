// The stage: renderer, camera film, pointer, day/night, free look.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { W, D, H, hot, findHot, clamp, lerp, damp, smooth } from './kit.js';
import { buildRoom } from './room.js';
import { buildDesk, MON, DESK, BOX } from './desk.js';
import { Screen } from './screen.js';
import { Reels, Gallery, Toolbox } from './sections.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const DEG = 180 / Math.PI;

// One entry per section. Words sit top-centre and controls bottom-centre, so every shot keeps its subject
// in the middle band of the screen: focusW × focusH metres at the target must fit inside bandW × bandH of the
// viewport (the lens widens on narrow or short windows), and `lift` slides the picture down by that share of
// the height without tilting the room. p = overrides for tall phone screens.
export const SHOTS = [
  { key: 'top',     pos: V(1.12, 1.3, 3.9),     tgt: V(MON.x, 1.0, 0),    fov: 50, focusW: 3.3,  focusH: 2.3,  bandW: .98, bandH: .98, lift: 0,    blur: .12,
    p: { pos: V(1.1, 1.42, 3.4),   tgt: V(1.08, 1.5, .2),   fov: 36, focusW: 1.74, focusH: 1.95, bandW: .94, bandH: 1.2, lift: -.03 } },
  { key: 'work',    pos: V(MON.x, 1.165, 1.62), tgt: V(MON.x, 1.165, .95), fov: 24, focusW: .3,  focusH: .168, bandH: .52, lift: .075, blur: 1,
    p: { focusW: .112, lift: .04 } },
  { key: 'designs', pos: V(2.95, 1.56, 2.4),   tgt: V(0, 1.56, 2.4),     fov: 30, focusW: 2.06, focusH: 1.3,  bandH: .53, lift: .07,  blur: .15,
    p: { focusW: 1.9, lift: .03 } },
  { key: 'toolkit', pos: V(BOX.x, 1.13, 1.5),  tgt: V(BOX.x, DESK.top + .125, BOX.z - .03), fov: 22, focusW: .54, focusH: .3, bandH: .56, lift: .05, blur: .9,
    p: { lift: .04 } },
  { key: 'about',   pos: V(.42, 2.25, 4.22),   tgt: V(1.82, 1.06, 1.5),  fov: 46, focusW: 3.2,  focusH: 2.0,  bandW: .96, bandH: .74, lift: .07,  blur: .1,
    p: { pos: V(1.25, 1.75, 4.25), tgt: V(1.45, 1.0, .6),   focusW: 2.5, lift: .08 } },
  { key: 'story',   pos: V(MON.x, 1.2, 1.46),  tgt: V(MON.x, MON.y, MON.z), fov: 24, focusW: .7, focusH: .42, bandH: .56, lift: .05,  blur: .6,
    p: { lift: .02 } },
  { key: 'contact', pos: V(MON.x, 1.3, 2.25),  tgt: V(MON.x, 1.13, .3),  fov: 30, focusW: 1.5,  focusH: .8,   bandH: .5,  lift: -.03, blur: .3,
    p: { pos: V(MON.x, 1.25, 2.0), tgt: V(MON.x, 1.14, .3), focusW: .8 } },
];
// x, z, turn. In the first shot it faces the room, like the render; after that it rolls clear of the camera.
const CHAIR = [[.3, 1.7, .62], [.38, 2.35, 1.5], [.55, .95, 3.3], [.5, 2.3, 2.2], [.6, 1.5, 3.64], [.4, 1.95, 4.2], [.3, 1.92, 3.9]];

// cubic-bezier easing (same curves as the motion notes: pull / calm)
function bezier(x1, y1, x2, y2) {
  const f = (t, a, b) => 3 * a * t * (1 - t) * (1 - t) + 3 * b * t * t * (1 - t) + t * t * t;
  return (x) => { let lo = 0, hi = 1; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; (f(m, x1, x2) < x ? (lo = m) : (hi = m)); } return f((lo + hi) / 2, y1, y2); };
}
const PULL = bezier(.15, .08, .05, .89);
const HOLD = .2; // each section rests for 20% of its scroll on either side
export const shotEase = (u) => { const t = clamp((u - HOLD) / (1 - HOLD * 2), 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
// the opening, in seconds: the word writes on the dark screen, then the camera pulls out and the room lights come up
const INTRO = { pull: 2.0, dur: 2.4, end: 4.6 };

export class World {
  constructor(canvas, api) {
    this.api = api; this.canvas = canvas;
    this.mobile = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
    this.reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.s = 0; this.night = 0; this.t = 0; this.lightK = 1; this.studio = 0;
    this.ptr = { x: 0, y: 0, sx: 0, sy: 0, px: -1, py: -1, moved: false };
    this.free = { on: false, yaw: 0, pitch: 0, pos: V(1.8, 1.5, 3.2), keys: {} };
    this.intro = { on: false, t: 0 };
    this.hover = null;

    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, this.mobile ? 1.5 : 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x120a22);
    this.scene.environmentIntensity = 0;

    this.camera = new THREE.PerspectiveCamera(40, 1, .03, 30);
    this.cam = { pos: SHOTS[0].pos.clone(), tgt: SHOTS[0].tgt.clone(), fov: 40, focus: 3, blur: .3, lift: 0 };
    this.want = { pos: V(0, 0, 0), tgt: V(0, 0, 0), fov: 40, focus: 3, blur: .3, lift: 0 };

    const ctx = { mobile: this.mobile, api, narrow: () => !!this.portrait };
    this.room = buildRoom(this.scene, ctx);
    api.shade = this.room.shade;
    this.desk = buildDesk(this.scene, ctx);
    this.screen = new Screen(this.desk.monitorHead, ctx);
    this.reels = new Reels(this.scene, ctx);
    this.gallery = new Gallery(this.scene, ctx);
    this.toolbox = new Toolbox(this.scene, ctx);

    // the room lights itself: a snapshot of it becomes the reflections and the soft fill on every surface
    this.pmrem = new THREE.PMREMGenerator(r);
    this.cubeRT = new THREE.WebGLCubeRenderTarget(this.mobile ? 128 : 256, { type: THREE.HalfFloatType });
    this.cubeCam = new THREE.CubeCamera(.1, 20, this.cubeRT);
    this.cubeCam.position.set(1.65, 1.3, 2.3);
    // retake it when the wall name or late pictures arrive (first seconds only), and after the day/night switch
    this.envDirty = 0;
    this.room.onName = () => { this.envDirty = .15; };
    THREE.DefaultLoadingManager.onLoad = () => { if (this.t < 14) this.envDirty = .25; };

    // post
    const size = r.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: this.mobile ? 0 : 4 });
    this.composer = new EffectComposer(r, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    // see-through things (steam) stay out of the depth and normal passes
    const skip = [];
    this.scene.traverse(o => { if (o.isSprite || o.isPoints) skip.push(o); });
    const without = (pass) => { const rend = pass.render.bind(pass); pass.render = (...a) => { const vis = skip.map(o => o.visible); skip.forEach(o => { o.visible = false; }); rend(...a); skip.forEach((o, i) => { o.visible = vis[i]; }); }; };
    const q = new URLSearchParams(location.search);
    if (!this.mobile && q.get('ao') !== '0') {
      try {
        this.ao = new GTAOPass(this.scene, this.camera, size.x, size.y);
        this.ao.updateGtaoMaterial({ radius: .3, distanceExponent: 1.5, thickness: 1.4, scale: 1.25, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
        this.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, radiusExponent: 2, rings: 2, samples: 12 });
        this.ao.blendIntensity = .85;
        without(this.ao);
        this.composer.addPass(this.ao);
      } catch (e) { console.warn('ambient occlusion off', e); this.ao = null; }
    }
    if (!this.mobile) {
      this.bokeh = new BokehPass(this.scene, this.camera, { focus: 2, aperture: .0002, maxblur: .008 });
      without(this.bokeh);
      this.composer.addPass(this.bokeh);
    }
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), .04, .45, .96);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.ray = new THREE.Raycaster();
    this.resize();
    addEventListener('resize', () => this.resize());
    this.bind();
    this.applyLight();
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.aspect = w / h; this.portrait = this.aspect < .8;
    this.camera.updateProjectionMatrix();
  }

  // ---------- pointer ----------
  bind() {
    const c = this.canvas, p = this.ptr;
    let down = null;
    addEventListener('pointermove', (e) => {
      p.x = (e.clientX / innerWidth) * 2 - 1; p.y = -((e.clientY / innerHeight) * 2 - 1);
      p.px = e.clientX; p.py = e.clientY; p.moved = true; p.over = e.target === c;
      if (!down) return;
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (!down.drag && Math.hypot(dx, dy) > 7) { down.drag = true; this.dragging = true; c.classList.add('dragging'); }
      if (!down.drag) return;
      const mx = e.clientX - down.lx, my = e.clientY - down.ly; down.lx = e.clientX; down.ly = e.clientY;
      if (this.free.on) { this.free.yaw -= mx * .0028; this.free.pitch = clamp(this.free.pitch + my * .0024, -.7, .55); }
      else { const sec = this.section(); if (sec && sec.drag) sec.drag(mx, dx); }
    });
    c.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, drag: false }; p.px = e.clientX; p.py = e.clientY; });
    addEventListener('pointerup', (e) => {
      if (!down) return;
      const d = down; down = null; this.dragging = false; c.classList.remove('dragging');
      if (d.drag) { const sec = this.section(); if (!this.free.on && sec && sec.dragEnd) sec.dragEnd(e.clientX - d.x); return; }
      if (e.target !== c) return;
      p.x = (e.clientX / innerWidth) * 2 - 1; p.y = -((e.clientY / innerHeight) * 2 - 1);
      const hit = this.pick();
      if (hit) { this.api.sfx('click'); hit.def.onClick && hit.def.onClick(hit.hit); }
    });
    c.addEventListener('pointerleave', () => { p.over = false; this.setHover(null); });
    c.addEventListener('wheel', (e) => { if (!this.free.on) return; e.preventDefault(); this.dolly(-e.deltaY * .0016); }, { passive: false });
    addEventListener('keydown', (e) => { this.free.keys[e.code] = true; });
    addEventListener('keyup', (e) => { this.free.keys[e.code] = false; });
  }
  section() { const i = Math.round(this.s); return i === 1 ? this.reels : i === 2 ? this.gallery : null; }

  pick() {
    this.ray.setFromCamera(new THREE.Vector2(this.ptr.x, this.ptr.y), this.camera);
    const shot = Math.round(this.s);
    const list = hot.filter(d => d.object.visible && (this.free.on || !d.shots || d.shots.includes(shot))).map(d => d.object);
    const hits = this.ray.intersectObjects(list, true);
    for (const h of hits) {
      let vis = true; for (let o = h.object; o; o = o.parent) if (!o.visible) { vis = false; break; }
      if (!vis) continue;
      const def = findHot(h.object);
      if (def && (this.free.on || !def.shots || def.shots.includes(shot))) return { def, hit: h };
    }
    return null;
  }
  setHover(def) {
    if (def === this.hover) return;
    if (this.hover && this.hover.onLeave) this.hover.onLeave(this.hover);
    this.hover = def;
    if (def && def.onEnter) def.onEnter(def);
    this.api.hover(def);
  }

  // ---------- free look ----------
  setFree(on) {
    const f = this.free; f.on = on;
    if (on) {
      const dir = this.cam.tgt.clone().sub(this.cam.pos).normalize();
      f.yaw = Math.atan2(dir.x, -dir.z); f.pitch = clamp(Math.asin(dir.y), -.5, .4);
      f.pos.copy(this.cam.pos); f.pos.z = Math.max(f.pos.z, 1.2); f.pos.y = clamp(f.pos.y, 1.1, 1.75);
      f.pos.x = clamp(f.pos.x, .45, W - 1.15);
    }
    this.canvas.style.touchAction = on ? 'none' : 'pan-y';
  }
  dolly(d) {
    const f = this.free;
    f.pos.x = clamp(f.pos.x + Math.sin(f.yaw) * d, .45, W - 1.15); // stay off the bed
    f.pos.z = clamp(f.pos.z - Math.cos(f.yaw) * d, 1.1, D - .4);
  }
  strafe(d) {
    const f = this.free;
    f.pos.x = clamp(f.pos.x + Math.cos(f.yaw) * d, .45, W - 1.15); // stay off the bed
    f.pos.z = clamp(f.pos.z + Math.sin(f.yaw) * d, 1.1, D - .4);
  }

  // ---------- light ----------
  setNight(on) { window.gsap.to(this, { night: on ? 1 : 0, duration: 1.4, ease: 'power2.inOut', onComplete: () => { this.envDirty = .05; } }); }
  applyLight() {
    const key = this.night + this.lightK * 7 + Math.round(this.studio * 240) * 13;
    if (key === this._lk) return; this._lk = key;
    const n = this.night, L = this.room.lights, glow = this.lightK;
    const k = glow * (1 - lerp(.12, .06, n) * this.studio);   // at the designs wall the room dips a little, like a studio, so the spotlight can do the talking
    const c = (a, b) => new THREE.Color(a).lerp(new THREE.Color(b), n);
    L.sun.intensity = lerp(5, 1.1, n) * k; L.sun.color.copy(c(0xffc8a0, 0x9fb0ff));
    L.key.intensity = lerp(16, 4, n) * k; L.key.color.copy(c(0xffc9b4, 0x7d8cff));
    L.hemi.intensity = lerp(1.5, 1.2, n) * k; L.hemi.color.copy(c(0xf2d6f4, 0x8f78e8)); L.hemi.groundColor.copy(c(0xc090a8, 0x3a2468));
    L.spill.intensity = lerp(.15, 0, n) * k;
    this.room.skyDay.material.color.setScalar(lerp(1.25, 1, n) * Math.max(.08, glow));
    this.room.skyNight.material.opacity = n;
    this.room.nameMat.emissive.copy(c(0xffffff, 0xff8fd0)); this.room.nameMat.emissiveIntensity = lerp(.3, 1.15, n) * (.15 + .85 * glow);
    { const u = this.room.subU; u.colA.value.copy(c(0xffd27a, 0xff9fd8)); u.colB.value.copy(c(0xff9a5c, 0xb794ff)); u.colAmp.value.copy(c(0xfff1dc, 0xffffff)); u.gain.value = lerp(.95, 1.2, n) * (.12 + .88 * glow); }   // the small line: gold by day, pink to violet by night
    this.desk.led.light.intensity = lerp(7, 20, n) * (.07 + .93 * glow);
    this.desk.monGlow.intensity = lerp(1.3, 6, n);
    this.bloom.strength = lerp(.04, .17, n);   // glow cut by 60%: a soft edge on bright things, never a haze
    this.renderer.toneMappingExposure = lerp(1, .95, n);
    this.envK = lerp(.5, .32, n);
    this.scene.environmentIntensity = this.env ? this.envK * k : 0;
  }
  // take the snapshot of the room that everything reflects
  captureEnv() {
    const s = this.scene, k = this.lightK, name = this.room.nameIn;
    this.lightK = 1; this._lk = -1; this.applyLight(); this.room.setName(1);   // always shot with the lights up, even mid-opening
    s.environmentIntensity = 0;
    this.cubeCam.update(this.renderer, s);
    const env = this.pmrem.fromCubemap(this.cubeRT.texture);
    if (this.env) this.env.dispose();
    this.env = env; s.environment = env.texture;
    this.lightK = k; this._lk = -1; this.applyLight(); this.room.setName(name);
    this.envDirty = 0;
  }

  // ---------- camera ----------
  shot(i) { const s = SHOTS[i]; return this.portrait && s.p ? (s._p || (s._p = { ...s, ...s.p })) : s; }
  fitFov(shot, pos) {
    const d = pos.distanceTo(shot.tgt), bw = shot.bandW || .84, bh = shot.bandH || .56;
    const byW = 2 * Math.atan((shot.focusW / 2) / (d * bw * this.aspect)) * DEG;
    const byH = shot.focusH ? 2 * Math.atan((shot.focusH / 2) / (d * bh)) * DEG : 0;
    return clamp(Math.max(shot.fov, byW, byH), shot.fov, 80);
  }
  insidePose() {
    const n = V(0, .045, .999).normalize(), c = V(MON.x, MON.y, MON.z);
    const dV = (MON.h / 2) / Math.tan(15 * Math.PI / 180), dH = (MON.w / 2) / (Math.tan(15 * Math.PI / 180) * this.aspect);
    const d = Math.max(dV, dH) * 1.03;   // the whole screen, edge to edge; the dark room hides whatever is left over
    return { pos: c.clone().addScaledVector(n, d), tgt: c, fov: 30 };
  }
  pose() {
    const w = this.want;
    if (this.intro.on) {
      const a = this.insidePose(), b = this.shot(0);
      const e = PULL(clamp((this.intro.t - INTRO.pull) / INTRO.dur, 0, 1));
      w.pos.lerpVectors(a.pos, b.pos, e); w.tgt.lerpVectors(a.tgt, b.tgt, e);
      w.fov = lerp(a.fov, this.fitFov(b, b.pos), e); w.focus = w.pos.distanceTo(w.tgt); w.blur = lerp(0, b.blur, e); w.lift = lerp(0, b.lift || 0, e);
      return;
    }
    const i = clamp(Math.floor(this.s), 0, SHOTS.length - 2), e = shotEase(this.s - i);
    const a = this.shot(i), b = this.shot(i + 1);
    w.lift = lerp(a.lift || 0, b.lift || 0, e);
    w.pos.lerpVectors(a.pos, b.pos, e); w.tgt.lerpVectors(a.tgt, b.tgt, e);
    w.fov = lerp(this.fitFov(a, a.pos), this.fitFov(b, b.pos), e);
    w.focus = w.pos.distanceTo(w.tgt); w.blur = lerp(a.blur, b.blur, e);
    this.moving = Math.sin(e * Math.PI); // 0 at rest, 1 mid-flight
  }

  // fast = the film was skipped: the word is already on the screen and the camera leaves almost at once
  startIntro(fast) {
    this.intro.on = true; this.intro.t = fast ? INTRO.pull - .9 : 0; this.lightK = 0; this.room.setName(0);
    this.pose(); this.cam.pos.copy(this.want.pos); this.cam.tgt.copy(this.want.tgt); this.cam.fov = this.want.fov; this.cam.lift = this.want.lift;
  }
  skipIntro() { if (this.intro.on) this.intro.t = Math.max(this.intro.t, INTRO.pull + INTRO.dur * .62); }

  near(i, width = .5) { return clamp(1 - Math.abs(this.s - i) / width, 0, 1); }

  update(dt) {
    this.t += dt; const t = this.t, p = this.ptr;
    p.sx = damp(p.sx, this.reduce ? 0 : p.x, 4, dt); p.sy = damp(p.sy, this.reduce ? 0 : p.y, 4, dt);
    const sp = { x: p.sx, y: p.sy };

    if (this.intro.on) {
      const it = this.intro.t += dt;
      this.screen.drawIntro(it);
      this.lightK = smooth((it - INTRO.pull + .25) / 1.5);                    // the room comes up out of the dark as the camera leaves the screen
      this.room.setName(clamp((it - INTRO.pull - .75) / 1.15, 0, 1));          // the name lands on the wall letter by letter
      if (it > INTRO.end) { this.intro.on = false; this.lightK = 1; this.room.setName(1); this.screen.draw(); this.api.introDone(); }
    }

    // the name is the title of the first shot; once a section brings its own headline the letters leave the wall
    if (!this.intro.on) { const want = this.s < .55 || this.free.on ? 1 : 0, k = this.room.nameIn; if (k !== want) this.room.setName(clamp(k + Math.sign(want - k) * dt * 1.7, 0, 1)); }

    // chair rolls out of the camera's way
    { const i = clamp(Math.floor(this.s), 0, CHAIR.length - 2), e = smooth(this.s - i), a = CHAIR[i], b = CHAIR[i + 1], ch = this.desk.chair;
      ch.position.x = damp(ch.position.x, lerp(a[0], b[0], e), 3.2, dt); ch.position.z = damp(ch.position.z, lerp(a[1], b[1], e), 3.2, dt);
      ch.rotation.y = damp(ch.rotation.y, lerp(a[2], b[2], e), 2.4, dt); }

    this.room.tick.forEach(f => f(t, dt, sp));
    this.desk.tick.forEach(f => f(t, dt, sp));
    this.reels.update(t, dt, sp, this.near(1) > .45 ? 1 : 0);
    this.gallery.update(t, dt, this.near(2, .7) > 0 || this.free.on ? 1 : 0, this.night, this.free.on || !this.portrait);
    this.studio = damp(this.studio, this.near(2, .6) > .25 && !this.free.on && !this.intro.on ? 1 : 0, 2.4, dt);
    this.toolbox.update(t, dt, sp, this.near(3) > .45 ? 1 : 0);

    const shot = Math.round(this.s);
    this.screen.setState(shot === 5 ? 'story' : shot === 6 ? 'contact' : shot === 1 ? 'work' : 'hero');
    this.screen.update(t, dt, this.near(0, .6));
    this.applyLight();
    // retake the room snapshot when asked, but never while the camera is pulling out of the screen
    if (this.envDirty > 0 && !(this.intro.on && this.intro.t > INTRO.pull - .1) && (this.envDirty -= dt) <= 0) this.captureEnv();

    // camera
    const c = this.cam, f = this.free;
    if (f.on) {
      const k = f.keys, sp2 = dt * 1.4;
      if (k.KeyW || k.ArrowUp) this.dolly(sp2); if (k.KeyS || k.ArrowDown) this.dolly(-sp2);
      if (k.KeyA || k.ArrowLeft) this.strafe(-sp2); if (k.KeyD || k.ArrowRight) this.strafe(sp2);
      c.pos.lerp(f.pos, 1 - Math.exp(-6 * dt));
      const dir = V(Math.sin(f.yaw) * Math.cos(f.pitch), Math.sin(f.pitch), -Math.cos(f.yaw) * Math.cos(f.pitch));
      c.tgt.lerp(c.pos.clone().addScaledVector(dir, 2), 1 - Math.exp(-10 * dt));
      c.fov = damp(c.fov, this.aspect < 1 ? 70 : 52, 4, dt); c.blur = damp(c.blur, 0, 4, dt); c.focus = 3; c.lift = damp(c.lift, 0, 4, dt);
    } else {
      this.pose();
      const k = this.intro.on ? 1 : 1 - Math.exp(-5.5 * dt);
      c.pos.lerp(this.want.pos, k); c.tgt.lerp(this.want.tgt, k);
      c.fov = lerp(c.fov, this.want.fov, k); c.focus = lerp(c.focus, this.want.focus, k); c.blur = lerp(c.blur, this.want.blur, k); c.lift = lerp(c.lift, this.want.lift, k);
    }
    const cam = this.camera;
    cam.position.copy(c.pos);
    // lens shift: slide the picture down so the subject clears the words, without tilting the room
    if (Math.abs(c.lift) > .002) { cam.view = cam.view || { enabled: true, fullWidth: 1, fullHeight: 1, offsetX: 0, offsetY: 0, width: 1, height: 1 }; cam.view.enabled = true; cam.view.offsetY = -c.lift; }
    else if (cam.view) cam.view.enabled = false;
    cam.fov = c.fov; cam.updateProjectionMatrix();
    cam.lookAt(c.tgt);
    if (!f.on && !this.intro.on) { // parallax: the room answers the pointer
      const amt = Math.min(.05, c.focus * .028);
      cam.translateX(p.sx * amt); cam.translateY(p.sy * amt * .6);
      cam.lookAt(c.tgt);
    }
    if (this.bokeh) {
      this.bokeh.uniforms.focus.value = c.focus;
      this.bokeh.uniforms.aperture.value = .008 * c.blur / Math.max(.6, c.focus);
      this.bokeh.uniforms.maxblur.value = .007;
      this.bokeh.enabled = c.blur > .02;
    }

    // hover: re-check a few times a second too, the camera moves under a still pointer
    this._hf = (this._hf || 0) + 1;
    if (!this.mobile && (p.moved || this._hf % 8 === 0)) { p.moved = false; const transit = !this.free.on && Math.abs(this.s - Math.round(this.s)) > .15; const h = p.over && !this.dragging && !transit && !this.paused ? this.pick() : null; this.setHover(h ? h.def : null); }
    hot.forEach(d => { if (d.lift) { d.hv = damp(d.hv || 0, d === this.hover ? 1 : 0, 12, dt); if (d.baseY === undefined) d.baseY = d.object.position.y; d.object.position.y = d.baseY + d.hv * d.lift; } });

    this.composer.render(dt);

    // slow machine: drop the heaviest effect first, the room itself stays
    if (!this.intro.on && !document.hidden) {
      const pf = this.perf || (this.perf = { n: 0, sum: 0, skip: 90 });
      if (pf.skip > 0) pf.skip--; else { pf.n++; pf.sum += dt; }
      if (pf.n >= 120) {
        const avg = pf.sum / pf.n; pf.n = 0; pf.sum = 0;
        if (avg > .034) { if (this.ao && this.ao.enabled) this.ao.enabled = false; else if (this.bokeh && !this.bokehOff) { this.bokehOff = true; this.composer.removePass(this.bokeh); this.bokeh = null; } pf.skip = 60; }
      }
    }
  }

  // screen position of a pinned label
  project(def, out) {
    const o = def.object, pin = def.pin || [0, 0, 0];
    const v = o.getWorldPosition(V(0, 0, 0)); v.x += pin[0]; v.y += pin[1]; v.z += pin[2];
    v.project(this.camera);
    out.x = (v.x * .5 + .5) * innerWidth; out.y = (-v.y * .5 + .5) * innerHeight; out.ok = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
    return out;
  }
}
