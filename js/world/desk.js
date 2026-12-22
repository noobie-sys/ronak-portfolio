// The desk and everything on it, plus the chair. Most of these react to the visitor.
import * as THREE from 'three';
import { std, phys, box, rbox, cyl, sphere, group, place, interactive, roundedPlane, damp, clamp } from './kit.js';
import { deskTex, noiseTex, tuftTex, noteTex, glowTex, labelTex, loadTex, canvasTex, rnd, rr } from './tex.js';
import { LINKS, QUIPS } from '../data.js';

export const DESK = { x0: .15, x1: 2.0, z0: .05, z1: .8, top: .77 };
export const MON = { x: 1.08, y: 1.185, z: .285, w: .615, h: .348 };       // centre of the monitor screen
export const PHONE_REST = { x: .76, y: .781, z: .6, ry: .32 };
export const BOX = { x: 1.77, z: .52 };                                        // where the toolkit case sits

export function buildDesk(scene, { mobile, api }) {
  const Dk = { tick: [] };
  const top = DESK.top;
  const deskMat = mobile ? std({ map: deskTex(), roughness: .4 }) : phys({ map: deskTex(), roughness: .42, clearcoat: .45, clearcoatRoughness: .28 });
  const black = std({ color: 0x17141a, roughness: .5 });
  const blackSoft = std({ color: 0x1d1a22, roughness: .8 });
  const chrome = std({ color: 0xcfd3da, roughness: .18, metalness: 1 });
  const whitePl = std({ color: 0xf2f0ee, roughness: .45 });

  // ---------- desk ----------
  const desk = group(scene);
  desk.add(rbox(1.85, .04, .75, .008, deskMat, { x: 1.075, y: top - .02, z: .425 }));
  desk.add(box(.05, top - .04, .05, black, { x: 1.95, y: (top - .04) / 2, z: .11 }));
  desk.add(box(.05, top - .04, .05, black, { x: 1.95, y: (top - .04) / 2, z: .74 }));
  desk.add(box(.03, .08, .6, black, { x: 1.95, y: .5, z: .425 }));
  // drawer unit
  const unit = group(desk, { x: .395, y: 0, z: .44 });
  unit.add(box(.45, .02, .68, black, { y: .72 }));
  unit.add(box(.45, .02, .68, black, { y: .03 }));
  unit.add(box(.02, .71, .68, black, { x: -.215, y: .375 }));
  unit.add(box(.02, .71, .68, black, { x: .215, y: .375 }));
  unit.add(box(.45, .71, .02, black, { y: .375, z: -.33 }));
  const drawerLines = ["It's empty, lol", 'No money in here 💸', 'Just cables. So many cables.'];
  const drawers = [];
  for (let i = 0; i < 3; i++) {
    const d = group(unit, { y: .615 - i * .225, z: .34 });
    d.add(rbox(.405, .205, .02, .006, std({ color: 0x221c25, roughness: .55 }), { z: 0 }));
    d.add(rbox(.12, .014, .018, .006, chrome, { y: .03, z: .018 }));
    d.add(box(.38, .012, .56, blackSoft, { y: -.09, z: -.29 }));
    d.add(box(.012, .16, .56, blackSoft, { x: -.19, y: -.02, z: -.29 }));
    d.add(box(.012, .16, .56, blackSoft, { x: .19, y: -.02, z: -.29 }));
    const st = { g: d, open: 0, target: 0 };
    drawers.push(st);
    interactive(d, { label: 'Open drawer', cursor: 'Open', onClick: () => { st.target = st.target ? 0 : 1; api.sfx(st.target ? 'slide' : 'thump'); if (st.target) api.say(drawerLines[i]); } });
  }
  Dk.tick.push((t, dt) => drawers.forEach(s => { s.open = damp(s.open, s.target, 9, dt); s.g.position.z = .34 + s.open * .24; }));

  // desk mat
  desk.add(rbox(.94, .005, .42, .002, std({ color: 0x8a72dc, roughness: .92, bumpMap: noiseTex(128, .6, [30, 14]), bumpScale: .3 }), { x: 1.12, y: top + .0025, z: .52, cast: false }));

  // LED strip along the back edge: a thin bright line and one even wash up the wall
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xa27cff });
  ledMat.color.multiplyScalar(2.6);
  scene.add(box(1.85, .01, .008, ledMat, { x: 1.075, y: top + .012, z: .012, cast: false, recv: false }));
  const ledWash = new THREE.RectAreaLight(0x9560ff, 7, 1.8, .06);
  ledWash.position.set(1.075, top + .02, .05);
  ledWash.lookAt(1.075, top + 1.2, -.12);
  scene.add(ledWash);
  Dk.led = { mat: ledMat, light: ledWash };

  // ---------- monitor ----------
  const mon = group(scene, { x: MON.x, y: top, z: MON.z });
  mon.add(rbox(.25, .012, .18, .005, black, { y: .006, z: -.02 }));
  mon.add(box(.05, .27, .02, black, { y: .14, z: -.06 }));
  const head = group(mon, { y: MON.y - top, z: 0, rx: -.045 });
  head.add(rbox(.645, .378, .024, .008, black, { z: -.014 }));
  head.add(rbox(.07, .022, .02, .006, black, { y: .198, z: -.01 }));
  head.add(place(new THREE.Mesh(new THREE.CircleGeometry(.004, 12), std({ color: 0x334, roughness: .2 })), { y: .198, z: .0005 }));
  Dk.monitorHead = head;
  const monGlow = new THREE.RectAreaLight(0xb9a8ff, 1.3, MON.w, MON.h);
  monGlow.position.set(0, 0, .02); monGlow.rotation.y = Math.PI; // rect lights shine down their -z
  head.add(monGlow);
  Dk.monGlow = monGlow;

  // ---------- laptop ----------
  const lap = group(scene, { x: .43, y: top, z: .36, ry: .5 });
  const alu = std({ color: 0x8d8f98, roughness: .35, metalness: .85 });
  lap.add(rbox(.3, .012, .21, .005, alu, { y: .006 }));
  lap.add(place(new THREE.Mesh(new THREE.PlaneGeometry(.26, .1), std({ color: 0x111114, roughness: .6 })), { y: .0125, z: -.03, rx: -Math.PI / 2, cast: false }));
  lap.add(place(new THREE.Mesh(new THREE.PlaneGeometry(.1, .06), std({ color: 0x7c7e88, roughness: .3, metalness: .8 })), { y: .0125, z: .06, rx: -Math.PI / 2, cast: false }));
  const lid = group(lap, { y: .012, z: -.105, rx: -.3 });
  lid.add(rbox(.3, .2, .006, .003, alu, { y: .1 }));
  // an edit in progress: preview on the left, bins on the right, a timeline of clips underneath
  const editTex = canvasTex(1024, 664, (g, w, h) => {
    const round = (x, y, bw, bh, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, bw, bh, r); else g.rect(x, y, bw, bh); };
    const box = (x, y, bw, bh, r, c) => { g.fillStyle = c; round(x, y, bw, bh, r); g.fill(); };
    g.fillStyle = '#0d0b14'; g.fillRect(0, 0, w, h);
    box(0, 0, w, 34, 0, '#17141f');
    ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(22 + i * 22, 17, 6.5, 0, 7); g.fill(); });
    for (let i = 0; i < 5; i++) box(330 + i * 76, 12, 54, 10, 5, i === 1 ? '#8f6bff' : '#2b2638');
    // preview window with a frame of the cut in it
    box(18, 50, 640, 360, 10, '#000');
    const sky = g.createLinearGradient(0, 60, 0, 400); sky.addColorStop(0, '#3b2a78'); sky.addColorStop(.55, '#d8679a'); sky.addColorStop(1, '#ffb36b');
    g.save(); round(28, 60, 620, 340, 6); g.clip(); g.fillStyle = sky; g.fillRect(28, 60, 620, 340);
    g.fillStyle = '#ffe2b0'; g.beginPath(); g.arc(470, 300, 46, 0, 7); g.fill();
    g.fillStyle = '#1d1238'; g.beginPath(); g.moveTo(28, 400); g.lineTo(28, 330); g.lineTo(190, 250); g.lineTo(300, 320); g.lineTo(420, 270); g.lineTo(648, 350); g.lineTo(648, 400); g.fill();
    g.fillStyle = 'rgba(255,255,255,.92)'; round(236, 342, 204, 30, 6); g.fill(); g.restore();
    // bins
    box(674, 50, 332, 360, 10, '#15121d');
    for (let i = 0; i < 6; i++) { const x = 690 + (i % 3) * 102, y = 66 + Math.floor(i / 3) * 96; box(x, y, 90, 62, 6, ['#6a4fd6', '#d8679a', '#ffb36b', '#3fa7a0', '#8f6bff', '#e8a13a'][i]); box(x, y + 70, 60, 8, 4, '#3a3448'); }
    for (let i = 0; i < 6; i++) box(690, 268 + i * 22, 190 + ((i * 53) % 110), 9, 4, '#2b2638');
    // timeline
    box(18, 426, 988, 220, 10, '#15121d');
    for (let i = 0; i < 20; i++) { g.fillStyle = '#3a3448'; g.fillRect(40 + i * 49, 436, 2, i % 5 ? 8 : 14); }
    const tracks = [['#8f6bff', [[40, 150], [196, 96], [298, 210], [514, 120], [640, 180], [826, 160]]], ['#d8679a', [[90, 240], [340, 150], [500, 300], [810, 120]]],
      ['#3fa7a0', [[40, 420], [470, 330], [810, 176]]], ['#e8a13a', [[40, 946]]]];
    tracks.forEach(([c, clips], t) => clips.forEach(([x, cw]) => { box(x, 462 + t * 44, cw, 36, 6, c); box(x + 8, 462 + t * 44 + 8, Math.min(cw - 16, 70), 6, 3, 'rgba(255,255,255,.55)'); }));
    g.strokeStyle = 'rgba(13,11,20,.55)'; g.lineWidth = 2; g.beginPath();
    for (let x = 44; x < 982; x += 5) { const a = 4 + Math.abs(Math.sin(x * .13) * Math.sin(x * .031)) * 13; g.moveTo(x, 612 - a); g.lineTo(x, 612 + a); }
    g.stroke();
    g.fillStyle = '#fff'; g.fillRect(458, 430, 3, 212); g.beginPath(); g.moveTo(450, 428); g.lineTo(469, 428); g.lineTo(459.5, 442); g.fill();
  });
  const lapScreen = new THREE.Mesh(new THREE.PlaneGeometry(.285, .185), new THREE.MeshBasicMaterial({ map: editTex }));
  lapScreen.material.color.setScalar(.9);
  lapScreen.position.set(0, .1, .0035);
  lid.add(lapScreen);
  let quip = 0;
  interactive(lap, { label: 'Laptop', onEnter: (h) => { h.label = QUIPS[quip++ % QUIPS.length]; }, onClick: () => api.say(QUIPS[quip++ % QUIPS.length]) });

  // ---------- speaker ----------
  const spk = group(scene, { x: .7, y: top, z: .2 });
  spk.add(rbox(.075, .105, .075, .016, std({ color: 0x23202b, roughness: .9, bumpMap: noiseTex(64, 1, [8, 8]), bumpScale: .6 }), { y: .0525 }));
  spk.add(place(new THREE.Mesh(new THREE.CircleGeometry(.022, 20), std({ color: 0x0e0d12, roughness: .4 })), { y: .055, z: .038 }));
  const spkRing = place(new THREE.Mesh(new THREE.RingGeometry(.022, .026, 24), new THREE.MeshBasicMaterial({ color: 0xb49cff })), { y: .055, z: .0385 });
  spk.add(spkRing);
  Dk.tick.push((t) => { spkRing.scale.setScalar(1 + Math.sin(t * 7.3) * .04 + Math.sin(t * 13.1) * .03); });
  interactive(spk, { label: 'Music', cursor: 'Open', onClick: () => api.focus('music'), pin: [0, .17, 0] });

  // ---------- keyboard ----------
  const kb = group(scene, { x: 1.08, y: top + .005, z: .57, rx: .05 });
  kb.add(rbox(.312, .014, .118, .006, whitePl, { y: .007 }));
  const U = .0195;
  const rows = [
    [['Escape', 1], ['Digit1', 1], ['Digit2', 1], ['Digit3', 1], ['Digit4', 1], ['Digit5', 1], ['Digit6', 1], ['Digit7', 1], ['Digit8', 1], ['Digit9', 1], ['Digit0', 1], ['Minus', 1], ['Equal', 1], ['Backspace', 2]],
    [['Tab', 1.5], ['KeyQ', 1], ['KeyW', 1], ['KeyE', 1], ['KeyR', 1], ['KeyT', 1], ['KeyY', 1], ['KeyU', 1], ['KeyI', 1], ['KeyO', 1], ['KeyP', 1], ['BracketLeft', 1], ['BracketRight', 1], ['Backslash', 1.5]],
    [['CapsLock', 1.75], ['KeyA', 1], ['KeyS', 1], ['KeyD', 1], ['KeyF', 1], ['KeyG', 1], ['KeyH', 1], ['KeyJ', 1], ['KeyK', 1], ['KeyL', 1], ['Semicolon', 1], ['Quote', 1], ['Enter', 2.25]],
    [['ShiftLeft', 2.25], ['KeyZ', 1], ['KeyX', 1], ['KeyC', 1], ['KeyV', 1], ['KeyB', 1], ['KeyN', 1], ['KeyM', 1], ['Comma', 1], ['Period', 1], ['Slash', 1], ['ShiftRight', 2.75]],
    [['ControlLeft', 1.25], ['AltLeft', 1.25], ['MetaLeft', 1.25], ['Space', 6.25], ['MetaRight', 1.25], ['AltRight', 1.25], ['ArrowLeft', 1.25], ['ArrowRight', 1.25]],
  ];
  const keys = [];
  rows.forEach((row, r) => { let x = -7.5 * U; row.forEach(([code, w]) => { keys.push({ code, x: x + w * U / 2, z: (r - 2) * U, w, press: 0, target: 0, hold: 0 }); x += w * U; }); });
  const keyGeo = new THREE.BoxGeometry(U * .86, .008, U * .86);
  const keyMesh = new THREE.InstancedMesh(keyGeo, std({ color: 0xffffff, roughness: .55 }), keys.length);
  keyMesh.castShadow = true; keyMesh.receiveShadow = true;
  const accent = { Escape: 0xf0683a, Enter: 0x8a72dc, Space: 0xf4f1ff };
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  const setKey = (i) => { const k = keys[i]; m4.makeScale(k.w + (k.w - 1) * .16, 1, 1); m4.setPosition(k.x, .019 - k.press * .0045, k.z); keyMesh.setMatrixAt(i, m4); };
  keys.forEach((k, i) => { setKey(i); keyMesh.setColorAt(i, col.set(accent[k.code] || 0xf7f5f2)); });
  kb.add(keyMesh);
  Dk.keys = {
    press(code) {
      let k = keys.find(k => k.code === code);
      if (!k) k = keys[Math.floor(Math.random() * keys.length)];
      k.target = 1; k.hold = .09;
    },
  };
  Dk.tick.push((t, dt) => {
    let dirty = false;
    keys.forEach((k, i) => {
      if (k.hold > 0) { k.hold -= dt; if (k.hold <= 0) k.target = 0; }
      if (Math.abs(k.press - k.target) > .002) { k.press = damp(k.press, k.target, 38, dt); setKey(i); dirty = true; }
    });
    if (dirty) keyMesh.instanceMatrix.needsUpdate = true;
  });
  interactive(kb, { label: 'Type something ⌨️', onClick: () => { for (let i = 0; i < 6; i++) setTimeout(() => { Dk.keys.press(); api.sfx('key'); }, i * 55); } });

  // ---------- mouse (follows the visitor's pointer a little) ----------
  const mouse = group(scene, { x: 1.4, y: top + .005, z: .57 });
  const mBody = new THREE.Mesh(new THREE.SphereGeometry(.5, 28, 18, 0, Math.PI * 2, 0, Math.PI / 2), std({ color: 0x15131a, roughness: .35 }));
  mBody.scale.set(.062, .068, .105); mBody.castShadow = true;
  mouse.add(mBody);
  mouse.add(cyl(.0075, .0075, .007, std({ color: 0xe0b04a, roughness: .25, metalness: 1 }), { y: .03, z: -.026, rz: Math.PI / 2 }, 16));
  Dk.mouse = mouse;
  const mBase = mouse.position.clone();
  Dk.tick.push((t, dt, ptr) => {
    mouse.position.x = damp(mouse.position.x, mBase.x + ptr.x * .035, 8, dt);
    mouse.position.z = damp(mouse.position.z, mBase.z - ptr.y * .03, 8, dt);
    mouse.rotation.y = damp(mouse.rotation.y, -ptr.x * .25, 6, dt);
  });

  // ---------- mug with steam ----------
  const mug = group(scene, { x: 1.63, y: top, z: .25 });
  const red = std({ color: 0xd8432f, roughness: .35 });
  mug.add(cyl(.041, .037, .092, red, { y: .046 }, 32));
  mug.add(place(new THREE.Mesh(new THREE.CircleGeometry(.036, 28), std({ color: 0x2a140c, roughness: .25 })), { y: .086, rx: -Math.PI / 2, cast: false }));
  mug.add(place(new THREE.Mesh(new THREE.TorusGeometry(.026, .0065, 10, 24, Math.PI), red), { x: .04, y: .048, rz: -Math.PI / 2 }));
  const steamTex = glowTex();
  const puffs = [];
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, color: 0xfff0e0, transparent: true, opacity: 0, depthWrite: false }));
    mug.add(s); puffs.push({ s, ph: i / 6 });
  }
  Dk.tick.push((t) => puffs.forEach(p => {
    const u = (t * .22 + p.ph) % 1;
    p.s.position.set(Math.sin(u * 7 + p.ph * 9) * .016, .1 + u * .2, Math.cos(u * 5 + p.ph * 5) * .012);
    p.s.scale.setScalar(.03 + u * .09);
    p.s.material.opacity = Math.sin(u * Math.PI) * .2;
  }));
  interactive(mug, { label: "It's creatine, not coffee 💪", onClick: () => api.say("It's creatine, not coffee 💪"), lift: .03 });

  // ---------- creatine jar ----------
  const jar = group(scene, { x: 1.87, y: top, z: .2, ry: -.5 });
  const jarLabel = labelTex('CREATINE', 'MONOHYDRATE · 250 G'); jarLabel.wrapS = THREE.RepeatWrapping; jarLabel.repeat.set(2, 1);
  jar.add(cyl(.047, .047, .105, phys({ map: jarLabel, roughness: .35, clearcoat: .5, clearcoatRoughness: .2 }), { y: .0525, ry: Math.PI / 2 }, 40));
  jar.add(cyl(.049, .049, .026, std({ color: 0xf0eee9, roughness: .45 }), { y: .118 }, 40));
  interactive(jar, { label: 'Gym', cursor: 'Open', onClick: () => api.focus('gym'), lift: .03, pin: [0, .2, 0] });

  // ---------- sticky notes ----------
  const notes = [
    { x: .5, y: 1.37, c: '#ffd84d', t: ['about me', '+ résumé', 'open me ↗'], resume: true, r: -.06 },
    { x: .6, y: 1.22, c: '#ff9d5c', t: ['ship it', 'today'], r: .09 },
    { x: 1.66, y: 1.44, c: '#8fc4ff', t: ['drink', 'water'], r: .05 },
    { x: 1.79, y: 1.33, c: '#ff9ec4', t: ['stay', 'hard'], r: -.1 },
    { x: 1.64, y: 1.24, c: '#c9b8f5', t: ['sleep?', 'lol'], r: .12 },
  ];
  const lines = ['Shipped. Mostly.', 'Hydration is a deadline too.', 'Goggins is watching.', 'Rendering counts as rest.'];
  Dk.notes = notes.map((n, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(n.resume ? .105 : .085, n.resume ? .105 : .085), std({ map: noteTex(n.c, n.t), roughness: .85, side: THREE.DoubleSide }));
    place(m, { x: n.x, y: n.y, z: .006, rz: n.r, rx: .05 });
    scene.add(m);
    interactive(m, n.resume
      ? { label: 'About me', cursor: 'Open', onClick: () => api.focus('me'), pin: [0, .085, 0] }
      : { label: n.t.join(' '), onClick: () => api.say(lines[(i - 1) % lines.length]) });
    return m;
  });

  // ---------- headphones on the desk edge ----------
  const hp = group(scene, { x: 2.035, y: .5, z: .66, ry: Math.PI / 2 });
  const lilac = std({ color: 0xb7a2ee, roughness: .5 });
  hp.add(place(new THREE.Mesh(new THREE.TorusGeometry(.078, .011, 10, 30, Math.PI), lilac), { y: .1 }));
  hp.add(cyl(.042, .042, .034, lilac, { x: -.078, y: .06, rz: Math.PI / 2 }, 24));
  hp.add(cyl(.042, .042, .034, lilac, { x: .078, y: .06, rz: Math.PI / 2 }, 24));
  hp.add(cyl(.036, .036, .012, std({ color: 0x2a2433, roughness: .9 }), { x: -.058, y: .06, rz: Math.PI / 2 }, 24));
  hp.add(cyl(.036, .036, .012, std({ color: 0x2a2433, roughness: .9 }), { x: .058, y: .06, rz: Math.PI / 2 }, 24));
  scene.add(cyl(.006, .006, .06, chrome, { x: 2.0, y: .685, z: .66, rz: Math.PI / 2 }, 8));
  Dk.tick.push((t) => { hp.rotation.x = Math.sin(t * 1.1) * .03; });
  interactive(hp, { label: 'Music · on repeat', cursor: 'Open', onClick: () => api.focus('music') });

  // ---------- chair ----------
  const chair = group(scene, { x: .5, y: 0, z: 1.2, ry: .5 });
  const leather = phys({ color: 0x121014, roughness: .36, clearcoat: .45, clearcoatRoughness: .35, bumpMap: tuftTex(2, 3), bumpScale: 2.4 });
  const leatherSeat = phys({ color: 0x121014, roughness: .36, clearcoat: .45, clearcoatRoughness: .35, bumpMap: tuftTex(2, 2), bumpScale: 2.4 });
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2;
    const arm = group(chair, { ry: a });
    arm.add(rbox(.3, .028, .045, .01, chrome, { x: .15, y: .07 }));
    arm.add(sphere(.03, black, { x: .3, y: .03 }));
  }
  chair.add(cyl(.02, .02, .26, chrome, { y: .24 }, 16));
  chair.add(cyl(.032, .034, .12, black, { y: .14 }, 16));
  const upper = group(chair);
  upper.add(rbox(.54, .12, .52, .055, leatherSeat, { y: .47 }));
  const back = rbox(.52, .68, .12, .055, leather, { y: .9, z: -.25, rx: -.13 });
  upper.add(back);
  [-.13, .13].forEach(x => [-.21, 0, .21].forEach(y => back.add(sphere(.011, black, { x, y: -y, z: .058 }))));
  [-1, 1].forEach(s => {
    upper.add(place(new THREE.Mesh(new THREE.TorusGeometry(.125, .011, 10, 26, Math.PI), chrome), { x: s * .285, y: .55, z: -.02, ry: Math.PI / 2 }));
    upper.add(rbox(.05, .028, .25, .012, black, { x: s * .285, y: .685, z: -.02 }));
  });
  Dk.chair = chair;
  if (api.shade) api.shade(chair, 0, 0, 1.0, 1.0, .55);
  const chairState = { base: Math.PI + .38, spin: 0, target: 0 };
  interactive(chair, { label: 'Spin me', onClick: () => { chairState.target += Math.PI * 2; api.sfx('whoosh'); } });
  Dk.tick.push((t, dt, ptr) => {
    chairState.spin = damp(chairState.spin, chairState.target, 2.6, dt);
    upper.rotation.y = chairState.spin + ptr.x * .1;
  });

  return Dk;
}
